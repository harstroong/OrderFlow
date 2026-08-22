import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatIDR } from "@/lib/currency";
import { formatPercent } from "@/lib/dashboard/comparison";
import type { PaymentPerformanceData } from "@/lib/dashboard/analytics";

/**
 * Payment analytics (Duitku). Success = paid, Failure = failed, Pending =
 * pending + processing — all sourced from `payments.status`, the
 * webhook-confirmed source of truth. Method breakdown only renders when the
 * DB actually has `payment_method` values; it's currently never populated
 * by the webhook, so the fallback copy is the expected default, not a bug.
 */
export function PaymentPerformance({ data }: { data: PaymentPerformanceData }) {
  if (data.totalPayments === 0) {
    return (
      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Payment Performance</p>
        <div className="mt-4">
          <EmptyState message="Belum ada data pembayaran." />
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-ink">Payment Performance</p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <RateStat label="Success Rate" pct={data.successRatePct} count={data.paidCount} tone="success" />
        <RateStat label="Failure Rate" pct={data.failureRatePct} count={data.failedCount} tone="danger" />
        <RateStat
          label="Pending Rate"
          pct={data.pendingRatePct}
          count={data.pendingCount}
          tone="warning"
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <CountChip label="Total" value={data.totalPayments} />
        <CountChip label="Dibayar" value={data.paidCount} />
        <CountChip label="Gagal" value={data.failedCount} />
        <CountChip label="Menunggu" value={data.pendingCount} />
        <CountChip label="Kedaluwarsa" value={data.expiredCount} />
        <CountChip label="Dibatalkan" value={data.cancelledCount} />
      </div>

      <div className="mt-4 rounded-lg border border-border p-3">
        <p className="text-xs text-muted-foreground">Revenue dari Pembayaran Sukses</p>
        <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{formatIDR(data.paidRevenue)}</p>
      </div>

      <div className="mt-4">
        <p className="text-xs font-medium text-muted-foreground">Payment Method Breakdown</p>
        {data.methodBreakdown.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Payment method tracking belum tersedia.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Metode</th>
                  <th className="pb-2 text-right font-medium">Transaksi</th>
                  <th className="pb-2 text-right font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.methodBreakdown.map((m) => (
                  <tr key={m.method} className="border-b border-border last:border-0">
                    <td className="py-2.5 capitalize text-ink">{m.method}</td>
                    <td className="py-2.5 text-right tabular-nums text-ink">{m.transactionsCount}</td>
                    <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                      {formatIDR(m.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}

function RateStat({
  label,
  pct,
  count,
  tone,
}: {
  label: string;
  pct: number | null;
  count: number;
  tone: "success" | "danger" | "warning";
}) {
  const toneClass = { success: "text-success", danger: "text-danger", warning: "text-warning" }[tone];
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${toneClass}`}>{formatPercent(pct)}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{count} transaksi</p>
    </div>
  );
}

function CountChip({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border p-2.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{value}</p>
    </div>
  );
}
