"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/lib/actions/order-forms";
import type { OrderFormDetail } from "@/lib/order-forms/queries";
import type { OrderFormFieldValues } from "@/lib/validations/order-forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { FieldBuilder } from "./field-builder";
import { OrderFormPreview } from "./order-form-preview";
import { slugify } from "@/lib/utils";

const initialState: ActionState = {};

export function OrderFormEditor({
  orderForm,
  action,
}: {
  orderForm: OrderFormDetail;
  action: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  const [name, setName] = useState(orderForm.name);
  const [slug, setSlug] = useState(orderForm.slug);
  const [description, setDescription] = useState(orderForm.description ?? "");
  const [title, setTitle] = useState(orderForm.title);
  const [subtitle, setSubtitle] = useState(orderForm.subtitle ?? "");
  const [buttonText, setButtonText] = useState(orderForm.buttonText);
  const [successTitle, setSuccessTitle] = useState(orderForm.successTitle);
  const [successMessage, setSuccessMessage] = useState(orderForm.successMessage);
  const [collectName, setCollectName] = useState(orderForm.collectName);
  const [collectPhone, setCollectPhone] = useState(orderForm.collectPhone);
  const [collectAddress, setCollectAddress] = useState(orderForm.collectAddress);
  const [primaryColor, setPrimaryColor] = useState(orderForm.primaryColor);
  const [backgroundColor, setBackgroundColor] = useState(orderForm.backgroundColor);
  const [showProductCover, setShowProductCover] = useState(orderForm.showProductCover);
  const [showProductDescription, setShowProductDescription] = useState(
    orderForm.showProductDescription,
  );
  const [showPrice, setShowPrice] = useState(orderForm.showPrice);
  const [showSecureBadge, setShowSecureBadge] = useState(orderForm.showSecureBadge);
  const [redirectAfterSubmit, setRedirectAfterSubmit] = useState(
    orderForm.redirectAfterSubmit ?? "",
  );
  const [fields, setFields] = useState<OrderFormFieldValues[]>(
    orderForm.fields.map((f) => ({
      id: f.id,
      label: f.label,
      fieldType: f.fieldType,
      name: f.name,
      placeholder: f.placeholder ?? "",
      required: f.required,
      options: f.options ?? [],
      sortOrder: f.sortOrder,
    })),
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
      <form action={formAction} className="space-y-6" noValidate>
        <input type="hidden" name="fields_json" value={JSON.stringify(fields)} />

        {state.error && <Alert variant="error">{state.error}</Alert>}
        {state.success && state.message && <Alert variant="success">{state.message}</Alert>}

        <Card className="space-y-4 p-5">
          <p className="text-sm font-semibold text-ink">Informasi dasar</p>

          <div>
            <Label htmlFor="name">Nama form</Label>
            <Input
              id="name"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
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
              onChange={(e) => setSlug(slugify(e.target.value))}
              required
              minLength={3}
              maxLength={160}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
            />
            <p className="mt-1 text-xs text-muted-foreground">URL publik: /f/{slug}</p>
          </div>

          <div>
            <Label htmlFor="description">Catatan internal (opsional)</Label>
            <Textarea
              id="description"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={2000}
            />
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <p className="text-sm font-semibold text-ink">Tampilan halaman form</p>

          <div>
            <Label htmlFor="title">Judul</Label>
            <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          </div>

          <div>
            <Label htmlFor="subtitle">Subjudul</Label>
            <Input
              id="subtitle"
              name="subtitle"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              maxLength={200}
            />
          </div>

          <div>
            <Label htmlFor="button_text">Teks tombol</Label>
            <Input
              id="button_text"
              name="button_text"
              value={buttonText}
              onChange={(e) => setButtonText(e.target.value)}
              required
              maxLength={60}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="primary_color">Warna utama</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-11 w-11 shrink-0 rounded-lg border border-border"
                  aria-label="Pilih warna utama"
                />
                <Input
                  id="primary_color"
                  name="primary_color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  maxLength={7}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="background_color">Warna latar</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  className="h-11 w-11 shrink-0 rounded-lg border border-border"
                  aria-label="Pilih warna latar"
                />
                <Input
                  id="background_color"
                  name="background_color"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  maxLength={7}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="show_product_cover"
                value="1"
                checked={showProductCover}
                onChange={(e) => setShowProductCover(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              Tampilkan gambar cover produk
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="show_product_description"
                value="1"
                checked={showProductDescription}
                onChange={(e) => setShowProductDescription(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              Tampilkan deskripsi produk
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="show_price"
                value="1"
                checked={showPrice}
                onChange={(e) => setShowPrice(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              Tampilkan harga
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="show_secure_badge"
                value="1"
                checked={showSecureBadge}
                onChange={(e) => setShowSecureBadge(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              Tampilkan badge &quot;Transaksi Aman&quot;
            </label>
          </div>
        </Card>

        <Card className="space-y-3 p-5">
          <p className="text-sm font-semibold text-ink">Data pelanggan</p>
          <p className="text-xs text-muted-foreground">
            Email selalu wajib diisi di setiap pesanan, jadi tidak bisa dimatikan.
          </p>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              name="collect_name"
              value="1"
              checked={collectName}
              onChange={(e) => setCollectName(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Nama
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked disabled className="h-4 w-4 rounded border-border" />
            Email (selalu aktif)
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              name="collect_phone"
              value="1"
              checked={collectPhone}
              onChange={(e) => setCollectPhone(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Nomor telepon
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              name="collect_address"
              value="1"
              checked={collectAddress}
              onChange={(e) => setCollectAddress(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Alamat
          </label>
        </Card>

        <Card className="space-y-4 p-5">
          <p className="text-sm font-semibold text-ink">Kolom kustom</p>
          <FieldBuilder fields={fields} onChange={setFields} />
        </Card>

        <Card className="space-y-4 p-5">
          <p className="text-sm font-semibold text-ink">Setelah pesanan dibuat</p>
          <div>
            <Label htmlFor="success_title">Judul halaman sukses</Label>
            <Input
              id="success_title"
              name="success_title"
              value={successTitle}
              onChange={(e) => setSuccessTitle(e.target.value)}
              required
              maxLength={200}
            />
          </div>
          <div>
            <Label htmlFor="success_message">Pesan halaman sukses</Label>
            <Textarea
              id="success_message"
              name="success_message"
              value={successMessage}
              onChange={(e) => setSuccessMessage(e.target.value)}
              required
              rows={3}
              maxLength={1000}
            />
          </div>
          <div>
            <Label htmlFor="redirect_after_submit">Redirect setelah sukses (opsional)</Label>
            <Input
              id="redirect_after_submit"
              name="redirect_after_submit"
              value={redirectAfterSubmit}
              onChange={(e) => setRedirectAfterSubmit(e.target.value)}
              placeholder="https://"
              maxLength={500}
            />
          </div>
        </Card>

        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
          {isPending ? "Menyimpan..." : "Simpan Perubahan"}
        </Button>
      </form>

      <div className="space-y-3 lg:sticky lg:top-6">
        <p className="text-sm font-semibold text-ink">Pratinjau</p>
        <OrderFormPreview
          title={title || name}
          subtitle={subtitle}
          buttonText={buttonText}
          primaryColor={primaryColor}
          backgroundColor={backgroundColor}
          showProductCover={showProductCover}
          showProductDescription={showProductDescription}
          showPrice={showPrice}
          showSecureBadge={showSecureBadge}
          collectName={collectName}
          collectPhone={collectPhone}
          collectAddress={collectAddress}
          product={orderForm.product}
          fields={fields}
        />
      </div>
    </div>
  );
}
