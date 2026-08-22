import { EmptyState } from "@/components/dashboard/empty-state";
import { formatShortDay } from "@/lib/dashboard/date-range";

const WIDTH = 600;
const HEIGHT = 200;
const PAD_X = 8;
const PAD_Y = 16;
const BAR_GAP = 4;

export interface OrdersChartPoint {
  day: string;
  paid: number;
  pending: number;
  failed: number;
}

/**
 * Phase 8 upgrade: still the same hand-rolled inline SVG bar chart (no
 * chart library added), now stacked Paid/Pending/Failed per day instead of
 * a single generic count. Paid renders first (bottom, full primary color,
 * visually dominant) — it stays the primary signal per the Phase 8 spec.
 */
export function OrdersChart({ data }: { data: OrdersChartPoint[] }) {
  const total = data.reduce((sum, p) => sum + p.paid + p.pending + p.failed, 0);

  if (data.length === 0 || total <= 0) {
    return <EmptyState message="Belum ada pesanan pada periode ini." />;
  }

  const max = Math.max(...data.map((p) => p.paid + p.pending + p.failed), 1);
  const barWidth = Math.max((WIDTH - PAD_X * 2) / data.length - BAR_GAP, 1);

  return (
    <div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-[180px] w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label="Grafik jumlah pesanan harian berdasarkan status pembayaran"
      >
        {data.map((p, i) => {
          const x = PAD_X + i * (barWidth + BAR_GAP);
          const usableHeight = HEIGHT - PAD_Y * 2;
          const paidHeight = (p.paid / max) * usableHeight;
          const pendingHeight = (p.pending / max) * usableHeight;
          const failedHeight = (p.failed / max) * usableHeight;

          const paidY = HEIGHT - PAD_Y - paidHeight;
          const pendingY = paidY - pendingHeight;
          const failedY = pendingY - failedHeight;

          return (
            <g key={p.day}>
              {p.paid > 0 && (
                <rect
                  x={x}
                  y={paidY}
                  width={barWidth}
                  height={Math.max(paidHeight, 2)}
                  rx={2}
                  style={{ fill: "var(--color-primary)" }}
                  fillOpacity={0.9}
                />
              )}
              {p.pending > 0 && (
                <rect
                  x={x}
                  y={pendingY}
                  width={barWidth}
                  height={Math.max(pendingHeight, 2)}
                  className="fill-amber-400"
                />
              )}
              {p.failed > 0 && (
                <rect
                  x={x}
                  y={failedY}
                  width={barWidth}
                  height={Math.max(failedHeight, 2)}
                  className="fill-red-400"
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span>{formatShortDay(data[0].day)}</span>
        <span>Puncak: {max} pesanan</span>
        <span>{formatShortDay(data[data.length - 1].day)}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: "var(--color-primary)" }} />
          Dibayar
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
          Menunggu
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-red-400" />
          Gagal
        </span>
      </div>
    </div>
  );
}
