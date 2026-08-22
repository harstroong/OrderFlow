import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCheckoutOrder } from "@/lib/checkout/queries";

/**
 * Lightweight polling endpoint for the checkout page's status widget.
 * Backed entirely by the same public-safe checkout_get_order() RPC the page
 * itself uses server-side on first render — this route exists purely so the
 * client can re-check status every few seconds without a full page reload
 * while a webhook may still be in flight. No secrets, no write access.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ orderReference: string }> },
) {
  const { orderReference } = await params;
  const supabase = await createClient();
  const order = await getCheckoutOrder(supabase, orderReference);

  if (!order) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  return NextResponse.json({ order });
}
