import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { getNotificationSettings } from "@/lib/notifications/queries";
import { getWhatsAppEnvConfig, isWhatsAppProviderConfigured } from "@/lib/whatsapp/config";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NotificationSettingsForm } from "@/components/notifications/notification-settings-form";
import { SendTestMessageForm } from "@/components/notifications/send-test-message-form";

export const metadata: Metadata = {
  title: "Pengaturan Notifikasi - OrderFlow",
};

const ADMIN_ROLES = ["owner", "admin"];

function maskPhoneNumberId(id: string) {
  if (id.length <= 4) return "••••";
  return `${"•".repeat(Math.max(id.length - 4, 4))}${id.slice(-4)}`;
}

export default async function NotificationSettingsPage() {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);

  const settings = ctx
    ? await getNotificationSettings(supabase, ctx.workspaceId)
    : {
        whatsappEnabled: false,
        orderCreatedEnabled: false,
        paymentPaidEnabled: false,
        paymentFailedEnabled: false,
        paymentExpiredEnabled: false,
        digitalProductReadyEnabled: false,
        updatedAt: new Date(0).toISOString(),
      };

  const envConfig = getWhatsAppEnvConfig();
  const providerConfigured = isWhatsAppProviderConfigured();
  const canManage = !!ctx && ADMIN_ROLES.includes(ctx.role);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Pengaturan Notifikasi</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kelola pengiriman pesan WhatsApp transaksional untuk workspace ini.
        </p>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink">Status Provider</p>
          <Badge tone={providerConfigured ? "success" : "neutral"}>
            {providerConfigured ? "Terkonfigurasi" : "Belum Dikonfigurasi"}
          </Badge>
        </div>

        {providerConfigured && envConfig ? (
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Provider</dt>
              <dd className="font-medium capitalize text-ink">{envConfig.provider}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Phone Number ID</dt>
              <dd className="font-mono text-xs font-medium text-ink">
                {maskPhoneNumberId(envConfig.phoneNumberId)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Bahasa Template</dt>
              <dd className="font-medium text-ink">{envConfig.templates.languageCode}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            WhatsApp belum dikonfigurasi. Hubungi administrator teknis untuk mengatur kredensial provider.
          </p>
        )}
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Notifikasi Otomatis</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Pilih peristiwa mana yang mengirim pesan WhatsApp ke pelanggan. Semua saklar mati secara default.
        </p>
        <div className="mt-4">
          {canManage ? (
            <NotificationSettingsForm settings={settings} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Hanya owner atau admin yang bisa mengubah pengaturan ini.
            </p>
          )}
        </div>
      </Card>

      {canManage && providerConfigured && (
        <Card className="p-5">
          <p className="text-sm font-semibold text-ink">Kirim Pesan Test</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Kirim satu pesan test ke nomor WhatsApp pilihan untuk memastikan integrasi berjalan.
          </p>
          <div className="mt-4">
            <SendTestMessageForm />
          </div>
        </Card>
      )}
    </div>
  );
}
