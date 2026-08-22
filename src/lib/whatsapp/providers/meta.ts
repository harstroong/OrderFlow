/**
 * WhatsApp Cloud API (Meta) provider.
 *
 * Sourced directly from official Meta documentation
 * (developers.facebook.com/docs/whatsapp/cloud-api), not tutorials:
 *   - Send endpoint:  POST https://graph.facebook.com/{API_VERSION}/{PHONE_NUMBER_ID}/messages
 *   - Auth:           Authorization: Bearer {ACCESS_TOKEN}
 *   - Text body:      { messaging_product: "whatsapp", recipient_type: "individual",
 *                        to, type: "text", text: { preview_url: false, body } }
 *   - Template body:  { messaging_product: "whatsapp", recipient_type: "individual",
 *                        to, type: "template",
 *                        template: { name, language: { code }, components: [...] } }
 *   - Success shape:  { messaging_product, contacts: [{ input, wa_id }],
 *                        messages: [{ id, message_status? }] }
 *   - Webhook signature: header `X-Hub-Signature-256: sha256=<hex>`, HMAC-SHA256
 *     over the raw request body, keyed by the Meta App Secret (standard
 *     across Meta's Graph API webhook platform — see
 *     developers.facebook.com/docs/graph-api/securing-requests).
 *
 * 24-hour customer service window: a business-initiated message to a
 * customer who has not messaged this number in the last 24h is REJECTED
 * unless it uses an approved template (type: "template"). OrderFlow's
 * transactional notifications are typically first contact, so
 * sendTextMessage is expected to fail outside that window with no template
 * configured — this is surfaced honestly as a WhatsAppSendError, never
 * silently swallowed or faked as delivered.
 */

import crypto from "node:crypto";
import type { MetaWhatsAppEnvConfig } from "@/lib/whatsapp/config";
import {
  WhatsAppSendError,
  type MessageStatusResult,
  type SendMessageResult,
  type SendTemplateMessageParams,
  type SendTextMessageParams,
  type WhatsAppProvider,
  type WhatsAppWebhookEvent,
  type WhatsAppWebhookVerifyInput,
} from "@/lib/whatsapp/types";

interface MetaSendSuccessResponse {
  messaging_product: string;
  contacts?: Array<{ input: string; wa_id: string }>;
  messages?: Array<{ id: string; message_status?: string }>;
}

interface MetaErrorResponse {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    fbtrace_id?: string;
  };
}

// HTTP statuses/error codes that represent a transient provider-side
// problem (worth retrying) rather than a permanent request problem.
const TRANSIENT_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

export class MetaWhatsAppProvider implements WhatsAppProvider {
  readonly name = "meta";
  private readonly config: MetaWhatsAppEnvConfig;
  private readonly baseUrl: string;

  constructor(config: MetaWhatsAppEnvConfig) {
    this.config = config;
    this.baseUrl = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;
  }

  async sendTextMessage({ to, body }: SendTextMessageParams): Promise<SendMessageResult> {
    return this.send({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: { preview_url: false, body },
    });
  }

  async sendTemplateMessage({
    to,
    templateName,
    languageCode,
    bodyParams,
  }: SendTemplateMessageParams): Promise<SendMessageResult> {
    const components = bodyParams?.length
      ? [
          {
            type: "body",
            parameters: bodyParams.map((text) => ({ type: "text", text })),
          },
        ]
      : undefined;

    return this.send({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "template",
      template: {
        name: templateName,
        language: { code: languageCode },
        ...(components ? { components } : {}),
      },
    });
  }

  async verifyConfiguration(): Promise<boolean> {
    // A lightweight, side-effect-free check: the phone-number-id lookup
    // endpoint requires the same bearer token as sending, so a 200 here
    // means the credentials are at least valid and active. Never sends a
    // message just to "test" configuration.
    try {
      const res = await fetch(
        `https://graph.facebook.com/${this.config.apiVersion}/${this.config.phoneNumberId}?fields=id`,
        { headers: { Authorization: `Bearer ${this.config.accessToken}` } },
      );
      return res.ok;
    } catch {
      return false;
    }
  }

  async getMessageStatus(providerMessageId: string): Promise<MessageStatusResult> {
    // Meta's Cloud API does not expose a per-message polling endpoint —
    // delivery status is only ever available via the webhook
    // (verifyWebhook below). Callers must not treat the absence of a
    // webhook event as "delivered"; status stays "sent" (accepted by
    // Meta) until/unless a webhook event arrives.
    throw new WhatsAppSendError(
      `Meta WhatsApp Cloud API does not support status polling for message ${providerMessageId}; delivery status is only available via webhook.`,
      false,
    );
  }

  verifyWebhook({ rawBody, headers }: WhatsAppWebhookVerifyInput): WhatsAppWebhookEvent[] | null {
    if (!this.config.appSecret) return null;

    const signatureHeader = headers.get("x-hub-signature-256");
    if (!signatureHeader?.startsWith("sha256=")) return null;

    const expected = crypto
      .createHmac("sha256", this.config.appSecret)
      .update(rawBody, "utf8")
      .digest("hex");
    const provided = signatureHeader.slice("sha256=".length);

    const expectedBuf = Buffer.from(expected, "hex");
    const providedBuf = Buffer.from(provided, "hex");
    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      return null;
    }

    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return null;
    }

    return extractStatusEvents(payload);
  }

  private async send(body: Record<string, unknown>): Promise<SendMessageResult> {
    let res: Response;
    try {
      res = await fetch(this.baseUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
    } catch (err) {
      // Network-level failure (timeout, DNS, connection reset) — transient.
      throw new WhatsAppSendError(
        `Gagal menghubungi WhatsApp Cloud API: ${err instanceof Error ? err.message : "unknown error"}`,
        true,
      );
    }

    const json = (await res.json().catch(() => ({}))) as MetaSendSuccessResponse & MetaErrorResponse;

    if (!res.ok) {
      const message = json.error?.message || `WhatsApp API request failed with status ${res.status}`;
      throw new WhatsAppSendError(message, TRANSIENT_HTTP_STATUSES.has(res.status), res.status);
    }

    const messageId = json.messages?.[0]?.id;
    if (!messageId) {
      throw new WhatsAppSendError("WhatsApp API returned success without a message id.", false);
    }

    const acceptance = json.messages?.[0]?.message_status === "held_for_quality_assessment"
      ? "held_for_quality_assessment"
      : "accepted";

    return { providerMessageId: messageId, acceptance, raw: json as unknown as Record<string, unknown> };
  }
}

/**
 * Meta's webhook envelope (official, verbatim shape):
 * { object, entry: [{ id, changes: [{ value: { messaging_product, metadata,
 *   statuses?: [{ id, status, timestamp, errors? }] }, field: "messages" }] }] }
 * Only `statuses` entries are relevant to Phase 9 (delivery tracking) —
 * inbound customer messages are ignored entirely, since OrderFlow never
 * runs a two-way chat / inbox feature.
 */
function extractStatusEvents(payload: unknown): WhatsAppWebhookEvent[] {
  const events: WhatsAppWebhookEvent[] = [];
  if (typeof payload !== "object" || payload === null) return events;

  const entries = (payload as { entry?: unknown }).entry;
  if (!Array.isArray(entries)) return events;

  for (const entry of entries) {
    const changes = (entry as { changes?: unknown })?.changes;
    if (!Array.isArray(changes)) continue;

    for (const change of changes) {
      const statuses = (change as { value?: { statuses?: unknown } })?.value?.statuses;
      if (!Array.isArray(statuses)) continue;

      for (const status of statuses) {
        const s = status as {
          id?: string;
          status?: string;
          timestamp?: string;
          errors?: Array<{ title?: string; message?: string }>;
        };
        if (!s.id || !s.status || !s.timestamp) continue;
        if (!["sent", "delivered", "read", "failed"].includes(s.status)) continue;

        events.push({
          providerMessageId: s.id,
          status: s.status as WhatsAppWebhookEvent["status"],
          timestamp: s.timestamp,
          errorMessage: s.errors?.[0]?.message || s.errors?.[0]?.title || null,
          raw: status as Record<string, unknown>,
        });
      }
    }
  }

  return events;
}
