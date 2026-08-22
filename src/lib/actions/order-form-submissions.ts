"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { processPendingNotificationEvents } from "@/lib/notifications/queue";

export type SubmitState = {
  error?: string;
};

const STATIC_ERROR_MAP: Record<string, string> = {
  ORDER_FORM_NOT_FOUND: "Form pesanan tidak ditemukan atau sudah tidak aktif.",
  PRODUCT_UNAVAILABLE: "Produk ini sedang tidak tersedia.",
  MISSING_NAME: "Nama wajib diisi.",
  MISSING_EMAIL: "Email wajib diisi.",
  INVALID_EMAIL: "Email tidak valid.",
  MISSING_PHONE: "Nomor telepon wajib diisi.",
  MISSING_ADDRESS: "Alamat wajib diisi.",
};

const DEFAULT_ERROR = "Terjadi kesalahan. Silakan periksa data kamu dan coba lagi.";

/**
 * Maps a raw error message coming back from the submit_order_form()
 * SECURITY DEFINER function (via RAISE EXCEPTION) to user-friendly Indonesian
 * copy. Field-specific errors (MISSING_FIELD:<name> / INVALID_FIELD_OPTION:<name>)
 * are resolved to the field's human label by looking up order_form_fields —
 * publicly readable for active forms via the same RLS policy used by the form page.
 */
async function mapSubmitError(
  supabase: Awaited<ReturnType<typeof createClient>>,
  slug: string,
  rawMessage: string,
): Promise<string> {
  const message = rawMessage.trim();

  if (STATIC_ERROR_MAP[message]) return STATIC_ERROR_MAP[message];

  const missingFieldMatch = message.match(/^MISSING_FIELD:(.+)$/);
  const invalidOptionMatch = message.match(/^INVALID_FIELD_OPTION:(.+)$/);
  const fieldName = missingFieldMatch?.[1] ?? invalidOptionMatch?.[1];

  if (fieldName) {
    const label = await resolveFieldLabel(supabase, slug, fieldName);
    if (missingFieldMatch) return `${label} wajib diisi.`;
    return `Pilihan untuk ${label} tidak valid.`;
  }

  return DEFAULT_ERROR;
}

async function resolveFieldLabel(
  supabase: Awaited<ReturnType<typeof createClient>>,
  slug: string,
  fieldName: string,
): Promise<string> {
  const { data: form } = await supabase
    .from("order_forms")
    .select("id")
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();

  if (!form) return fieldName;

  const { data: field } = await supabase
    .from("order_form_fields")
    .select("label")
    .eq("order_form_id", form.id)
    .eq("name", fieldName)
    .maybeSingle();

  return field?.label ?? fieldName;
}

export async function submitOrderFormAction(
  slug: string,
  fieldNames: string[],
  _prevState: SubmitState,
  formData: FormData,
): Promise<SubmitState> {
  const supabase = await createClient();

  const name = (formData.get("name") as string | null)?.trim() || undefined;
  const email = (formData.get("email") as string | null)?.trim() || undefined;
  const phone = (formData.get("phone") as string | null)?.trim() || undefined;
  const address = (formData.get("address") as string | null)?.trim() || undefined;

  const customFields: Record<string, string | string[]> = {};
  for (const fieldName of fieldNames) {
    const values = formData.getAll(`field_${fieldName}`).map((v) => String(v));
    if (values.length === 0) continue;
    customFields[fieldName] = values.length > 1 ? values : values[0];
  }

  const { data, error } = await supabase.rpc("submit_order_form", {
    p_slug: slug,
    p_name: name,
    p_email: email,
    p_phone: phone,
    p_address: address,
    p_custom_fields: customFields,
  });

  if (error) {
    console.error("submitOrderFormAction failed", error);
    const friendly = await mapSubmitError(supabase, slug, error.message);
    return { error: friendly };
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result?.reference) {
    return { error: DEFAULT_ERROR };
  }

  // Phase 9: best-effort WhatsApp notification for the order_created event
  // submit_order_form() just recorded. Never allowed to affect this action's
  // own success/failure — a lookup or send failure here is swallowed inside
  // processPendingNotificationEvents itself.
  const { data: form } = await supabase.from("order_forms").select("workspace_id").eq("slug", slug).maybeSingle();
  if (form?.workspace_id) {
    await processPendingNotificationEvents(form.workspace_id);
  }

  redirect(`/checkout/${encodeURIComponent(result.reference)}`);
}
