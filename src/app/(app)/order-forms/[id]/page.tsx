import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { getOrderFormById } from "@/lib/order-forms/queries";
import { updateOrderFormSettingsAction } from "@/lib/actions/order-forms";
import { Alert } from "@/components/ui/alert";
import { OrderFormStatusBadge } from "@/components/ui/badge";
import { OrderFormEditor } from "@/components/order-forms/order-form-editor";
import { OrderFormRowActions } from "@/components/order-forms/order-form-row-actions";

export const metadata: Metadata = {
  title: "Edit Order Form - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const ADMIN_ROLES = ["owner", "admin"];

export default async function OrderFormEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; duplicated?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) notFound();

  const orderForm = await getOrderFormById(supabase, ctx.workspaceId, id);
  if (!orderForm) notFound();

  const boundAction = updateOrderFormSettingsAction.bind(null, id);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link href="/order-forms" className="text-sm text-muted-foreground hover:underline">
          &larr; Kembali ke Order Forms
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-ink">{orderForm.name}</h1>
              <OrderFormStatusBadge status={orderForm.status} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">Produk: {orderForm.product.name}</p>
          </div>
          <OrderFormRowActions
            orderFormId={orderForm.id}
            slug={orderForm.slug}
            status={orderForm.status}
            canEdit={EDITOR_ROLES.includes(ctx.role)}
            canDelete={ADMIN_ROLES.includes(ctx.role)}
          />
        </div>
      </div>

      {sp.created === "1" && (
        <Alert variant="success">
          Order form berhasil dibuat sebagai draft. Atur tampilan di bawah, lalu aktifkan saat
          sudah siap.
        </Alert>
      )}
      {sp.duplicated === "1" && (
        <Alert variant="success">
          Order form berhasil diduplikasi sebagai draft baru. Cek pengaturannya di bawah.
        </Alert>
      )}
      {orderForm.status === "draft" && (
        <Alert variant="info">
          Form ini masih draft — belum bisa diakses publik. Aktifkan lewat menu aksi di atas kalau
          sudah siap menerima pesanan.
        </Alert>
      )}

      <OrderFormEditor orderForm={orderForm} action={boundAction} />
    </div>
  );
}
