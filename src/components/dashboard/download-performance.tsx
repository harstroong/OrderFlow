import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatIDR } from "@/lib/currency";
import type { DownloadPerformanceData } from "@/lib/dashboard/analytics";

/**
 * Download analytics + Digital vs Physical breakdown. The Physical/Digital
 * split comes from `products.type` on paid orders (always reliable), while
 * download counts come from `download_events` (can legitimately be zero
 * even when there are digital sales, e.g. right after a purchase before the
 * customer downloads). Never exposes ip_hash/storage paths/user_agent —
 * this component only ever receives the pre-aggregated counts from
 * analytics.ts, nothing row-level.
 */
export function DownloadPerformance({ data }: { data: DownloadPerformanceData }) {
  const hasAnyOrders = data.digitalOrdersCount > 0 || data.physicalOrdersCount > 0;

  if (!hasAnyOrders && data.totalDownloads === 0) {
    return (
      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Digital Product Performance</p>
        <div className="mt-4">
          <EmptyState message="Belum ada download." />
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-ink">Digital Product Performance</p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Revenue Digital" value={formatIDR(data.digitalRevenue)} sub={`${data.digitalOrdersCount} pesanan`} />
        <Stat label="Revenue Fisik" value={formatIDR(data.physicalRevenue)} sub={`${data.physicalOrdersCount} pesanan`} />
        <Stat
          label="Total Download"
          value={data.totalDownloads > 0 ? String(data.totalDownloads) : "Belum ada download"}
          muted={data.totalDownloads === 0}
        />
        <Stat
          label="Unique Downloader"
          value={data.totalDownloads > 0 ? String(data.uniqueCustomersDownloading) : "Belum ada download"}
          muted={data.totalDownloads === 0}
        />
      </div>

      <div className="mt-4">
        <p className="text-xs font-medium text-muted-foreground">Produk Digital</p>
        {data.digitalProducts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Belum ada produk digital.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Produk</th>
                  <th className="pb-2 text-right font-medium">Pesanan</th>
                  <th className="pb-2 text-right font-medium">Revenue</th>
                  <th className="pb-2 text-right font-medium">Download</th>
                </tr>
              </thead>
              <tbody>
                {data.digitalProducts.map((p) => (
                  <tr key={p.productId} className="border-b border-border last:border-0">
                    <td className="py-2.5 text-ink">{p.productName}</td>
                    <td className="py-2.5 text-right tabular-nums text-ink">{p.ordersCount}</td>
                    <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                      {formatIDR(p.revenue)}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-ink">{p.downloadsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}

function Stat({
  label,
  value,
  sub,
  muted,
}: {
  label: string;
  value: string;
  sub?: string;
  muted?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${muted ? "text-muted-foreground" : "text-ink"}`}>
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
