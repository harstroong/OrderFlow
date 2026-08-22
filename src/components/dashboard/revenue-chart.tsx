import { EmptyState } from "@/components/dashboard/empty-state";
import { formatIDR } from "@/lib/currency";
import { formatShortDay } from "@/lib/dashboard/date-range";

const WIDTH = 600;
const HEIGHT = 200;
const PAD_X = 8;
const PAD_Y = 16;

export interface RevenueChartPoint {
  day: string;
  value: number;
  /** Same-index value from the previous period. Absent/null draws no overlay. */
  previousValue?: number | null;
}

/**
 * Phase 8 upgrade: still the same hand-rolled inline SVG line chart (no
 * chart library added), now with an optional dashed "previous period"
 * overlay line when `previousValue` is populated on any point.
 * `previousValue` is optional so this stays backward-compatible with plain
 * { day, value } series.
 */
export function RevenueChart({ data }: { data: RevenueChartPoint[] }) {
  const total = data.reduce((sum, p) => sum + p.value, 0);

  if (data.length === 0 || total <= 0) {
    return <EmptyState message="Belum ada penjualan pada periode ini." />;
  }

  const hasComparison = data.some((p) => p.previousValue !== null && p.previousValue !== undefined);
  const max = Math.max(
    ...data.map((p) => p.value),
    ...(hasComparison ? data.map((p) => p.previousValue ?? 0) : []),
    1,
  );
  const stepX = data.length > 1 ? (WIDTH - PAD_X * 2) / (data.length - 1) : 0;

  const toY = (value: number) => HEIGHT - PAD_Y - (value / max) * (HEIGHT - PAD_Y * 2);

  const points = data.map((p, i) => ({ x: PAD_X + i * stepX, y: toY(p.value) }));
  const prevPoints = hasComparison
    ? data.map((p, i) => ({ x: PAD_X + i * stepX, y: toY(p.previousValue ?? 0) }))
    : null;

  const linePath = points
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(2)},${pt.y.toFixed(2)}`)
    .join(" ");
  const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(2)},${HEIGHT - PAD_Y} L${points[0].x.toFixed(2)},${HEIGHT - PAD_Y} Z`;
  const prevLinePath = prevPoints
    ? prevPoints.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(2)},${pt.y.toFixed(2)}`).join(" ")
    : null;

  return (
    <div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-[180px] w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label="Grafik revenue harian"
      >
        <path d={areaPath} style={{ fill: "var(--color-primary)" }} fillOpacity={0.08} stroke="none" />
        {prevLinePath && (
          <path
            d={prevLinePath}
            fill="none"
            className="text-muted-foreground"
            style={{ stroke: "currentColor" }}
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
        )}
        <path d={linePath} fill="none" style={{ stroke: "var(--color-primary)" }} strokeWidth={2} />
      </svg>
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span>{formatShortDay(data[0].day)}</span>
        <span>Puncak: {formatIDR(max)}</span>
        <span>{formatShortDay(data[data.length - 1].day)}</span>
      </div>
      {hasComparison && (
        <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: "var(--color-primary)" }} />
            Periode ini
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-4 border-t-[1.5px] border-dashed border-muted-foreground" />
            Periode sebelumnya
          </span>
        </div>
      )}
    </div>
  );
}
