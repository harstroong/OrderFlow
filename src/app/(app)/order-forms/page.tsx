import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { listOrderForms } from "@/lib/order-forms/queries";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/dashboard/empty-state";
import { OrderFormStatusBadge } from "@/components/ui/badge";
import { OrderFormRowActions } from "@/components/order-forms/order-form-row-actions";

export const metadata: Metadata = {
  title: "Order Forms - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const ADMIN_ROLES = ["owner", "admin"];

export default async function OrderFormsPage({
  searchParams,
}: {
  searchParams: Promise<{
    created?: string;
    duplicated?: string;
    deleted?: string;
    archived?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  const forms = ctx ? await listOrderForms(supabase, ctx.workspaceId) : [];

  const canEdit = ctx ? EDITOR_ROLES.includes(ctx.role) : false;
  const canDelete = ctx ? ADMIN_ROLES.includes(ctx.role) : false;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Order Forms</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Buat form pesanan publik untuk produk kamu dan bagikan linknya ke pelanggan.
          </p>
        </div>
        {canEdit && (
          <Link
            href="/order-forms/new"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Buat Order Form
          </Link>
        )}
      </div>

      {params.created === "1" && <Alert variant="success">Order form berhasil dibuat.</Alert>}
      {params.duplicated === "1" && <Alert variant="success">Order form berhasil diduplikasi.</Alert>}
      {params.deleted === "1" && <Alert variant="success">Order form berhasil dihapus.</Alert>}
      {params.archived === "1" && (
        <Alert variant="info">
          Order form sudah pernah dipakai untuk pesanan, jadi diarsipkan (bukan dihapus permanen)
          agar riwayat pesanan tetap utuh.
        </Alert>
      )}

      {forms.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            message="Belum ada order form. Buat order form pertama kamu untuk mulai menerima pesanan."
            ctaLabel={canEdit ? "Buat Order Form" : undefined}
            href={canEdit ? "/order-forms/new" : undefined}
          />
        </Card>
      ) : (
        <Card className="p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Nama</th>
                  <th className="pb-2 font-medium">Produk</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Slug</th>
                  <th className="pb-2 font-medium">Dibuat</th>
                  <th className="pb-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {forms.map((f) => (
                  <tr key={f.id} className="border-b border-border last:border-0">
                    <td className="py-2.5">
                      <Link href={`/order-forms/${f.id}`} className="font-medium text-ink hover:underline">
                        {f.name}
                      </Link>
                    </td>
                    <td className="py-2.5 text-ink">{f.productName}</td>
                    <td className="py-2.5">
                      <OrderFormStatusBadge status={f.status} />
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">/{f.slug}</td>
                    <td className="py-2.5 text-xs text-muted-foreground">{formatDate(f.createdAt)}</td>
                    <td className="py-2.5">
                      <OrderFormRowActions
                        orderFormId={f.id}
                        slug={f.slug}
                        status={f.status}
                        canEdit={canEdit}
                        canDelete={canDelete}
                      />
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
