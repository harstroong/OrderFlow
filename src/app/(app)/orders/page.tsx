import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { listOrders } from "@/lib/orders/queries";
import { resolveDateRange, DEFAULT_TZ } from "@/lib/dashboard/date-range";
import { TIMEZONE_COOKIE_NAME } from "@/components/dashboard/timezone-sync";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import {
  PaymentStatusBadge,
  OrderStatusBadge,
  FulfillmentStatusBadge,
} from "@/components/ui/badge";
import { OrdersFilterBar } from "@/components/orders/orders-filter-bar";
import { OrderRowActions } from "@/components/orders/order-row-actions";
import { OrdersPagination } from "@/components/orders/orders-pagination";
import { formatIDR } from "@/lib/currency";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Orders - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const PAGE_SIZE = 20;

type DatePreset =
  | "all"
  | "today"
  | "yesterday"
  | "this_month"
  | "last_month"
  | "7d"
  | "30d"
  | "90d"
  | "custom";
const VALID_PRESETS: DatePreset[] = [
  "all",
  "today",
  "yesterday",
  "this_month",
  "last_month",
  "7d",
  "30d",
  "90d",
  "custom",
];

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    payment?: string;
    fulfillment?: string;
    search?: string;
    range?: string;
    from?: string;
    to?: string;
    archived?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  const canEdit = ctx ? EDITOR_ROLES.includes(ctx.role) : false;

  const datePreset: DatePreset = VALID_PRESETS.includes(params.range as DatePreset)
    ? (params.range as DatePreset)
    : "all";

  let dateFrom: Date | null = null;
  let dateTo: Date | null = null;
  if (datePreset !== "all") {
    const cookieStore = await cookies();
    const tz = cookieStore.get(TIMEZONE_COOKIE_NAME)?.value || DEFAULT_TZ;
    const resolved = resolveDateRange(datePreset, tz, params.from, params.to);
    dateFrom = resolved.from;
    dateTo = resolved.to;
  }

  const archived = params.archived === "1";
  const page = Math.max(1, Number(params.page) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const { orders, totalCount } = ctx
    ? await listOrders(supabase, {
        workspaceId: ctx.workspaceId,
        paymentStatus: params.payment || null,
        fulfillmentStatus: params.fulfillment || null,
        search: params.search || null,
        dateFrom,
        dateTo,
        archived,
        limit: PAGE_SIZE,
        offset,
      })
    : { orders: [], totalCount: 0 };

  const hasActiveFilters = !!(
    params.payment ||
    params.fulfillment ||
    params.search ||
    datePreset !== "all"
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Orders</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pantau pesanan, pembayaran, dan pengiriman produk digital pelanggan kamu.
        </p>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <Link
          href="/orders"
          className={cn(
            "rounded-lg px-3 py-1.5 font-medium transition-colors",
            !archived ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
          )}
        >
          Aktif
        </Link>
        <Link
          href="/orders?archived=1"
          className={cn(
            "rounded-lg px-3 py-1.5 font-medium transition-colors",
            archived ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
          )}
        >
          Diarsipkan
        </Link>
      </div>

      <Card className="p-5">
        <OrdersFilterBar
          paymentStatus={params.payment ?? ""}
          fulfillmentStatus={params.fulfillment ?? ""}
          search={params.search ?? ""}
          datePreset={datePreset}
          customFrom={params.from}
          customTo={params.to}
        />
      </Card>

      {orders.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            message={
              hasActiveFilters
                ? "Tidak ada order yang cocok dengan filter ini."
                : archived
                  ? "Belum ada order yang diarsipkan."
                  : "Belum ada order. Order customer akan muncul di sini."
            }
          />
        </Card>
      ) : (
        <Card className="space-y-4 p-5">
          {/* Desktop/tablet: full table. Hidden below sm so narrow screens get the card list instead. */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Reference</th>
                  <th className="pb-2 font-medium">Pelanggan</th>
                  <th className="pb-2 font-medium">Produk</th>
                  <th className="pb-2 text-right font-medium">Jumlah</th>
                  <th className="pb-2 font-medium">Pembayaran</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Fulfillment</th>
                  <th className="pb-2 font-medium">Tanggal</th>
                  <th className="pb-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.orderId} className="border-b border-border last:border-0">
                    <td className="py-2.5">
                      <Link
                        href={`/orders/${o.orderId}`}
                        className="font-mono text-xs font-medium text-ink hover:underline"
                      >
                        {o.publicReference}
                      </Link>
                    </td>
                    <td className="py-2.5 text-ink">
                      <span className="block">{o.customerName}</span>
                      {o.customerEmail && (
                        <span className="block text-xs text-muted-foreground">{o.customerEmail}</span>
                      )}
                    </td>
                    <td className="py-2.5 text-ink">{o.productSummary ?? "-"}</td>
                    <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                      {formatIDR(o.total)}
                    </td>
                    <td className="py-2.5">
                      <PaymentStatusBadge status={o.paymentStatus} />
                    </td>
                    <td className="py-2.5">
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td className="py-2.5">
                      {o.fulfillmentStatus ? (
                        <FulfillmentStatusBadge status={o.fulfillmentStatus} />
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">{formatDate(o.createdAt)}</td>
                    <td className="py-2.5">
                      <OrderRowActions
                        orderId={o.orderId}
                        reference={o.publicReference}
                        archived={o.archived}
                        canEdit={canEdit}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: stacked cards instead of a horizontally-scrolling table. */}
          <div className="space-y-3 sm:hidden">
            {orders.map((o) => (
              <div key={o.orderId} className="rounded-lg border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/orders/${o.orderId}`}
                    className="font-mono text-xs font-medium text-ink hover:underline"
                  >
                    {o.publicReference}
                  </Link>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatDate(o.createdAt)}</span>
                </div>

                <div className="mt-1.5 text-sm text-ink">
                  <span className="block font-medium">{o.customerName}</span>
                  {o.customerEmail && (
                    <span className="block text-xs text-muted-foreground">{o.customerEmail}</span>
                  )}
                </div>

                <p className="mt-1.5 text-xs text-muted-foreground">{o.productSummary ?? "-"}</p>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <PaymentStatusBadge status={o.paymentStatus} />
                  <OrderStatusBadge status={o.status} />
                  {o.fulfillmentStatus && <FulfillmentStatusBadge status={o.fulfillmentStatus} />}
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2">
                  <span className="text-sm font-semibold tabular-nums text-ink">{formatIDR(o.total)}</span>
                  <OrderRowActions
                    orderId={o.orderId}
                    reference={o.publicReference}
                    archived={o.archived}
                    canEdit={canEdit}
                  />
                </div>
              </div>
            ))}
          </div>

          <OrdersPagination page={page} pageSize={PAGE_SIZE} totalCount={totalCount} />
        </Card>
      )}
    </div>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
