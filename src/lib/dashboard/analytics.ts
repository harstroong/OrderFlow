import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";
import { toNumber } from "@/lib/dashboard/queries";
import { getPreviousPeriodRange } from "@/lib/dashboard/date-range";
import {
  computeComparison,
  computeNullableComparison,
  type ComparisonValue,
  type NullableComparisonValue,
} from "@/lib/dashboard/comparison";

type Client = SupabaseClient<Database>;

interface RangeArgs {
  workspaceId: string;
  from: Date;
  to: Date;
  tz: string;
}

interface AnalyticsArgs extends RangeArgs {
  /** When true, every comparable metric also fetches the previous period. */
  compare: boolean;
  /** Product Performance table "Top N" toggle (10/25/50). */
  productLimit: number;
  /** Order Form Performance table row cap. */
  orderFormLimit: number;
  /** Digital Product Performance table row cap. */
  downloadProductLimit: number;
}

// ---------------------------------------------------------------------------
// Public shapes
// ---------------------------------------------------------------------------

export interface AnalyticsSummary {
  revenue: ComparisonValue;
  /** Paid orders only (dashboard_summary already filters payment_status='paid'). */
  paidOrdersCount: ComparisonValue;
  customersCount: ComparisonValue;
  /** Revenue / paid orders. Null current/previous means zero paid orders — never "Rp0". */
  aov: NullableComparisonValue;
}

export interface RevenueSeriesPoint {
  day: string;
  value: number;
  /** Same-index value from the previous period, only populated when compare=true. */
  previousValue: number | null;
}

export interface OrderBreakdown {
  total: number;
  paid: number;
  pending: number;
  processing: number;
  completed: number;
  cancelled: number;
  failed: number;
  refunded: number;
}

export interface OrderSeriesPoint {
  day: string;
  paid: number;
  pending: number;
  failed: number;
}

const WEEKDAY_LABEL: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
  7: "Minggu",
};

export interface WeekdayRevenue {
  dow: number; // 1 = Senin .. 7 = Minggu
  label: string;
  revenue: number;
  ordersCount: number;
}

export interface ProductPerformanceRow {
  productId: string | null;
  productName: string;
  productType: string;
  ordersCount: number;
  unitsSold: number;
  revenue: number;
  aov: number;
  /** Null when total period revenue is 0 — percentage would be undefined. */
  percentOfRevenue: number | null;
}

export interface CustomerHighlight {
  customerId: string;
  name: string;
}

export interface CustomerPerformanceData {
  activeCustomersCount: number;
  newSegmentCount: number;
  returningSegmentCount: number;
  vipSegmentCount: number;
  repeatCustomersCount: number;
  /** Null when there are 0 active (>=1 paid order) customers in the range. */
  repeatPurchaseRatePct: number | null;
  revenueFromNew: number;
  revenueFromReturning: number;
  revenueFromVip: number;
  highestSpending: (CustomerHighlight & { amount: number }) | null;
  mostOrders: (CustomerHighlight & { count: number }) | null;
  newestCustomer: (CustomerHighlight & { createdAt: string }) | null;
}

export interface PaymentMethodBreakdownRow {
  method: string;
  transactionsCount: number;
  revenue: number;
}

export interface PaymentPerformanceData {
  totalPayments: number;
  paidCount: number;
  failedCount: number;
  pendingCount: number;
  expiredCount: number;
  cancelledCount: number;
  refundedCount: number;
  paidRevenue: number;
  /** All null when totalPayments is 0 — never a fabricated 0%/100%. */
  successRatePct: number | null;
  failureRatePct: number | null;
  pendingRatePct: number | null;
  /** Empty until payment_method is actually populated by the payment provider. */
  methodBreakdown: PaymentMethodBreakdownRow[];
}

export interface OrderFormPerformanceRow {
  orderFormId: string;
  orderFormName: string;
  submissionsCount: number;
  ordersCount: number;
  paidOrdersCount: number;
  revenue: number;
}

export interface DigitalProductRow {
  productId: string;
  productName: string;
  ordersCount: number;
  revenue: number;
  downloadsCount: number;
}

export interface DownloadPerformanceData {
  totalDownloads: number;
  uniqueCustomersDownloading: number;
  digitalRevenue: number;
  digitalOrdersCount: number;
  physicalRevenue: number;
  physicalOrdersCount: number;
  digitalProducts: DigitalProductRow[];
}

export interface AnalyticsData {
  summary: AnalyticsSummary | null;
  revenueSeries: RevenueSeriesPoint[] | null;
  orderBreakdown: OrderBreakdown | null;
  orderSeries: OrderSeriesPoint[] | null;
  revenueByWeekday: WeekdayRevenue[] | null;
  bestSalesDay: WeekdayRevenue | null;
  productPerformance: ProductPerformanceRow[] | null;
  bestSellingProductByUnits: ProductPerformanceRow | null;
  bestSellingProductByRevenue: ProductPerformanceRow | null;
  customerPerformance: CustomerPerformanceData | null;
  paymentPerformance: PaymentPerformanceData | null;
  orderFormPerformance: OrderFormPerformanceRow[] | null;
  downloadPerformance: DownloadPerformanceData | null;
  /** true if any underlying query failed — renders the shared error state. */
  hasError: boolean;
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

/**
 * Fetches every Phase 8 analytics section in parallel, server-side. Every
 * number here comes from a Postgres RPC aggregate — nothing sums raw rows in
 * the browser. Workspace isolation is enforced by RLS on the underlying
 * tables (all RPCs are SECURITY INVOKER); workspaceId is only a filter.
 */
export async function getAnalyticsData(supabase: Client, args: AnalyticsArgs): Promise<AnalyticsData> {
  const previousRange = args.compare ? getPreviousPeriodRange(args) : null;

  const [
    summaryRes,
    prevSummaryRes,
    revenueSeriesRes,
    prevRevenueSeriesRes,
    orderBreakdownRes,
    orderSeriesRes,
    weekdayRes,
    productRes,
    customerRes,
    paymentRes,
    orderFormRes,
    downloadRes,
  ] = await Promise.all([
    fetchDashboardSummary(supabase, args),
    previousRange ? fetchDashboardSummary(supabase, { ...args, ...previousRange }) : null,
    fetchRevenueSeries(supabase, args),
    previousRange ? fetchRevenueSeries(supabase, { ...args, ...previousRange }) : null,
    fetchOrderBreakdown(supabase, args),
    fetchOrderSeries(supabase, args),
    fetchRevenueByWeekday(supabase, args),
    fetchProductPerformance(supabase, args),
    fetchCustomerPerformance(supabase, args),
    fetchPaymentPerformance(supabase, args),
    fetchOrderFormPerformance(supabase, args),
    fetchDownloadPerformance(supabase, args),
  ]);

  const hasError = [
    summaryRes,
    prevSummaryRes,
    revenueSeriesRes,
    prevRevenueSeriesRes,
    orderBreakdownRes,
    orderSeriesRes,
    weekdayRes,
    productRes,
    customerRes,
    paymentRes,
    orderFormRes,
    downloadRes,
  ].some((r) => r?.error);

  // --- Summary + AOV -------------------------------------------------------
  let summary: AnalyticsSummary | null = null;
  if (summaryRes.data) {
    const cur = summaryRes.data;
    const prev = prevSummaryRes?.data ?? { revenue: 0, ordersCount: 0, customersCount: 0 };
    const curAov = cur.ordersCount > 0 ? cur.revenue / cur.ordersCount : null;
    const prevAov = args.compare
      ? prev.ordersCount > 0
        ? prev.revenue / prev.ordersCount
        : null
      : null;
    summary = {
      revenue: computeComparison(cur.revenue, prev.revenue),
      paidOrdersCount: computeComparison(cur.ordersCount, prev.ordersCount),
      customersCount: computeComparison(cur.customersCount, prev.customersCount),
      aov: computeNullableComparison(curAov, prevAov),
    };
  }

  // --- Revenue series (with optional previous overlay) ---------------------
  let revenueSeries: RevenueSeriesPoint[] | null = null;
  if (revenueSeriesRes.data) {
    const cur = revenueSeriesRes.data;
    const prev = prevRevenueSeriesRes?.data ?? null;
    revenueSeries = cur.map((point, i) => ({
      day: point.day,
      value: point.value,
      previousValue: prev && prev[i] ? prev[i].value : null,
    }));
  }

  // --- Product performance + derived insights -------------------------------
  let productPerformance: ProductPerformanceRow[] | null = null;
  let bestSellingProductByUnits: ProductPerformanceRow | null = null;
  let bestSellingProductByRevenue: ProductPerformanceRow | null = null;
  if (productRes.data) {
    const totalRevenue = summary?.revenue.current ?? 0;
    const rows = productRes.data.map((row) => ({
      ...row,
      percentOfRevenue: totalRevenue > 0 ? (row.revenue / totalRevenue) * 100 : null,
    }));
    productPerformance = rows.slice(0, args.productLimit);
    bestSellingProductByRevenue = rows.length > 0 ? rows[0] : null; // already sorted revenue desc by the RPC
    bestSellingProductByUnits =
      rows.length > 0
        ? rows.reduce((best, row) => (row.unitsSold > best.unitsSold ? row : best), rows[0])
        : null;
  }

  // --- Revenue by weekday + best sales day ----------------------------------
  let revenueByWeekday: WeekdayRevenue[] | null = null;
  let bestSalesDay: WeekdayRevenue | null = null;
  if (weekdayRes.data) {
    const byDow = new Map(weekdayRes.data.map((r) => [r.dow, r]));
    const filled: WeekdayRevenue[] = [];
    for (let dow = 1; dow <= 7; dow++) {
      const found = byDow.get(dow);
      filled.push({
        dow,
        label: WEEKDAY_LABEL[dow],
        revenue: found?.revenue ?? 0,
        ordersCount: found?.ordersCount ?? 0,
      });
    }
    revenueByWeekday = filled;
    const withRevenue = filled.filter((d) => d.revenue > 0);
    bestSalesDay =
      withRevenue.length > 0
        ? withRevenue.reduce((best, d) => (d.revenue > best.revenue ? d : best), withRevenue[0])
        : null;
  }

  // --- Customer performance --------------------------------------------------
  let customerPerformance: CustomerPerformanceData | null = null;
  if (customerRes.data) {
    const d = customerRes.data;
    customerPerformance = {
      activeCustomersCount: d.activeCustomersCount,
      newSegmentCount: d.newSegmentCount,
      returningSegmentCount: d.returningSegmentCount,
      vipSegmentCount: d.vipSegmentCount,
      repeatCustomersCount: d.repeatCustomersCount,
      repeatPurchaseRatePct:
        d.activeCustomersCount > 0 ? (d.repeatCustomersCount / d.activeCustomersCount) * 100 : null,
      revenueFromNew: d.revenueFromNew,
      revenueFromReturning: d.revenueFromReturning,
      revenueFromVip: d.revenueFromVip,
      highestSpending:
        d.highestSpendingCustomerId && d.highestSpendingCustomerName
          ? {
              customerId: d.highestSpendingCustomerId,
              name: d.highestSpendingCustomerName,
              amount: d.highestSpendingAmount ?? 0,
            }
          : null,
      mostOrders:
        d.mostOrdersCustomerId && d.mostOrdersCustomerName
          ? {
              customerId: d.mostOrdersCustomerId,
              name: d.mostOrdersCustomerName,
              count: d.mostOrdersCount ?? 0,
            }
          : null,
      newestCustomer:
        d.newestCustomerId && d.newestCustomerName && d.newestCustomerCreatedAt
          ? {
              customerId: d.newestCustomerId,
              name: d.newestCustomerName,
              createdAt: d.newestCustomerCreatedAt,
            }
          : null,
    };
  }

  // --- Payment performance -----------------------------------------------------
  let paymentPerformance: PaymentPerformanceData | null = null;
  if (paymentRes.data) {
    const d = paymentRes.data;
    paymentPerformance = {
      ...d,
      successRatePct: d.totalPayments > 0 ? (d.paidCount / d.totalPayments) * 100 : null,
      failureRatePct: d.totalPayments > 0 ? (d.failedCount / d.totalPayments) * 100 : null,
      pendingRatePct: d.totalPayments > 0 ? (d.pendingCount / d.totalPayments) * 100 : null,
    };
  }

  return {
    summary,
    revenueSeries,
    orderBreakdown: orderBreakdownRes.data,
    orderSeries: orderSeriesRes.data,
    revenueByWeekday,
    bestSalesDay,
    productPerformance,
    bestSellingProductByUnits,
    bestSellingProductByRevenue,
    customerPerformance,
    paymentPerformance,
    orderFormPerformance: orderFormRes.data,
    downloadPerformance: downloadRes.data,
    hasError,
  };
}

// ---------------------------------------------------------------------------
// Individual RPC wrappers — every one logs and returns a safe empty/zeroed
// shape on error so a single failing widget never blanks the whole page; the
// aggregate `hasError` flag is what actually triggers the shared error state.
// ---------------------------------------------------------------------------

async function fetchDashboardSummary(supabase: Client, { workspaceId, from, to }: RangeArgs) {
  const { data, error } = await supabase.rpc("dashboard_summary", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
  });
  if (error) {
    console.error("[analytics] dashboard_summary failed", error);
    return { data: null, error: true as const };
  }
  const row = data?.[0];
  return {
    data: {
      revenue: toNumber(row?.revenue),
      ordersCount: toNumber(row?.orders_count),
      customersCount: toNumber(row?.customers_count),
    },
    error: false as const,
  };
}

async function fetchRevenueSeries(supabase: Client, { workspaceId, from, to, tz }: RangeArgs) {
  const { data, error } = await supabase.rpc("dashboard_revenue_series", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
    _tz: tz,
  });
  if (error) {
    console.error("[analytics] dashboard_revenue_series failed", error);
    return { data: null, error: true as const };
  }
  return {
    data: (data ?? []).map((row) => ({ day: row.day, value: toNumber(row.revenue) })),
    error: false as const,
  };
}

async function fetchOrderBreakdown(supabase: Client, { workspaceId, from, to }: RangeArgs) {
  const { data, error } = await supabase.rpc("analytics_order_breakdown", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
  });
  if (error) {
    console.error("[analytics] analytics_order_breakdown failed", error);
    return { data: null, error: true as const };
  }
  const row = data?.[0];
  return {
    data: {
      total: toNumber(row?.total_orders_count),
      paid: toNumber(row?.paid_orders_count),
      pending: toNumber(row?.pending_orders_count),
      processing: toNumber(row?.processing_orders_count),
      completed: toNumber(row?.completed_orders_count),
      cancelled: toNumber(row?.cancelled_orders_count),
      failed: toNumber(row?.failed_orders_count),
      refunded: toNumber(row?.refunded_orders_count),
    } satisfies OrderBreakdown,
    error: false as const,
  };
}

async function fetchOrderSeries(supabase: Client, { workspaceId, from, to, tz }: RangeArgs) {
  const { data, error } = await supabase.rpc("analytics_order_series", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
    _tz: tz,
  });
  if (error) {
    console.error("[analytics] analytics_order_series failed", error);
    return { data: null, error: true as const };
  }
  return {
    data: (data ?? []).map((row) => ({
      day: row.day,
      paid: toNumber(row.paid_count),
      pending: toNumber(row.pending_count),
      failed: toNumber(row.failed_count),
    })),
    error: false as const,
  };
}

async function fetchRevenueByWeekday(supabase: Client, { workspaceId, from, to, tz }: RangeArgs) {
  const { data, error } = await supabase.rpc("analytics_revenue_by_weekday", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
    _tz: tz,
  });
  if (error) {
    console.error("[analytics] analytics_revenue_by_weekday failed", error);
    return { data: null, error: true as const };
  }
  return {
    data: (data ?? []).map((row) => ({
      dow: toNumber(row.dow),
      revenue: toNumber(row.revenue),
      ordersCount: toNumber(row.orders_count),
    })),
    error: false as const,
  };
}

async function fetchProductPerformance(supabase: Client, { workspaceId, from, to }: RangeArgs) {
  // Always fetches a generous cap (independent of the UI's Top 10/25/50
  // toggle) so "best-selling by units" vs "highest revenue" insights are
  // derived from the same full set, not just whatever slice is on screen.
  const { data, error } = await supabase.rpc("analytics_product_performance", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
    _limit: 200,
  });
  if (error) {
    console.error("[analytics] analytics_product_performance failed", error);
    return { data: null, error: true as const };
  }
  return {
    data: (data ?? []).map(
      (row): Omit<ProductPerformanceRow, "percentOfRevenue"> => ({
        productId: row.product_id,
        productName: row.product_name,
        productType: row.product_type,
        ordersCount: toNumber(row.orders_count),
        unitsSold: toNumber(row.units_sold),
        revenue: toNumber(row.revenue),
        aov: toNumber(row.aov),
      }),
    ),
    error: false as const,
  };
}

async function fetchCustomerPerformance(
  supabase: Client,
  { workspaceId, from, to }: RangeArgs,
) {
  const { data, error } = await supabase.rpc("analytics_customer_performance", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
  });
  if (error) {
    console.error("[analytics] analytics_customer_performance failed", error);
    return { data: null, error: true as const };
  }
  const row = data?.[0];
  return {
    data: {
      activeCustomersCount: toNumber(row?.active_customers_count),
      newSegmentCount: toNumber(row?.new_segment_count),
      returningSegmentCount: toNumber(row?.returning_segment_count),
      vipSegmentCount: toNumber(row?.vip_segment_count),
      repeatCustomersCount: toNumber(row?.repeat_customers_count),
      revenueFromNew: toNumber(row?.revenue_from_new),
      revenueFromReturning: toNumber(row?.revenue_from_returning),
      revenueFromVip: toNumber(row?.revenue_from_vip),
      highestSpendingCustomerId: row?.highest_spending_customer_id ?? null,
      highestSpendingCustomerName: row?.highest_spending_customer_name ?? null,
      highestSpendingAmount: row ? toNumber(row.highest_spending_amount) : null,
      mostOrdersCustomerId: row?.most_orders_customer_id ?? null,
      mostOrdersCustomerName: row?.most_orders_customer_name ?? null,
      mostOrdersCount: row ? toNumber(row.most_orders_count) : null,
      newestCustomerId: row?.newest_customer_id ?? null,
      newestCustomerName: row?.newest_customer_name ?? null,
      newestCustomerCreatedAt: row?.newest_customer_created_at ?? null,
    },
    error: false as const,
  };
}

async function fetchPaymentPerformance(supabase: Client, { workspaceId, from, to }: RangeArgs) {
  const { data, error } = await supabase.rpc("analytics_payment_performance", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
  });
  if (error) {
    console.error("[analytics] analytics_payment_performance failed", error);
    return { data: null, error: true as const };
  }
  const row = data?.[0];
  return {
    data: {
      totalPayments: toNumber(row?.total_payments),
      paidCount: toNumber(row?.paid_count),
      failedCount: toNumber(row?.failed_count),
      pendingCount: toNumber(row?.pending_count),
      expiredCount: toNumber(row?.expired_count),
      cancelledCount: toNumber(row?.cancelled_count),
      refundedCount: toNumber(row?.refunded_count),
      paidRevenue: toNumber(row?.paid_revenue),
      methodBreakdown: parseMethodBreakdown(row?.method_breakdown ?? null),
    },
    error: false as const,
  };
}

async function fetchOrderFormPerformance(
  supabase: Client,
  { workspaceId, from, to, orderFormLimit }: AnalyticsArgs,
) {
  const { data, error } = await supabase.rpc("analytics_order_form_performance", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
    _limit: orderFormLimit,
  });
  if (error) {
    console.error("[analytics] analytics_order_form_performance failed", error);
    return { data: null, error: true as const };
  }
  return {
    data: (data ?? []).map((row) => ({
      orderFormId: row.order_form_id,
      orderFormName: row.order_form_name,
      submissionsCount: toNumber(row.submissions_count),
      ordersCount: toNumber(row.orders_count),
      paidOrdersCount: toNumber(row.paid_orders_count),
      revenue: toNumber(row.revenue),
    })),
    error: false as const,
  };
}

async function fetchDownloadPerformance(
  supabase: Client,
  { workspaceId, from, to, downloadProductLimit }: AnalyticsArgs,
) {
  const { data, error } = await supabase.rpc("analytics_download_performance", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
    _limit: downloadProductLimit,
  });
  if (error) {
    console.error("[analytics] analytics_download_performance failed", error);
    return { data: null, error: true as const };
  }
  const row = data?.[0];
  return {
    data: {
      totalDownloads: toNumber(row?.total_downloads),
      uniqueCustomersDownloading: toNumber(row?.unique_customers_downloading),
      digitalRevenue: toNumber(row?.digital_revenue),
      digitalOrdersCount: toNumber(row?.digital_orders_count),
      physicalRevenue: toNumber(row?.physical_revenue),
      physicalOrdersCount: toNumber(row?.physical_orders_count),
      digitalProducts: parseDigitalProducts(row?.digital_products ?? null),
    },
    error: false as const,
  };
}

// ---------------------------------------------------------------------------
// jsonb parsing helpers — defensive against unexpected shapes since these
// come back as `Json` (unknown structure) through the generated types, even
// though the RPC always builds them with jsonb_build_object.
// ---------------------------------------------------------------------------

function parseMethodBreakdown(value: Json | null): PaymentMethodBreakdownRow[] {
  if (!Array.isArray(value)) return [];
  const rows: PaymentMethodBreakdownRow[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, Json | undefined>;
    if (typeof obj.method !== "string") continue;
    rows.push({
      method: obj.method,
      transactionsCount: toNumber(obj.transactionsCount),
      revenue: toNumber(obj.revenue),
    });
  }
  return rows;
}

function parseDigitalProducts(value: Json | null): DigitalProductRow[] {
  if (!Array.isArray(value)) return [];
  const rows: DigitalProductRow[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, Json | undefined>;
    if (typeof obj.productId !== "string" || typeof obj.productName !== "string") continue;
    rows.push({
      productId: obj.productId,
      productName: obj.productName,
      ordersCount: toNumber(obj.ordersCount),
      revenue: toNumber(obj.revenue),
      downloadsCount: toNumber(obj.downloadsCount),
    });
  }
  return rows;
}
