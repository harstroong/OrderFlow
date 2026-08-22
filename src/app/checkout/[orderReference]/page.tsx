import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCheckoutOrder } from "@/lib/checkout/queries";
import { createPaymentAction } from "@/lib/actions/checkout";
import { isPaymentProviderConfigured } from "@/lib/payments/config";
import { CheckoutView } from "@/components/checkout/checkout-view";

export const metadata: Metadata = {
  title: "Checkout - OrderFlow",
};

/**
 * Public, unauthenticated checkout page — the destination submit_order_form()
 * now redirects to. Entirely backed by checkout_get_order(), which is the
 * only public-safe read of order/payment state (see lib/checkout/queries.ts
 * for exactly what it does and does not expose). An unknown/mistyped
 * reference resolves to 404, same as a public order form slug.
 */
export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ orderReference: string }>;
}) {
  const { orderReference } = await params;
  const supabase = await createClient();
  const order = await getCheckoutOrder(supabase, orderReference);

  if (!order) notFound();

  const boundAction = createPaymentAction.bind(null, orderReference);

  return (
    <CheckoutView
      order={order}
      action={boundAction}
      providerConfigured={isPaymentProviderConfigured()}
    />
  );
}
