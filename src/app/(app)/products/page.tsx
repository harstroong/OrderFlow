import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { listProducts } from "@/lib/products/queries";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/dashboard/empty-state";
import { ProductStatusBadge, ProductTypeBadge } from "@/components/ui/badge";
import { formatIDR } from "@/lib/currency";

export const metadata: Metadata = {
  title: "Produk - OrderFlow",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; updated?: string; deleted?: string; archived?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  const products = ctx ? await listProducts(supabase, ctx.workspaceId) : [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Produk</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola produk digital dan fisik di workspace kamu.
          </p>
        </div>
        <Link
          href="/products/new"
          className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          Tambah Produk
        </Link>
      </div>

      {params.created === "1" && <Alert variant="success">Produk berhasil dibuat.</Alert>}
      {params.updated === "1" && <Alert variant="success">Perubahan produk berhasil disimpan.</Alert>}
      {params.deleted === "1" && <Alert variant="success">Produk berhasil dihapus.</Alert>}
      {params.archived === "1" && (
        <Alert variant="info">
          Produk sudah pernah dipakai di pesanan, jadi diarsipkan (bukan dihapus permanen) agar riwayat
          pesanan tetap utuh.
        </Alert>
      )}

      {products.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            message="Belum ada produk. Tambahkan produk pertama kamu untuk mulai berjualan."
            ctaLabel="Tambah Produk"
            href="/products/new"
          />
        </Card>
      ) : (
        <Card className="p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Produk</th>
                  <th className="pb-2 font-medium">Tipe</th>
                  <th className="pb-2 text-right font-medium">Harga</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium">Dibuat</th>
                  <th className="pb-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="py-2.5">
                      <Link
                        href={`/products/${p.id}`}
                        className="flex items-center gap-3 text-ink hover:underline"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                          {p.coverImageUrl ? (
                            <Image
                              src={p.coverImageUrl}
                              alt=""
                              width={40}
                              height={40}
                              className="h-10 w-10 object-cover"
                            />
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </span>
                        <span>
                          <span className="block font-medium">{p.name}</span>
                          <span className="block text-xs text-muted-foreground">{p.slug}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="py-2.5">
                      <ProductTypeBadge type={p.type} />
                    </td>
                    <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                      {formatIDR(p.price)}
                    </td>
                    <td className="py-2.5">
                      <ProductStatusBadge status={p.status} />
                    </td>
                    <td className="py-2.5 text-right text-xs text-muted-foreground">
                      {formatDate(p.createdAt)}
                    </td>
                    <td className="py-2.5 text-right">
                      {p.status !== "archived" && (
                        <Link
                          href={`/order-forms/new?product=${p.id}`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Buat Order Form
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
