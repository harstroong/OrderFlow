import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/products/product-form";
import { createProductAction } from "@/lib/actions/products";

export const metadata: Metadata = {
  title: "Tambah Produk - OrderFlow",
};

export default function NewProductPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/products" className="text-sm text-muted-foreground hover:underline">
          &larr; Kembali ke Produk
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-ink">Tambah Produk</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Buat produk digital atau fisik baru untuk workspace kamu.
        </p>
      </div>

      <ProductForm mode="create" action={createProductAction} />
    </div>
  );
}
