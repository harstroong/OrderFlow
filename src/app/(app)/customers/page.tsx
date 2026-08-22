import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { listCustomers, getCustomerStats } from "@/lib/customers/queries";
import {
  SEGMENT_FILTER_OPTIONS,
  isSegmentFilter,
  isSortKey,
  DEFAULT_SORT,
  type CustomerSegmentFilter,
} from "@/lib/customers/segmentation";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { MetricCard } from "@/components/dashboard/metric-card";
import { CustomerSegmentBadge, CustomerInactiveBadge } from "@/components/ui/badge";
import { CustomersFilterBar } from "@/components/customers/customers-filter-bar";
import { CustomerRowActions } from "@/components/customers/customer-row-actions";
import { OrdersPagination } from "@/components/orders/orders-pagination";
import { formatIDR, formatIDROrEmpty } from "@/lib/currency";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Customers - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const PAGE_SIZE = 25;

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{
    segment?: string;
    search?: string;
    sort?: string;
    archived?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  const canEdit = ctx ? EDITOR_ROLES.includes(ctx.role) : false;

  const segment: CustomerSegmentFilter = isSegmentFilter(params.segment) ? params.segment : "all";
  const sort = isSortKey(params.sort) ? params.sort : DEFAULT_SORT;
  const archived = params.archived === "1";
  const page = Math.max(1, Number(params.page) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const [{ customers, totalCount }, stats] = ctx
    ? await Promise.all([
        listCustomers(supabase, {
          workspaceId: ctx.workspaceId,
          segment,
          search: params.search || null,
          sort,
          archived,
          limit: PAGE_SIZE,
          offset,
        }),
        getCustomerStats(supabase, ctx.workspaceId, { archived }),
      ])
    : [{ customers: [], totalCount: 0 }, null];

  const hasActiveFilters = !!(params.search || segment !== "all");

  function segmentHref(key: CustomerSegmentFilter) {
    const qp = new URLSearchParams();
    if (key !== "all") qp.set("segment", key);
    if (params.search) qp.set("search", params.search);
    if (sort !== DEFAULT_SORT) qp.set("sort", sort);
    if (archived) qp.set("archived", "1");
    const qs = qp.toString();
    return qs ? `/customers?${qs}` : "/customers";
  }

  function archivedHref(next: boolean) {
    const qp = new URLSearchParams();
    if (segment !== "all") qp.set("segment", segment);
    if (params.search) qp.set("search", params.search);
    if (sort !== DEFAULT_SORT) qp.set("sort", sort);
    if (next) qp.set("archived", "1");
    const qs = qp.toString();
    return qs ? `/customers?${qs}` : "/customers";
  }

  function exportHref() {
    const qp = new URLSearchParams();
    if (segment !== "all") qp.set("segment", segment);
    if (params.search) qp.set("search", params.search);
    if (sort !== DEFAULT_SORT) qp.set("sort", sort);
    if (archived) qp.set("archived", "1");
    const qs = qp.toString();
    return qs ? `/customers/export?${qs}` : "/customers/export";
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Customers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Lihat, cari, dan kelola pelanggan yang pernah berinteraksi dengan tokomu.
          </p>
        </div>
        <a
          href={exportHref()}
          className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink hover:bg-muted"
        >
          Export CSV
        </a>
      </div>

      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <MetricCard label="Total" value={String(stats.totalCustomers)} />
          <MetricCard label="New" value={String(stats.newCustomers)} />
          <MetricCard label="Returning" value={String(stats.returningCustomers)} />
          <MetricCard label="VIP" value={String(stats.vipCustomers)} />
          <MetricCard label="Inactive" value={String(stats.inactiveCustomers)} />
          <MetricCard
            label="Revenue"
            value={formatIDROrEmpty(stats.revenueFromCustomers, stats.revenueFromCustomers > 0)}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {SEGMENT_FILTER_OPTIONS.map((opt) => (
            <Link
              key={opt.key}
              href={segmentHref(opt.key)}
              className={cn(
                "rounded-lg px-3 py-1.5 font-medium transition-colors",
                segment === opt.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {opt.label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Link
            href={archivedHref(false)}
            className={cn(
              "rounded-lg px-3 py-1.5 font-medium transition-colors",
              !archived ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            Aktif
          </Link>
          <Link
            href={archivedHref(true)}
            className={cn(
              "rounded-lg px-3 py-1.5 font-medium transition-colors",
              archived ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            Diarsipkan
          </Link>
        </div>
      </div>

      <Card className="p-5">
        <CustomersFilterBar search={params.search ?? ""} sort={sort} />
      </Card>

      {customers.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            message={
              hasActiveFilters
                ? "Tidak ada pelanggan yang cocok dengan filter ini."
                : archived
                  ? "Belum ada pelanggan yang diarsipkan."
                  : "Belum ada pelanggan. Pelanggan akan muncul di sini setelah mengisi form pesanan."
            }
          />
        </Card>
      ) : (
        <Card className="space-y-4 p-5">
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[920px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Pelanggan</th>
                  <th className="pb-2 font-medium">Tipe</th>
                  <th className="pb-2 text-right font-medium">Order Dibayar</th>
                  <th className="pb-2 text-right font-medium">Total Belanja</th>
                  <th className="pb-2 font-medium">Pembelian Terakhir</th>
                  <th className="pb-2 font-medium">Bergabung</th>
                  <th className="pb-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.customerId} className="border-b border-border last:border-0">
                    <td className="py-2.5 text-ink">
                      <Link href={`/customers/${c.customerId}`} className="block font-medium hover:underline">
                        {c.name}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{c.email}</span>
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CustomerSegmentBadge segment={c.segment} />
                        <CustomerInactiveBadge isInactive={c.isInactive} />
                      </div>
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-ink">{c.paidOrdersCount}</td>
                    <td className="py-2.5 text-right font-medium tabular-nums text-ink">
                      {formatIDR(c.totalSpent)}
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">
                      {c.lastPaidAt ? formatDate(c.lastPaidAt) : "-"}
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">{formatDate(c.createdAt)}</td>
                    <td className="py-2.5">
                      <CustomerRowActions customerId={c.customerId} archived={archived} canEdit={canEdit} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 sm:hidden">
            {customers.map((c) => (
              <div key={c.customerId} className="rounded-lg border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/customers/${c.customerId}`} className="font-medium text-ink hover:underline">
                    {c.name}
                  </Link>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatDate(c.createdAt)}</span>
                </div>
                <span className="block text-xs text-muted-foreground">{c.email}</span>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <CustomerSegmentBadge segment={c.segment} />
                  <CustomerInactiveBadge isInactive={c.isInactive} />
                </div>

                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{c.paidOrdersCount} order dibayar</span>
                  <span>{c.lastPaidAt ? formatDate(c.lastPaidAt) : "Belum pernah beli"}</span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2">
                  <span className="text-sm font-semibold tabular-nums text-ink">{formatIDR(c.totalSpent)}</span>
                  <CustomerRowActions customerId={c.customerId} archived={archived} canEdit={canEdit} />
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
