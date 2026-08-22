import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { listOrderForms } from "@/lib/order-forms/queries";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { OrderFormStatusBadge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Landing Pages - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];

/**
 * Milestone 3 — Landing Pages activation. Inspection confirmed there is no
 * separate `landing_pages` table anywhere in the schema (migrations
 * 0001-0011 / remote `list_tables`): `order_forms` already IS the
 * single-product public landing page — it owns `title`/`subtitle`,
 * `primary_color`/`background_color`, `show_product_cover`/`show_price`/
 * `show_secure_badge`, and is served publicly at `/f/[slug]` once
 * `status = 'active'` (RLS `order_forms_select_public_active`). `/order-forms`
 * (already active) exposes this same table framed around *building the
 * form*. This page reuses the exact same data (`listOrderForms`, the same
 * query already used by `/order-forms`) but frames it around the *public
 * page* instead: the shareable link, its live status, and the product it
 * sells. No new table, no new server action, no new mutation — creating,
 * editing, duplicating, archiving, and deleting all continue to happen only
 * on `/order-forms`, so there is exactly one CRUD/permission surface for
 * this entity, not two. See docs/milestone3-landing-pages-report.md.
 */
export default async function LandingPagesPage() {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  const forms = ctx ? await listOrderForms(supabase, ctx.workspaceId) : [];

  const canEdit = ctx ? EDITOR_ROLES.includes(ctx.role) : false;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Landing Pages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Halaman publik untuk memasarkan &amp; menjual produk kamu. Dibuat dan diedit lewat Order
            Forms.
          </p>
        </div>
        {canEdit && (
          <Link
            href="/order-forms/new"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Buat Landing Page
          </Link>
        )}
      </div>

      {forms.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            message="Belum ada landing page. Buat order form pertama kamu untuk mendapatkan halaman publik yang bisa dibagikan ke pelanggan."
            ctaLabel={canEdit ? "Buat Landing Page" : undefined}
            href={canEdit ? "/order-forms/new" : undefined}
          />
        </Card>
      ) : (
        <Card className="p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Halaman</th>
                  <th className="pb-2 font-medium">Produk</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Link Publik</th>
                  <th className="pb-2 font-medium">Dibuat</th>
                  <th className="pb-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {forms.map((f) => (
                  <tr key={f.id} className="border-b border-border last:border-0">
                    <td className="py-2.5 font-medium text-ink">{f.name}</td>
                    <td className="py-2.5 text-ink">{f.productName}</td>
                    <td className="py-2.5">
                      <OrderFormStatusBadge status={f.status} />
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">
                      {f.status === "active" ? (
                        <a
                          href={`/f/${f.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-primary hover:underline"
                        >
                          /f/{f.slug}
                        </a>
                      ) : (
                        <span>/f/{f.slug} &mdash; belum aktif</span>
                      )}
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">{formatDate(f.createdAt)}</td>
                    <td className="py-2.5 text-right">
                      {canEdit ? (
                        <Link
                          href={`/order-forms/${f.id}`}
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
