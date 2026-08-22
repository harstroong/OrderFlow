import { NextResponse } from "next/server";
import { getWhatsAppProvider } from "@/lib/whatsapp/provider";
import { getWhatsAppEnvConfig } from "@/lib/whatsapp/config";
import { createServiceClient } from "@/lib/supabase/service";
import type { WhatsAppDeliveryStatus } from "@/lib/whatsapp/types";
import type { Database } from "@/types/database";

type NotificationMessageUpdate = Database["public"]["Tables"]["notification_messages"]["Update"];

/**
 * Inbound WhatsApp provider webhook — delivery status callbacks only.
 * OrderFlow never runs a two-way chat/inbox feature, so inbound customer
 * messages are never processed here even if a provider sends them; only
 * `statuses` events (sent/delivered/read/failed) are consumed.
 *
 * Two request shapes, per the WhatsApp Cloud API (developers.facebook.com/
 * docs/graph-api/webhooks/getting-started):
 *   - GET:  Meta's one-time subscription handshake. Verifies
 *           `hub.verify_token` against WHATSAPP_WEBHOOK_VERIFY_TOKEN and
 *           echoes back `hub.challenge` as plain text on success.
 *   - POST: the actual delivery-status payload. provider.verifyWebhook()
 *           checks the `X-Hub-Signature-256` HMAC server-side (WHATSAPP_APP_SECRET,
 *           never sent to the browser) and returns null on any mismatch —
 *           such requests are rejected outright, never processed.
 *
 * Uses the service-role client: this is an unauthenticated provider
 * callback, not a workspace-member session, and only ever touches
 * notification_messages rows already created by the queue processor,
 * matched by the provider's own message id (provider_message_id).
 *
 * A missing/unmatched provider_message_id is not an error — it just means
 * this event doesn't correspond to a message OrderFlow sent (or the row
 * hasn't been read back after insert yet); the response stays 200 either
 * way so the provider doesn't endlessly retry.
 */

// WhatsAppDeliveryStatus has no 'read' counterpart in notification_messages.status
// (queued/sending/sent/delivered/failed/cancelled) — a message that was read
// was necessarily delivered, so 'read' is recorded as 'delivered' here. This
// is a deliberate, documented simplification: it never overwrites 'failed'
// (see WHATSAPP_STATUS_RANK below).
function mapDeliveryStatus(status: WhatsAppDeliveryStatus): "sent" | "delivered" | "failed" {
  if (status === "read") return "delivered";
  return status;
}

// Guards against out-of-order webhook delivery downgrading a message's
// status (e.g. a late "sent" event arriving after "delivered" already did).
const STATUS_RANK: Record<string, number> = {
  queued: 0,
  sending: 0,
  sent: 1,
  delivered: 2,
  failed: 3,
  cancelled: 3,
};

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: providerParam } = await params;
  const config = getWhatsAppEnvConfig();

  if (!config || config.provider !== providerParam || !config.webhookVerifyToken) {
    return NextResponse.json({ error: "not_configured" }, { status: 404 });
  }

  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === config.webhookVerifyToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "verification_failed" }, { status: 403 });
}

export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: providerParam } = await params;

  const provider = getWhatsAppProvider();
  if (!provider || provider.name !== providerParam || !provider.verifyWebhook) {
    return NextResponse.json({ error: "not_configured" }, { status: 404 });
  }

  const rawBody = await request.text();

  let events;
  try {
    events = provider.verifyWebhook({ rawBody, headers: request.headers });
  } catch (err) {
    console.error("whatsapp webhook: provider.verifyWebhook threw", err);
    return NextResponse.json({ error: "verification_failed" }, { status: 400 });
  }

  if (events === null) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  if (events.length === 0) {
    return NextResponse.json({ status: "ok", processed: 0 });
  }

  const supabase = createServiceClient();
  if (!supabase) {
    // Infra not configured — still 200 so the provider doesn't retry
    // forever for something that will never succeed without deploy config.
    console.error("whatsapp webhook: service client unavailable");
    return NextResponse.json({ status: "ok", processed: 0 });
  }

  let processed = 0;

  for (const event of events) {
    const { data: message } = await supabase
      .from("notification_messages")
      .select("id, status")
      .eq("provider", provider.name)
      .eq("provider_message_id", event.providerMessageId)
      .maybeSingle();

    if (!message) continue;

    const nextStatus = mapDeliveryStatus(event.status);
    if ((STATUS_RANK[nextStatus] ?? 0) < (STATUS_RANK[message.status] ?? 0)) {
      // Out-of-order/stale event — never downgrade a message's status.
      continue;
    }

    const nowIso = new Date().toISOString();
    const update: NotificationMessageUpdate = { status: nextStatus };
    if (nextStatus === "delivered") update.delivered_at = nowIso;
    if (nextStatus === "failed") {
      update.failed_at = nowIso;
      update.error_message = event.errorMessage ?? "Pengiriman gagal (dilaporkan oleh provider).";
    }

    await supabase.from("notification_messages").update(update).eq("id", message.id);
    processed += 1;
  }

  return NextResponse.json({ status: "ok", processed });
}
