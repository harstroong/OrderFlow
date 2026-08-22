import { Card } from "@/components/ui/card";
import { formatIDR } from "@/lib/currency";
import type { OrderFormFieldValues } from "@/lib/validations/order-forms";
import type { OrderFormProductSummary } from "@/lib/order-forms/queries";

/**
 * Non-functional visual mock of what /f/[slug] will render, driven live by
 * the editor's in-memory state (not a real submission). Uses inline styles
 * for primary/background color since those are user-chosen hex values, not
 * design tokens.
 */
export function OrderFormPreview({
  title,
  subtitle,
  buttonText,
  primaryColor,
  backgroundColor,
  showProductCover,
  showProductDescription,
  showPrice,
  showSecureBadge,
  collectName,
  collectPhone,
  collectAddress,
  product,
  fields,
}: {
  title: string;
  subtitle: string;
  buttonText: string;
  primaryColor: string;
  backgroundColor: string;
  showProductCover: boolean;
  showProductDescription: boolean;
  showPrice: boolean;
  showSecureBadge: boolean;
  collectName: boolean;
  collectPhone: boolean;
  collectAddress: boolean;
  product: OrderFormProductSummary;
  fields: OrderFormFieldValues[];
}) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="max-h-[720px] overflow-y-auto p-6" style={{ backgroundColor }}>
        <div className="mx-auto max-w-sm space-y-4">
          {showProductCover && product.coverImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.coverImageUrl}
              alt=""
              className="h-40 w-full rounded-xl object-cover"
            />
          )}

          <div>
            <h2 className="text-lg font-semibold text-slate-900">{title || "Judul Form"}</h2>
            {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          </div>

          {showProductDescription && product.description && (
            <p className="text-sm text-slate-600">{product.description}</p>
          )}

          {showPrice && <p className="text-xl font-semibold text-slate-900">{formatIDR(product.price)}</p>}

          <div className="space-y-3">
            {collectName && <PreviewField label="Nama" />}
            <PreviewField label="Email" />
            {collectPhone && <PreviewField label="Nomor Telepon" />}
            {collectAddress && <PreviewField label="Alamat" textarea />}
            {fields.map((f, i) => (
              <PreviewField
                key={f.id ?? i}
                label={f.label || "Kolom kustom"}
                textarea={f.fieldType === "textarea"}
                select={f.fieldType === "select"}
                options={f.options}
              />
            ))}
          </div>

          <button
            type="button"
            disabled
            className="h-11 w-full rounded-lg text-sm font-medium text-white"
            style={{ backgroundColor: primaryColor || "#4338ca" }}
          >
            {buttonText || "Beli Sekarang"}
          </button>

          {showSecureBadge && (
            <p className="text-center text-xs text-slate-400">🔒 Transaksi aman</p>
          )}
        </div>
      </div>
    </Card>
  );
}

function PreviewField({
  label,
  textarea,
  select,
  options,
}: {
  label: string;
  textarea?: boolean;
  select?: boolean;
  options?: string[];
}) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-slate-600">{label}</p>
      {select ? (
        <div className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm leading-10 text-slate-400">
          {options && options.length > 0 ? options[0] : "Pilih opsi"}
        </div>
      ) : textarea ? (
        <div className="h-16 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-300" />
      ) : (
        <div className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm leading-10 text-slate-300" />
      )}
    </div>
  );
}
