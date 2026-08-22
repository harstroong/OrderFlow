import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { listSelectableProducts } from "@/lib/order-forms/queries";
import { OrderFormCreateForm } from "@/components/order-forms/order-form-create-form";

export const metadata: Metadata = {
  title: "Buat Order Form - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];

export default async function NewOrderFormPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const { product } = await searchParams;

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) redirect("/login");
  if (!EDITOR_ROLES.includes(ctx.role)) redirect("/order-forms");

  const products = await listSelectableProducts(supabase, ctx.workspaceId);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/order-forms" className="text-sm text-muted-foreground hover:underline">
          &larr; Kembali ke Order Forms
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-ink">Buat Order Form</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Buat form pesanan publik untuk salah satu produk kamu. Pengaturan lanjutan dan kolom
          kustom bisa ditambahkan setelah form dibuat.
        </p>
      </div>

      <OrderFormCreateForm products={products} defaultProductId={product} />
    </div>
  );
}
