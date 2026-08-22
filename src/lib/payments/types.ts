/**
 * Provider-agnostic payment abstraction for Phase 5 checkout.
 *
 * OrderFlow never talks to a payment provider's HTTP API directly from
 * checkout/webhook code — it always goes through this interface, so a
 * second provider can be added later (src/lib/payments/providers/*) without
 * touching the checkout route, the "Bayar Sekarang" server action, or the
 * webhook route handler.
 *
 * IMPORTANT: nothing in this file, or in any concrete provider under
 * ./providers, may be imported from a Client Component. These modules read
 * server-only secrets (PAYMENT_SERVER_KEY) and must never end up in a
 * browser bundle.
 */

export type NormalizedPaymentStatus =
  | "pending"
  | "processing"
  | "paid"
  | "failed"
  | "expired"
  | "cancelled"
  | "refunded";

export interface CreatePaymentParams {
  /** Our internal `payments.id` — used as the provider-facing order/transaction id. */
  paymentId: string;
  /** `orders.public_reference` — safe to show to the customer/provider. */
  orderReference: string;
  /** Integer-safe amount in the smallest *display* unit OrderFlow uses (IDR has no decimals). */
  amount: number;
  currency: string;
  itemName: string;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
}

export interface CreatePaymentResult {
  providerPaymentId: string;
  providerReference: string | null;
  /** Hosted checkout page the customer should be redirected to, if the provider uses one. */
  checkoutUrl: string | null;
  expiresAt: string | null;
  rawStatus: string;
}

export interface ProviderPaymentStatus {
  providerPaymentId: string;
  normalizedStatus: NormalizedPaymentStatus;
  rawStatus: string;
  paidAt: string | null;
  amount: number | null;
  currency: string | null;
}

export interface WebhookVerifyInput {
  /** Exact raw request body bytes (as text) — required for signature verification. */
  rawBody: string;
  headers: Headers;
}

export interface NormalizedWebhookEvent {
  /** Provider-supplied unique event id, when the provider exposes one. Used for idempotency. */
  providerEventId: string | null;
  providerPaymentId: string;
  providerReference: string | null;
  eventType: string;
  normalizedStatus: NormalizedPaymentStatus;
  rawStatus: string;
  amount: number | null;
  currency: string | null;
  paidAt: string | null;
  /** Full parsed payload, stored as-is in payment_events for audit/debugging. */
  payload: Record<string, unknown>;
}

export interface PaymentProvider {
  readonly name: string;

  /** Server-side call that starts a payment attempt with the provider. */
  createPayment(params: CreatePaymentParams): Promise<CreatePaymentResult>;

  /** Server-side status poll, used as a fallback when webhooks are unavailable/delayed. */
  getPaymentStatus(providerPaymentId: string): Promise<ProviderPaymentStatus>;

  /**
   * Verifies the authenticity of an inbound webhook request and normalizes
   * it. Returns null when the signature is invalid — callers MUST reject
   * the request (do not process the event) when this happens.
   */
  verifyWebhook(input: WebhookVerifyInput): Promise<NormalizedWebhookEvent | null>;

  /** Not all providers support cancelling a pending transaction server-side. */
  cancelPayment?(providerPaymentId: string): Promise<boolean>;
}

export class PaymentProviderNotConfiguredError extends Error {
  constructor(message = "Payment provider belum dikonfigurasi.") {
    super(message);
    this.name = "PaymentProviderNotConfiguredError";
  }
}
