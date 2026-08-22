import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { listNotifications, getNotificationSettings } from "@/lib/notifications/queries";
import { maskPhone } from "@/lib/notifications/phone";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { NotificationStatusBadge, NotificationEventTypeBadge } from "@/components/ui/badge";
import { NotificationsFilterBar } from "@/components/notifications/notifications-filter-bar";
import { OrdersPagination } from "@/components/orders/orders-pagination";

export const metadata: Metadata = {
  title: "Notifications - OrderFlow",
};

const PAGE_SIZE = 25;

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    event_type?: string;
    customer?: string;
    search?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);

  const status = params.status ?? "";
  const eventType = params.event_type ?? "";
  const page = Math.max(1, Number(params.page) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const [{ notifications, totalCount }, settings] = ctx
    ? await Promise.all([
        listNotifications(supabase, {
          workspaceId: ctx.workspaceId,
          status: status || null,
          eventType: eventType || null,
          customerId: params.customer || null,
          search: params.search || null,
          limit: PAGE_SIZE,
          offset,
        }),
        getNotificationSettings(supabase, ctx.workspaceId),
      ])
    : [{ notifications: [], totalCount: 0 }, null];

  const hasActiveFilters = !!(params.search || status || eventType || params.customer);

  let emptyMessage = "Belum ada notifikasi.";
  if (hasActiveFilters) {
    emptyMessage = "Tidak ada notifikasi yang cocok dengan filter ini.";
  } else if (settings && !settings.whatsappEnabled) {
    emptyMessage = "WhatsApp belum diaktifkan.";
  } else {
    emptyMessage = "Pesan transaksional akan muncul di sini setelah ada aktivitas order.";
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Riwayat pesan WhatsApp transaksional yang dikirim ke pelanggan.
          </p>
        </div>
        <Link
          href="/settings/notifications"
          className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink hover:bg-muted"
        >
          Pengaturan Notifikasi
        </Link>
      </div>

      {settings && !settings.whatsappEnabled && (
        <Card className="border-amber-200 bg-amber-50 p-4 text-sm text-warning">
          WhatsApp belum diaktifkan untuk workspace ini. Aktifkan di{" "}
          <Link href="/settings/notifications" className="font-medium underline">
            Pengaturan Notifikasi
          </Link>{" "}
          agar pesan transaksional mulai terkirim.
        </Card>
      )}

      <Card className="p-5">
        <NotificationsFilterBar status={status} eventType={eventType} search={params.search ?? ""} />
      </Card>

      {notifications.length === 0 ? (
        <Card className="p-5">
          <EmptyState message={emptyMessage} />
        </Card>
      ) : (
        <Card className="space-y-4 p-5">
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[920px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Tanggal</th>
                  <th className="pb-2 font-medium">Pelanggan</th>
                  <th className="pb-2 font-medium">Order</th>
                  <th className="pb-2 font-medium">Event</th>
                  <th className="pb-2 font-medium">Penerima</th>
                  <th className="pb-2 font-medium">Provider</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {notifications.map((n) => (
                  <tr key={n.messageId} className="border-b border-border last:border-0">
                    <td className="py-2.5 text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</td>
                    <td className="py-2.5 text-ink">
                      <Link href={`/notifications/${n.messageId}`} className="font-medium hover:underline">
                        {n.customerName}
                      </Link>
                    </td>
                    <td className="py-2.5">
                      {n.orderId ? (
                        <Link
                          href={`/orders/${n.orderId}`}
                          className="font-mono text-xs font-medium text-primary hover:underline"
                        >
                          {n.orderReference}
                        </Link>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="py-2.5">
                      <NotificationEventTypeBadge eventType={n.eventType} />
                    </td>
                    <td className="py-2.5 font-mono text-xs text-muted-foreground">{maskPhone(n.recipient)}</td>
                    <td className="py-2.5 text-xs capitalize text-muted-foreground">{n.provider}</td>
                    <td className="py-2.5">
                      <NotificationStatusBadge status={n.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 sm:hidden">
            {notifications.map((n) => (
              <Link
                key={n.messageId}
                href={`/notifications/${n.messageId}`}
                className="block rounded-lg border border-border p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-ink">{n.customerName}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <NotificationEventTypeBadge eventType={n.eventType} />
                  <NotificationStatusBadge status={n.status} />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-mono">{maskPhone(n.recipient)}</span>
                  <span>{n.orderReference ?? "-"}</span>
                </div>
              </Link>
            ))}
          </div>

          <OrdersPagination page={page} pageSize={PAGE_SIZE} totalCount={totalCount} />
        </Card>
      )}
    </div>
  );
}
