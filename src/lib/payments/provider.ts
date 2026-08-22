import type { PaymentProvider } from "@/lib/payments/types";
import { getPaymentEnvConfig } from "@/lib/payments/config";
import { MidtransProvider } from "@/lib/payments/providers/midtrans";
import { DuitkuProvider } from "@/lib/payments/providers/duitku";

/**
 * Returns the configured PaymentProvider instance, or null when payment env
 * vars are missing/incomplete. Every call site (checkout page, "Bayar
 * Sekarang" action, webhook route) must treat null as "Payment provider
 * belum dikonfigurasi." and fail gracefully — never throw an unhandled error
 * that would crash the page.
 *
 * Duitku is the active/default provider (PAYMENT_PROVIDER=duitku). Midtrans
 * remains in the codebase as a legacy/optional provider — it is only ever
 * instantiated if PAYMENT_PROVIDER is explicitly set to "midtrans"; there is
 * no automatic fallback either way, and an unset/unknown PAYMENT_PROVIDER
 * always resolves to null via getPaymentEnvConfig().
 */
export function getPaymentProvider(): PaymentProvider | null {
  const config = getPaymentEnvConfig();
  if (!config) return null;

  switch (config.provider) {
    case "duitku":
      return new DuitkuProvider(config);
    case "midtrans":
      return new MidtransProvider(config);
    default:
      return null;
  }
}
