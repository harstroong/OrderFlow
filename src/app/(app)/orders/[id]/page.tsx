import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { getOrderDetail } from "@/lib/orders/queries";
import { Card } from "@/components/ui/card";
import {
  PaymentStatusBadge,
  OrderStatusBadge,
  FulfillmentStatusBadge,
} from "@/components/ui/badge";
import { OrderDetailActions } from "@/components/orders/order-detail-actions";
import { formatIDR } from "@/lib/currency";

export const metadata: Metadata = {
  title: "Detail Order - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];

const PAYMENT_PROVIDER_LABEL: Record<string, string> = {
  duitku: "Duitku",
  midtrans: "Midtrans",
};

function formatDateTime(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) notFound();

  const order = await getOrderDetail(supabase, ctx.workspaceId, id);
  if (!order) notFound();

  const canEdit = EDITOR_ROLES.includes(ctx.role);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const accessLink = `${siteUrl}/download/${encodeURIComponent(order.publicReference)}?token=${order.customerAccessToken}`;
  const hasDigitalItems = order.items.some((i) => i.productType === "digital");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/orders" className="text-sm text-muted-foreground hover:underline">
          &larr; Kembali ke Orders
        </Link>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-lg font-semibold text-ink">{order.publicReference}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Dibuat {formatDateTime(order.createdAt)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
            {hasDigitalItems && (
              <FulfillmentStatusBadge
                status={
                  order.items.find((i) => i.productType === "digital")?.fulfillment?.status ?? "pending"
                }
              />
            )}
            {order.archived && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                Diarsipkan
              </span>
            )}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Total</dt>
            <dd className="font-medium text-ink">{formatIDR(order.total)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Subtotal</dt>
            <dd className="font-medium text-ink">{formatIDR(order.subtotal)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Dibayar pada</dt>
            <dd className="font-medium text-ink">{formatDateTime(order.paidAt)}</dd>
          </div>
        </dl>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Pelanggan</p>
        {order.customer ? (
          <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Nama</dt>
              <dd className="font-medium text-ink">{order.customer.name || "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Email</dt>
              <dd className="font-medium text-ink">{order.customer.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Telepon</dt>
              <dd className="font-medium text-ink">{order.customer.phone || "-"}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Data pelanggan tidak tersedia.</p>
        )}
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Produk</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">Produk</th>
                <th className="pb-2 text-right font-medium">Qty</th>
                <th className="pb-2 text-right font-medium">Harga</th>
                <th className="pb-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0">
                  <td className="py-2.5">
                    <span className="block font-medium text-ink">{item.productName}</span>
                    <span className="block text-xs text-muted-foreground">
                      {item.productType === "digital" ? "Digital" : item.productType === "physical" ? "Fisik" : "-"}
                    </span>
                  </td>
                  <td className="py-2.5 text-right text-ink">{item.quantity}</td>
                  <td className="py-2.5 text-right text-ink">{formatIDR(item.unitPrice)}</td>
                  <td className="py-2.5 text-right font-medium text-ink">{formatIDR(item.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {order.payment && (
        <Card className="p-5">
          <p className="text-sm font-semibold text-ink">Pembayaran</p>
          <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Provider</dt>
              <dd className="font-medium text-ink">
                {PAYMENT_PROVIDER_LABEL[order.payment.provider] ?? order.payment.provider}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Reference Provider</dt>
              <dd className="font-mono text-xs font-medium text-ink">
                {order.payment.providerReference ?? "-"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Status</dt>
              <dd className="font-medium text-ink">{order.payment.status}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Metode</dt>
              <dd className="font-medium text-ink">{order.payment.paymentMethod ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Dibayar pada</dt>
              <dd className="font-medium text-ink">{formatDateTime(order.payment.paidAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Kedaluwarsa</dt>
              <dd className="font-medium text-ink">{formatDateTime(order.payment.expiresAt)}</dd>
            </div>
          </dl>
        </Card>
      )}

      {(order.orderForm || order.formFields.length > 0) && (
        <Card className="p-5">
          <p className="text-sm font-semibold text-ink">Order Form</p>
          {order.orderForm && (
            <p className="mt-1 text-sm text-muted-foreground">{order.orderForm.name}</p>
          )}
          {order.formFields.length > 0 ? (
            <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              {order.formFields.map((f) => (
                <div key={f.label}>
                  <dt className="text-xs text-muted-foreground">{f.label}</dt>
                  <dd className="break-words font-medium text-ink">{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Tidak ada kolom kustom yang diisi.</p>
          )}
        </Card>
      )}

      {hasDigitalItems && (
        <Card className="p-5">
          <p className="text-sm font-semibold text-ink">Fulfillment Digital</p>
          <div className="mt-3 space-y-4">
            {order.items
              .filter((i) => i.productType === "digital")
              .map((item) => (
                <div key={item.id} className="rounded-lg border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{item.productName}</p>
                    <FulfillmentStatusBadge status={item.fulfillment?.status ?? "pending"} />
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                    <div>
                      <dt>Tersedia sejak</dt>
                      <dd className="text-ink">{formatDateTime(item.fulfillment?.availableAt ?? null)}</dd>
                    </div>
                    <div>
                      <dt>Terakhir diunduh</dt>
                      <dd className="text-ink">
                        {formatDateTime(item.fulfillment?.lastDownloadedAt ?? null)}
                      </dd>
                    </div>
                    <div>
                      <dt>Jumlah unduhan</dt>
                      <dd className="text-ink">{item.fulfillment?.downloadCount ?? 0}</dd>
                    </div>
                    <div>
                      <dt>File</dt>
                      <dd className="text-ink">{item.files.length}</dd>
                    </div>
                  </dl>
                  {item.files.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-ink">
                      {item.files.map((f) => (
                        <li key={f.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">{f.fileName}</span>
                          <span className="shrink-0 text-muted-foreground">{formatBytes(f.fileSize)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
          </div>
        </Card>
      )}

      <Card className="p-5">
        <p className="mb-3 text-sm font-semibold text-ink">Aksi</p>
        <OrderDetailActions
          orderId={order.id}
          reference={order.publicReference}
          accessLink={accessLink}
          archived={order.archived}
          canEdit={canEdit}
        />
      </Card>
    </div>
  );
}
