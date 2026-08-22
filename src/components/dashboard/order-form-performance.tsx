import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatIDR } from "@/lib/currency";
import type { OrderFormPerformanceRow } from "@/lib/dashboard/analytics";

/**
 * Order Form Performance table. No "Views" or conversion-from-views column
 * — the schema doesn't track order-form page views, so a Views column
 * would either be blank on every row or an invented estimate. Neither is
 * acceptable per the Phase 8 "no fabricated data" rule; the note below the
 * title says so explicitly instead.
 */
export function OrderFormPerformance({ rows }: { rows: OrderFormPerformanceRow[] }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-ink">Order Form Performance</p>
      <p className="mt-1 text-xs text-muted-foreground">Views belum tersedia — hanya submission, order, dan revenue yang ditampilkan.</p>

      {rows.length === 0 ? (
        <div className="mt-4">
          <EmptyState message="Belum ada form pesanan." ctaLabel="Buat Form" href="/order-forms" ctaDisabled />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">Form</th>
                <th className="pb-2 text-right font-medium">Submission</th>
                <th className="pb-2 text-right font-medium">Pesanan</th>
                <th className="pb-2 text-right font-medium">Pesanan Dibayar</th>
                <th className="pb-2 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.orderFormId} className="border-b border-border last:border-0">
                  <td className="py-2.5 text-ink">{r.orderFormName}</td>
                  <td className="py-2.5 text-right tabular-nums text-ink">{r.submissionsCount}</td>
                  <td className="py-2.5 text-right tabular-nums text-ink">{r.ordersCount}</td>
                  <td className="py-2.5 text-right tabular-nums text-ink">{r.paidOrdersCount}</td>
                  <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                    {formatIDR(r.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
