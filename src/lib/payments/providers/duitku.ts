import type {
  CreatePaymentParams,
  CreatePaymentResult,
  NormalizedPaymentStatus,
  NormalizedWebhookEvent,
  PaymentProvider,
  ProviderPaymentStatus,
  WebhookVerifyInput,
} from "@/lib/payments/types";
import type { DuitkuEnvConfig } from "@/lib/payments/config";

/**
 * Duitku Pop adapter — implemented strictly against Duitku's official public
 * docs, fetched directly from docs.duitku.com in this session:
 *   - https://docs.duitku.com/pop/en/  (Create Invoice + Callback + hosted
 *     paymentUrl — this is the flow used here, chosen because it maps 1:1
 *     onto OrderFlow's existing checkoutUrl-redirect architecture, the same
 *     shape Midtrans's Snap token/redirect_url already used)
 *   - https://docs.duitku.com/api/en/  (Check Transaction — used only as the
 *     optional status-poll fallback; same merchantCode/apiKey pair, no
 *     separate credentials)
 *
 * It has NOT been exercised against a live Duitku sandbox account in this
 * session — no DUITKU_MERCHANT_CODE/DUITKU_API_KEY were configured in this
 * project's environment. Treat this as "implemented per official spec,
 * unverified end-to-end" until it has actually been run against a real
 * Duitku sandbox project. See docs/payment/duitku.md and the switch report.
 *
 * Two distinct signature formulas are used by Duitku itself — do not merge
 * them:
 *   - Create Invoice request:  SHA256(merchantCode + timestampMs + apiKey),
 *     sent in the x-duitku-signature header (POP docs, "Basic Authentication").
 *   - Callback verification:   MD5(merchantCode + amount + merchantOrderId + apiKey),
 *     sent as a form field named "signature" (POP + API docs, "Callback").
 *   - Check Transaction request: MD5(merchantCode + merchantOrderId + apiKey)
 *     (API docs, "Check Transaction").
 */
export class DuitkuProvider implements PaymentProvider {
  readonly name = "duitku";

  private readonly merchantCode: string;
  private readonly apiKey: string;
  private readonly callbackUrl: string;
  private readonly returnUrl: string;
  private readonly createInvoiceUrl: string;
  private readonly transactionStatusUrl: string;

  /** Duitku's documented default/max VA expiry; used when we don't ask the customer to pick a channel up front. */
  private static readonly DEFAULT_EXPIRY_MINUTES = 1440;

  constructor(config: DuitkuEnvConfig) {
    this.merchantCode = config.merchantCode;
    this.apiKey = config.apiKey;
    this.callbackUrl = config.callbackUrl;
    this.returnUrl = config.returnUrl;

    // Create Invoice (POP API) — api-sandbox / api-prod host.
    this.createInvoiceUrl =
      config.environment === "production"
        ? "https://api-prod.duitku.com/api/merchant/createInvoice"
        : "https://api-sandbox.duitku.com/api/merchant/createInvoice";

    // Check Transaction (API Reference tier) — different host than createInvoice,
    // but documented as merchant-code-scoped, not tied to which endpoint created
    // the transaction. sandbox.duitku.com/webapi for sandbox, passport.duitku.com
    // for production.
    this.transactionStatusUrl =
      config.environment === "production"
        ? "https://passport.duitku.com/webapi/api/merchant/transactionStatus"
        : "https://sandbox.duitku.com/webapi/api/merchant/transactionStatus";
  }

  async createPayment(params: CreatePaymentParams): Promise<CreatePaymentResult> {
    const paymentAmount = Math.round(params.amount);

    // email is a REQUIRED top-level field per Duitku's Create Invoice spec —
    // not invented here; if the order genuinely has no customer email this
    // fails loudly rather than fabricating one.
    const email = params.customerEmail?.trim();
    if (!email) {
      throw new Error(
        "Duitku createPayment requires a customer email (order has none) — cannot call createInvoice.",
      );
    }

    const timestamp = Date.now().toString();
    const crypto = await import("node:crypto");
    const signature = crypto
      .createHash("sha256")
      .update(`${this.merchantCode}${timestamp}${this.apiKey}`)
      .digest("hex");

    const customerName = params.customerName?.trim();
    const [firstName, ...rest] = customerName ? customerName.split(/\s+/) : [];
    const lastName = rest.join(" ") || undefined;

    const res = await fetch(this.createInvoiceUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "x-duitku-signature": signature,
        "x-duitku-timestamp": timestamp,
        "x-duitku-merchantcode": this.merchantCode,
      },
      body: JSON.stringify({
        paymentAmount,
        merchantOrderId: params.paymentId,
        productDetails: params.itemName.slice(0, 255),
        email,
        phoneNumber: params.customerPhone || undefined,
        customerVaName: customerName || undefined,
        itemDetails: [
          {
            name: params.itemName.slice(0, 50),
            price: paymentAmount,
            quantity: 1,
          },
        ],
        customerDetail: firstName
          ? {
              firstName,
              lastName,
              email,
              phoneNumber: params.customerPhone || undefined,
            }
          : undefined,
        callbackUrl: this.callbackUrl,
        returnUrl: this.returnUrl,
        expiryPeriod: DuitkuProvider.DEFAULT_EXPIRY_MINUTES,
      }),
    });

    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;

    if (
      !res.ok ||
      !body ||
      body.statusCode !== "00" ||
      typeof body.reference !== "string" ||
      typeof body.paymentUrl !== "string"
    ) {
      throw new Error(
        `Duitku createInvoice failed (status ${res.status}): ${JSON.stringify(body)}`,
      );
    }

    return {
      providerPaymentId: params.paymentId,
      providerReference: body.reference,
      checkoutUrl: body.paymentUrl,
      // Duitku's createInvoice response doesn't echo an expiry timestamp —
      // we requested expiryPeriod (minutes) above, so derive it ourselves.
      expiresAt: new Date(
        Date.now() + DuitkuProvider.DEFAULT_EXPIRY_MINUTES * 60_000,
      ).toISOString(),
      rawStatus: body.statusCode,
    };
  }

  async getPaymentStatus(providerPaymentId: string): Promise<ProviderPaymentStatus> {
    const crypto = await import("node:crypto");
    const signature = crypto
      .createHash("md5")
      .update(`${this.merchantCode}${providerPaymentId}${this.apiKey}`)
      .digest("hex");

    const res = await fetch(this.transactionStatusUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        merchantCode: this.merchantCode,
        merchantOrderId: providerPaymentId,
        signature,
      }),
    });

    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;

    if (!res.ok || !body) {
      throw new Error(`Duitku transactionStatus failed (status ${res.status})`);
    }

    const statusCode = typeof body.statusCode === "string" ? body.statusCode : "";
    const amount =
      typeof body.amount === "string"
        ? Number(body.amount)
        : typeof body.amount === "number"
          ? body.amount
          : null;

    return {
      providerPaymentId,
      normalizedStatus: normalizeCheckTransactionStatus(statusCode),
      rawStatus: statusCode,
      // Check Transaction doesn't return a payment timestamp.
      paidAt: null,
      amount,
      currency: "IDR",
    };
  }

  async verifyWebhook({ rawBody }: WebhookVerifyInput): Promise<NormalizedWebhookEvent | null> {
    // Duitku's callback is application/x-www-form-urlencoded, NOT JSON.
    let params: URLSearchParams;
    try {
      params = new URLSearchParams(rawBody);
    } catch {
      return null;
    }

    const merchantCode = params.get("merchantCode");
    const amount = params.get("amount");
    const merchantOrderId = params.get("merchantOrderId");
    const signature = params.get("signature");

    // Mirrors Duitku's own reference callback handler: these four are the
    // minimum required before the request is even worth hashing.
    if (!merchantCode || !amount || !merchantOrderId || !signature) {
      return null;
    }

    // Reject callbacks addressed to a different Duitku project outright —
    // stops a misrouted/leaked callback for another merchant being applied
    // to this one, before the signature is even computed.
    if (merchantCode !== this.merchantCode) {
      return null;
    }

    const crypto = await import("node:crypto");
    const expected = crypto
      .createHash("md5")
      .update(`${merchantCode}${amount}${merchantOrderId}${this.apiKey}`)
      .digest("hex");

    if (expected !== signature) {
      return null;
    }

    // Duitku's own docs are inconsistent about the "failed" resultCode value
    // (the Callback parameter table says "01 - Failed", a separate summary
    // table says "02 - Failed"). Rather than guess which is authoritative,
    // treat anything other than "00" (Success) as not-paid — this is
    // conservative and cannot misclassify a real success as a failure.
    const resultCode = params.get("resultCode") ?? "";
    const reference = params.get("reference");
    const publisherOrderId = params.get("publisherOrderId");

    const payload: Record<string, unknown> = {};
    for (const [key, value] of params.entries()) payload[key] = value;

    return {
      // reference (Duitku's transaction reference) + resultCode as the event
      // id: duplicate identical callbacks dedupe via the DB's unique index,
      // while a legitimate status change (rare, but not impossible) still
      // gets its own row for audit purposes.
      providerEventId: reference ? `${reference}:${resultCode}` : publisherOrderId,
      providerPaymentId: merchantOrderId,
      providerReference: reference,
      eventType: params.get("paymentCode") ?? "callback",
      normalizedStatus: resultCode === "00" ? "paid" : "failed",
      rawStatus: resultCode,
      amount: Number(amount),
      currency: "IDR",
      // settlementDate on the callback is a bank-settlement ESTIMATE, not the
      // actual payment moment — using it as paidAt would let an estimate
      // corrupt payments.paid_at. process_payment_webhook_event stamps the
      // real paid_at with the database's own clock when status is "paid".
      paidAt: null,
      payload,
    };
  }

  // Duitku's POP API docs do not document a generic cancel/void endpoint
  // (a handful of e-wallet channels are individually marked "Support Void",
  // but there is no merchant-code-scoped cancel call like Midtrans's
  // /v2/{id}/cancel). Deliberately left unimplemented — cancelPayment is
  // optional on PaymentProvider precisely for cases like this.
}

function normalizeCheckTransactionStatus(statusCode: string): NormalizedPaymentStatus {
  switch (statusCode) {
    case "00":
      return "paid";
    case "01":
      return "processing";
    case "02":
      // Check Transaction's own docs collapse "Failed" and "Expired" into a
      // single code ("02 - Failed/Expired") — this endpoint alone cannot
      // tell them apart. "failed" is the safe default: it still leaves
      // order.payment_status at "pending" and lets the customer retry,
      // exactly like a real expiry would.
      return "failed";
    default:
      return "pending";
  }
}
