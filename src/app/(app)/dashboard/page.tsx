import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { formatIDR } from "@/lib/currency";
import { getPaymentEnvConfig } from "@/lib/payments/config";
import { TimezoneSync, TIMEZONE_COOKIE_NAME } from "@/components/dashboard/timezone-sync";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { MetricsGrid } from "@/components/dashboard/metrics-grid";
import { ComparisonBadge } from "@/components/dashboard/comparison-badge";
import { PaymentHighlightCard } from "@/components/dashboard/payment-highlight-card";
import { StoreSummaryCard } from "@/components/dashboard/store-summary-card";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { OrdersChart } from "@/components/dashboard/orders-chart";
import { OrderBreakdown } from "@/components/dashboard/order-breakdown";
import { RevenueWeekday } from "@/components/dashboard/revenue-weekday";
import { CustomerInsights } from "@/components/dashboard/customer-insights";
import { TopProducts } from "@/components/dashboard/top-products";
import { ProductPerformance } from "@/components/dashboard/product-performance";
import { OrderFormPerformance } from "@/components/dashboard/order-form-performance";
import { PaymentPerformance } from "@/components/dashboard/payment-performance";
import { DownloadPerformance } from "@/components/dashboard/download-performance";
import { RecentOrders } from "@/components/dashboard/recent-orders";
import { TrafficCard } from "@/components/dashboard/traffic-card";
import { DashboardErrorState } from "@/components/dashboard/error-state";
import { getDashboardData, getProductsCount } from "@/lib/dashboard/queries";
import { getAnalyticsData } from "@/lib/dashboard/analytics";
import { resolveDateRange, isRangeKey, DEFAULT_RANGE, DEFAULT_TZ } from "@/lib/dashboard/date-range";

export const metadata: Metadata = {
  title: "Dashboard - OrderFlow",
};

const PRODUCT_LIMIT_OPTIONS = [10, 25, 50] as const;
const DEFAULT_PRODUCT_LIMIT = 10;

function parseProductLimit(value: string | undefined): number {
  const n = Number(value);
  return (PRODUCT_LIMIT_OPTIONS as readonly number[]).includes(n) ? n : DEFAULT_PRODUCT_LIMIT;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    from?: string;
    to?: string;
    compare?: string;
    productLimit?: string;
  }>;
}) {
  const params = await searchParams;
  const cookieStore = await cookies();
  const tz = cookieStore.get(TIMEZONE_COOKIE_NAME)?.value || DEFAULT_TZ;
  const range = isRangeKey(params.range) ? params.range : DEFAULT_RANGE;
  const resolved = resolveDateRange(range, tz, params.from, params.to);
  const compare = params.compare === "1";
  const productLimit = parseProductLimit(params.productLimit);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user!.id)
    .single();

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role, workspace_id, workspaces(name, slug, created_at)")
    .eq("user_id", user!.id)
    .limit(1)
    .maybeSingle();

  const workspace = membership?.workspaces as
    | { name: string; slug: string; created_at: string }
    | null;

  const firstName = (profile?.full_name || "").split(" ")[0] || "";

  const [dashboard, analytics, productsCount] = membership?.workspace_id
    ? await Promise.all([
        getDashboardData(supabase, {
          workspaceId: membership.workspace_id,
          from: resolved.from,
          to: resolved.to,
          tz: resolved.tz,
        }),
        getAnalyticsData(supabase, {
          workspaceId: membership.workspace_id,
          from: resolved.from,
          to: resolved.to,
          tz: resolved.tz,
          compare,
          productLimit,
          orderFormLimit: 10,
          downloadProductLimit: 10,
        }),
        getProductsCount(supabase, membership.workspace_id),
      ])
    : [null, null, 0];

  const hasError = !dashboard || !analytics || dashboard.hasError || analytics.hasError;

  const paymentConfig = getPaymentEnvConfig();
  const providerLabel = paymentConfig
    ? paymentConfig.provider.charAt(0).toUpperCase() + paymentConfig.provider.slice(1)
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <TimezoneSync currentTz={tz} />

      <div>
        <h1 className="text-2xl font-semibold text-ink">
          Halo{firstName ? `, ${firstName}` : ""} 👋
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Selamat datang di OrderFlow. Autentikasi dan workspace kamu sudah aktif.
        </p>
      </div>

      <DateRangeFilter
        activeRange={resolved.range}
        customFrom={params.from}
        customTo={params.to}
        compare={compare}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Workspace aktif
          </p>
          <p className="mt-1 text-lg font-semibold text-ink">{workspace?.name ?? "-"}</p>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Slug</dt>
              <dd className="text-sm font-medium text-ink">{workspace?.slug ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Peran kamu</dt>
              <dd className="text-sm font-medium capitalize text-ink">
                {membership?.role ?? "-"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Dibuat</dt>
              <dd className="text-sm font-medium text-ink">
                {workspace?.created_at
                  ? new Date(workspace.created_at).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : "-"}
              </dd>
            </div>
          </dl>

          {!hasError && analytics!.summary && (
            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-4">
              <div>
                <p className="text-xs text-muted-foreground">Total Omset (periode ini)</p>
                <p className="mt-1 text-lg font-semibold text-ink">
                  {formatIDR(analytics!.summary.revenue.current)}
                </p>
                {compare && (
                  <div className="mt-1">
                    <ComparisonBadge deltaPct={analytics!.summary.revenue.deltaPct} />
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Order (periode ini)</p>
                <p className="mt-1 text-lg font-semibold text-ink">
                  {analytics!.summary.paidOrdersCount.current}
                </p>
                {compare && (
                  <div className="mt-1">
                    <ComparisonBadge deltaPct={analytics!.summary.paidOrdersCount.deltaPct} />
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-border pt-4">
            <Link href="/analytics" className="text-xs font-medium text-primary hover:underline">
              Lihat Analitik &rarr;
            </Link>
          </div>
        </Card>

        {!hasError && analytics!.summary && analytics!.orderBreakdown ? (
          <PaymentHighlightCard
            className="lg:col-span-5"
            revenue={analytics!.summary.revenue.current}
            paidCount={analytics!.orderBreakdown.paid}
            pendingCount={analytics!.orderBreakdown.pending}
            cancelledCount={analytics!.orderBreakdown.cancelled}
            providerLabel={providerLabel}
          />
        ) : (
          <Card className="flex items-center justify-center p-5 text-center lg:col-span-5">
            <p className="text-sm text-muted-foreground">Data pembayaran belum tersedia.</p>
          </Card>
        )}
      </div>

      {hasError ? (
        <DashboardErrorState />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-8">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <p className="text-sm font-semibold text-ink">Total Penjualan Harian</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-6">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Omset</p>
                  <div className="mt-1 flex items-center gap-2">
                    <p className="text-xl font-semibold text-ink">
                      {formatIDR(analytics!.summary!.revenue.current)}
                    </p>
                    {compare && <ComparisonBadge deltaPct={analytics!.summary!.revenue.deltaPct} />}
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Order</p>
                  <div className="mt-1 flex items-center gap-2">
                    <p className="text-xl font-semibold text-ink">
                      {analytics!.summary!.paidOrdersCount.current}
                    </p>
                    {compare && (
                      <ComparisonBadge deltaPct={analytics!.summary!.paidOrdersCount.deltaPct} />
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <RevenueChart data={analytics!.revenueSeries!} />
              </div>
              {analytics!.revenueByWeekday && (
                <RevenueWeekday data={analytics!.revenueByWeekday} bestDay={analytics!.bestSalesDay} />
              )}
            </Card>

            <div className="lg:col-span-4">
              <StoreSummaryCard
                totalSales={analytics!.summary!.revenue.current}
                totalOrders={analytics!.summary!.paidOrdersCount.current}
                pendingOrders={analytics!.orderBreakdown?.pending ?? 0}
                totalProducts={productsCount as number}
                totalCustomers={analytics!.summary!.customersCount.current}
              />
            </div>
          </div>

          <MetricsGrid summary={analytics!.summary!} compare={compare} />

          <Card className="p-5">
            <p className="text-sm font-semibold text-ink">Pesanan</p>
            <div className="mt-4">
              <OrdersChart data={analytics!.orderSeries!} />
            </div>
            {analytics!.orderBreakdown && <OrderBreakdown data={analytics!.orderBreakdown} />}
          </Card>

          {analytics!.customerPerformance && <CustomerInsights data={analytics!.customerPerformance} />}

          <TopProducts products={dashboard!.topProducts!} />

          {analytics!.productPerformance && (
            <ProductPerformance
              rows={analytics!.productPerformance}
              limit={productLimit}
              bestByUnits={analytics!.bestSellingProductByUnits}
              bestByRevenue={analytics!.bestSellingProductByRevenue}
            />
          )}

          {analytics!.orderFormPerformance && (
            <OrderFormPerformance rows={analytics!.orderFormPerformance} />
          )}

          {analytics!.paymentPerformance && <PaymentPerformance data={analytics!.paymentPerformance} />}

          {analytics!.downloadPerformance && (
            <DownloadPerformance data={analytics!.downloadPerformance} />
          )}

          <RecentOrders orders={dashboard!.recentOrders!} />
          <TrafficCard />
        </div>
      )}
    </div>
  );
}
