import type {
  CreatePaymentParams,
  CreatePaymentResult,
  NormalizedPaymentStatus,
  NormalizedWebhookEvent,
  PaymentProvider,
  ProviderPaymentStatus,
  WebhookVerifyInput,
} from "@/lib/payments/types";
import type { MidtransEnvConfig } from "@/lib/payments/config";

/**
 * Midtrans Snap adapter (https://docs.midtrans.com/reference/snap).
 *
 * Implemented against Midtrans's official, publicly documented Snap + Core
 * API contract (request/response shapes, gross_amount as a whole-rupiah
 * integer, HTTP Notification payload fields, SHA-512 signature formula).
 * It has NOT been exercised against a live Midtrans sandbox/production
 * account in this session — no PAYMENT_SERVER_KEY was configured in this
 * project's environment. Treat this as "implemented per spec, unverified
 * end-to-end" until it has actually been run against a real Midtrans
 * account. See the Phase 5 report.
 *
 * Chosen as the reference/first provider because OrderFlow's product
 * (Indonesian digital-goods sellers, IDR-only, "Bayar Sekarang" copy) fits
 * Midtrans's primary market. Swapping in a different provider only means
 * adding another file in this directory that implements PaymentProvider —
 * nothing in checkout/webhook code is Midtrans-specific.
 */
export class MidtransProvider implements PaymentProvider {
  readonly name = "midtrans";

  private readonly serverKey: string;
  private readonly baseUrl: string; // Snap API (create transaction)
  private readonly apiUrl: string; // Core API (status/cancel)

  constructor(config: MidtransEnvConfig) {
    this.serverKey = config.serverKey;
    this.baseUrl =
      config.environment === "production"
        ? "https://app.midtrans.com/snap/v1"
        : "https://app.sandbox.midtrans.com/snap/v1";
    this.apiUrl =
      config.environment === "production"
        ? "https://api.midtrans.com/v2"
        : "https://api.sandbox.midtrans.com/v2";
  }

  private authHeader(): string {
    const encoded = Buffer.from(`${this.serverKey}:`).toString("base64");
    return `Basic ${encoded}`;
  }

  async createPayment(params: CreatePaymentParams): Promise<CreatePaymentResult> {
    const grossAmount = Math.round(params.amount);

    const res = await fetch(`${this.baseUrl}/transactions`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: this.authHeader(),
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: params.paymentId,
          gross_amount: grossAmount,
        },
        customer_details: {
          first_name: params.customerName || undefined,
          email: params.customerEmail || undefined,
          phone: params.customerPhone || undefined,
        },
        item_details: [
          {
            id: params.orderReference,
            price: grossAmount,
            quantity: 1,
            name: params.itemName.slice(0, 50),
          },
        ],
      }),
    });

    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;

    if (!res.ok || !body || typeof body.token !== "string") {
      throw new Error(
        `Midtrans createPayment failed (status ${res.status}): ${JSON.stringify(body)}`,
      );
    }

    return {
      providerPaymentId: params.paymentId,
      providerReference: params.paymentId,
      checkoutUrl: typeof body.redirect_url === "string" ? body.redirect_url : null,
      expiresAt: null, // Snap default expiry is provider-side (24h) unless custom_expiry is set.
      rawStatus: "created",
    };
  }

  async getPaymentStatus(providerPaymentId: string): Promise<ProviderPaymentStatus> {
    const res = await fetch(`${this.apiUrl}/${encodeURIComponent(providerPaymentId)}/status`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: this.authHeader(),
      },
    });

    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;

    if (!res.ok || !body) {
      throw new Error(`Midtrans getPaymentStatus failed (status ${res.status})`);
    }

    const transactionStatus = String(body.transaction_status ?? "");
    const fraudStatus = typeof body.fraud_status === "string" ? body.fraud_status : null;

    return {
      providerPaymentId,
      normalizedStatus: normalizeMidtransStatus(transactionStatus, fraudStatus),
      rawStatus: transactionStatus,
      paidAt: typeof body.settlement_time === "string" ? body.settlement_time : null,
      amount: typeof body.gross_amount === "string" ? Number(body.gross_amount) : null,
      currency: typeof body.currency === "string" ? body.currency : "IDR",
    };
  }

  async verifyWebhook({ rawBody }: WebhookVerifyInput): Promise<NormalizedWebhookEvent | null> {
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return null;
    }

    const orderId = payload.order_id;
    const statusCode = payload.status_code;
    const grossAmount = payload.gross_amount;
    const signatureKey = payload.signature_key;

    if (
      typeof orderId !== "string" ||
      typeof statusCode !== "string" ||
      typeof grossAmount !== "string" ||
      typeof signatureKey !== "string"
    ) {
      return null;
    }

    // Midtrans HTTP Notification signature: sha512(order_id + status_code + gross_amount + server_key)
    const crypto = await import("node:crypto");
    const expected = crypto
      .createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${this.serverKey}`)
      .digest("hex");

    if (expected !== signatureKey) {
      return null;
    }

    const transactionStatus = String(payload.transaction_status ?? "");
    const fraudStatus = typeof payload.fraud_status === "string" ? payload.fraud_status : null;

    return {
      providerEventId:
        typeof payload.transaction_id === "string"
          ? `${payload.transaction_id}:${transactionStatus}`
          : null,
      providerPaymentId: orderId,
      providerReference: orderId,
      eventType: transactionStatus || "unknown",
      normalizedStatus: normalizeMidtransStatus(transactionStatus, fraudStatus),
      rawStatus: transactionStatus,
      amount: Number(grossAmount),
      currency: typeof payload.currency === "string" ? payload.currency : "IDR",
      paidAt: typeof payload.settlement_time === "string" ? payload.settlement_time : null,
      payload,
    };
  }

  async cancelPayment(providerPaymentId: string): Promise<boolean> {
    const res = await fetch(`${this.apiUrl}/${encodeURIComponent(providerPaymentId)}/cancel`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: this.authHeader(),
      },
    });
    return res.ok;
  }
}

function normalizeMidtransStatus(
  transactionStatus: string,
  fraudStatus: string | null,
): NormalizedPaymentStatus {
  switch (transactionStatus) {
    case "capture":
      return fraudStatus === "accept" ? "paid" : "pending";
    case "settlement":
      return "paid";
    case "pending":
      return "processing";
    case "deny":
    case "failure":
      return "failed";
    case "cancel":
      return "cancelled";
    case "expire":
      return "expired";
    case "refund":
    case "partial_refund":
      return "refunded";
    default:
      return "pending";
  }
}
