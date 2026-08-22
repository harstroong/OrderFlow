import Link from "next/link";
import { formatIDR } from "@/lib/currency";
import { cn } from "@/lib/utils";

/**
 * Highlighted payment summary card — occupies the position of a wallet/
 * balance widget in the reference layout this was adapted from, but every
 * value here is real OrderFlow data: paid revenue for the selected period
 * (src/lib/dashboard/analytics.ts summary.revenue) and the order-status
 * breakdown (analytics.orderBreakdown), both already computed server-side.
 * The footer names whichever payment provider is actually configured via
 * getPaymentEnvConfig() (src/lib/payments/config.ts, Phase 5/Milestone 8) —
 * never a fabricated balance or a hardcoded provider name.
 */
export function PaymentHighlightCard({
  revenue,
  paidCount,
  pendingCount,
  cancelledCount,
  providerLabel,
  className,
}: {
  revenue: number;
  paidCount: number;
  pendingCount: number;
  cancelledCount: number;
  /** Non-secret provider display name, or null if not configured — see /integrations. */
  providerLabel: string | null;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl bg-primary p-5 text-primary-foreground shadow-sm", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">Performa Pembayaran</p>
      </div>

      <div className="mt-4 rounded-lg bg-white/10 p-4">
        <p className="text-xs uppercase tracking-wide text-primary-foreground/80">
          Pendapatan (Dibayar)
        </p>
        <p className="mt-1 text-2xl font-bold">{formatIDR(revenue)}</p>
      </div>

      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <dt className="text-primary-foreground/80">Order Dibayar</dt>
          <dd className="font-medium tabular-nums">{paidCount}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-primary-foreground/80">Order Menunggu</dt>
          <dd className="font-medium tabular-nums">{pendingCount}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-primary-foreground/80">Order Dibatalkan</dt>
          <dd className="font-medium tabular-nums">{cancelledCount}</dd>
        </div>
      </dl>

      <Link
        href="/analytics"
        className="mt-4 flex items-center justify-center rounded-lg bg-white/15 py-2 text-sm font-medium hover:bg-white/25"
      >
        Lihat Detail &rarr;
      </Link>

      <p className="mt-3 text-center text-xs text-primary-foreground/70">
        {providerLabel ? (
          <>
            Diproses melalui <span className="font-medium">{providerLabel}</span>
          </>
        ) : (
          "Payment provider belum dikonfigurasi"
        )}
      </p>
    </div>
  );
}
