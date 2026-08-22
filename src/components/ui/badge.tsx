import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  success: "bg-green-50 text-success",
  warning: "bg-amber-50 text-warning",
  danger: "bg-red-50 text-danger",
  info: "bg-blue-50 text-primary",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const PAYMENT_STATUS_TONE: Record<string, Tone> = {
  paid: "success",
  pending: "warning",
  processing: "info",
  failed: "danger",
  expired: "danger",
  cancelled: "neutral",
  refunded: "info",
};

const ORDER_STATUS_TONE: Record<string, Tone> = {
  completed: "success",
  processing: "info",
  pending: "warning",
  cancelled: "danger",
  refunded: "info",
};

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  paid: "Dibayar",
  pending: "Menunggu",
  processing: "Diproses",
  failed: "Gagal",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
  refunded: "Refund",
};

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu",
  processing: "Diproses",
  completed: "Selesai",
  cancelled: "Dibatalkan",
  refunded: "Refund",
};

export function PaymentStatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={PAYMENT_STATUS_TONE[status] ?? "neutral"}>
      {PAYMENT_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

export function OrderStatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={ORDER_STATUS_TONE[status] ?? "neutral"}>
      {ORDER_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

const PRODUCT_STATUS_TONE: Record<string, Tone> = {
  draft: "neutral",
  active: "success",
  archived: "warning",
};

const PRODUCT_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  active: "Aktif",
  archived: "Diarsipkan",
};

export function ProductStatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={PRODUCT_STATUS_TONE[status] ?? "neutral"}>
      {PRODUCT_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

const PRODUCT_TYPE_LABEL: Record<string, string> = {
  digital: "Digital",
  physical: "Fisik",
};

export function ProductTypeBadge({ type }: { type: string }) {
  return <Badge tone="info">{PRODUCT_TYPE_LABEL[type] ?? type}</Badge>;
}

const ORDER_FORM_STATUS_TONE: Record<string, Tone> = {
  draft: "neutral",
  active: "success",
  archived: "warning",
};

const ORDER_FORM_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  active: "Aktif",
  archived: "Diarsipkan",
};

export function OrderFormStatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={ORDER_FORM_STATUS_TONE[status] ?? "neutral"}>
      {ORDER_FORM_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

const FULFILLMENT_STATUS_TONE: Record<string, Tone> = {
  pending: "warning",
  available: "info",
  delivered: "success",
  failed: "danger",
};

const FULFILLMENT_STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu",
  available: "Siap Diunduh",
  delivered: "Terkirim",
  failed: "Gagal",
};

export function FulfillmentStatusBadge({ status }: { status: string | null }) {
  const key = status ?? "pending";
  return (
    <Badge tone={FULFILLMENT_STATUS_TONE[key] ?? "neutral"}>
      {FULFILLMENT_STATUS_LABEL[key] ?? key}
    </Badge>
  );
}

// Segment precedence (VIP > Returning > New) and labels come from
// src/lib/customers/segmentation.ts — this badge only renders what it's
// given, it never re-derives the segment itself.
const CUSTOMER_SEGMENT_TONE: Record<string, Tone> = {
  vip: "warning",
  returning: "success",
  new: "info",
};

const CUSTOMER_SEGMENT_LABEL: Record<string, string> = {
  vip: "VIP",
  returning: "Returning",
  new: "New",
};

export function CustomerSegmentBadge({ segment }: { segment: string | null }) {
  if (!segment) return <Badge tone="neutral">Belum Belanja</Badge>;
  return (
    <Badge tone={CUSTOMER_SEGMENT_TONE[segment] ?? "neutral"}>
      {CUSTOMER_SEGMENT_LABEL[segment] ?? segment}
    </Badge>
  );
}

/**
 * Independent secondary indicator (never displaces the primary segment
 * badge above) — a VIP or Returning customer can also be Inactive.
 */
export function CustomerInactiveBadge({ isInactive }: { isInactive: boolean }) {
  if (!isInactive) return null;
  return <Badge tone="neutral" className="capitalize normal-case">Tidak Aktif</Badge>;
}

// Phase 9 — notification_messages.status. "sent" only means the provider
// accepted the message (WhatsApp Cloud API has no synchronous "delivered"
// confirmation); "delivered"/"failed" only ever come from a verified
// provider webhook callback — see src/app/api/webhooks/whatsapp/[provider].
const NOTIFICATION_STATUS_TONE: Record<string, Tone> = {
  queued: "neutral",
  sending: "info",
  sent: "info",
  delivered: "success",
  failed: "danger",
  cancelled: "neutral",
};

const NOTIFICATION_STATUS_LABEL: Record<string, string> = {
  queued: "Antre",
  sending: "Mengirim",
  sent: "Terkirim ke Provider",
  delivered: "Delivered",
  failed: "Gagal",
  cancelled: "Dibatalkan",
};

export function NotificationStatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={NOTIFICATION_STATUS_TONE[status] ?? "neutral"}>
      {NOTIFICATION_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

// Phase 9 — notification_events.event_type (the six transactional events
// this phase supports; see migration 0011_phase9_notifications.sql).
const NOTIFICATION_EVENT_TYPE_LABEL: Record<string, string> = {
  order_created: "Order Dibuat",
  payment_pending: "Menunggu Pembayaran",
  payment_paid: "Pembayaran Berhasil",
  payment_failed: "Pembayaran Gagal",
  payment_expired: "Pembayaran Kedaluwarsa",
  digital_product_ready: "Produk Siap Diunduh",
};

export function NotificationEventTypeBadge({ eventType }: { eventType: string }) {
  return <Badge tone="info">{NOTIFICATION_EVENT_TYPE_LABEL[eventType] ?? eventType}</Badge>;
}
