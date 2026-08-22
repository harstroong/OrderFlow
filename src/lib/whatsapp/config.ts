/**
 * Reads Phase 9 WhatsApp configuration from server-only environment
 * variables. Nothing here has a NEXT_PUBLIC_ prefix — none of it may reach
 * the browser. This module must only ever be imported from Server
 * Components, Server Actions, or Route Handlers — never from a file marked
 * "use client".
 *
 * Deliberately conservative: if anything required is missing, treat the
 * provider as "not configured" rather than guessing/defaulting a secret. A
 * missing/unset WHATSAPP_PROVIDER always resolves to null — there is no
 * default provider, since shipping with a silently-active WhatsApp sender
 * would violate the "never fake delivery" rule just as much as pretending a
 * send succeeded would.
 */

export type SupportedWhatsAppProvider = "meta";

export interface WhatsAppTemplateConfig {
  /** Language/locale code the templates were approved in (Meta requires an exact match), e.g. "id". */
  languageCode: string;
  orderCreated: string | null;
  paymentPending: string | null;
  paymentPaid: string | null;
  paymentFailed: string | null;
  paymentExpired: string | null;
  digitalProductReady: string | null;
}

export interface MetaWhatsAppEnvConfig {
  provider: "meta";
  phoneNumberId: string;
  accessToken: string;
  apiVersion: string;
  /** Meta App Secret — used only to verify X-Hub-Signature-256 on inbound webhooks, never sent anywhere. */
  appSecret: string | null;
  /** Arbitrary token OrderFlow itself picks; Meta echoes it back during the webhook GET handshake. */
  webhookVerifyToken: string | null;
  templates: WhatsAppTemplateConfig;
}

export type WhatsAppEnvConfig = MetaWhatsAppEnvConfig;

export function getWhatsAppEnvConfig(): WhatsAppEnvConfig | null {
  const rawProvider = process.env.WHATSAPP_PROVIDER?.trim().toLowerCase();

  if (rawProvider === "meta") {
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
    if (!phoneNumberId || !accessToken) return null;

    const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";
    const appSecret = process.env.WHATSAPP_APP_SECRET?.trim() || null;
    const webhookVerifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() || null;

    return {
      provider: "meta",
      phoneNumberId,
      accessToken,
      apiVersion,
      appSecret,
      webhookVerifyToken,
      templates: {
        languageCode: process.env.WHATSAPP_TEMPLATE_LANGUAGE_CODE?.trim() || "id",
        orderCreated: process.env.WHATSAPP_TEMPLATE_ORDER_CREATED?.trim() || null,
        paymentPending: process.env.WHATSAPP_TEMPLATE_PAYMENT_PENDING?.trim() || null,
        paymentPaid: process.env.WHATSAPP_TEMPLATE_PAYMENT_PAID?.trim() || null,
        paymentFailed: process.env.WHATSAPP_TEMPLATE_PAYMENT_FAILED?.trim() || null,
        paymentExpired: process.env.WHATSAPP_TEMPLATE_PAYMENT_EXPIRED?.trim() || null,
        digitalProductReady: process.env.WHATSAPP_TEMPLATE_DIGITAL_PRODUCT_READY?.trim() || null,
      },
    };
  }

  // Unknown/blank WHATSAPP_PROVIDER — treat as "not configured", never guess.
  return null;
}

export function isWhatsAppProviderConfigured(): boolean {
  return getWhatsAppEnvConfig() !== null;
}
