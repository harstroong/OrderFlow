"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { retryNotificationMessage } from "@/lib/notifications/queue";
import { getWhatsAppProvider } from "@/lib/whatsapp/provider";
import { normalizeIndonesianPhone } from "@/lib/notifications/phone";
import { WhatsAppSendError } from "@/lib/whatsapp/types";

export type ActionState = {
  error?: string;
  success?: boolean;
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const ADMIN_ROLES = ["owner", "admin"];

const SETTINGS_COLUMNS = [
  "whatsapp_enabled",
  "order_created_enabled",
  "payment_paid_enabled",
  "payment_failed_enabled",
  "payment_expired_enabled",
  "digital_product_ready_enabled",
] as const;

type SettingsColumn = (typeof SETTINGS_COLUMNS)[number];

/**
 * Toggles a single notification_settings switch. Owner/admin only — mirrors
 * the "notification_settings_update_admin" RLS policy in migration 0011, so
 * this check is a friendlier error message, not the actual security
 * boundary (RLS enforces it either way, using the request-scoped client
 * below, never the service role).
 */
export async function updateNotificationSettingAction(
  column: SettingsColumn,
  value: boolean,
): Promise<ActionState> {
  if (!SETTINGS_COLUMNS.includes(column)) {
    return { error: "Pengaturan tidak dikenal." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!ADMIN_ROLES.includes(ctx.role)) {
    return { error: "Hanya owner atau admin yang bisa mengubah pengaturan notifikasi." };
  }

  const update: Partial<Record<SettingsColumn, boolean>> = {};
  update[column] = value;

  const { error } = await supabase
    .from("notification_settings")
    .update(update)
    .eq("workspace_id", ctx.workspaceId);

  if (error) {
    console.error("updateNotificationSettingAction failed", error);
    return { error: "Gagal menyimpan pengaturan. Silakan coba lagi." };
  }

  revalidatePath("/settings/notifications");
  return { success: true };
}

/**
 * "Kirim Ulang" — re-queues one previously queued/failed message (still
 * under MAX_SEND_ATTEMPTS) and re-processes it immediately. Editor role and
 * above, same as every other operational write in this app (customers,
 * order notes). Confirms the message belongs to the caller's workspace
 * under RLS before touching anything — retryNotificationMessage() itself
 * uses the service-role client internally, so this check is the only
 * workspace boundary on this entry point.
 */
export async function retryNotificationMessageAction(messageId: string): Promise<ActionState> {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk mengirim ulang notifikasi ini." };
  }

  const { data: message } = await supabase
    .from("notification_messages")
    .select("id")
    .eq("id", messageId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!message) return { error: "Notifikasi tidak ditemukan." };

  await retryNotificationMessage(messageId);

  revalidatePath("/notifications");
  revalidatePath(`/notifications/${messageId}`);
  return { success: true };
}

/**
 * "Kirim pesan test" — owner/admin only, per spec Section 39. Deliberately
 * never writes to notification_events/notification_messages: those tables
 * model real transactional sends tied to a business event, and
 * notification_events.event_type's check constraint has no 'test' value —
 * a test send is an ephemeral connectivity probe, not a logged notification.
 *
 * Rate limiting: a simple in-memory per-workspace cooldown (Section 44 asks
 * for "a simple server-side guard", explicitly not a full rate-limiting
 * platform). This resets on server restart / is per-instance only — a
 * documented, deliberate limitation for this feature, not a security
 * boundary (the owner/admin role check above is the actual boundary).
 */
const TEST_MESSAGE_COOLDOWN_MS = 30_000;
const lastTestMessageAtByWorkspace = new Map<string, number>();

export async function sendTestMessageAction(phone: string): Promise<ActionState> {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!ADMIN_ROLES.includes(ctx.role)) {
    return { error: "Hanya owner atau admin yang bisa mengirim pesan test." };
  }

  const lastAt = lastTestMessageAtByWorkspace.get(ctx.workspaceId) ?? 0;
  if (Date.now() - lastAt < TEST_MESSAGE_COOLDOWN_MS) {
    return { error: "Tunggu beberapa saat sebelum mengirim pesan test lagi." };
  }

  const normalizedPhone = normalizeIndonesianPhone(phone);
  if (!normalizedPhone) {
    return { error: "Nomor telepon tidak valid. Gunakan format 08xx atau 62xx." };
  }

  const provider = getWhatsAppProvider();
  if (!provider) {
    return { error: "WhatsApp belum dikonfigurasi." };
  }

  lastTestMessageAtByWorkspace.set(ctx.workspaceId, Date.now());

  try {
    await provider.sendTextMessage({
      to: normalizedPhone,
      body: "Halo! Ini pesan test dari OrderFlow untuk memastikan integrasi WhatsApp kamu berjalan dengan baik.",
    });
    return { success: true };
  } catch (err) {
    const message =
      err instanceof WhatsAppSendError
        ? err.message
        : "Provider WhatsApp sedang tidak tersedia.";
    console.error("sendTestMessageAction failed", err);
    return { error: message };
  }
}
