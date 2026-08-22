import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { CustomerSegmentBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatIDR } from "@/lib/currency";
import { formatPercent } from "@/lib/dashboard/comparison";
import type { CustomerPerformanceData } from "@/lib/dashboard/analytics";

/**
 * Phase 8 "Customer analytics" section. Segment counts/precedence and the
 * repeat-purchase-rate denominator all come straight from
 * analytics_customer_performance (lib/dashboard/analytics.ts), which reuses
 * the exact same VIP > Returning > New rule as Phase 7's
 * lib/customers/segmentation.ts — this component never re-derives a segment.
 */
export function CustomerInsights({ data }: { data: CustomerPerformanceData }) {
  if (data.activeCustomersCount === 0) {
    return (
      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Customer Insights</p>
        <div className="mt-4">
          <EmptyState message="Belum ada customer." />
        </div>
      </Card>
    );
  }

  const totalSegmentRevenue = data.revenueFromNew + data.revenueFromReturning + data.revenueFromVip;

  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-ink">Customer Insights</p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SegmentStat label="Total Aktif" value={data.activeCustomersCount} />
        <SegmentStat label="New" value={data.newSegmentCount} badge={<CustomerSegmentBadge segment="new" />} />
        <SegmentStat
          label="Returning"
          value={data.returningSegmentCount}
          badge={<CustomerSegmentBadge segment="returning" />}
        />
        <SegmentStat label="VIP" value={data.vipSegmentCount} badge={<CustomerSegmentBadge segment="vip" />} />
      </div>

      <div className="mt-4 rounded-lg border border-border p-3">
        <p className="text-xs text-muted-foreground">Repeat Purchase Rate</p>
        <p className="mt-1 text-lg font-semibold tabular-nums text-ink">
          {formatPercent(data.repeatPurchaseRatePct)}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {data.repeatPurchaseRatePct === null
            ? "Belum ada data"
            : `${data.repeatCustomersCount} dari ${data.activeCustomersCount} customer aktif membeli 2+ kali (lifetime)`}
        </p>
      </div>

      {totalSegmentRevenue > 0 && (
        <div className="mt-4">
          <p className="text-xs font-medium text-muted-foreground">Revenue per Segment</p>
          <div className="mt-2 space-y-2">
            <RevenueBar label="New" tone="info" amount={data.revenueFromNew} total={totalSegmentRevenue} />
            <RevenueBar
              label="Returning"
              tone="success"
              amount={data.revenueFromReturning}
              total={totalSegmentRevenue}
            />
            <RevenueBar label="VIP" tone="warning" amount={data.revenueFromVip} total={totalSegmentRevenue} />
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <HighlightCard
          label="Belanja Tertinggi"
          name={data.highestSpending?.name ?? null}
          detail={data.highestSpending ? formatIDR(data.highestSpending.amount) : null}
        />
        <HighlightCard
          label="Order Terbanyak"
          name={data.mostOrders?.name ?? null}
          detail={data.mostOrders ? `${data.mostOrders.count} pesanan` : null}
        />
        <HighlightCard
          label="Customer Terbaru"
          name={data.newestCustomer?.name ?? null}
          detail={data.newestCustomer ? formatDate(data.newestCustomer.createdAt) : null}
        />
      </div>
    </Card>
  );
}

function SegmentStat({
  label,
  value,
  badge,
}: {
  label: string;
  value: number;
  badge?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{value}</p>
      {badge && <div className="mt-1">{badge}</div>}
    </div>
  );
}

const BAR_TONE_CLASS: Record<"info" | "success" | "warning", string> = {
  info: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
};

function RevenueBar({
  label,
  amount,
  total,
  tone,
}: {
  label: string;
  amount: number;
  total: number;
  tone: "info" | "success" | "warning";
}) {
  const pct = total > 0 ? (amount / total) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums text-ink">{formatIDR(amount)}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${BAR_TONE_CLASS[tone]}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function HighlightCard({
  label,
  name,
  detail,
}: {
  label: string;
  name: string | null;
  detail: string | null;
}) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-sm font-medium text-ink">{name ?? "Belum ada data"}</p>
      {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
