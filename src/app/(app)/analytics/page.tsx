import type { Metadata } from "next";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { Card } from "@/components/ui/card";
import { TimezoneSync, TIMEZONE_COOKIE_NAME } from "@/components/dashboard/timezone-sync";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { MetricsGrid } from "@/components/dashboard/metrics-grid";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { OrdersChart } from "@/components/dashboard/orders-chart";
import { OrderBreakdown } from "@/components/dashboard/order-breakdown";
import { RevenueWeekday } from "@/components/dashboard/revenue-weekday";
import { CustomerInsights } from "@/components/dashboard/customer-insights";
import { ProductPerformance } from "@/components/dashboard/product-performance";
import { OrderFormPerformance } from "@/components/dashboard/order-form-performance";
import { PaymentPerformance } from "@/components/dashboard/payment-performance";
import { DownloadPerformance } from "@/components/dashboard/download-performance";
import { DashboardErrorState } from "@/components/dashboard/error-state";
import { getAnalyticsData } from "@/lib/dashboard/analytics";
import { resolveDateRange, isRangeKey, DEFAULT_RANGE, DEFAULT_TZ } from "@/lib/dashboard/date-range";

export const metadata: Metadata = {
  title: "Analitik - OrderFlow",
};

const PRODUCT_LIMIT_OPTIONS = [10, 25, 50] as const;
const DEFAULT_PRODUCT_LIMIT = 10;

function parseProductLimit(value: string | undefined): number {
  const n = Number(value);
  return (PRODUCT_LIMIT_OPTIONS as readonly number[]).includes(n) ? n : DEFAULT_PRODUCT_LIMIT;
}

/**
 * Milestone 1 (Sidebar Activation) — /analytics.
 *
 * Deliberately NOT a rebuild: every number here comes from the exact same
 * Phase 8 data layer (`getAnalyticsData`, `src/lib/dashboard/analytics.ts`)
 * and the exact same components already used on `/dashboard`. This route
 * only gives that already-complete Phase 8 work its own nav destination —
 * it renders the analytics-specific sections (metrics, charts, product /
 * order form / payment / digital-product performance). The Phase 2 items
 * that are dashboard-specific (greeting, workspace card, Top Products,
 * Recent Orders, Traffic placeholder) stay on /dashboard only, so nothing
 * is duplicated and /dashboard itself is untouched.
 */
export default async function AnalyticsPage({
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
  const ctx = await getCurrentWorkspaceContext(supabase);

  const analytics = ctx
    ? await getAnalyticsData(supabase, {
        workspaceId: ctx.workspaceId,
        from: resolved.from,
        to: resolved.to,
        tz: resolved.tz,
        compare,
        productLimit,
        orderFormLimit: 10,
        downloadProductLimit: 10,
      })
    : null;

  const hasError = !ctx || !analytics || analytics.hasError;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <TimezoneSync currentTz={tz} />

      <div>
        <h1 className="text-2xl font-semibold text-ink">Analitik</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Data performa toko kamu berdasarkan rentang tanggal yang dipilih.
        </p>
      </div>

      <DateRangeFilter
        activeRange={resolved.range}
        customFrom={params.from}
        customTo={params.to}
        compare={compare}
      />

      {hasError ? (
        !ctx ? (
          <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <p className="text-sm font-medium text-ink">Workspace tidak ditemukan.</p>
            <p className="text-xs text-muted-foreground">
              Sesi kamu tidak valid. Silakan login ulang.
            </p>
          </Card>
        ) : (
          <DashboardErrorState
            title="Data analitik gagal dimuat."
            description="Terjadi kendala saat mengambil data. Coba muat ulang halaman ini."
          />
        )
      ) : (
        <div className="space-y-6">
          <MetricsGrid summary={analytics!.summary!} compare={compare} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <p className="text-sm font-semibold text-ink">Revenue</p>
              <div className="mt-4">
                <RevenueChart data={analytics!.revenueSeries!} />
              </div>
              {analytics!.revenueByWeekday && (
                <RevenueWeekday data={analytics!.revenueByWeekday} bestDay={analytics!.bestSalesDay} />
              )}
            </Card>
            <Card className="p-5">
              <p className="text-sm font-semibold text-ink">Pesanan</p>
              <div className="mt-4">
                <OrdersChart data={analytics!.orderSeries!} />
              </div>
              {analytics!.orderBreakdown && <OrderBreakdown data={analytics!.orderBreakdown} />}
            </Card>
          </div>

          {analytics!.customerPerformance && <CustomerInsights data={analytics!.customerPerformance} />}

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
        </div>
      )}
    </div>
  );
}
