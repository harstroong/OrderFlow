import { Badge } from "@/components/ui/badge";
import { formatPercent } from "@/lib/dashboard/comparison";

/**
 * Renders the "vs previous period" delta for a single metric. Always reads
 * `deltaPct` from a ComparisonValue/NullableComparisonValue produced by
 * lib/dashboard/comparison.ts — never recomputes a percentage itself, so it
 * can never diverge from the "zero previous -> null, never Infinity/NaN"
 * rule enforced there.
 */
export function ComparisonBadge({
  deltaPct,
  invert = false,
}: {
  deltaPct: number | null;
  /** Set true for metrics where a decrease is the good outcome (e.g. failure rate). */
  invert?: boolean;
}) {
  if (deltaPct === null) {
    return (
      <Badge tone="neutral" className="normal-case">
        Tidak ada data pembanding
      </Badge>
    );
  }

  const isUp = deltaPct > 0;
  const isFlat = deltaPct === 0;
  const good = isFlat ? null : invert ? !isUp : isUp;
  const tone = isFlat ? "neutral" : good ? "success" : "danger";
  const arrow = isFlat ? "→" : isUp ? "↑" : "↓";

  return (
    <Badge tone={tone} className="normal-case tabular-nums">
      {arrow} {formatPercent(Math.abs(deltaPct))} vs periode sebelumnya
    </Badge>
  );
}
