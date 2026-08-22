"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { PaymentStatusBadge } from "@/components/ui/badge";
import { formatIDR } from "@/lib/currency";
import { canAttemptPayment, isPaymentSettled, type CheckoutOrder } from "@/lib/checkout/queries";
import type { CreatePaymentState } from "@/lib/actions/checkout";

const POLL_INTERVAL_MS = 4000;
const POLL_MAX_ATTEMPTS = 75; // ~5 minutes of polling, then stop.

const initialState: CreatePaymentState = {};

/**
 * The order is fetched server-side once (see page.tsx), then kept fresh here
 * by polling GET /api/checkout/[reference]/status. Polling exists because
 * the definitive "paid" transition happens asynchronously via the provider
 * webhook — this component never decides payment status itself, it only
 * reflects whatever checkout_get_order() last reported. Polling stops as
 * soon as the status is settled (paid/refunded) or the order is cancelled,
 * and gives up after ~5 minutes either way to avoid polling forever on an
 * abandoned tab.
 */
export function CheckoutView({
  order: initialOrder,
  action,
  providerConfigured,
}: {
  order: CheckoutOrder;
  action: (prevState: CreatePaymentState, formData: FormData) => Promise<CreatePaymentState>;
  providerConfigured: boolean;
}) {
  const [order, setOrder] = useState(initialOrder);
  const [state, formAction, isPending] = useActionState(action, initialState);

  useEffect(() => {
    if (isPaymentSettled(order.paymentStatus) || order.status === "cancelled") return;

    let attempts = 0;
    let cancelled = false;

    const interval = setInterval(async () => {
      attempts += 1;
      if (attempts > POLL_MAX_ATTEMPTS) {
        clearInterval(interval);
        return;
      }
      try {
        const res = await fetch(`/api/checkout/${order.reference}/status`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { order?: CheckoutOrder };
        if (json.order && !cancelled) setOrder(json.order);
      } catch {
        // Network blip — the next tick will retry on its own.
      }
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [order.reference, order.paymentStatus, order.status]);

  const canPay = providerConfigured && canAttemptPayment(order);
  const payment = order.payment;
  const hasActiveCheckout = Boolean(
    payment &&
      payment.status === "processing" &&
      payment.checkoutUrl &&
      (!payment.expiresAt || new Date(payment.expiresAt) > new Date()),
  );

  return (
    <div className="min-h-screen w-full bg-muted">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8 sm:py-12">
        <div className="space-y-5 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <div>
            <p className="text-xs text-slate-500">Nomor Pesanan</p>
            <p className="font-mono text-base font-semibold text-slate-900">{order.reference}</p>
          </div>

          <div className="space-y-2 rounded-lg bg-slate-50 p-3">
            {order.items.map((item, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">
                  {item.productName}
                  {item.quantity > 1 ? ` × ${item.quantity}` : ""}
                </span>
                <span className="font-medium text-slate-900">{formatIDR(item.total)}</span>
              </div>
            ))}
            <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-sm font-semibold text-slate-900">
              <span>Total</span>
              <span>{formatIDR(order.total)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-600">Status Pembayaran</span>
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>

          {order.paymentStatus === "paid" ? (
            <Alert variant="success">
              Pembayaran berhasil
              {order.paidAt ? ` pada ${new Date(order.paidAt).toLocaleString("id-ID")}` : ""}. Terima
              kasih sudah berbelanja!
            </Alert>
          ) : order.paymentStatus === "refunded" ? (
            <Alert variant="info">Pembayaran untuk pesanan ini sudah direfund.</Alert>
          ) : order.status === "cancelled" ? (
            <Alert variant="error">Pesanan ini sudah dibatalkan.</Alert>
          ) : (
            <div className="space-y-3">
              {!providerConfigured && (
                <Alert variant="error">Payment provider belum dikonfigurasi. Hubungi penjual.</Alert>
              )}
              {state.error && <Alert variant="error">{state.error}</Alert>}

              {/*
                These reflect the most recent payment ATTEMPT (payment.status),
                not order.paymentStatus — a failed/expired attempt intentionally
                leaves order.paymentStatus at "pending" so the customer can
                retry, which creates a new payment row for the same order. The
                customer's browser landing back here is never itself treated as
                proof of payment; only a verified webhook/status check is.
              */}
              {payment?.status === "failed" && (
                <Alert variant="error">Pembayaran gagal. Silakan coba lagi.</Alert>
              )}
              {payment?.status === "expired" && (
                <Alert variant="error">Pembayaran kedaluwarsa. Silakan coba lagi.</Alert>
              )}
              {payment &&
                (payment.status === "pending" || payment.status === "processing") &&
                !hasActiveCheckout && <Alert variant="info">Menunggu pembayaran.</Alert>}

              {hasActiveCheckout && payment?.checkoutUrl ? (
                <div className="space-y-2">
                  <Button
                    type="button"
                    className="w-full"
                    onClick={() => {
                      window.location.href = payment.checkoutUrl!;
                    }}
                  >
                    Lanjutkan Pembayaran
                  </Button>
                  <p className="text-center text-xs text-slate-400">
                    Kamu akan diarahkan ke halaman pembayaran {payment.provider}.
                  </p>
                </div>
              ) : canPay ? (
                <form action={formAction}>
                  <Button type="submit" disabled={isPending} className="w-full">
                    {isPending ? "Memproses..." : "Bayar Sekarang"}
                  </Button>
                </form>
              ) : null}

              <p className="text-center text-xs text-slate-400">
                Status akan diperbarui otomatis setelah pembayaran dikonfirmasi.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
