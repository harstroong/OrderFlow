import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

function Shimmer({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-muted", className)} />;
}

export function MetricCardSkeleton() {
  return (
    <Card className="p-4 sm:p-5">
      <Shimmer className="h-3 w-20" />
      <Shimmer className="mt-3 h-7 w-24" />
    </Card>
  );
}

export function ChartSkeleton() {
  return (
    <Card className="p-5">
      <Shimmer className="h-4 w-32" />
      <Shimmer className="mt-4 h-[180px] w-full" />
    </Card>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Card className="p-5">
      <Shimmer className="h-4 w-32" />
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <Shimmer key={i} className="h-8 w-full" />
        ))}
      </div>
    </Card>
  );
}

/**
 * Phase 8: same shimmer primitives, just more of them stacked to roughly
 * match the expanded analytics layout (Customer Insights, Product
 * Performance, Order Form Performance, Payment Performance, Digital
 * Product Performance, Recent Orders) instead of the original two tables.
 */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <MetricCardSkeleton key={i} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
      <TableSkeleton rows={4} />
      <TableSkeleton rows={5} />
      <TableSkeleton rows={5} />
      <TableSkeleton rows={4} />
      <TableSkeleton rows={4} />
      <TableSkeleton rows={4} />
      <TableSkeleton rows={5} />
    </div>
  );
}
