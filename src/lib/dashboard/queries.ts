import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type Client = SupabaseClient<Database>;

export interface DashboardSummary {
  revenue: number;
  ordersCount: number;
  customersCount: number;
}

export interface SeriesPoint {
  day: string; // yyyy-mm-dd
  value: number;
}

export interface TopProduct {
  productId: string | null;
  productName: string;
  ordersCount: number;
  revenue: number;
}

export interface RecentOrder {
  orderId: string;
  customerName: string;
  customerEmail: string | null;
  productSummary: string | null;
  total: number;
  currency: string;
  paymentStatus: string;
  status: string;
  createdAt: string;
}

export interface DashboardData {
  summary: DashboardSummary | null;
  revenueSeries: SeriesPoint[] | null;
  ordersSeries: SeriesPoint[] | null;
  topProducts: TopProduct[] | null;
  recentOrders: RecentOrder[] | null;
  /** true if any of the underlying queries failed — used to render the error state. */
  hasError: boolean;
}

interface RangeArgs {
  workspaceId: string;
  from: Date;
  to: Date;
  tz: string;
}

/**
 * Fetches everything the dashboard needs in parallel (not sequentially) so a
 * growing number of widgets never turns into a waterfall of round trips.
 * Every call is a Postgres RPC that does the aggregation server-side —
 * nothing here pulls raw order rows into the browser to sum client-side.
 * Workspace isolation is enforced by RLS on the underlying tables (the RPCs
 * are SECURITY INVOKER), the workspaceId argument is only a filter for
 * correctness/performance.
 */
export async function getDashboardData(
  supabase: Client,
  args: RangeArgs,
): Promise<DashboardData> {
  const [summaryRes, revenueRes, ordersRes, topProductsRes, recentOrdersRes] =
    await Promise.all([
      fetchSummary(supabase, args),
      fetchRevenueSeries(supabase, args),
      fetchOrdersSeries(supabase, args),
      fetchTopProducts(supabase, args),
      fetchRecentOrders(supabase, args.workspaceId),
    ]);

  const hasError =
    summaryRes.error ||
    revenueRes.error ||
    ordersRes.error ||
    topProductsRes.error ||
    recentOrdersRes.error;

  return {
    summary: summaryRes.data,
    revenueSeries: revenueRes.data,
    ordersSeries: ordersRes.data,
    topProducts: topProductsRes.data,
    recentOrders: recentOrdersRes.data,
    hasError,
  };
}

async function fetchSummary(supabase: Client, { workspaceId, from, to }: RangeArgs) {
  const { data, error } = await supabase.rpc("dashboard_summary", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
  });

  if (error) {
    console.error("[dashboard] dashboard_summary failed", error);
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
    console.error("[dashboard] dashboard_revenue_series failed", error);
    return { data: null, error: true as const };
  }

  return {
    data: (data ?? []).map((row) => ({ day: row.day, value: toNumber(row.revenue) })),
    error: false as const,
  };
}

async function fetchOrdersSeries(supabase: Client, { workspaceId, from, to, tz }: RangeArgs) {
  const { data, error } = await supabase.rpc("dashboard_orders_series", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
    _tz: tz,
  });

  if (error) {
    console.error("[dashboard] dashboard_orders_series failed", error);
    return { data: null, error: true as const };
  }

  return {
    data: (data ?? []).map((row) => ({ day: row.day, value: toNumber(row.orders_count) })),
    error: false as const,
  };
}

async function fetchTopProducts(supabase: Client, { workspaceId, from, to }: RangeArgs) {
  const { data, error } = await supabase.rpc("dashboard_top_products", {
    _workspace_id: workspaceId,
    _from: from.toISOString(),
    _to: to.toISOString(),
    _limit: 5,
  });

  if (error) {
    console.error("[dashboard] dashboard_top_products failed", error);
    return { data: null, error: true as const };
  }

  return {
    data: (data ?? []).map((row) => ({
      productId: row.product_id,
      productName: row.product_name,
      ordersCount: toNumber(row.orders_count),
      revenue: toNumber(row.revenue),
    })),
    error: false as const,
  };
}

async function fetchRecentOrders(supabase: Client, workspaceId: string) {
  const { data, error } = await supabase.rpc("dashboard_recent_orders", {
    _workspace_id: workspaceId,
    _limit: 10,
  });

  if (error) {
    console.error("[dashboard] dashboard_recent_orders failed", error);
    return { data: null, error: true as const };
  }

  return {
    data: (data ?? []).map((row) => ({
      orderId: row.order_id,
      customerName: row.customer_name,
      customerEmail: row.customer_email,
      productSummary: row.product_summary,
      total: toNumber(row.total),
      currency: row.currency,
      paymentStatus: row.payment_status,
      status: row.status,
      createdAt: row.created_at,
    })),
    error: false as const,
  };
}

/**
 * All-time product count for the workspace (not date-range scoped — mirrors
 * how a "Total Produk" tile is read elsewhere in the industry: a catalog
 * size, not a period metric). Reuses the same `products` table + RLS select
 * policy already established in Phase 3; no new query surface, just a
 * `count: "exact", head: true` read instead of pulling full rows.
 */
export async function getProductsCount(supabase: Client, workspaceId: string): Promise<number> {
  const { count, error } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId);

  if (error) {
    console.error("[dashboard] getProductsCount failed", error);
    return 0;
  }

  return count ?? 0;
}

// Postgres `numeric`/`bigint` columns come back through PostgREST as strings
// to avoid silent precision loss — normalize them to JS numbers for display.
// Exported so the Phase 8 analytics data layer (src/lib/dashboard/analytics.ts)
// reuses the exact same coercion instead of re-implementing it.
export function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const n = typeof value === "string" ? Number(value) : (value as number);
  return Number.isFinite(n) ? n : 0;
}
