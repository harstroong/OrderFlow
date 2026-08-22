/**
 * Provider-agnostic WhatsApp abstraction for Phase 9 transactional
 * notifications. Mirrors src/lib/payments/types.ts on purpose: OrderFlow
 * never talks to a WhatsApp provider's HTTP API directly from queue/webhook
 * code, it always goes through this interface, so a second provider could be
 * added later (src/lib/whatsapp/providers/*) without touching the queue
 * processor or the webhook route handler.
 *
 * IMPORTANT: nothing in this file, or in any concrete provider under
 * ./providers, may be imported from a Client Component. These modules read
 * server-only secrets (WHATSAPP_ACCESS_TOKEN, WHATSAPP_APP_SECRET) and must
 * never end up in a browser bundle. There is deliberately no
 * NEXT_PUBLIC_WHATSAPP_* variable anywhere in this codebase.
 *
 * This interface intentionally does NOT fake capabilities the underlying
 * provider doesn't have. If a provider cannot report delivery status, it
 * simply omits getMessageStatus/verifyWebhook — callers must treat their
 * absence as "delivery status unknown", never as "delivered".
 */

export interface SendTextMessageParams {
  /** Normalized, provider-ready phone number (e.g. "6281234567890", no leading +). */
  to: string;
  body: string;
}

export interface SendTemplateMessageParams {
  to: string;
  templateName: string;
  /** BCP-47-ish language/locale code the template was approved in, e.g. "id". */
  languageCode: string;
  /** Ordered values substituted into the template body's {{1}}, {{2}}, ... placeholders. */
  bodyParams?: string[];
}

export type WhatsAppMessageAcceptance = "accepted" | "held_for_quality_assessment";

export interface SendMessageResult {
  /** The provider's own message id (e.g. Meta's "wamid...."). Never fabricated. */
  providerMessageId: string;
  acceptance: WhatsAppMessageAcceptance;
  /** Full raw provider response, stored as-is for debugging — never shown to sellers verbatim. */
  raw: Record<string, unknown>;
}

export type WhatsAppDeliveryStatus = "sent" | "delivered" | "read" | "failed";

export interface MessageStatusResult {
  providerMessageId: string;
  status: WhatsAppDeliveryStatus;
  errorMessage?: string | null;
  raw: Record<string, unknown>;
}

export interface WhatsAppWebhookVerifyInput {
  /** Exact raw request body bytes (as text) — required for HMAC signature verification. */
  rawBody: string;
  headers: Headers;
}

/** One normalized status-change event extracted from a provider webhook payload. */
export interface WhatsAppWebhookEvent {
  providerMessageId: string;
  status: WhatsAppDeliveryStatus;
  timestamp: string;
  errorMessage?: string | null;
  raw: Record<string, unknown>;
}

export interface WhatsAppProvider {
  readonly name: string;

  /**
   * Free-form text send. Per the WhatsApp Cloud API's 24-hour customer
   * service window rule, this only succeeds if the customer messaged this
   * business number within the last 24 hours. OrderFlow's transactional
   * notifications are business-initiated, so in practice
   * sendTemplateMessage should be preferred whenever a template is
   * configured for the event — see src/lib/notifications/queue.ts.
   */
  sendTextMessage(params: SendTextMessageParams): Promise<SendMessageResult>;

  /** Approved-template send — required for first-contact / outside-24h-window business-initiated messages. */
  sendTemplateMessage(params: SendTemplateMessageParams): Promise<SendMessageResult>;

  /** Lightweight server-side check that credentials are present and syntactically usable — never sends a message. */
  verifyConfiguration(): Promise<boolean>;

  /** Not all providers expose a polling status endpoint (Meta's Cloud API relies on webhooks instead). */
  getMessageStatus?(providerMessageId: string): Promise<MessageStatusResult>;

  /**
   * Verifies the authenticity of an inbound delivery-status webhook request
   * and normalizes it to zero or more status-change events. Returns null
   * when the signature is invalid — callers MUST reject the request (do not
   * process the event) when this happens. Optional because not every
   * provider a future WHATSAPP_PROVIDER value might select is guaranteed to
   * support delivery webhooks.
   */
  verifyWebhook?(input: WhatsAppWebhookVerifyInput): WhatsAppWebhookEvent[] | null;
}

export class WhatsAppProviderNotConfiguredError extends Error {
  constructor(message = "WhatsApp belum dikonfigurasi.") {
    super(message);
    this.name = "WhatsAppProviderNotConfiguredError";
  }
}

/**
 * Thrown by provider implementations so the queue processor
 * (src/lib/notifications/queue.ts) can decide whether a failed send is worth
 * retrying. `retryable` must only be true for transient failures (timeout,
 * 5xx, rate limit) — never for permanent ones (invalid phone, invalid
 * credentials, template not found/not approved).
 */
export class WhatsAppSendError extends Error {
  readonly retryable: boolean;
  readonly rawStatusCode?: number;

  constructor(message: string, retryable: boolean, rawStatusCode?: number) {
    super(message);
    this.name = "WhatsAppSendError";
    this.retryable = retryable;
    this.rawStatusCode = rawStatusCode;
  }
}
