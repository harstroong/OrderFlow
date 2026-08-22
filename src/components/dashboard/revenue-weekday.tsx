import { formatIDR } from "@/lib/currency";
import type { WeekdayRevenue } from "@/lib/dashboard/analytics";

/**
 * "Revenue by day of week" insight shown under the Revenue Trend chart —
 * paid orders only (matches every other revenue figure on the dashboard).
 * Renders even when every day is zero (a flat row of zero bars, never a
 * fabricated distribution).
 */
export function RevenueWeekday({
  data,
  bestDay,
}: {
  data: WeekdayRevenue[];
  bestDay: WeekdayRevenue | null;
}) {
  const max = Math.max(...data.map((d) => d.revenue), 1);

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">Revenue per Hari</p>
        <p className="text-xs text-muted-foreground">
          Hari terbaik: {bestDay ? `${bestDay.label} (${formatIDR(bestDay.revenue)})` : "Belum ada data"}
        </p>
      </div>
      <div className="mt-2 space-y-1.5">
        {data.map((d) => (
          <div key={d.dow} className="flex items-center gap-2">
            <span className="w-12 shrink-0 text-xs text-muted-foreground">{d.label}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full"
                style={{ width: `${(d.revenue / max) * 100}%`, backgroundColor: "var(--color-primary)" }}
              />
            </div>
            <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
              {formatIDR(d.revenue)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
