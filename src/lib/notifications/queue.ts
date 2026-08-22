/**
 * Phase 9 notification queue processor.
 *
 * Lightweight, DB-backed queue — no Redis/BullMQ, no real background worker.
 * "Processing" means: read pending rows from notification_events, decide
 * whether to act on them, and best-effort send. This module is invoked
 * inline, right after each business-event entry point (order form
 * submission action, checkout payment-creation action, payment webhook
 * route) commits its own SECURITY DEFINER RPC call — never before it, never
 * as a substitute for it. See src/lib/notifications/queue.ts callers.
 *
 * Section 50 (payment integration safety) is the hard constraint here:
 * nothing in this file may ever throw back into a caller. Every public
 * function swallows its own errors and logs them — a WhatsApp outage, a
 * missing/invalid phone number, or a provider misconfiguration must never
 * fail an order creation, a payment webhook response, or a fulfillment.
 *
 * Split of responsibility (documented identically in migration
 * 0011_phase9_notifications.sql): SQL decided WHEN a notification_event
 * exists at all (gated by the workspace whatsapp_enabled master switch).
 * This module decides WHETHER/HOW to act on a 'pending' event: the specific
 * per-event toggle, phone validity, template rendering, and the actual
 * WhatsApp send. A skipped event is always marked status='skipped' with a
 * reason — never silently dropped.
 *
 * payment_pending design decision (mirrors the migration's comment): there
 * is no dedicated payment_pending_enabled column, so payment_pending is
 * gated by order_created_enabled — it's the natural continuation of the
 * order-creation flow, not a separate payment-outcome notification.
 *
 * Uses the service-role client (src/lib/supabase/service.ts) because two of
 * the three entry points that create notification_events run for anonymous
 * customers (public order form, payment webhook) with no workspace-member
 * session to read notification_settings / write notification_messages
 * under RLS. The service role never bypasses any business-state check here
 * — it only reads/writes the Phase 9 notification tables and orders/
 * customers columns already scoped to the specific event just created by a
 * SECURITY DEFINER RPC in the same request.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { createServiceClient } from "@/lib/supabase/service";
import { getWhatsAppProvider } from "@/lib/whatsapp/provider";
import { getWhatsAppEnvConfig } from "@/lib/whatsapp/config";
import { WhatsAppSendError } from "@/lib/whatsapp/types";
import { normalizeIndonesianPhone } from "@/lib/notifications/phone";
import {
  renderOrderCreated,
  renderPaymentPending,
  renderPaymentPaid,
  renderPaymentFailed,
  renderPaymentExpired,
  renderDigitalProductReady,
  type RenderedMessage,
} from "@/lib/notifications/templates";

type NotificationEventRow = Database["public"]["Tables"]["notification_events"]["Row"];
type ServiceClient = SupabaseClient<Database>;

// Exported so UI code (the "Kirim Ulang" button on /notifications/[id]) can
// decide whether to even offer a retry, without duplicating this number.
export const MAX_SEND_ATTEMPTS = 3;

function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
}

function checkoutUrlFor(publicReference: string): string {
  return `${getSiteUrl()}/checkout/${encodeURIComponent(publicReference)}`;
}

function downloadUrlFor(publicReference: string, customerAccessToken: string): string {
  return `${getSiteUrl()}/download/${encodeURIComponent(publicReference)}?token=${customerAccessToken}`;
}

/** Which notification_settings boolean column gates this event_type. */
function settingsColumnFor(eventType: string): keyof Database["public"]["Tables"]["notification_settings"]["Row"] | null {
  switch (eventType) {
    case "order_created":
    case "payment_pending":
      return "order_created_enabled";
    case "payment_paid":
      return "payment_paid_enabled";
    case "payment_failed":
      return "payment_failed_enabled";
    case "payment_expired":
      return "payment_expired_enabled";
    case "digital_product_ready":
      return "digital_product_ready_enabled";
    default:
      return null;
  }
}

/** Which WhatsAppTemplateConfig field holds the approved template name for this event_type. */
function templateNameFor(
  eventType: string,
  templates: NonNullable<ReturnType<typeof getWhatsAppEnvConfig>>["templates"],
): string | null {
  switch (eventType) {
    case "order_created":
      return templates.orderCreated;
    case "payment_pending":
      return templates.paymentPending;
    case "payment_paid":
      return templates.paymentPaid;
    case "payment_failed":
      return templates.paymentFailed;
    case "payment_expired":
      return templates.paymentExpired;
    case "digital_product_ready":
      return templates.digitalProductReady;
    default:
      return null;
  }
}

async function markEventSkipped(supabase: ServiceClient, eventId: string, reason: string) {
  await supabase
    .from("notification_events")
    .update({ status: "skipped", error_message: reason, processed_at: new Date().toISOString() })
    .eq("id", eventId);
}

async function markEventFailed(supabase: ServiceClient, eventId: string, reason: string) {
  await supabase
    .from("notification_events")
    .update({ status: "failed", error_message: reason, processed_at: new Date().toISOString() })
    .eq("id", eventId);
}

async function markEventProcessed(supabase: ServiceClient, eventId: string) {
  await supabase
    .from("notification_events")
    .update({ status: "processed", error_message: null, processed_at: new Date().toISOString() })
    .eq("id", eventId);
}

interface MessageContext {
  rendered: RenderedMessage;
  templateName: string | null;
  languageCode: string;
}

/**
 * Loads everything needed to render this event's message and resolve the
 * recipient. Returns null (and marks the event skipped/failed itself) when
 * the event cannot or should not produce a message.
 */
async function buildMessageContext(
  supabase: ServiceClient,
  event: NotificationEventRow,
  templates: NonNullable<ReturnType<typeof getWhatsAppEnvConfig>>["templates"],
): Promise<MessageContext | null> {
  if (!event.order_id) {
    await markEventSkipped(supabase, event.id, "Event tidak memiliki order terkait.");
    return null;
  }

  const { data: order } = await supabase
    .from("orders")
    .select("public_reference, total, currency, customer_access_token")
    .eq("id", event.order_id)
    .maybeSingle();

  if (!order) {
    await markEventSkipped(supabase, event.id, "Order terkait tidak ditemukan.");
    return null;
  }

  let customerName = "Pelanggan";
  if (event.customer_id) {
    const { data: customer } = await supabase
      .from("customers")
      .select("name, email")
      .eq("id", event.customer_id)
      .maybeSingle();
    if (customer) {
      customerName = (customer.name && customer.name.trim()) || customer.email || "Pelanggan";
    }
  }

  const checkoutUrl = checkoutUrlFor(order.public_reference);
  const templateName = templateNameFor(event.event_type, templates);

  let rendered: RenderedMessage;

  switch (event.event_type) {
    case "order_created":
      rendered = renderOrderCreated({
        customerName,
        orderReference: order.public_reference,
        orderTotal: order.total,
        checkoutUrl,
      });
      break;
    case "payment_pending":
      rendered = renderPaymentPending({
        customerName,
        orderReference: order.public_reference,
        orderTotal: order.total,
        checkoutUrl,
      });
      break;
    case "payment_paid":
      rendered = renderPaymentPaid({
        customerName,
        orderReference: order.public_reference,
        orderTotal: order.total,
      });
      break;
    case "payment_failed":
      rendered = renderPaymentFailed({
        customerName,
        orderReference: order.public_reference,
        orderTotal: order.total,
        checkoutUrl,
      });
      break;
    case "payment_expired":
      rendered = renderPaymentExpired({
        customerName,
        orderReference: order.public_reference,
        orderTotal: order.total,
        checkoutUrl,
      });
      break;
    case "digital_product_ready": {
      // entity_id is the order_fulfillments.id for this event type.
      const { data: fulfillment } = await supabase
        .from("order_fulfillments")
        .select("order_item_id")
        .eq("id", event.entity_id)
        .maybeSingle();

      if (!fulfillment) {
        await markEventSkipped(supabase, event.id, "Fulfillment terkait tidak ditemukan.");
        return null;
      }

      const { data: orderItem } = await supabase
        .from("order_items")
        .select("product_name")
        .eq("id", fulfillment.order_item_id)
        .maybeSingle();

      const productName = orderItem?.product_name ?? "Produk digital";
      const downloadUrl = downloadUrlFor(order.public_reference, order.customer_access_token);

      rendered = renderDigitalProductReady({
        customerName,
        orderReference: order.public_reference,
        productName,
        downloadUrl,
      });
      break;
    }
    default:
      await markEventSkipped(supabase, event.id, `Tipe event tidak dikenal: ${event.event_type}`);
      return null;
  }

  return { rendered, templateName, languageCode: templates.languageCode };
}

/**
 * Processes exactly one pending notification_event: checks the per-event
 * toggle, resolves+validates the recipient phone, renders the message,
 * finds-or-creates its notification_messages row, and attempts a send.
 * Never throws — all failure paths are recorded on the row(s) instead.
 */
export async function processNotificationEvent(
  supabase: ServiceClient,
  event: NotificationEventRow,
): Promise<void> {
  try {
    if (event.status !== "pending") return;

    const settingsColumn = settingsColumnFor(event.event_type);
    if (!settingsColumn) {
      await markEventSkipped(supabase, event.id, `Tipe event tidak dikenal: ${event.event_type}`);
      return;
    }

    const { data: settings } = await supabase
      .from("notification_settings")
      .select(settingsColumn)
      .eq("workspace_id", event.workspace_id)
      .maybeSingle();

    const isEnabled = settings ? Boolean((settings as Record<string, unknown>)[settingsColumn]) : false;
    if (!isEnabled) {
      await markEventSkipped(supabase, event.id, "Tipe notifikasi ini dinonaktifkan di Pengaturan > Notifikasi.");
      return;
    }

    const provider = getWhatsAppProvider();
    const config = getWhatsAppEnvConfig();
    if (!provider || !config) {
      await markEventSkipped(supabase, event.id, "WhatsApp belum dikonfigurasi.");
      return;
    }

    if (!event.customer_id) {
      await markEventFailed(supabase, event.id, "Pelanggan tidak diketahui untuk event ini.");
      return;
    }

    const { data: customer } = await supabase
      .from("customers")
      .select("phone")
      .eq("id", event.customer_id)
      .maybeSingle();

    const normalizedPhone = normalizeIndonesianPhone(customer?.phone ?? null);
    if (!normalizedPhone) {
      await markEventFailed(supabase, event.id, "Nomor telepon pelanggan tidak valid atau belum diisi.");
      return;
    }

    const context = await buildMessageContext(supabase, event, config.templates);
    if (!context) return; // buildMessageContext already marked the event.

    const { rendered, templateName, languageCode } = context;

    // Find (or create) this event's single notification_messages row —
    // retries reuse the same row rather than creating a new send attempt row.
    const { data: existing } = await supabase
      .from("notification_messages")
      .select("*")
      .eq("notification_event_id", event.id)
      .maybeSingle();

    let messageId: string;
    let attemptCount: number;

    if (existing) {
      if (["sent", "delivered", "cancelled"].includes(existing.status)) {
        await markEventProcessed(supabase, event.id);
        return;
      }
      if (existing.status === "failed") {
        await markEventFailed(supabase, event.id, existing.error_message ?? "Pengiriman gagal.");
        return;
      }
      messageId = existing.id;
      attemptCount = existing.attempt_count;
    } else {
      const { data: created, error } = await supabase
        .from("notification_messages")
        .insert({
          workspace_id: event.workspace_id,
          notification_event_id: event.id,
          customer_id: event.customer_id,
          order_id: event.order_id,
          channel: "whatsapp",
          provider: provider.name,
          recipient: normalizedPhone,
          message_type: templateName ? "template" : "text",
          template_name: templateName,
          message_body: rendered.text,
          status: "queued",
        })
        .select("id, attempt_count")
        .single();

      if (error || !created) {
        // Could not even record the attempt — leave the event pending so a
        // later sweep can retry; never throw into the caller.
        return;
      }
      messageId = created.id;
      attemptCount = created.attempt_count;
    }

    const nowIso = new Date().toISOString();

    try {
      const result = templateName
        ? await provider.sendTemplateMessage({
            to: normalizedPhone,
            templateName,
            languageCode,
            bodyParams: rendered.bodyParams,
          })
        : await provider.sendTextMessage({ to: normalizedPhone, body: rendered.text });

      await supabase
        .from("notification_messages")
        .update({
          status: "sent",
          provider_message_id: result.providerMessageId,
          attempt_count: attemptCount + 1,
          last_attempt_at: nowIso,
          error_message: null,
        })
        .eq("id", messageId);

      await markEventProcessed(supabase, event.id);
    } catch (err) {
      const nextAttemptCount = attemptCount + 1;
      const retryable = err instanceof WhatsAppSendError ? err.retryable : false;
      const message = err instanceof Error ? err.message : "Gagal mengirim pesan.";

      if (retryable && nextAttemptCount < MAX_SEND_ATTEMPTS) {
        // Leave status='queued' and the event 'pending' — an opportunistic
        // later call to processPendingNotificationEvents will retry it.
        await supabase
          .from("notification_messages")
          .update({ attempt_count: nextAttemptCount, last_attempt_at: nowIso, error_message: message })
          .eq("id", messageId);
        return;
      }

      await supabase
        .from("notification_messages")
        .update({
          status: "failed",
          attempt_count: nextAttemptCount,
          last_attempt_at: nowIso,
          failed_at: nowIso,
          error_message: message,
        })
        .eq("id", messageId);

      await markEventFailed(supabase, event.id, message);
    }
  } catch (err) {
    // Absolute last-resort guard: this function must never throw, per
    // spec section 50. Log for observability and move on.
    console.error("[notifications/queue] unexpected error processing event", event.id, err);
  }
}

async function processPendingWithClient(supabase: ServiceClient, workspaceId: string, limit: number): Promise<void> {
  const { data: events } = await supabase
    .from("notification_events")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(limit);

  if (!events?.length) return;

  for (const event of events) {
    await processNotificationEvent(supabase, event);
  }
}

/**
 * Best-effort entry point for callers that already know the workspace_id
 * (only the order-form submission action does — order_forms is publicly
 * readable by slug for active forms). Fetches up to `limit` pending events
 * and processes them inline. Always resolves, never rejects — callers can
 * fire-and-await this immediately after their own business RPC succeeds
 * without any risk to their own flow.
 */
export async function processPendingNotificationEvents(workspaceId: string, limit = 10): Promise<void> {
  try {
    const supabase = createServiceClient();
    if (!supabase) return; // Infra not configured — fail safe, no throw.
    await processPendingWithClient(supabase, workspaceId, limit);
  } catch (err) {
    console.error("[notifications/queue] processPendingNotificationEvents failed", err);
  }
}

/**
 * Same as processPendingNotificationEvents, but for callers that only have
 * a payments.id (the checkout "Bayar Sekarang" action, after
 * checkout_attach_provider_result succeeds). orders/payments are
 * member-only under RLS and checkout_get_order()'s public-safe projection
 * deliberately omits workspace_id, so the workspace is resolved here via
 * the service-role client instead — a read-only lookup on a payment row
 * that a SECURITY DEFINER RPC already validated and wrote to moments
 * earlier in the same request.
 */
export async function processPendingNotificationEventsForPaymentId(paymentId: string, limit = 10): Promise<void> {
  try {
    const supabase = createServiceClient();
    if (!supabase) return;

    const { data: payment } = await supabase.from("payments").select("workspace_id").eq("id", paymentId).maybeSingle();
    if (!payment?.workspace_id) return;

    await processPendingWithClient(supabase, payment.workspace_id, limit);
  } catch (err) {
    console.error("[notifications/queue] processPendingNotificationEventsForPaymentId failed", err);
  }
}

/**
 * Same idea, for the payment webhook route: after process_payment_webhook_event()
 * succeeds, the route only has the provider's own identifiers (provider +
 * provider_payment_id / provider_reference), not a payments.id or
 * workspace_id — its jsonb response deliberately doesn't carry either.
 * Mirrors the exact lookup process_payment_webhook_event() itself performs
 * (provider_payment_id first, provider_reference as fallback) to find the
 * same payment row and read its workspace_id.
 */
export async function processPendingNotificationEventsForProviderPayment(
  params: { provider: string; providerPaymentId: string | null; providerReference: string | null },
  limit = 10,
): Promise<void> {
  try {
    const supabase = createServiceClient();
    if (!supabase) return;

    let workspaceId: string | null = null;

    if (params.providerPaymentId) {
      const { data } = await supabase
        .from("payments")
        .select("workspace_id")
        .eq("provider", params.provider)
        .eq("provider_payment_id", params.providerPaymentId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      workspaceId = data?.workspace_id ?? null;
    }

    if (!workspaceId && params.providerReference) {
      const { data } = await supabase
        .from("payments")
        .select("workspace_id")
        .eq("provider", params.provider)
        .eq("provider_reference", params.providerReference)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      workspaceId = data?.workspace_id ?? null;
    }

    if (!workspaceId) return;

    await processPendingWithClient(supabase, workspaceId, limit);
  } catch (err) {
    console.error("[notifications/queue] processPendingNotificationEventsForProviderPayment failed", err);
  }
}

/**
 * Re-attempts previously-failed-but-retryable sends across a workspace.
 * There is no real background scheduler in this project (documented as a
 * known limitation in docs/phase9-report.md) — this is invoked opportunistically:
 * from the same entry points as processPendingNotificationEvents (covers
 * events stuck in 'pending' after a transient failure left attempt_count <
 * MAX_SEND_ATTEMPTS) and optionally from a seller-triggered "Kirim ulang"
 * action on the /notifications UI for a single message.
 */
export async function retryNotificationMessage(messageId: string): Promise<void> {
  try {
    const supabase = createServiceClient();
    if (!supabase) return;

    const { data: message } = await supabase
      .from("notification_messages")
      .select("*, notification_events!inner(*)")
      .eq("id", messageId)
      .maybeSingle();

    if (!message) return;
    if (!["queued", "failed"].includes(message.status)) return;
    if (message.attempt_count >= MAX_SEND_ATTEMPTS) return;

    // Reset the parent event back to pending so processNotificationEvent
    // re-evaluates it (toggle/config may have changed since the last try).
    await supabase.from("notification_events").update({ status: "pending" }).eq("id", message.notification_event_id);
    // A manual retry also un-fails a message row stuck at 'failed' so the
    // reuse path in processNotificationEvent picks it back up.
    if (message.status === "failed") {
      await supabase.from("notification_messages").update({ status: "queued" }).eq("id", message.id);
    }

    const { data: event } = await supabase
      .from("notification_events")
      .select("*")
      .eq("id", message.notification_event_id)
      .maybeSingle();

    if (event) {
      await processNotificationEvent(supabase, event);
    }
  } catch (err) {
    console.error("[notifications/queue] retryNotificationMessage failed", err);
  }
}
