import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PaymentStatusBadge, OrderStatusBadge } from "@/components/ui/badge";
import { formatIDR } from "@/lib/currency";
import type { RecentOrder } from "@/lib/dashboard/queries";

export function RecentOrders({ orders }: { orders: RecentOrder[] }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-ink">Pesanan terbaru</p>

      {orders.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            message="Belum ada pesanan."
            ctaLabel="Tambah Produk"
            href="/products"
            ctaDisabled
          />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">Order</th>
                <th className="pb-2 font-medium">Pelanggan</th>
                <th className="pb-2 font-medium">Produk</th>
                <th className="pb-2 text-right font-medium">Jumlah</th>
                <th className="pb-2 font-medium">Pembayaran</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 text-right font-medium">Tanggal</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.orderId} className="border-b border-border last:border-0">
                  <td className="py-2.5 font-mono text-xs text-muted-foreground">
                    {o.orderId.slice(0, 8)}
                  </td>
                  <td className="py-2.5 text-ink">{o.customerName}</td>
                  <td className="py-2.5 text-ink">{o.productSummary ?? "-"}</td>
                  <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                    {formatIDR(o.total)}
                  </td>
                  <td className="py-2.5">
                    <PaymentStatusBadge status={o.paymentStatus} />
                  </td>
                  <td className="py-2.5">
                    <OrderStatusBadge status={o.status} />
                  </td>
                  <td className="py-2.5 text-right text-xs text-muted-foreground">
                    {formatDate(o.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
