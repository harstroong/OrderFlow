import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { getProductById } from "@/lib/products/queries";
import { ProductForm } from "@/components/products/product-form";
import { updateProductAction } from "@/lib/actions/products";

export const metadata: Metadata = {
  title: "Edit Produk - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) notFound();

  const product = await getProductById(supabase, ctx.workspaceId, id);
  if (!product) notFound();

  // Archived products are locked (see ProductActions) — no edit entry point.
  if (product.status === "archived") {
    redirect(`/products/${id}`);
  }

  if (!EDITOR_ROLES.includes(ctx.role)) {
    redirect(`/products/${id}`);
  }

  const boundAction = updateProductAction.bind(null, id);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href={`/products/${id}`} className="text-sm text-muted-foreground hover:underline">
          &larr; Kembali ke Detail Produk
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-ink">Edit Produk</h1>
        <p className="mt-1 text-sm text-muted-foreground">{product.name}</p>
      </div>

      <ProductForm
        mode="edit"
        action={boundAction}
        initialValues={{
          name: product.name,
          slug: product.slug,
          description: product.description ?? "",
          type: product.type,
          price: product.price,
          status: product.status,
          coverImageUrl: product.coverImageUrl,
          file: product.file
            ? { fileName: product.file.fileName, fileSize: product.file.fileSize }
            : null,
        }}
      />
    </div>
  );
}
