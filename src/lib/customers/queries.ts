import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import {
  VIP_THRESHOLD_IDR,
  INACTIVITY_DAYS,
  type CustomerSegment,
  type CustomerSegmentFilter,
  type CustomerSortKey,
} from "@/lib/customers/segmentation";

type Client = SupabaseClient<Database>;

/* ------------------------------------------------------------------ */
/* Customers list (RPC — aggregated/paginated, mirrors orders_list)   */
/* ------------------------------------------------------------------ */

export interface CustomerListItem {
  customerId: string;
  name: string;
  email: string;
  phone: string | null;
  paidOrdersCount: number;
  totalSpent: number;
  firstPaidAt: string | null;
  lastPaidAt: string | null;
  createdAt: string;
  segment: CustomerSegment;
  isInactive: boolean;
}

export interface ListCustomersParams {
  workspaceId: string;
  segment?: CustomerSegmentFilter | null;
  search?: string | null;
  sort?: CustomerSortKey | null;
  limit?: number;
  offset?: number;
  archived?: boolean;
  vipThreshold?: number;
  inactivityDays?: number;
}

export interface ListCustomersResult {
  customers: CustomerListItem[];
  totalCount: number;
}

/**
 * Server-side filtered/paginated/sorted customer list — wraps the
 * customers_list() RPC (migration 0009). VIP/inactivity thresholds are
 * always sourced from src/lib/customers/segmentation.ts so the DB-side
 * classification and the TS-side display never disagree.
 */
export async function listCustomers(
  supabase: Client,
  params: ListCustomersParams,
): Promise<ListCustomersResult> {
  const { data, error } = await supabase.rpc("customers_list", {
    _workspace_id: params.workspaceId,
    _segment: params.segment && params.segment !== "all" ? params.segment : undefined,
    _search: params.search?.trim() || undefined,
    _sort: params.sort ?? "newest",
    _limit: params.limit ?? 25,
    _offset: params.offset ?? 0,
    _vip_threshold: params.vipThreshold ?? VIP_THRESHOLD_IDR,
    _inactivity_days: params.inactivityDays ?? INACTIVITY_DAYS,
    _archived: params.archived ?? false,
  });

  if (error) {
    console.error("listCustomers failed", error);
    return { customers: [], totalCount: 0 };
  }

  const rows = data ?? [];

  return {
    customers: rows.map((r) => ({
      customerId: r.customer_id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      paidOrdersCount: Number(r.paid_orders_count),
      totalSpent: Number(r.total_spent),
      firstPaidAt: r.first_paid_at,
      lastPaidAt: r.last_paid_at,
      createdAt: r.created_at,
      segment: (r.segment as CustomerSegment) ?? null,
      isInactive: r.is_inactive,
    })),
    totalCount: rows.length > 0 ? Number(rows[0].total_count) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Stat cards (RPC — unpaginated aggregate)                           */
/* ------------------------------------------------------------------ */

export interface CustomerStats {
  totalCustomers: number;
  newCustomers: number;
  returningCustomers: number;
  vipCustomers: number;
  inactiveCustomers: number;
  revenueFromCustomers: number;
}

export async function getCustomerStats(
  supabase: Client,
  workspaceId: string,
  opts: { vipThreshold?: number; inactivityDays?: number; archived?: boolean } = {},
): Promise<CustomerStats> {
  const { data, error } = await supabase.rpc("customers_stats", {
    _workspace_id: workspaceId,
    _vip_threshold: opts.vipThreshold ?? VIP_THRESHOLD_IDR,
    _inactivity_days: opts.inactivityDays ?? INACTIVITY_DAYS,
    _archived: opts.archived ?? false,
  });

  const zero: CustomerStats = {
    totalCustomers: 0,
    newCustomers: 0,
    returningCustomers: 0,
    vipCustomers: 0,
    inactiveCustomers: 0,
    revenueFromCustomers: 0,
  };

  if (error || !data || data.length === 0) {
    if (error) console.error("getCustomerStats failed", error);
    return zero;
  }

  const row = data[0];
  return {
    totalCustomers: Number(row.total_customers),
    newCustomers: Number(row.new_customers),
    returningCustomers: Number(row.returning_customers),
    vipCustomers: Number(row.vip_customers),
    inactiveCustomers: Number(row.inactive_customers),
    revenueFromCustomers: Number(row.revenue_from_customers),
  };
}

/* ------------------------------------------------------------------ */
/* Customer detail (plain RLS-scoped selects, same convention as      */
/* getOrderDetail() — a single-record seller read doesn't need an RPC)*/
/* ------------------------------------------------------------------ */

export interface CustomerDetail {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function getCustomer(
  supabase: Client,
  workspaceId: string,
  customerId: string,
): Promise<CustomerDetail | null> {
  const { data, error } = await supabase
    .from("customers")
    .select("id, name, email, phone, archived, created_at, updated_at")
    .eq("id", customerId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    name: data.name,
    email: data.email,
    phone: data.phone,
    archived: data.archived,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export interface CustomerOverview {
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  firstPurchaseAt: string | null;
  lastPurchaseAt: string | null;
}

/**
 * "Total Orders" / "Total Spent" / AOV / First / Last purchase — computed
 * from paid orders only (same payment_status='paid' rule as everywhere
 * else in the app; pending/failed/expired/cancelled orders never count).
 */
export async function getCustomerOverview(
  supabase: Client,
  workspaceId: string,
  customerId: string,
): Promise<CustomerOverview> {
  const { data, error } = await supabase
    .from("orders")
    .select("total, paid_at")
    .eq("workspace_id", workspaceId)
    .eq("customer_id", customerId)
    .eq("payment_status", "paid");

  if (error || !data || data.length === 0) {
    return { totalOrders: 0, totalSpent: 0, averageOrderValue: 0, firstPurchaseAt: null, lastPurchaseAt: null };
  }

  const totalOrders = data.length;
  const totalSpent = data.reduce((sum, o) => sum + Number(o.total), 0);
  const paidDates = data.map((o) => o.paid_at).filter((d): d is string => !!d).sort();

  return {
    totalOrders,
    totalSpent,
    averageOrderValue: totalOrders > 0 ? totalSpent / totalOrders : 0,
    firstPurchaseAt: paidDates[0] ?? null,
    lastPurchaseAt: paidDates[paidDates.length - 1] ?? null,
  };
}

export interface CustomerOrderHistoryItem {
  orderId: string;
  publicReference: string;
  total: number;
  currency: string;
  paymentStatus: string;
  status: string;
  createdAt: string;
}

/**
 * Full order history (every status, not just paid) so the seller can see
 * abandoned/failed attempts too — each row links out to the existing
 * /orders/[id] detail page rather than duplicating order detail here.
 */
export async function getCustomerOrders(
  supabase: Client,
  workspaceId: string,
  customerId: string,
): Promise<CustomerOrderHistoryItem[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("id, public_reference, total, currency, payment_status, status, created_at")
    .eq("workspace_id", workspaceId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map((o) => ({
    orderId: o.id,
    publicReference: o.public_reference,
    total: Number(o.total),
    currency: o.currency,
    paymentStatus: o.payment_status,
    status: o.status,
    createdAt: o.created_at,
  }));
}

export interface CustomerPurchasedProduct {
  productId: string | null;
  productName: string;
  totalQuantity: number;
  totalSpent: number;
  lastPurchasedAt: string;
}

/**
 * Purchased-products summary derived from order_items on paid orders only
 * (no separate "purchases" table — Section 24 of the spec). Grouped by
 * product_id when available, falling back to the snapshotted product_name
 * for line items whose product was since deleted.
 */
export async function getCustomerPurchasedProducts(
  supabase: Client,
  workspaceId: string,
  customerId: string,
): Promise<CustomerPurchasedProduct[]> {
  const { data: orders, error: ordersError } = await supabase
    .from("orders")
    .select("id, paid_at")
    .eq("workspace_id", workspaceId)
    .eq("customer_id", customerId)
    .eq("payment_status", "paid");

  if (ordersError || !orders || orders.length === 0) return [];

  const paidAtByOrder = new Map(orders.map((o) => [o.id, o.paid_at]));
  const orderIds = orders.map((o) => o.id);

  const { data: items, error: itemsError } = await supabase
    .from("order_items")
    .select("product_id, product_name, quantity, total, order_id")
    .in("order_id", orderIds);

  if (itemsError || !items) return [];

  const byKey = new Map<string, CustomerPurchasedProduct>();
  for (const item of items) {
    const key = item.product_id ?? `__name:${item.product_name}`;
    const purchasedAt = paidAtByOrder.get(item.order_id) ?? "";
    const existing = byKey.get(key);
    if (existing) {
      existing.totalQuantity += item.quantity;
      existing.totalSpent += Number(item.total);
      if (purchasedAt > existing.lastPurchasedAt) existing.lastPurchasedAt = purchasedAt;
    } else {
      byKey.set(key, {
        productId: item.product_id,
        productName: item.product_name,
        totalQuantity: item.quantity,
        totalSpent: Number(item.total),
        lastPurchasedAt: purchasedAt,
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => (a.lastPurchasedAt < b.lastPurchasedAt ? 1 : -1));
}

/* ------------------------------------------------------------------ */
/* Internal notes (staff-only, never customer-visible)                */
/* ------------------------------------------------------------------ */

export interface CustomerNote {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  authorId: string | null;
  authorName: string;
}

export async function getCustomerNotes(
  supabase: Client,
  workspaceId: string,
  customerId: string,
): Promise<CustomerNote[]> {
  const { data, error } = await supabase
    .from("customer_notes")
    .select("id, content, created_at, updated_at, created_by")
    .eq("workspace_id", workspaceId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error || !data || data.length === 0) return [];

  const authorIds = Array.from(new Set(data.map((n) => n.created_by).filter((id): id is string => !!id)));

  const namesById = new Map<string, string>();
  if (authorIds.length > 0) {
    const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", authorIds);
    for (const p of profiles ?? []) namesById.set(p.id, p.full_name);
  }

  return data.map((n) => ({
    id: n.id,
    content: n.content,
    createdAt: n.created_at,
    updatedAt: n.updated_at,
    authorId: n.created_by,
    authorName: n.created_by ? (namesById.get(n.created_by) ?? "Pengguna tidak dikenal") : "Pengguna dihapus",
  }));
}

/* ------------------------------------------------------------------ */
/* Recent downloads (customer-scoped; never exposes ip_hash/          */
/* storage_path/user_agent — those columns are intentionally not      */
/* selected below, per Section 28 of the spec)                        */
/* ------------------------------------------------------------------ */

export interface CustomerDownloadItem {
  id: string;
  fileName: string;
  productName: string | null;
  orderId: string;
  accessedAt: string;
}

export async function getCustomerDownloads(
  supabase: Client,
  workspaceId: string,
  customerId: string,
  limit = 20,
): Promise<CustomerDownloadItem[]> {
  const { data: orders } = await supabase
    .from("orders")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("customer_id", customerId);

  const orderIds = (orders ?? []).map((o) => o.id);
  if (orderIds.length === 0) return [];

  const { data, error } = await supabase
    .from("download_events")
    .select("id, accessed_at, order_id, products(name), product_files(file_name)")
    .eq("workspace_id", workspaceId)
    .in("order_id", orderIds)
    .order("accessed_at", { ascending: false })
    .limit(limit);

  if (error || !data) return [];

  return data.map((d) => ({
    id: d.id,
    fileName: d.product_files?.file_name ?? "File",
    productName: d.products?.name ?? null,
    orderId: d.order_id,
    accessedAt: d.accessed_at,
  }));
}

/* ------------------------------------------------------------------ */
/* Activity timeline (lightweight — derived from orders + downloads,  */
/* no dedicated activity-log table)                                   */
/* ------------------------------------------------------------------ */

export type CustomerTimelineEventType = "order_created" | "order_paid" | "download";

export interface CustomerTimelineEvent {
  type: CustomerTimelineEventType;
  occurredAt: string;
  orderId: string | null;
  label: string;
}

export async function getCustomerTimeline(
  supabase: Client,
  workspaceId: string,
  customerId: string,
  limit = 50,
): Promise<CustomerTimelineEvent[]> {
  const { data: orders } = await supabase
    .from("orders")
    .select("id, public_reference, payment_status, paid_at, created_at")
    .eq("workspace_id", workspaceId)
    .eq("customer_id", customerId);

  const events: CustomerTimelineEvent[] = [];

  for (const o of orders ?? []) {
    events.push({
      type: "order_created",
      occurredAt: o.created_at,
      orderId: o.id,
      label: `Order ${o.public_reference} dibuat`,
    });
    if (o.payment_status === "paid" && o.paid_at) {
      events.push({
        type: "order_paid",
        occurredAt: o.paid_at,
        orderId: o.id,
        label: `Order ${o.public_reference} dibayar`,
      });
    }
  }

  const orderIds = (orders ?? []).map((o) => o.id);
  if (orderIds.length > 0) {
    const { data: downloads } = await supabase
      .from("download_events")
      .select("accessed_at, order_id, orders!inner(public_reference), product_files(file_name)")
      .eq("workspace_id", workspaceId)
      .in("order_id", orderIds)
      .order("accessed_at", { ascending: false })
      .limit(limit);

    for (const d of downloads ?? []) {
      events.push({
        type: "download",
        occurredAt: d.accessed_at,
        orderId: d.order_id,
        label: `Mengunduh ${d.product_files?.file_name ?? "file"} (order ${d.orders?.public_reference ?? ""})`,
      });
    }
  }

  return events.sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1)).slice(0, limit);
}
