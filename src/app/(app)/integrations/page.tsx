import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { getPaymentEnvConfig, isPaymentProviderConfigured } from "@/lib/payments/config";
import { getWhatsAppEnvConfig, isWhatsAppProviderConfigured } from "@/lib/whatsapp/config";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Integrations - OrderFlow",
};

/**
 * Milestone 8 — Integrations activation. Inspection (see
 * docs/milestone8-integrations-report.md) found exactly two real internal
 * provider abstractions in the codebase — payment (src/lib/payments/*,
 * Duitku active / Midtrans legacy, Phase 5) and WhatsApp notifications
 * (src/lib/whatsapp/*, Meta Cloud API, Phase 9) — both read from server-only
 * env vars via a `getXEnvConfig()` + `isXProviderConfigured()` pair that
 * already exists and is already safe to call from a Server Component (no
 * secret value is ever returned to a client, only non-secret fields like
 * provider name / environment / template language). This page is a
 * read-only status directory over those two real providers: classification
 * B, not A — this status view itself did not exist before this milestone,
 * even though the underlying config accessors did.
 *
 * Deliberately excluded (not a real integration in the codebase, would be
 * fabricated if shown here): Meta Pixel / Google Analytics / GTM / UTM
 * attribution (src/components/dashboard/traffic-card.tsx is an explicit
 * "not built" placeholder, see the Milestone 5 report) and Google Sign-In
 * (src/components/auth/google-button.tsx — this is how a seller logs into
 * OrderFlow itself via Supabase Auth, not a third-party service their store
 * connects to, so it does not belong on a seller-facing Integrations page).
 * No fake "Connect" button, no fake OAuth flow, no secret value (API key,
 * access token, merchant code, server key) is ever rendered here.
 */
export default async function IntegrationsPage() {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);

  const paymentConfigured = isPaymentProviderConfigured();
  const paymentConfig = getPaymentEnvConfig();

  const whatsappConfigured = isWhatsAppProviderConfigured();
  const whatsappConfig = getWhatsAppEnvConfig();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Integrations</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Layanan pihak ketiga yang terhubung ke OrderFlow. Kredensial dikonfigurasi lewat environment
          variable oleh administrator teknis saat deploy — bukan dari halaman ini.
        </p>
      </div>

      {!ctx ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-8 text-center">
          <p className="text-sm font-medium text-ink">Workspace tidak ditemukan.</p>
          <p className="text-xs text-muted-foreground">Sesi kamu tidak valid. Silakan login ulang.</p>
        </Card>
      ) : (
        <>
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">Payment Provider</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Memproses pembayaran checkout pelanggan.
                </p>
              </div>
              <Badge tone={paymentConfigured ? "success" : "neutral"}>
                {paymentConfigured ? "Terkonfigurasi" : "Belum Dikonfigurasi"}
              </Badge>
            </div>

            {paymentConfigured && paymentConfig ? (
              <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Provider</dt>
                  <dd className="font-medium capitalize text-ink">{paymentConfig.provider}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Environment</dt>
                  <dd>
                    <Badge tone={paymentConfig.environment === "production" ? "success" : "warning"}>
                      {paymentConfig.environment === "production" ? "Production" : "Sandbox"}
                    </Badge>
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Payment provider belum dikonfigurasi. Hubungi administrator teknis untuk mengatur
                kredensial.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">WhatsApp Notifications</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Notifikasi transaksional WhatsApp ke pelanggan.
                </p>
              </div>
              <Badge tone={whatsappConfigured ? "success" : "neutral"}>
                {whatsappConfigured ? "Terkonfigurasi" : "Belum Dikonfigurasi"}
              </Badge>
            </div>

            {whatsappConfigured && whatsappConfig ? (
              <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Provider</dt>
                  <dd className="font-medium text-ink">Meta (WhatsApp Cloud API)</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Bahasa Template</dt>
                  <dd className="font-medium text-ink">{whatsappConfig.templates.languageCode}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                WhatsApp belum dikonfigurasi. Hubungi administrator teknis untuk mengatur kredensial
                provider.
              </p>
            )}

            <div className="mt-4 border-t border-border pt-4">
              <Link
                href="/settings/notifications"
                className="text-xs font-medium text-primary hover:underline"
              >
                Kelola Notifikasi &rarr;
              </Link>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
