"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";

export type ActionState = {
  error?: string;
  success?: boolean;
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const ADMIN_ROLES = ["owner", "admin"];

/**
 * Editing a customer only ever writes to the customers row itself. Nothing
 * else in the schema snapshots customer name/email/phone onto an order (only
 * order_items snapshots product_name), so this can never retroactively alter
 * historical order data — past orders simply keep pointing at customer_id and
 * will reflect the corrected profile going forward, same as any CRM contact.
 */
const customerProfileSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(150, "Nama maksimal 150 karakter"),
  email: z.string().trim().toLowerCase().email("Email tidak valid").max(255, "Email maksimal 255 karakter"),
  phone: z
    .string()
    .trim()
    .max(30, "Nomor telepon maksimal 30 karakter")
    .optional()
    .or(z.literal("")),
});

export async function updateCustomerAction(
  customerId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = customerProfileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk mengubah data pelanggan." };
  }

  const { data: existing } = await supabase
    .from("customers")
    .select("id")
    .eq("id", customerId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!existing) return { error: "Pelanggan tidak ditemukan." };

  const { name, email, phone } = parsed.data;

  const { error } = await supabase
    .from("customers")
    .update({ name, email, phone: phone || null })
    .eq("id", customerId)
    .eq("workspace_id", ctx.workspaceId);

  if (error) {
    if (error.code === "23505") {
      return { error: "Email ini sudah dipakai pelanggan lain di workspace kamu." };
    }
    console.error("updateCustomerAction failed", error);
    return { error: "Gagal menyimpan perubahan. Silakan coba lagi." };
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${customerId}`);
  return { success: true };
}

/**
 * Archive is a soft, reversible filing action only — mirrors
 * setOrderArchivedAction. Customers with order history are never
 * hard-deleted (Section 15 of the spec); archiving just hides them from the
 * default list while every order/payment/download record stays intact.
 */
export async function archiveCustomerAction(
  customerId: string,
  archived: boolean,
): Promise<ActionState> {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk mengubah status pelanggan ini." };
  }

  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", customerId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!customer) return { error: "Pelanggan tidak ditemukan." };

  const { error } = await supabase
    .from("customers")
    .update({ archived })
    .eq("id", customerId)
    .eq("workspace_id", ctx.workspaceId);

  if (error) {
    console.error("archiveCustomerAction failed", error);
    return { error: "Gagal mengubah status arsip pelanggan." };
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${customerId}`);
  return { success: true };
}

const noteContentSchema = z
  .string()
  .trim()
  .min(1, "Catatan tidak boleh kosong")
  .max(4000, "Catatan maksimal 4000 karakter");

/**
 * Internal notes are workspace-private and never exposed to the customer —
 * no public route reads customer_notes (see migration 0009). RLS backs this
 * up independently: owner/admin/editor can write, owner/admin can delete.
 */
export async function createCustomerNoteAction(
  customerId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = noteContentSchema.safeParse(formData.get("content"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk menambah catatan." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", customerId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!customer) return { error: "Pelanggan tidak ditemukan." };

  const { error } = await supabase.from("customer_notes").insert({
    workspace_id: ctx.workspaceId,
    customer_id: customerId,
    content: parsed.data,
    created_by: user?.id ?? null,
  });

  if (error) {
    console.error("createCustomerNoteAction failed", error);
    return { error: "Gagal menyimpan catatan." };
  }

  revalidatePath(`/customers/${customerId}`);
  return { success: true };
}

export async function updateCustomerNoteAction(
  noteId: string,
  customerId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = noteContentSchema.safeParse(formData.get("content"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk mengubah catatan ini." };
  }

  const { data: note } = await supabase
    .from("customer_notes")
    .select("id")
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspaceId)
    .eq("customer_id", customerId)
    .maybeSingle();

  if (!note) return { error: "Catatan tidak ditemukan." };

  const { error } = await supabase
    .from("customer_notes")
    .update({ content: parsed.data })
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspaceId);

  if (error) {
    console.error("updateCustomerNoteAction failed", error);
    return { error: "Gagal menyimpan perubahan catatan." };
  }

  revalidatePath(`/customers/${customerId}`);
  return { success: true };
}

export async function deleteCustomerNoteAction(
  noteId: string,
  customerId: string,
): Promise<ActionState> {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!ADMIN_ROLES.includes(ctx.role)) {
    return { error: "Hanya owner atau admin yang bisa menghapus catatan." };
  }

  const { data: note } = await supabase
    .from("customer_notes")
    .select("id")
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspaceId)
    .eq("customer_id", customerId)
    .maybeSingle();

  if (!note) return { error: "Catatan tidak ditemukan." };

  const { error } = await supabase
    .from("customer_notes")
    .delete()
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspaceId);

  if (error) {
    console.error("deleteCustomerNoteAction failed", error);
    return { error: "Gagal menghapus catatan." };
  }

  revalidatePath(`/customers/${customerId}`);
  return { success: true };
}
