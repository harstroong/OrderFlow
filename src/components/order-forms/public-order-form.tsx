"use client";

import { useActionState } from "react";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { formatIDR } from "@/lib/currency";
import type { OrderFormDetail, OrderFormFieldDef } from "@/lib/order-forms/queries";
import type { SubmitState } from "@/lib/actions/order-form-submissions";

const initialState: SubmitState = {};

export function PublicOrderForm({
  orderForm,
  action,
}: {
  orderForm: OrderFormDetail;
  action: (prevState: SubmitState, formData: FormData) => Promise<SubmitState>;
}) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const productAvailable = orderForm.product.status === "active";

  return (
    <div className="min-h-screen w-full" style={{ backgroundColor: orderForm.backgroundColor }}>
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8 sm:py-12">
        <div className="space-y-5 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          {orderForm.showProductCover && orderForm.product.coverImageUrl && (
            <Image
              src={orderForm.product.coverImageUrl}
              alt=""
              width={480}
              height={240}
              className="h-40 w-full rounded-xl object-cover sm:h-48"
            />
          )}

          <div>
            <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">{orderForm.title}</h1>
            {orderForm.subtitle && <p className="mt-1 text-sm text-slate-500">{orderForm.subtitle}</p>}
          </div>

          {orderForm.showProductDescription && orderForm.product.description && (
            <p className="whitespace-pre-wrap text-sm text-slate-600">{orderForm.product.description}</p>
          )}

          {orderForm.showPrice && (
            <p className="text-2xl font-semibold text-slate-900">{formatIDR(orderForm.product.price)}</p>
          )}

          {!productAvailable ? (
            <Alert variant="error">
              Produk ini sedang tidak tersedia. Pesanan tidak bisa dibuat saat ini.
            </Alert>
          ) : (
            <form action={formAction} className="space-y-4" noValidate>
              {state.error && <Alert variant="error">{state.error}</Alert>}

              {orderForm.collectName && (
                <div>
                  <Label htmlFor="name">Nama</Label>
                  <Input id="name" name="name" placeholder="Nama lengkap" required maxLength={200} />
                </div>
              )}

              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" placeholder="nama@email.com" required maxLength={200} />
              </div>

              {orderForm.collectPhone && (
                <div>
                  <Label htmlFor="phone">Nomor Telepon</Label>
                  <Input id="phone" name="phone" type="tel" placeholder="08xxxxxxxxxx" required maxLength={30} />
                </div>
              )}

              {orderForm.collectAddress && (
                <div>
                  <Label htmlFor="address">Alamat</Label>
                  <Textarea
                    id="address"
                    name="address"
                    placeholder="Alamat lengkap pengiriman"
                    required
                    rows={3}
                    maxLength={1000}
                  />
                </div>
              )}

              {orderForm.fields.map((field) => (
                <div key={field.id}>
                  <Label htmlFor={`field_${field.name}`}>
                    {field.label}
                    {field.required && <span className="text-danger"> *</span>}
                  </Label>
                  <CustomFieldInput field={field} />
                </div>
              ))}

              <Button
                type="submit"
                disabled={isPending}
                className="w-full text-white hover:opacity-90"
                style={{ backgroundColor: orderForm.primaryColor }}
              >
                {isPending ? "Memproses..." : orderForm.buttonText}
              </Button>

              {orderForm.showSecureBadge && (
                <p className="text-center text-xs text-slate-400">🔒 Transaksi aman</p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function CustomFieldInput({ field }: { field: OrderFormFieldDef }) {
  const id = `field_${field.name}`;
  const name = `field_${field.name}`;

  switch (field.fieldType) {
    case "textarea":
      return (
        <Textarea
          id={id}
          name={name}
          placeholder={field.placeholder ?? ""}
          required={field.required}
          rows={3}
          maxLength={2000}
        />
      );
    case "select":
      return (
        <Select id={id} name={name} required={field.required} defaultValue="">
          <option value="" disabled>
            Pilih salah satu
          </option>
          {(field.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </Select>
      );
    case "checkbox":
      return (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" id={id} name={name} value="1" className="h-4 w-4 rounded border-border" />
          {field.placeholder || "Ya"}
        </label>
      );
    case "number":
      return (
        <Input id={id} name={name} type="number" placeholder={field.placeholder ?? ""} required={field.required} />
      );
    case "email":
      return (
        <Input
          id={id}
          name={name}
          type="email"
          placeholder={field.placeholder ?? ""}
          required={field.required}
          maxLength={200}
        />
      );
    case "phone":
      return (
        <Input
          id={id}
          name={name}
          type="tel"
          placeholder={field.placeholder ?? ""}
          required={field.required}
          maxLength={30}
        />
      );
    default:
      return (
        <Input
          id={id}
          name={name}
          type="text"
          placeholder={field.placeholder ?? ""}
          required={field.required}
          maxLength={500}
        />
      );
  }
}
