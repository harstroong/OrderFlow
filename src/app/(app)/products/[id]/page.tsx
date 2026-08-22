import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { getProductById } from "@/lib/products/queries";
import { getDigitalFileSignedUrl } from "@/lib/storage/products";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { ProductStatusBadge, ProductTypeBadge } from "@/components/ui/badge";
import { ProductActions } from "@/components/products/product-actions";
import { formatIDR } from "@/lib/currency";

export const metadata: Metadata = {
  title: "Detail Produk - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const ADMIN_ROLES = ["owner", "admin"];

function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; updated?: string; archived?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) notFound();

  const product = await getProductById(supabase, ctx.workspaceId, id);
  if (!product) notFound();

  const fileDownloadUrl = product.file
    ? await getDigitalFileSignedUrl(supabase, product.file.storagePath)
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/products" className="text-sm text-muted-foreground hover:underline">
          &larr; Kembali ke Produk
        </Link>
      </div>

      {sp.created === "1" && <Alert variant="success">Produk berhasil dibuat.</Alert>}
      {sp.updated === "1" && <Alert variant="success">Perubahan produk berhasil disimpan.</Alert>}
      {sp.archived === "1" && (
        <Alert variant="info">
          Produk sudah pernah dipakai di pesanan, jadi diarsipkan (bukan dihapus permanen) agar
          riwayat pesanan tetap utuh.
        </Alert>
      )}

      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
            {product.coverImageUrl ? (
              <Image
                src={product.coverImageUrl}
                alt=""
                width={96}
                height={96}
                className="h-24 w-24 object-cover"
              />
            ) : (
              <span className="text-xs text-muted-foreground">Tanpa cover</span>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-ink">{product.name}</h1>
              <ProductStatusBadge status={product.status} />
              <ProductTypeBadge type={product.type} />
            </div>
            <p className="text-sm text-muted-foreground">/{product.slug}</p>
            <p className="text-xl font-semibold text-ink">{formatIDR(product.price)}</p>
          </div>
        </div>

        {product.description && (
          <p className="mt-4 whitespace-pre-wrap text-sm text-ink">{product.description}</p>
        )}

        <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Dibuat</dt>
            <dd className="font-medium text-ink">{formatDate(product.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Terakhir diubah</dt>
            <dd className="font-medium text-ink">{formatDate(product.updatedAt)}</dd>
          </div>
        </dl>
      </Card>

      {product.type === "digital" && (
        <Card className="p-5">
          <p className="text-sm font-semibold text-ink">File digital</p>
          {product.file ? (
            <div className="mt-2 flex items-center justify-between gap-3 text-sm">
              <div className="min-w-0">
                <p className="truncate text-ink">{product.file.fileName}</p>
                <p className="text-xs text-muted-foreground">
                  {formatBytes(product.file.fileSize)}
                </p>
              </div>
              {fileDownloadUrl && (
                <a
                  href={fileDownloadUrl}
                  className="shrink-0 text-sm font-medium text-primary hover:underline"
                >
                  Unduh
                </a>
              )}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Belum ada file yang diunggah.</p>
          )}
        </Card>
      )}

      <Card className="p-5">
        <p className="mb-3 text-sm font-semibold text-ink">Kelola produk</p>
        <ProductActions
          productId={product.id}
          status={product.status}
          canEdit={EDITOR_ROLES.includes(ctx.role)}
          canDelete={ADMIN_ROLES.includes(ctx.role)}
        />
      </Card>

      {product.status !== "archived" && EDITOR_ROLES.includes(ctx.role) && (
        <Card className="p-5">
          <p className="text-sm font-semibold text-ink">Order form</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Buat form pesanan publik untuk produk ini agar pelanggan bisa langsung memesan lewat
            link.
          </p>
          <Link
            href={`/order-forms/new?product=${product.id}`}
            className="mt-3 inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Buat Order Form
          </Link>
        </Card>
      )}
    </div>
  );
}
