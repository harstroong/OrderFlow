import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  hint,
  muted,
  badge,
}: {
  label: string;
  value: string;
  hint?: string;
  /** Renders the value in a muted style — used for "Belum ada data" states. */
  muted?: boolean;
  /** Optional node rendered below the value — used for the Phase 8 ComparisonBadge. */
  badge?: ReactNode;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-2 text-2xl font-semibold tabular-nums",
          muted ? "text-muted-foreground" : "text-ink",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      {badge && <div className="mt-2">{badge}</div>}
    </Card>
  );
}
