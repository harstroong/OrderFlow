import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { listProducts } from "@/lib/products/queries";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { ProductStatusBadge } from "@/components/ui/badge";
import { formatIDR } from "@/lib/currency";

export const metadata: Metadata = {
  title: "Courses - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];

/**
 * Milestone 4 — Courses activation. Inspection confirmed there is no
 * `courses`/`lessons`/`modules` table anywhere in the schema (migrations
 * 0001-0011 / remote `list_tables`). The Phase 2 `products.type` check
 * constraint originally included 'course' as one of several category
 * placeholders (ebook/course/template/pdf/video/membership/other), but
 * Phase 3 explicitly dropped it in favor of a plain 'digital'/'physical'
 * delivery-type distinction — the migration's own comment states the old
 * categories had "zero real rows and no UI ever built against it." So the
 * codebase's own history already answered whether a distinct course concept
 * exists: it was considered once, then deliberately abandoned.
 *
 * What *does* exist and legitimately supports this nav entry: `products`
 * (type='digital') + `product_files` (the deliverable) + `order_fulfillments`
 * / `download_events` (customer entitlement + download tracking, Phase 6).
 * `/products/[id]` already manages upload, download link, and lifecycle for
 * every digital product. This page reuses that exact same data
 * (`listProducts`, filtered to `type === "digital"` — zero new query, zero
 * new table, zero new action) and frames it as the seller's catalog of
 * sellable digital content, linking every row back to the existing
 * `/products/[id]` for management. There is no lesson/module/chapter
 * hierarchy, no progress tracking, and no enrollment model in the schema,
 * so none of that is implied or faked here — this is intentionally a thin,
 * honestly-labeled catalog view, not a course builder. See
 * docs/milestone4-courses-report.md.
 */
export default async function CoursesPage() {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  const products = ctx ? await listProducts(supabase, ctx.workspaceId) : [];
  const courses = products.filter((p) => p.type === "digital");

  const canEdit = ctx ? EDITOR_ROLES.includes(ctx.role) : false;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Courses</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Produk digital yang bisa kamu jual sebagai konten yang diunduh pelanggan. Dibuat dan
            dikelola lewat Produk.
          </p>
        </div>
        {canEdit && (
          <Link
            href="/products/new"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Tambah Produk Digital
          </Link>
        )}
      </div>

      {courses.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            message="Belum ada produk digital. Tambahkan produk digital pertama kamu untuk mulai menjual konten yang bisa diunduh pelanggan."
            ctaLabel={canEdit ? "Tambah Produk Digital" : undefined}
            href={canEdit ? "/products/new" : undefined}
          />
        </Card>
      ) : (
        <Card className="p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Produk</th>
                  <th className="pb-2 text-right font-medium">Harga</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium">Dibuat</th>
                  <th className="pb-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c.id} className="border-b border-border last:border-0">
                    <td className="py-2.5">
                      <Link
                        href={`/products/${c.id}`}
                        className="flex items-center gap-3 text-ink hover:underline"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                          {c.coverImageUrl ? (
                            <Image
                              src={c.coverImageUrl}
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
                          <span className="block font-medium">{c.name}</span>
                          <span className="block text-xs text-muted-foreground">{c.slug}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                      {formatIDR(c.price)}
                    </td>
                    <td className="py-2.5">
                      <ProductStatusBadge status={c.status} />
                    </td>
                    <td className="py-2.5 text-right text-xs text-muted-foreground">
                      {formatDate(c.createdAt)}
                    </td>
                    <td className="py-2.5 text-right">
                      {canEdit ? (
                        <Link
                          href={`/products/${c.id}`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Kelola &rarr;
                        </Link>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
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
