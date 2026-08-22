import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type Client = SupabaseClient<Database>;

export type OrderPaymentStatus =
  | "pending"
  | "processing"
  | "paid"
  | "failed"
  | "expired"
  | "cancelled"
  | "refunded";

export type OrderStatus = "pending" | "processing" | "completed" | "cancelled" | "refunded";

export type OrderFulfillmentStatus = "pending" | "available" | "delivered" | "failed";

export interface OrderListItem {
  orderId: string;
  publicReference: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  productSummary: string | null;
  total: number;
  currency: string;
  paymentStatus: OrderPaymentStatus;
  status: OrderStatus;
  /** Null when the order has no digital items at all (nothing to fulfill). */
  fulfillmentStatus: OrderFulfillmentStatus | null;
  archived: boolean;
  createdAt: string;
}

export interface ListOrdersParams {
  workspaceId: string;
  paymentStatus?: string | null;
  fulfillmentStatus?: string | null;
  search?: string | null;
  dateFrom?: Date | null;
  dateTo?: Date | null;
  archived?: boolean;
  limit?: number;
  offset?: number;
}

export interface ListOrdersResult {
  orders: OrderListItem[];
  totalCount: number;
}

/**
 * Server-side filtered/paginated seller order list — wraps the orders_list()
 * RPC (see migration 0007). Filtering, search, and pagination all happen in
 * Postgres; the client never loads the full order set.
 */
export async function listOrders(
  supabase: Client,
  params: ListOrdersParams,
): Promise<ListOrdersResult> {
  const { data, error } = await supabase.rpc("orders_list", {
    _workspace_id: params.workspaceId,
    _payment_status: params.paymentStatus || undefined,
    _fulfillment_status: params.fulfillmentStatus || undefined,
    _search: params.search?.trim() || undefined,
    _date_from: params.dateFrom ? params.dateFrom.toISOString() : undefined,
    _date_to: params.dateTo ? params.dateTo.toISOString() : undefined,
    _archived: params.archived ?? false,
    _limit: params.limit ?? 20,
    _offset: params.offset ?? 0,
  });

  if (error) {
    console.error("listOrders failed", error);
    return { orders: [], totalCount: 0 };
  }

  const rows = data ?? [];

  return {
    orders: rows.map((r) => ({
      orderId: r.order_id,
      publicReference: r.public_reference,
      customerName: r.customer_name,
      customerEmail: r.customer_email,
      customerPhone: r.customer_phone,
      productSummary: r.product_summary,
      total: Number(r.total),
      currency: r.currency,
      paymentStatus: r.payment_status as OrderPaymentStatus,
      status: r.status as OrderStatus,
      fulfillmentStatus: (r.fulfillment_status as OrderFulfillmentStatus | null) ?? null,
      archived: r.archived,
      createdAt: r.created_at,
    })),
    totalCount: rows.length > 0 ? Number(rows[0].total_count) : 0,
  };
}

export interface OrderDetailFile {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string | null;
}

export interface OrderDetailItem {
  id: string;
  productId: string | null;
  productName: string;
  productType: "digital" | "physical" | null;
  quantity: number;
  unitPrice: number;
  total: number;
  fulfillment: {
    status: OrderFulfillmentStatus;
    availableAt: string | null;
    deliveredAt: string | null;
    downloadCount: number;
    lastDownloadedAt: string | null;
  } | null;
  files: OrderDetailFile[];
}

export interface OrderDetailPayment {
  provider: string;
  status: string;
  providerReference: string | null;
  paymentMethod: string | null;
  paidAt: string | null;
  checkoutUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface OrderDetailFormField {
  label: string;
  value: string;
}

export interface OrderDetail {
  id: string;
  publicReference: string;
  customerAccessToken: string;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  subtotal: number;
  discount: number;
  total: number;
  currency: string;
  archived: boolean;
  createdAt: string;
  paidAt: string | null;
  customer: { name: string; email: string; phone: string | null } | null;
  items: OrderDetailItem[];
  payment: OrderDetailPayment | null;
  orderForm: { id: string; name: string } | null;
  formFields: OrderDetailFormField[];
}

/**
 * Assembles everything the seller order-detail page needs (Section 4 of the
 * Phase 6 spec): order + status trio, customer, line items with per-item
 * fulfillment/file state, most recent payment attempt, and the order form
 * submission rendered as safe label/value text pairs (never raw HTML).
 * Plain workspace-scoped selects (RLS-enforced), same convention as
 * products/order-forms detail queries — no RPC needed for a seller-only read.
 */
export async function getOrderDetail(
  supabase: Client,
  workspaceId: string,
  orderId: string,
): Promise<OrderDetail | null> {
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "id, public_reference, customer_access_token, status, payment_status, subtotal, discount, total, currency, archived, created_at, paid_at, customer_id, order_form_id",
    )
    .eq("id", orderId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error || !order) return null;

  const [{ data: customer }, { data: items }, { data: fulfillments }, { data: payments }, { data: orderForm }, { data: submission }] =
    await Promise.all([
      order.customer_id
        ? supabase.from("customers").select("name, email, phone").eq("id", order.customer_id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("order_items")
        .select("id, product_id, product_name, quantity, unit_price, total")
        .eq("order_id", order.id)
        .order("id", { ascending: true }),
      supabase.from("order_fulfillments").select("*").eq("order_id", order.id),
      supabase
        .from("payments")
        .select(
          "provider, status, provider_reference, payment_method, paid_at, checkout_url, expires_at, created_at",
        )
        .eq("order_id", order.id)
        .order("created_at", { ascending: false })
        .limit(1),
      order.order_form_id
        ? supabase.from("order_forms").select("id, name").eq("id", order.order_form_id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase.from("order_form_submissions").select("data").eq("order_id", order.id).maybeSingle(),
    ]);

  const productIds = Array.from(
    new Set((items ?? []).map((i) => i.product_id).filter((id): id is string => !!id)),
  );

  const [{ data: products }, { data: files }] = await Promise.all([
    productIds.length > 0
      ? supabase.from("products").select("id, type").in("id", productIds)
      : Promise.resolve({ data: [] }),
    productIds.length > 0
      ? supabase
          .from("product_files")
          .select("id, product_id, file_name, file_size, mime_type")
          .in("product_id", productIds)
          .eq("is_active", true)
      : Promise.resolve({ data: [] }),
  ]);

  const productTypeById = new Map((products ?? []).map((p) => [p.id, p.type as "digital" | "physical"]));
  const filesByProduct = new Map<string, OrderDetailFile[]>();
  for (const f of files ?? []) {
    const list = filesByProduct.get(f.product_id) ?? [];
    list.push({ id: f.id, fileName: f.file_name, fileSize: f.file_size, mimeType: f.mime_type });
    filesByProduct.set(f.product_id, list);
  }
  const fulfillmentByItem = new Map((fulfillments ?? []).map((f) => [f.order_item_id, f]));

  let formFields: OrderDetailFormField[] = [];
  const submissionData = submission?.data as Record<string, unknown> | null | undefined;
  if (submissionData && typeof submissionData === "object") {
    const keys = Object.keys(submissionData);
    let labelByName = new Map<string, string>();
    if (order.order_form_id && keys.length > 0) {
      const { data: fieldRows } = await supabase
        .from("order_form_fields")
        .select("name, label")
        .eq("order_form_id", order.order_form_id)
        .in("name", keys);
      labelByName = new Map((fieldRows ?? []).map((f) => [f.name, f.label]));
    }
    formFields = keys.map((key) => {
      const raw = submissionData[key];
      const value = Array.isArray(raw) ? raw.join(", ") : String(raw ?? "");
      return { label: labelByName.get(key) ?? key, value };
    });
  }

  const payment = payments?.[0]
    ? {
        provider: payments[0].provider,
        status: payments[0].status,
        providerReference: payments[0].provider_reference,
        paymentMethod: payments[0].payment_method,
        paidAt: payments[0].paid_at,
        checkoutUrl: payments[0].checkout_url,
        expiresAt: payments[0].expires_at,
        createdAt: payments[0].created_at,
      }
    : null;

  return {
    id: order.id,
    publicReference: order.public_reference,
    customerAccessToken: order.customer_access_token,
    status: order.status as OrderStatus,
    paymentStatus: order.payment_status as OrderPaymentStatus,
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    total: Number(order.total),
    currency: order.currency,
    archived: order.archived,
    createdAt: order.created_at,
    paidAt: order.paid_at,
    customer: customer ? { name: customer.name, email: customer.email, phone: customer.phone } : null,
    items: (items ?? []).map((i) => {
      const type = i.product_id ? (productTypeById.get(i.product_id) ?? null) : null;
      const fulfillment = fulfillmentByItem.get(i.id);
      return {
        id: i.id,
        productId: i.product_id,
        productName: i.product_name,
        productType: type,
        quantity: i.quantity,
        unitPrice: Number(i.unit_price),
        total: Number(i.total),
        fulfillment: fulfillment
          ? {
              status: fulfillment.status as OrderFulfillmentStatus,
              availableAt: fulfillment.available_at,
              deliveredAt: fulfillment.delivered_at,
              downloadCount: fulfillment.download_count,
              lastDownloadedAt: fulfillment.last_downloaded_at,
            }
          : null,
        files: i.product_id ? (filesByProduct.get(i.product_id) ?? []) : [],
      };
    }),
    payment,
    orderForm: orderForm ? { id: orderForm.id, name: orderForm.name } : null,
    formFields,
  };
}
