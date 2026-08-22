"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { orderFormHasOrderHistory } from "@/lib/order-forms/queries";
import {
  createOrderFormSchema,
  orderFormSettingsSchema,
  orderFormFieldsArraySchema,
} from "@/lib/validations/order-forms";
import { slugify } from "@/lib/utils";

export type ActionState = {
  error?: string;
  success?: boolean;
  message?: string;
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const ADMIN_ROLES = ["owner", "admin"];

function checkbox(formData: FormData, key: string): boolean {
  return formData.get(key) === "1";
}

export async function createOrderFormAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const raw = {
    name: formData.get("name"),
    productId: formData.get("product_id"),
    slug: formData.get("slug"),
    title: formData.get("title"),
    subtitle: formData.get("subtitle"),
    buttonText: formData.get("button_text") || "Beli Sekarang",
    collectName: checkbox(formData, "collect_name"),
    collectPhone: checkbox(formData, "collect_phone"),
    collectAddress: checkbox(formData, "collect_address"),
  };

  const parsed = createOrderFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk membuat order form." };
  }

  const { data: product } = await supabase
    .from("products")
    .select("id")
    .eq("id", parsed.data.productId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!product) {
    return { error: "Produk tidak ditemukan." };
  }

  const { data: form, error } = await supabase
    .from("order_forms")
    .insert({
      workspace_id: ctx.workspaceId,
      product_id: parsed.data.productId,
      name: parsed.data.name,
      slug: parsed.data.slug,
      title: parsed.data.title || parsed.data.name,
      subtitle: parsed.data.subtitle || null,
      button_text: parsed.data.buttonText,
      collect_name: parsed.data.collectName,
      collect_phone: parsed.data.collectPhone,
      collect_address: parsed.data.collectAddress,
      status: "draft",
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { error: "Slug sudah dipakai. Pilih slug lain." };
    }
    console.error("createOrderFormAction insert failed", error);
    return { error: "Gagal membuat order form. Silakan coba lagi." };
  }

  revalidatePath("/order-forms");
  revalidatePath("/products");
  redirect(`/order-forms/${form.id}?created=1`);
}

export async function updateOrderFormSettingsAction(
  orderFormId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const raw = {
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    title: formData.get("title"),
    subtitle: formData.get("subtitle"),
    buttonText: formData.get("button_text"),
    successTitle: formData.get("success_title"),
    successMessage: formData.get("success_message"),
    collectName: checkbox(formData, "collect_name"),
    collectPhone: checkbox(formData, "collect_phone"),
    collectAddress: checkbox(formData, "collect_address"),
    primaryColor: formData.get("primary_color") || "#4338ca",
    backgroundColor: formData.get("background_color") || "#ffffff",
    showProductCover: checkbox(formData, "show_product_cover"),
    showProductDescription: checkbox(formData, "show_product_description"),
    showPrice: checkbox(formData, "show_price"),
    showSecureBadge: checkbox(formData, "show_secure_badge"),
    redirectAfterSubmit: formData.get("redirect_after_submit"),
  };

  const parsed = orderFormSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  let fields: { label: string; fieldType: string; name: string; placeholder?: string; required: boolean; options?: string[]; sortOrder: number }[] = [];
  const fieldsJson = formData.get("fields_json");
  if (typeof fieldsJson === "string" && fieldsJson.length > 0) {
    try {
      const rawFields = JSON.parse(fieldsJson);
      const parsedFields = orderFormFieldsArraySchema.safeParse(rawFields);
      if (!parsedFields.success) {
        return { error: parsedFields.error.issues[0]?.message ?? "Kolom kustom tidak valid." };
      }
      fields = parsedFields.data;
    } catch {
      return { error: "Kolom kustom tidak valid." };
    }
  }

  const names = fields.map((f) => f.name.toLowerCase());
  if (new Set(names).size !== names.length) {
    return { error: "Nama kolom tidak boleh sama antar kolom." };
  }
  for (const f of fields) {
    if (f.fieldType === "select" && (!f.options || f.options.length === 0)) {
      return { error: `Kolom "${f.label}" bertipe pilihan minimal punya 1 opsi.` };
    }
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk mengubah order form." };
  }

  const { data: existing } = await supabase
    .from("order_forms")
    .select("id")
    .eq("id", orderFormId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!existing) return { error: "Order form tidak ditemukan." };

  const { error: updateError } = await supabase
    .from("order_forms")
    .update({
      name: parsed.data.name,
      slug: parsed.data.slug,
      description: parsed.data.description || null,
      title: parsed.data.title || parsed.data.name,
      subtitle: parsed.data.subtitle || null,
      button_text: parsed.data.buttonText,
      success_title: parsed.data.successTitle,
      success_message: parsed.data.successMessage,
      collect_name: parsed.data.collectName,
      collect_phone: parsed.data.collectPhone,
      collect_address: parsed.data.collectAddress,
      primary_color: parsed.data.primaryColor,
      background_color: parsed.data.backgroundColor,
      show_product_cover: parsed.data.showProductCover,
      show_product_description: parsed.data.showProductDescription,
      show_price: parsed.data.showPrice,
      show_secure_badge: parsed.data.showSecureBadge,
      redirect_after_submit: parsed.data.redirectAfterSubmit || null,
    })
    .eq("id", orderFormId)
    .eq("workspace_id", ctx.workspaceId);

  if (updateError) {
    if (updateError.code === "23505") {
      return { error: "Slug sudah dipakai. Pilih slug lain." };
    }
    console.error("updateOrderFormSettingsAction update failed", updateError);
    return { error: "Gagal menyimpan perubahan. Silakan coba lagi." };
  }

  // Replace the custom-fields set (same delete-then-insert pattern used for
  // product_files in Phase 3 — simple, avoids partial-update bookkeeping).
  const { error: deleteFieldsError } = await supabase
    .from("order_form_fields")
    .delete()
    .eq("order_form_id", orderFormId);

  if (deleteFieldsError) {
    console.error("updateOrderFormSettingsAction field cleanup failed", deleteFieldsError);
    return { error: "Pengaturan tersimpan, tapi gagal memperbarui kolom kustom." };
  }

  if (fields.length > 0) {
    const { error: insertFieldsError } = await supabase.from("order_form_fields").insert(
      fields.map((f, index) => ({
        order_form_id: orderFormId,
        label: f.label,
        field_type: f.fieldType,
        name: f.name.toLowerCase(),
        placeholder: f.placeholder || null,
        required: f.required,
        options: f.fieldType === "select" ? f.options ?? [] : null,
        sort_order: index,
      })),
    );

    if (insertFieldsError) {
      console.error("updateOrderFormSettingsAction field insert failed", insertFieldsError);
      return { error: "Pengaturan tersimpan, tapi gagal menyimpan kolom kustom." };
    }
  }

  revalidatePath("/order-forms");
  revalidatePath(`/order-forms/${orderFormId}`);
  return { success: true, message: "Perubahan berhasil disimpan." };
}

export async function setOrderFormStatusAction(
  orderFormId: string,
  nextStatus: "draft" | "active" | "archived",
): Promise<ActionState> {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk mengubah status order form." };
  }

  const { error } = await supabase
    .from("order_forms")
    .update({ status: nextStatus })
    .eq("id", orderFormId)
    .eq("workspace_id", ctx.workspaceId);

  if (error) {
    console.error("setOrderFormStatusAction failed", error);
    return { error: "Gagal mengubah status order form." };
  }

  revalidatePath("/order-forms");
  revalidatePath(`/order-forms/${orderFormId}`);
  return { success: true };
}

/**
 * Safe delete: an order form that already has real orders attached is
 * archived instead of hard-deleted, so those orders never lose their
 * source reference. Only when there is zero order history do we hard-delete
 * (fields + submissions cascade automatically via FK).
 */
export async function deleteOrderFormAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderFormId = formData.get("order_form_id");
  if (typeof orderFormId !== "string" || !orderFormId) {
    return { error: "Order form tidak ditemukan." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!ADMIN_ROLES.includes(ctx.role)) {
    return { error: "Hanya owner atau admin yang bisa menghapus order form." };
  }

  const { data: form } = await supabase
    .from("order_forms")
    .select("id")
    .eq("id", orderFormId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!form) return { error: "Order form tidak ditemukan." };

  const hasHistory = await orderFormHasOrderHistory(supabase, orderFormId);

  if (hasHistory) {
    const { error } = await supabase
      .from("order_forms")
      .update({ status: "archived" })
      .eq("id", orderFormId)
      .eq("workspace_id", ctx.workspaceId);

    if (error) {
      console.error("deleteOrderFormAction archive failed", error);
      return { error: "Gagal mengarsipkan order form." };
    }

    revalidatePath("/order-forms");
    redirect("/order-forms?archived=1");
  }

  const { error: deleteError } = await supabase
    .from("order_forms")
    .delete()
    .eq("id", orderFormId)
    .eq("workspace_id", ctx.workspaceId);

  if (deleteError) {
    console.error("deleteOrderFormAction delete failed", deleteError);
    return { error: "Gagal menghapus order form." };
  }

  revalidatePath("/order-forms");
  redirect("/order-forms?deleted=1");
}

/** Copies settings + fields to a new draft form with a "-2", "-3", ... slug. */
export async function duplicateOrderFormAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const orderFormId = formData.get("order_form_id");
  if (typeof orderFormId !== "string" || !orderFormId) {
    return { error: "Order form tidak ditemukan." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk menduplikasi order form." };
  }

  const { data: original } = await supabase
    .from("order_forms")
    .select(
      `product_id, name, slug, description, title, subtitle, button_text, success_title, success_message,
       collect_name, collect_email, collect_phone, collect_address, primary_color, background_color,
       show_product_cover, show_product_description, show_price, show_secure_badge, redirect_after_submit`,
    )
    .eq("id", orderFormId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!original) return { error: "Order form tidak ditemukan." };

  const { data: existingSlugs } = await supabase
    .from("order_forms")
    .select("slug")
    .eq("workspace_id", ctx.workspaceId)
    .like("slug", `${original.slug}%`);

  const taken = new Set((existingSlugs ?? []).map((r) => r.slug));
  const baseSlug = slugify(original.slug) || "form";
  let newSlug = `${baseSlug}-2`;
  let counter = 2;
  while (taken.has(newSlug) && counter < 100) {
    counter += 1;
    newSlug = `${baseSlug}-${counter}`;
  }

  const { data: newForm, error: insertError } = await supabase
    .from("order_forms")
    .insert({
      workspace_id: ctx.workspaceId,
      product_id: original.product_id,
      name: `${original.name} (Salinan)`,
      slug: newSlug,
      description: original.description,
      title: original.title,
      subtitle: original.subtitle,
      button_text: original.button_text,
      success_title: original.success_title,
      success_message: original.success_message,
      collect_name: original.collect_name,
      collect_email: original.collect_email,
      collect_phone: original.collect_phone,
      collect_address: original.collect_address,
      primary_color: original.primary_color,
      background_color: original.background_color,
      show_product_cover: original.show_product_cover,
      show_product_description: original.show_product_description,
      show_price: original.show_price,
      show_secure_badge: original.show_secure_badge,
      redirect_after_submit: original.redirect_after_submit,
      status: "draft",
    })
    .select("id")
    .single();

  if (insertError || !newForm) {
    console.error("duplicateOrderFormAction insert failed", insertError);
    return { error: "Gagal menduplikasi order form." };
  }

  const { data: originalFields } = await supabase
    .from("order_form_fields")
    .select("label, field_type, name, placeholder, required, options, sort_order")
    .eq("order_form_id", orderFormId)
    .order("sort_order", { ascending: true });

  if (originalFields && originalFields.length > 0) {
    const { error: fieldsInsertError } = await supabase.from("order_form_fields").insert(
      originalFields.map((f) => ({
        order_form_id: newForm.id,
        label: f.label,
        field_type: f.field_type,
        name: f.name,
        placeholder: f.placeholder,
        required: f.required,
        options: f.options,
        sort_order: f.sort_order,
      })),
    );
    if (fieldsInsertError) {
      console.error("duplicateOrderFormAction field copy failed", fieldsInsertError);
      return { error: "Order form berhasil diduplikasi, tapi kolom kustom gagal disalin." };
    }
  }

  revalidatePath("/order-forms");
  redirect(`/order-forms/${newForm.id}?duplicated=1`);
}
