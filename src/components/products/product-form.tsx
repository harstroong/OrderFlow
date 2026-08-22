"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import type { ActionState } from "@/lib/actions/products";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { slugify } from "@/lib/utils";
import { PRODUCT_TYPES } from "@/lib/validations/products";

const initialState: ActionState = {};

export interface ProductFormInitialValues {
  name: string;
  slug: string;
  description: string;
  type: "digital" | "physical";
  price: number;
  status: "draft" | "active";
  coverImageUrl: string | null;
  file: { fileName: string; fileSize: number } | null;
}

function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export function ProductForm({
  mode,
  action,
  initialValues,
}: {
  mode: "create" | "edit";
  action: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
  initialValues?: ProductFormInitialValues;
}) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  const [name, setName] = useState(initialValues?.name ?? "");
  const [slug, setSlug] = useState(initialValues?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [type, setType] = useState<(typeof PRODUCT_TYPES)[number]>(
    initialValues?.type ?? "digital",
  );
  const [removeCover, setRemoveCover] = useState(false);
  const [coverPreview, setCoverPreview] = useState<string | null>(
    initialValues?.coverImageUrl ?? null,
  );

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  }

  function handleCoverChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRemoveCover(false);
    const reader = new FileReader();
    reader.onload = () => setCoverPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.error && <Alert variant="error">{state.error}</Alert>}

      <Card className="space-y-4 p-5">
        <p className="text-sm font-semibold text-ink">Informasi produk</p>

        <div>
          <Label htmlFor="name">Nama produk</Label>
          <Input
            id="name"
            name="name"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Contoh: Ebook Belajar Investasi"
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
            placeholder="ebook-belajar-investasi"
            required
            minLength={3}
            maxLength={160}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Huruf kecil, angka, dan tanda hubung saja. Dipakai di URL produk.
          </p>
        </div>

        <div>
          <Label htmlFor="description">Deskripsi</Label>
          <Textarea
            id="description"
            name="description"
            defaultValue={initialValues?.description ?? ""}
            placeholder="Jelaskan produk kamu (opsional)"
            rows={4}
            maxLength={5000}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="type">Tipe produk</Label>
            <Select
              id="type"
              name="type"
              value={type}
              onChange={(e) => setType(e.target.value as (typeof PRODUCT_TYPES)[number])}
            >
              <option value="digital">Digital</option>
              <option value="physical">Fisik</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="status">Status</Label>
            <Select id="status" name="status" defaultValue={initialValues?.status ?? "draft"}>
              <option value="draft">Draft</option>
              <option value="active">Aktif</option>
            </Select>
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <p className="text-sm font-semibold text-ink">Harga</p>
        <div>
          <Label htmlFor="price">Harga (IDR)</Label>
          <Input
            id="price"
            name="price"
            type="number"
            min={0}
            step="0.01"
            defaultValue={initialValues?.price ?? 0}
            required
          />
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <p className="text-sm font-semibold text-ink">Gambar cover</p>
        <p className="text-xs text-muted-foreground">
          JPG, PNG, atau WEBP, maksimal 5 MB. Opsional.
        </p>

        {coverPreview && !removeCover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverPreview}
            alt="Preview cover"
            className="h-32 w-32 rounded-lg border border-border object-cover"
          />
        )}

        <Input id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleCoverChange} />

        {mode === "edit" && initialValues?.coverImageUrl && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              name="remove_cover"
              value="1"
              checked={removeCover}
              onChange={(e) => {
                setRemoveCover(e.target.checked);
                if (e.target.checked) setCoverPreview(null);
                else setCoverPreview(initialValues.coverImageUrl);
              }}
            />
            Hapus gambar cover saat ini
          </label>
        )}
      </Card>

      {type === "digital" && (
        <Card className="space-y-4 p-5">
          <p className="text-sm font-semibold text-ink">File digital</p>
          <p className="text-xs text-muted-foreground">
            PDF, ZIP, MP4, DOCX, XLSX, dan sejenisnya, maksimal 200 MB.
          </p>

          {initialValues?.file && (
            <p className="text-sm text-ink">
              File saat ini: <span className="font-medium">{initialValues.file.fileName}</span>{" "}
              <span className="text-muted-foreground">
                ({formatBytes(initialValues.file.fileSize)})
              </span>
            </p>
          )}

          <Input id="digital_file" name="digital_file" type="file" />
          <p className="text-xs text-muted-foreground">
            {initialValues?.file
              ? "Unggah file baru untuk mengganti file yang sudah ada."
              : "Kosongkan jika belum siap mengunggah file."}
          </p>
        </Card>
      )}

      <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
        {isPending
          ? "Menyimpan..."
          : mode === "create"
            ? "Simpan Produk"
            : "Simpan Perubahan"}
      </Button>
    </form>
  );
}
