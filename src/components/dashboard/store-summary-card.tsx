import { BarChart3, ShoppingCart, Tag, Users } from "lucide-react";
import { formatIDR } from "@/lib/currency";

/**
 * "Ringkasan" summary card. All four rows are real: revenue/paid-orders/
 * customers come from analytics.summary (src/lib/dashboard/analytics.ts,
 * Phase 8), pending count from analytics.orderBreakdown, and total products
 * from getProductsCount() (src/lib/dashboard/queries.ts, all-time catalog
 * count, added alongside this card — reuses the existing `products` table
 * and its Phase 3 RLS policy, no new query surface).
 */
export function StoreSummaryCard({
  totalSales,
  totalOrders,
  pendingOrders,
  totalProducts,
  totalCustomers,
}: {
  totalSales: number;
  totalOrders: number;
  pendingOrders: number;
  totalProducts: number;
  totalCustomers: number;
}) {
  const rows = [
    {
      icon: BarChart3,
      label: "Total Sales",
      value: formatIDR(totalSales),
      hint: pendingOrders > 0 ? `${pendingOrders} pending` : undefined,
      iconClass: "bg-orange-50 text-warning",
    },
    {
      icon: ShoppingCart,
      label: "Total Order",
      value: String(totalOrders),
      hint: pendingOrders > 0 ? `${pendingOrders} pending` : undefined,
      iconClass: "bg-blue-50 text-primary",
    },
    {
      icon: Tag,
      label: "Total Produk",
      value: String(totalProducts),
      hint: undefined,
      iconClass: "bg-slate-100 text-ink",
    },
    {
      icon: Users,
      label: "Total Pelanggan",
      value: String(totalCustomers),
      hint: undefined,
      iconClass: "bg-green-50 text-success",
    },
  ];

  return (
    <div className="h-full rounded-xl border border-border bg-surface p-5 shadow-sm">
      <p className="text-sm font-semibold text-ink">Ringkasan</p>
      <div className="mt-4 divide-y divide-border">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${row.iconClass}`}>
              <row.icon size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">{row.label}</p>
              {row.hint && <p className="text-[11px] text-muted-foreground/80">↑ {row.hint}</p>}
            </div>
            <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">{row.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
