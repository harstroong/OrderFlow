import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type Client = SupabaseClient<Database>;

/* ------------------------------------------------------------------ */
/* Notification list (RPC — aggregated/paginated, mirrors             */
/* customers_list/orders_list — wraps notifications_list() from       */
/* migration 0011)                                                    */
/* ------------------------------------------------------------------ */

export interface NotificationListItem {
  messageId: string;
  notificationEventId: string;
  eventType: string;
  channel: string;
  provider: string;
  recipient: string;
  status: string;
  customerId: string | null;
  customerName: string;
  orderId: string | null;
  orderReference: string | null;
  providerMessageId: string | null;
  attemptCount: number;
  createdAt: string;
  deliveredAt: string | null;
  failedAt: string | null;
}

export interface ListNotificationsParams {
  workspaceId: string;
  status?: string | null;
  eventType?: string | null;
  customerId?: string | null;
  search?: string | null;
  limit?: number;
  offset?: number;
}

export interface ListNotificationsResult {
  notifications: NotificationListItem[];
  totalCount: number;
}

export async function listNotifications(
  supabase: Client,
  params: ListNotificationsParams,
): Promise<ListNotificationsResult> {
  const { data, error } = await supabase.rpc("notifications_list", {
    _workspace_id: params.workspaceId,
    _status: params.status || undefined,
    _event_type: params.eventType || undefined,
    _customer_id: params.customerId || undefined,
    _search: params.search?.trim() || undefined,
    _limit: params.limit ?? 25,
    _offset: params.offset ?? 0,
  });

  if (error) {
    console.error("listNotifications failed", error);
    return { notifications: [], totalCount: 0 };
  }

  const rows = data ?? [];

  return {
    notifications: rows.map((r) => ({
      messageId: r.message_id,
      notificationEventId: r.notification_event_id,
      eventType: r.event_type,
      channel: r.channel,
      provider: r.provider,
      recipient: r.recipient,
      status: r.status,
      customerId: r.customer_id,
      customerName: r.customer_name,
      orderId: r.order_id,
      orderReference: r.order_reference,
      providerMessageId: r.provider_message_id,
      attemptCount: r.attempt_count,
      createdAt: r.created_at,
      deliveredAt: r.delivered_at,
      failedAt: r.failed_at,
    })),
    totalCount: rows.length > 0 ? Number(rows[0].total_count) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Notification detail (plain RLS-scoped selects, same convention as  */
/* getOrderDetail()/getCustomer() — a single-record seller read       */
/* doesn't need its own RPC; there is no notification_get RPC)        */
/* ------------------------------------------------------------------ */

export interface NotificationDetail {
  id: string;
  notificationEventId: string;
  eventType: string;
  entityType: string;
  channel: string;
  provider: string;
  recipient: string;
  messageType: string;
  templateName: string | null;
  messageBody: string;
  providerMessageId: string | null;
  status: string;
  attemptCount: number;
  lastAttemptAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  customerId: string | null;
  customerName: string | null;
  orderId: string | null;
  orderReference: string | null;
}

export async function getNotificationDetail(
  supabase: Client,
  workspaceId: string,
  messageId: string,
): Promise<NotificationDetail | null> {
  const { data, error } = await supabase
    .from("notification_messages")
    .select(
      "id, notification_event_id, channel, provider, recipient, message_type, template_name, message_body, provider_message_id, status, attempt_count, last_attempt_at, delivered_at, failed_at, error_message, created_at, customer_id, order_id, notification_events(event_type, entity_type), customers(name, email), orders(public_reference)",
    )
    .eq("id", messageId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    notificationEventId: data.notification_event_id,
    eventType: data.notification_events?.event_type ?? "-",
    entityType: data.notification_events?.entity_type ?? "-",
    channel: data.channel,
    provider: data.provider,
    recipient: data.recipient,
    messageType: data.message_type,
    templateName: data.template_name,
    messageBody: data.message_body,
    providerMessageId: data.provider_message_id,
    status: data.status,
    attemptCount: data.attempt_count,
    lastAttemptAt: data.last_attempt_at,
    deliveredAt: data.delivered_at,
    failedAt: data.failed_at,
    errorMessage: data.error_message,
    createdAt: data.created_at,
    customerId: data.customer_id,
    customerName: data.customers ? (data.customers.name?.trim() || data.customers.email) : null,
    orderId: data.order_id,
    orderReference: data.orders?.public_reference ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Notification settings (workspace-level, single row)                */
/* ------------------------------------------------------------------ */

export interface NotificationSettings {
  whatsappEnabled: boolean;
  orderCreatedEnabled: boolean;
  paymentPaidEnabled: boolean;
  paymentFailedEnabled: boolean;
  paymentExpiredEnabled: boolean;
  digitalProductReadyEnabled: boolean;
  updatedAt: string;
}

const DEFAULT_SETTINGS: NotificationSettings = {
  whatsappEnabled: false,
  orderCreatedEnabled: false,
  paymentPaidEnabled: false,
  paymentFailedEnabled: false,
  paymentExpiredEnabled: false,
  digitalProductReadyEnabled: false,
  updatedAt: new Date(0).toISOString(),
};

export async function getNotificationSettings(
  supabase: Client,
  workspaceId: string,
): Promise<NotificationSettings> {
  const { data, error } = await supabase
    .from("notification_settings")
    .select(
      "whatsapp_enabled, order_created_enabled, payment_paid_enabled, payment_failed_enabled, payment_expired_enabled, digital_product_ready_enabled, updated_at",
    )
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error || !data) return DEFAULT_SETTINGS;

  return {
    whatsappEnabled: data.whatsapp_enabled,
    orderCreatedEnabled: data.order_created_enabled,
    paymentPaidEnabled: data.payment_paid_enabled,
    paymentFailedEnabled: data.payment_failed_enabled,
    paymentExpiredEnabled: data.payment_expired_enabled,
    digitalProductReadyEnabled: data.digital_product_ready_enabled,
    updatedAt: data.updated_at,
  };
}
