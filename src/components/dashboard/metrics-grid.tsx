import { MetricCard } from "@/components/dashboard/metric-card";
import { ComparisonBadge } from "@/components/dashboard/comparison-badge";
import { formatIDR } from "@/lib/currency";
import type { AnalyticsSummary } from "@/lib/dashboard/analytics";

/**
 * Phase 8 upgrade: sourced from analytics.ts's AnalyticsSummary (which
 * already wraps every value in ComparisonValue/NullableComparisonValue), so
 * this component never computes AOV or a delta itself — it only renders
 * what it's given. Comparison badges only render when `compare` is true.
 */
export function MetricsGrid({
  summary,
  compare,
}: {
  summary: AnalyticsSummary;
  compare: boolean;
}) {
  const hasAov = summary.aov.current !== null;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <MetricCard
        label="Revenue"
        value={formatIDR(summary.revenue.current)}
        badge={compare ? <ComparisonBadge deltaPct={summary.revenue.deltaPct} /> : undefined}
      />
      <MetricCard
        label="Orders"
        value={String(summary.paidOrdersCount.current)}
        badge={compare ? <ComparisonBadge deltaPct={summary.paidOrdersCount.deltaPct} /> : undefined}
      />
      <MetricCard
        label="Customers"
        value={String(summary.customersCount.current)}
        badge={compare ? <ComparisonBadge deltaPct={summary.customersCount.deltaPct} /> : undefined}
      />
      <MetricCard
        label="Avg. Order Value"
        value={hasAov ? formatIDR(summary.aov.current) : "Belum ada data"}
        muted={!hasAov}
        badge={compare && hasAov ? <ComparisonBadge deltaPct={summary.aov.deltaPct} /> : undefined}
      />
      <MetricCard label="Conversion Rate" value="Belum ada data" muted />
    </div>
  );
}
