"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";

export type ActionState = {
  error?: string;
  success?: boolean;
};

const EDITOR_ROLES = ["owner", "admin", "editor"];

/**
 * Archive is a soft, reversible filing action only — it never touches
 * payment_status/status and is not a substitute for refund processing
 * (refunds are explicitly out of scope for Phase 6).
 */
export async function setOrderArchivedAction(
  orderId: string,
  archived: boolean,
): Promise<ActionState> {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk mengubah order ini." };
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id")
    .eq("id", orderId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!order) return { error: "Order tidak ditemukan." };

  const { error } = await supabase
    .from("orders")
    .update({ archived })
    .eq("id", orderId)
    .eq("workspace_id", ctx.workspaceId);

  if (error) {
    console.error("setOrderArchivedAction failed", error);
    return { error: "Gagal mengubah status arsip order." };
  }

  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  return { success: true };
}
