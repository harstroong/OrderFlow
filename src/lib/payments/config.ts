/**
 * Reads Phase 5 payment configuration from server-only environment
 * variables. Nothing here has a NEXT_PUBLIC_ prefix — none of it may reach
 * the browser. This module must only ever be imported from Server
 * Components, Server Actions, or Route Handlers — never from a file marked
 * "use client". See the Phase 5 report for the full list of required
 * variables and how to obtain them.
 *
 * Deliberately conservative: if anything required is missing, treat the
 * provider as "not configured" rather than guessing/defaulting a secret.
 */

export type SupportedProvider = "midtrans" | "duitku";

export interface MidtransEnvConfig {
  provider: "midtrans";
  serverKey: string;
  environment: "sandbox" | "production";
}

/**
 * Duitku needs a merchant code + API key pair (not a single server key), plus
 * the callback/return URLs it must be told about on every createInvoice call
 * — see https://docs.duitku.com/pop/en/ ("Create Invoice", request params
 * callbackUrl/returnUrl, both required).
 */
export interface DuitkuEnvConfig {
  provider: "duitku";
  merchantCode: string;
  apiKey: string;
  callbackUrl: string;
  returnUrl: string;
  environment: "sandbox" | "production";
}

export type PaymentEnvConfig = MidtransEnvConfig | DuitkuEnvConfig;

export function getPaymentEnvConfig(): PaymentEnvConfig | null {
  const rawProvider = process.env.PAYMENT_PROVIDER?.trim().toLowerCase();
  const rawEnvironment = process.env.PAYMENT_ENVIRONMENT?.trim().toLowerCase();
  const environment: "sandbox" | "production" = rawEnvironment === "production" ? "production" : "sandbox";

  if (rawProvider === "midtrans") {
    const serverKey = process.env.PAYMENT_SERVER_KEY?.trim();
    if (!serverKey) return null;
    return { provider: "midtrans", serverKey, environment };
  }

  if (rawProvider === "duitku") {
    const merchantCode = process.env.DUITKU_MERCHANT_CODE?.trim();
    const apiKey = process.env.DUITKU_API_KEY?.trim();
    const callbackUrl = process.env.DUITKU_CALLBACK_URL?.trim();
    const returnUrl = process.env.DUITKU_RETURN_URL?.trim();
    if (!merchantCode || !apiKey || !callbackUrl || !returnUrl) return null;
    return { provider: "duitku", merchantCode, apiKey, callbackUrl, returnUrl, environment };
  }

  // Unknown/blank PAYMENT_PROVIDER — treat as "not configured", never guess.
  return null;
}

export function isPaymentProviderConfigured(): boolean {
  return getPaymentEnvConfig() !== null;
}

/**
 * Shared secret that only trusted server code (the "Bayar Sekarang" action
 * after a successful provider call, and the webhook route after signature
 * verification) knows. Required by the `checkout_attach_provider_result`
 * and `process_payment_webhook_event` Postgres functions before they will
 * touch payment/order state — this is what stops the anon key alone (which
 * the browser also has) from ever marking a payment as paid. Generated
 * server-side during the Phase 5 migration; never sent to the browser.
 */
export function getInternalRpcSecret(): string | null {
  return process.env.PAYMENT_INTERNAL_RPC_SECRET?.trim() || null;
}
