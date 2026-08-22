import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import {
  getCustomer,
  getCustomerOverview,
  getCustomerOrders,
  getCustomerPurchasedProducts,
  getCustomerNotes,
  getCustomerTimeline,
  getCustomerDownloads,
} from "@/lib/customers/queries";
import { classifyCustomer } from "@/lib/customers/segmentation";
import { Card } from "@/components/ui/card";
import { PaymentStatusBadge, OrderStatusBadge, CustomerSegmentBadge, CustomerInactiveBadge } from "@/components/ui/badge";
import { CustomerProfileForm } from "@/components/customers/customer-profile-form";
import { CustomerNotes } from "@/components/customers/customer-notes";
import { CustomerArchiveToggle } from "@/components/customers/customer-archive-toggle";
import { updateCustomerAction } from "@/lib/actions/customers";
import { formatIDR, formatIDROrEmpty } from "@/lib/currency";

export const metadata: Metadata = {
  title: "Detail Pelanggan - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const ADMIN_ROLES = ["owner", "admin"];

function formatDate(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const TIMELINE_LABEL_PREFIX: Record<string, string> = {
  order_created: "Order dibuat",
  order_paid: "Pembayaran diterima",
  download: "Unduhan file",
};

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) notFound();

  const customer = await getCustomer(supabase, ctx.workspaceId, id);
  if (!customer) notFound();

  const [overview, orders, purchasedProducts, notes, timeline, downloads] = await Promise.all([
    getCustomerOverview(supabase, ctx.workspaceId, id),
    getCustomerOrders(supabase, ctx.workspaceId, id),
    getCustomerPurchasedProducts(supabase, ctx.workspaceId, id),
    getCustomerNotes(supabase, ctx.workspaceId, id),
    getCustomerTimeline(supabase, ctx.workspaceId, id),
    getCustomerDownloads(supabase, ctx.workspaceId, id),
  ]);

  const { segment, isInactive } = classifyCustomer({
    paidOrdersCount: overview.totalOrders,
    totalSpent: overview.totalSpent,
    lastPaidAt: overview.lastPurchaseAt,
  });

  const canEdit = EDITOR_ROLES.includes(ctx.role);
  const canDeleteNotes = ADMIN_ROLES.includes(ctx.role);
  const boundUpdateAction = updateCustomerAction.bind(null, id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/customers" className="text-sm text-muted-foreground hover:underline">
          &larr; Kembali ke Customers
        </Link>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-lg font-semibold text-ink">{customer.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{customer.email}</p>
            {customer.phone && <p className="text-sm text-muted-foreground">{customer.phone}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CustomerSegmentBadge segment={segment} />
            <CustomerInactiveBadge isInactive={isInactive} />
            {customer.archived && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                Diarsipkan
              </span>
            )}
          </div>
        </div>
        <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
          Bergabung {formatDate(customer.createdAt)}
        </p>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Ringkasan</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Total Order Dibayar</dt>
            <dd className="font-medium text-ink">{overview.totalOrders}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Total Belanja</dt>
            <dd className="font-medium text-ink">{formatIDR(overview.totalSpent)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Rata-rata Order (AOV)</dt>
            <dd className="font-medium text-ink">
              {formatIDROrEmpty(overview.averageOrderValue, overview.totalOrders > 0)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Pembelian Pertama</dt>
            <dd className="font-medium text-ink">{formatDate(overview.firstPurchaseAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Pembelian Terakhir</dt>
            <dd className="font-medium text-ink">{formatDate(overview.lastPurchaseAt)}</dd>
          </div>
        </dl>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Profil</p>
        <div className="mt-3">
          <CustomerProfileForm
            action={boundUpdateAction}
            initialValues={{ name: customer.name, email: customer.email, phone: customer.phone ?? "" }}
            canEdit={canEdit}
          />
        </div>
        {canEdit && (
          <div className="mt-4 flex justify-end border-t border-border pt-4">
            <CustomerArchiveToggle customerId={customer.id} archived={customer.archived} />
          </div>
        )}
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Riwayat Order</p>
        {orders.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Belum ada order dari pelanggan ini.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Referensi</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Pembayaran</th>
                  <th className="pb-2 text-right font-medium">Total</th>
                  <th className="pb-2 font-medium">Tanggal</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.orderId} className="border-b border-border last:border-0">
                    <td className="py-2.5">
                      <Link href={`/orders/${o.orderId}`} className="font-mono text-xs font-medium text-primary hover:underline">
                        {o.publicReference}
                      </Link>
                    </td>
                    <td className="py-2.5">
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td className="py-2.5">
                      <PaymentStatusBadge status={o.paymentStatus} />
                    </td>
                    <td className="py-2.5 text-right font-medium text-ink">{formatIDR(o.total)}</td>
                    <td className="py-2.5 text-xs text-muted-foreground">{formatDate(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Produk yang Dibeli</p>
        {purchasedProducts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Belum ada produk yang dibeli.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {purchasedProducts.map((p) => (
              <div
                key={p.productId ?? p.productName}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
              >
                <div>
                  <p className="text-sm font-medium text-ink">{p.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.totalQuantity} unit &middot; terakhir dibeli {formatDate(p.lastPurchasedAt)}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums text-ink">{formatIDR(p.totalSpent)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Unduhan Terbaru</p>
        {downloads.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Belum ada aktivitas unduhan.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {downloads.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-medium text-ink">{d.fileName}</span>
                  {d.productName && <span className="text-muted-foreground"> &middot; {d.productName}</span>}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>{formatDateTime(d.accessedAt)}</span>
                  <Link href={`/orders/${d.orderId}`} className="text-primary hover:underline">
                    Lihat Order
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink">Aktivitas</p>
          <Link
            href={`/notifications?customer=${id}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            Lihat semua notifikasi &rarr;
          </Link>
        </div>
        {timeline.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Belum ada aktivitas.</p>
        ) : (
          <ul className="mt-3 space-y-3 border-l border-border pl-4">
            {timeline.map((e, i) => (
              <li key={`${e.type}-${e.occurredAt}-${i}`} className="relative text-sm">
                <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-primary" />
                <p className="text-ink">
                  <span className="font-medium">{TIMELINE_LABEL_PREFIX[e.type] ?? e.type}:</span> {e.label}
                </p>
                <p className="text-xs text-muted-foreground">{formatDateTime(e.occurredAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <p className="mb-3 text-sm font-semibold text-ink">Catatan Internal</p>
        <CustomerNotes customerId={id} notes={notes} canEdit={canEdit} canDelete={canDeleteNotes} />
      </Card>
    </div>
  );
}
