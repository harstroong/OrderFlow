"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { ProductTypeBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatIDR } from "@/lib/currency";
import { formatPercent } from "@/lib/dashboard/comparison";
import type { ProductPerformanceRow } from "@/lib/dashboard/analytics";
import { cn } from "@/lib/utils";

const LIMIT_OPTIONS = [10, 25, 50] as const;

/**
 * Product Performance table (Section: "Product Performance" of the Phase 8
 * spec) — a superset of the existing Top Products card, with the Top
 * 10/25/50 toggle, AOV and % of Revenue columns. `rows` is already sliced
 * to `limit` by the caller; `bestByUnits`/`bestByRevenue` are always
 * derived from the full result set (see analytics.ts) so the insight
 * callouts never disagree with whichever page of the table is visible.
 * Product-level conversion is intentionally never shown here — no
 * product-level traffic data exists yet.
 */
export function ProductPerformance({
  rows,
  limit,
  bestByUnits,
  bestByRevenue,
}: {
  rows: ProductPerformanceRow[];
  limit: number;
  bestByUnits: ProductPerformanceRow | null;
  bestByRevenue: ProductPerformanceRow | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function hrefForLimit(next: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("productLimit", String(next));
    return `${pathname}?${params.toString()}`;
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">Product Performance</p>
        <div className="flex items-center gap-1">
          {LIMIT_OPTIONS.map((opt) => (
            <Link
              key={opt}
              href={hrefForLimit(opt)}
              aria-current={limit === opt}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                limit === opt
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-surface text-ink hover:bg-muted",
              )}
            >
              Top {opt}
            </Link>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="mt-4">
          <EmptyState message="Belum ada produk." ctaLabel="Tambah Produk" href="/products" ctaDisabled />
        </div>
      ) : (
        <>
          {(bestByUnits || bestByRevenue) && (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <InsightCard
                label="Terlaris (Unit)"
                row={bestByUnits}
                detail={bestByUnits ? `${bestByUnits.unitsSold} unit terjual` : null}
              />
              <InsightCard
                label="Revenue Tertinggi"
                row={bestByRevenue}
                detail={bestByRevenue ? formatIDR(bestByRevenue.revenue) : null}
              />
            </div>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Produk</th>
                  <th className="pb-2 font-medium">Tipe</th>
                  <th className="pb-2 text-right font-medium">Pesanan</th>
                  <th className="pb-2 text-right font-medium">Unit Terjual</th>
                  <th className="pb-2 text-right font-medium">Revenue</th>
                  <th className="pb-2 text-right font-medium">AOV</th>
                  <th className="pb-2 text-right font-medium">% Revenue</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.productId ?? r.productName} className="border-b border-border last:border-0">
                    <td className="py-2.5 text-ink">{r.productName}</td>
                    <td className="py-2.5">
                      <ProductTypeBadge type={r.productType} />
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-ink">{r.ordersCount}</td>
                    <td className="py-2.5 text-right tabular-nums text-ink">{r.unitsSold}</td>
                    <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                      {formatIDR(r.revenue)}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-ink">{formatIDR(r.aov)}</td>
                    <td className="py-2.5 text-right tabular-nums text-muted-foreground">
                      {formatPercent(r.percentOfRevenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

function InsightCard({
  label,
  row,
  detail,
}: {
  label: string;
  row: ProductPerformanceRow | null;
  detail: string | null;
}) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-sm font-medium text-ink">{row?.productName ?? "Belum ada data"}</p>
      {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}
