import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type Client = SupabaseClient<Database>;

export interface CheckoutOrderItem {
  productName: string;
  quantity: number;
  unitPrice: number;
  total: number;
  coverImageUrl: string | null;
}

export interface CheckoutOrderPayment {
  status: string;
  provider: string;
  paymentMethod: string | null;
  checkoutUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface CheckoutOrder {
  reference: string;
  status: string;
  paymentStatus: string;
  currency: string;
  subtotal: number;
  discount: number;
  total: number;
  createdAt: string;
  paidAt: string | null;
  customer: {
    name: string | null;
    email: string | null;
    phone: string | null;
  };
  items: CheckoutOrderItem[];
  payment: CheckoutOrderPayment | null;
}

/**
 * Wraps the checkout_get_order() SECURITY DEFINER RPC — the only way
 * /checkout/[orderReference] (and its polling status route) is allowed to
 * read order state. Never queries `orders`/`payments` directly: RLS on both
 * tables only grants SELECT to workspace members, so an anonymous customer
 * viewing their own checkout page would get nothing back. The RPC's own
 * jsonb shape is already the public-safe projection (no workspace_id,
 * customer_id, order.id, provider ids, raw_status, or metadata) — this
 * function just types and reshapes that jsonb for callers.
 */
export async function getCheckoutOrder(
  supabase: Client,
  reference: string,
): Promise<CheckoutOrder | null> {
  const { data, error } = await supabase.rpc("checkout_get_order", {
    p_reference: reference,
  });

  if (error) {
    console.error("getCheckoutOrder failed", error);
    return null;
  }

  if (!data) return null;

  const raw = data as Record<string, unknown>;
  const customer = (raw.customer as Record<string, unknown>) ?? {};
  const items = Array.isArray(raw.items) ? (raw.items as Array<Record<string, unknown>>) : [];
  const payment = raw.payment as Record<string, unknown> | null;

  return {
    reference: raw.reference as string,
    status: raw.status as string,
    paymentStatus: raw.paymentStatus as string,
    currency: raw.currency as string,
    subtotal: Number(raw.subtotal),
    discount: Number(raw.discount),
    total: Number(raw.total),
    createdAt: raw.createdAt as string,
    paidAt: (raw.paidAt as string | null) ?? null,
    customer: {
      name: (customer.name as string | null) ?? null,
      email: (customer.email as string | null) ?? null,
      phone: (customer.phone as string | null) ?? null,
    },
    items: items.map((item) => ({
      productName: item.productName as string,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      total: Number(item.total),
      coverImageUrl: (item.coverImageUrl as string | null) ?? null,
    })),
    payment: payment
      ? {
          status: payment.status as string,
          provider: payment.provider as string,
          paymentMethod: (payment.paymentMethod as string | null) ?? null,
          checkoutUrl: (payment.checkoutUrl as string | null) ?? null,
          expiresAt: (payment.expiresAt as string | null) ?? null,
          createdAt: payment.createdAt as string,
        }
      : null,
  };
}

/** True while polling should keep going — settled states never change back. */
export function isPaymentSettled(paymentStatus: string): boolean {
  return paymentStatus === "paid" || paymentStatus === "refunded";
}

/** True when the customer can still attempt/retry a payment for this order. */
export function canAttemptPayment(order: CheckoutOrder): boolean {
  if (order.status === "cancelled") return false;
  if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") return false;
  return true;
}
