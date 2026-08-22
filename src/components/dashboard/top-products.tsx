import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { formatIDR } from "@/lib/currency";
import type { TopProduct } from "@/lib/dashboard/queries";

export function TopProducts({ products }: { products: TopProduct[] }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-ink">Produk terlaris</p>

      {products.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            message="Belum ada produk."
            ctaLabel="Tambah Produk"
            href="/products"
            ctaDisabled
          />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">Produk</th>
                <th className="pb-2 text-right font-medium">Pesanan</th>
                <th className="pb-2 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.productId ?? p.productName} className="border-b border-border last:border-0">
                  <td className="py-2.5 text-ink">{p.productName}</td>
                  <td className="py-2.5 text-right tabular-nums text-ink">{p.ordersCount}</td>
                  <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                    {formatIDR(p.revenue)}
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
