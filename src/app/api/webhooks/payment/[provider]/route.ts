import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPaymentProvider } from "@/lib/payments/provider";
import { getInternalRpcSecret } from "@/lib/payments/config";
import { processPendingNotificationEventsForProviderPayment } from "@/lib/notifications/queue";

/**
 * Inbound payment provider webhook. This is the ONLY HTTP entry point in the
 * app that can move a payment to "paid" — and even here that happens purely
 * inside process_payment_webhook_event() (Postgres), never in this route.
 *
 * Order of operations matters for security:
 *   1. Read the raw body as text (not parsed JSON) — required for signature
 *      verification, which is byte-exact for the active provider's hash
 *      formula (Duitku: MD5 over a form-urlencoded body; Midtrans: SHA-512
 *      over JSON — provider.verifyWebhook() knows which one applies).
 *   2. provider.verifyWebhook() checks the signature server-side using a
 *      secret that is only ever read from env vars on the server (Duitku:
 *      DUITKU_API_KEY; Midtrans: PAYMENT_SERVER_KEY — never sent to the
 *      browser). Returns null on any mismatch/parse failure — such requests
 *      are rejected outright, never forwarded to the database.
 *   3. Only a verified event reaches process_payment_webhook_event(), and
 *      only with PAYMENT_INTERNAL_RPC_SECRET attached — the same gate that
 *      protects checkout_attach_provider_result. Idempotency (duplicate
 *      provider events) and amount/currency cross-checks are enforced
 *      inside that one Postgres transaction, not here.
 *
 * Always responds 200 for "processed, but nothing to do" cases (duplicate,
 * payment not found, amount mismatch) so the provider does not endlessly
 * retry a request that isn't going to change on retry. Only signature
 * failures and hard server errors return non-2xx.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider: providerParam } = await params;

  const provider = getPaymentProvider();
  if (!provider || provider.name !== providerParam) {
    return NextResponse.json({ error: "not_configured" }, { status: 404 });
  }

  const secret = getInternalRpcSecret();
  if (!secret) {
    console.error("payment webhook: PAYMENT_INTERNAL_RPC_SECRET is not configured");
    return NextResponse.json({ error: "server_misconfigured" }, { status: 500 });
  }

  const rawBody = await request.text();

  let event;
  try {
    event = await provider.verifyWebhook({ rawBody, headers: request.headers });
  } catch (err) {
    console.error("provider.verifyWebhook threw", err);
    return NextResponse.json({ error: "verification_failed" }, { status: 400 });
  }

  if (!event) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  const supabase = await createClient();

  // providerEventId/providerReference are legitimately nullable at the DB
  // level (process_payment_webhook_event only branches on IS NOT NULL), and
  // payload is stored as opaque jsonb — Supabase's generated Args type just
  // doesn't infer either from the SQL body. Casts are safe; see migration
  // 0005 section 9.
  const { data, error } = await supabase.rpc("process_payment_webhook_event", {
    p_secret: secret,
    p_provider: provider.name,
    p_provider_event_id: event.providerEventId as string,
    p_provider_payment_id: event.providerPaymentId,
    p_provider_reference: event.providerReference as string,
    p_event_type: event.eventType,
    p_normalized_status: event.normalizedStatus,
    p_raw_status: event.rawStatus,
    p_amount: event.amount ?? 0,
    p_currency: event.currency ?? "IDR",
    p_payload: event.payload as unknown as import("@/types/database").Json,
  });

  if (error) {
    console.error("process_payment_webhook_event failed", error);
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }

  // Phase 9: best-effort WhatsApp notification(s) for whatever
  // payment_paid/payment_failed/payment_expired/digital_product_ready events
  // process_payment_webhook_event() just recorded. Never allowed to affect
  // this route's response — the provider must always get its 200 back for a
  // processed event regardless of WhatsApp's availability.
  await processPendingNotificationEventsForProviderPayment({
    provider: provider.name,
    providerPaymentId: event.providerPaymentId,
    providerReference: event.providerReference ?? null,
  });

  return NextResponse.json({ status: "ok", result: data });
}
