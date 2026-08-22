import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { getNotificationDetail } from "@/lib/notifications/queries";
import { maskPhone } from "@/lib/notifications/phone";
import { MAX_SEND_ATTEMPTS } from "@/lib/notifications/queue";
import { Card } from "@/components/ui/card";
import { NotificationStatusBadge, NotificationEventTypeBadge } from "@/components/ui/badge";
import { NotificationRetryButton } from "@/components/notifications/notification-retry-button";

export const metadata: Metadata = {
  title: "Detail Notifikasi - OrderFlow",
};

const EDITOR_ROLES = ["owner", "admin", "editor"];

function formatDateTime(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const CHANNEL_LABEL: Record<string, string> = { whatsapp: "WhatsApp" };
const MESSAGE_TYPE_LABEL: Record<string, string> = { text: "Teks Bebas", template: "Template" };

export default async function NotificationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) notFound();

  const detail = await getNotificationDetail(supabase, ctx.workspaceId, id);
  if (!detail) notFound();

  const canRetry =
    EDITOR_ROLES.includes(ctx.role) &&
    (detail.status === "queued" || detail.status === "failed") &&
    detail.attemptCount < MAX_SEND_ATTEMPTS;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/notifications" className="text-sm text-muted-foreground hover:underline">
          &larr; Kembali ke Notifications
        </Link>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-lg font-semibold text-ink">
              {detail.customerName ?? "Pelanggan"}
            </p>
            {detail.orderId && (
              <Link
                href={`/orders/${detail.orderId}`}
                className="mt-1 block font-mono text-xs font-medium text-primary hover:underline"
              >
                {detail.orderReference}
              </Link>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <NotificationEventTypeBadge eventType={detail.eventType} />
            <NotificationStatusBadge status={detail.status} />
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Pesan</p>
        <div className="mt-3 whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3 text-sm text-ink">
          {detail.messageBody}
        </div>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Detail Pengiriman</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Channel</dt>
            <dd className="font-medium text-ink">{CHANNEL_LABEL[detail.channel] ?? detail.channel}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Penerima</dt>
            <dd className="font-mono font-medium text-ink">{maskPhone(detail.recipient)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Provider</dt>
            <dd className="font-medium capitalize text-ink">{detail.provider}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Tipe Pesan</dt>
            <dd className="font-medium text-ink">
              {MESSAGE_TYPE_LABEL[detail.messageType] ?? detail.messageType}
              {detail.templateName ? ` (${detail.templateName})` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Provider Message ID</dt>
            <dd className="break-all font-mono text-xs font-medium text-ink">
              {detail.providerMessageId ?? "-"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Percobaan</dt>
            <dd className="font-medium text-ink">
              {detail.attemptCount} / {MAX_SEND_ATTEMPTS}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Dibuat</dt>
            <dd className="font-medium text-ink">{formatDateTime(detail.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Percobaan Terakhir</dt>
            <dd className="font-medium text-ink">{formatDateTime(detail.lastAttemptAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Delivered</dt>
            <dd className="font-medium text-ink">{formatDateTime(detail.deliveredAt)}</dd>
          </div>
        </dl>

        {detail.status === "failed" && detail.errorMessage && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-danger">
            <p className="font-medium">Alasan gagal:</p>
            <p className="mt-1">{detail.errorMessage}</p>
          </div>
        )}

        {canRetry && (
          <div className="mt-4 border-t border-border pt-4">
            <NotificationRetryButton messageId={detail.id} />
          </div>
        )}
      </Card>
    </div>
  );
}
