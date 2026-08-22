"use client";

import { useActionState, useState } from "react";
import { createOrderFormAction, type ActionState } from "@/lib/actions/order-forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { slugify } from "@/lib/utils";
import { formatIDR } from "@/lib/currency";
import type { SelectableProduct } from "@/lib/order-forms/queries";

const initialState: ActionState = {};

export function OrderFormCreateForm({
  products,
  defaultProductId,
}: {
  products: SelectableProduct[];
  defaultProductId?: string;
}) {
  const [state, formAction, isPending] = useActionState(createOrderFormAction, initialState);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.error && <Alert variant="error">{state.error}</Alert>}

      <Card className="space-y-4 p-5">
        <p className="text-sm font-semibold text-ink">Informasi dasar</p>

        <div>
          <Label htmlFor="name">Nama form</Label>
          <Input
            id="name"
            name="name"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Contoh: Form Pesanan Ebook Investasi"
            required
            minLength={3}
            maxLength={150}
          />
        </div>

        <div>
          <Label htmlFor="slug">Slug</Label>
          <Input
            id="slug"
            name="slug"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder="form-pesanan-ebook-investasi"
            required
            minLength={3}
            maxLength={160}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            URL publik form: /f/{slug || "slug-form"}
          </p>
        </div>

        <div>
          <Label htmlFor="product_id">Produk</Label>
          {products.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada produk aktif. Tambahkan produk terlebih dahulu sebelum membuat order form.
            </p>
          ) : (
            <Select id="product_id" name="product_id" defaultValue={defaultProductId ?? ""} required>
              <option value="" disabled>
                Pilih produk
              </option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatIDR(p.price)}
                </option>
              ))}
            </Select>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="title">Judul di halaman form (opsional)</Label>
            <Input id="title" name="title" placeholder="Kosongkan untuk pakai nama form" maxLength={200} />
          </div>
          <div>
            <Label htmlFor="subtitle">Subjudul (opsional)</Label>
            <Input id="subtitle" name="subtitle" placeholder="Subjudul singkat" maxLength={200} />
          </div>
        </div>

        <div>
          <Label htmlFor="button_text">Teks tombol</Label>
          <Input id="button_text" name="button_text" defaultValue="Beli Sekarang" maxLength={60} required />
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <p className="text-sm font-semibold text-ink">Data pelanggan yang dikumpulkan</p>
        <p className="text-xs text-muted-foreground">
          Email selalu wajib diisi di setiap pesanan, jadi tidak bisa dimatikan. Kolom kustom
          tambahan bisa diatur setelah form dibuat.
        </p>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="collect_name" value="1" defaultChecked className="h-4 w-4 rounded border-border" />
          Nama
        </label>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked disabled className="h-4 w-4 rounded border-border" />
          Email (selalu aktif)
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="collect_phone" value="1" defaultChecked className="h-4 w-4 rounded border-border" />
          Nomor telepon
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="collect_address" value="1" className="h-4 w-4 rounded border-border" />
          Alamat
        </label>
      </Card>

      <Button type="submit" disabled={isPending || products.length === 0} className="w-full sm:w-auto">
        {isPending ? "Membuat..." : "Buat Order Form"}
      </Button>
    </form>
  );
}
