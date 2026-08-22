"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPaymentProvider } from "@/lib/payments/provider";
import { getInternalRpcSecret } from "@/lib/payments/config";
import { getCheckoutOrder } from "@/lib/checkout/queries";
import { processPendingNotificationEventsForPaymentId } from "@/lib/notifications/queue";

export type CreatePaymentState = {
  error?: string;
};

const CHECKOUT_ERROR_MAP: Record<string, string> = {
  ORDER_NOT_FOUND: "Pesanan tidak ditemukan.",
  ALREADY_PAID: "Pesanan ini sudah dibayar.",
  ORDER_CANCELLED: "Pesanan ini sudah dibatalkan.",
  AMOUNT_MISMATCH: "Terjadi ketidaksesuaian jumlah pembayaran. Hubungi penjual.",
};

const DEFAULT_ERROR = "Gagal memulai pembayaran. Silakan coba lagi.";

/**
 * "Bayar Sekarang" — the only place a payment attempt is created. Never
 * accepts an amount from the client: checkout_create_payment() recomputes
 * and re-verifies the amount server-side inside Postgres, this action only
 * forwards the order reference. After a successful call to the real
 * provider API, the result is attached via checkout_attach_provider_result()
 * using PAYMENT_INTERNAL_RPC_SECRET — the one thing (besides a verified
 * webhook) allowed to write provider ids/checkout_url onto a payment row.
 */
export async function createPaymentAction(
  reference: string,
  _prevState: CreatePaymentState,
  _formData: FormData,
): Promise<CreatePaymentState> {
  const provider = getPaymentProvider();
  if (!provider) {
    return { error: "Payment provider belum dikonfigurasi. Hubungi penjual." };
  }

  const secret = getInternalRpcSecret();
  if (!secret) {
    console.error("createPaymentAction: PAYMENT_INTERNAL_RPC_SECRET is not configured");
    return { error: "Konfigurasi pembayaran tidak lengkap. Hubungi penjual." };
  }

  const supabase = await createClient();

  const { data: createData, error: createError } = await supabase.rpc("checkout_create_payment", {
    p_reference: reference,
    p_provider: provider.name,
  });

  if (createError || !createData) {
    console.error("checkout_create_payment failed", createError);
    const message = createError?.message?.trim() ?? "";
    return { error: CHECKOUT_ERROR_MAP[message] ?? DEFAULT_ERROR };
  }

  const payment = createData as {
    paymentId: string;
    amount: number;
    currency: string;
    reference: string;
  };

  const order = await getCheckoutOrder(supabase, reference);
  if (!order) {
    return { error: "Pesanan tidak ditemukan." };
  }

  const itemName = order.items[0]?.productName || "Pesanan";
  const itemSummary =
    order.items.length > 1 ? `${itemName} +${order.items.length - 1} lainnya` : itemName;

  let result;
  try {
    result = await provider.createPayment({
      paymentId: payment.paymentId,
      orderReference: payment.reference,
      amount: payment.amount,
      currency: payment.currency,
      itemName: itemSummary,
      customerName: order.customer.name,
      customerEmail: order.customer.email,
      customerPhone: order.customer.phone,
    });
  } catch (err) {
    console.error("provider.createPayment failed", err);
    return { error: "Gagal menghubungi penyedia pembayaran. Silakan coba lagi." };
  }

  // providerReference/checkoutUrl/expiresAt are legitimately nullable at the
  // DB level (checkout_attach_provider_result just stores whatever it gets),
  // but Supabase's generated Args type doesn't infer that from the SQL body —
  // it only looks at DEFAULTs. Cast is safe; see migration 0005 section 8.
  const { error: attachError } = await supabase.rpc("checkout_attach_provider_result", {
    p_secret: secret,
    p_payment_id: payment.paymentId,
    p_provider_payment_id: result.providerPaymentId,
    p_provider_reference: result.providerReference as string,
    p_checkout_url: result.checkoutUrl as string,
    p_expires_at: result.expiresAt as string,
    p_status: "processing",
  });

  if (attachError) {
    console.error("checkout_attach_provider_result failed", attachError);
    return { error: "Gagal menyimpan status pembayaran. Silakan coba lagi." };
  }

  // Phase 9: best-effort WhatsApp notification for the payment_pending event
  // checkout_attach_provider_result() just recorded. Never allowed to affect
  // this action's own success/failure or the redirect below.
  await processPendingNotificationEventsForPaymentId(payment.paymentId);

  if (result.checkoutUrl) {
    redirect(result.checkoutUrl);
  }

  return {};
}
