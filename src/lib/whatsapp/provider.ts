import type { WhatsAppProvider } from "@/lib/whatsapp/types";
import { getWhatsAppEnvConfig } from "@/lib/whatsapp/config";
import { MetaWhatsAppProvider } from "@/lib/whatsapp/providers/meta";

/**
 * Returns the configured WhatsAppProvider instance, or null when WhatsApp
 * env vars are missing/incomplete/unset. Every call site (notification
 * queue processor, settings "send test message" action, provider status
 * view) must treat null as "WhatsApp belum dikonfigurasi." and fail
 * gracefully — never throw an unhandled error, and never fake a successful
 * send. Mirrors src/lib/payments/provider.ts exactly.
 */
export function getWhatsAppProvider(): WhatsAppProvider | null {
  const config = getWhatsAppEnvConfig();
  if (!config) return null;

  switch (config.provider) {
    case "meta":
      return new MetaWhatsAppProvider(config);
    default:
      return null;
  }
}
