import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type Client = SupabaseClient<Database>;

export type DownloadFulfillmentStatus = "pending" | "available" | "delivered" | "failed";

export interface DownloadOrderFile {
  fileId: string;
  fileName: string;
  fileSize: number;
  mimeType: string | null;
}

export interface DownloadOrderItem {
  orderItemId: string;
  productName: string;
  quantity: number;
  productType: "digital" | "physical" | null;
  coverImageUrl: string | null;
  fulfillmentStatus: DownloadFulfillmentStatus | null;
  files: DownloadOrderFile[];
}

export interface DownloadOrder {
  reference: string;
  status: string;
  paymentStatus: string;
  currency: string;
  total: number;
  createdAt: string;
  paidAt: string | null;
  customerName: string | null;
  items: DownloadOrderItem[];
}

/**
 * Wraps the download_get_order() SECURITY DEFINER RPC — the only public-safe
 * read for /download/[reference]. Requires the exact (reference, token)
 * pair; a mismatch of either returns null from the RPC with no distinction
 * between "order doesn't exist" and "token is wrong" (anti-enumeration, same
 * philosophy as checkout_get_order). Never exposes workspace_id, customer_id,
 * internal ids, or storage_path — this function just types/reshapes the
 * RPC's already-safe jsonb projection.
 */
export async function getDownloadOrder(
  supabase: Client,
  reference: string,
  token: string,
): Promise<DownloadOrder | null> {
  const { data, error } = await supabase.rpc("download_get_order", {
    p_reference: reference,
    p_token: token,
  });

  if (error) {
    console.error("getDownloadOrder failed", error);
    return null;
  }

  if (!data) return null;

  const raw = data as Record<string, unknown>;
  const items = Array.isArray(raw.items) ? (raw.items as Array<Record<string, unknown>>) : [];

  return {
    reference: raw.reference as string,
    status: raw.status as string,
    paymentStatus: raw.paymentStatus as string,
    currency: raw.currency as string,
    total: Number(raw.total),
    createdAt: raw.createdAt as string,
    paidAt: (raw.paidAt as string | null) ?? null,
    customerName: (raw.customerName as string | null) ?? null,
    items: items.map((item) => ({
      orderItemId: item.orderItemId as string,
      productName: item.productName as string,
      quantity: Number(item.quantity),
      productType: (item.productType as "digital" | "physical" | null) ?? null,
      coverImageUrl: (item.coverImageUrl as string | null) ?? null,
      fulfillmentStatus: (item.fulfillmentStatus as DownloadFulfillmentStatus | null) ?? null,
      files: Array.isArray(item.files)
        ? (item.files as Array<Record<string, unknown>>).map((f) => ({
            fileId: f.fileId as string,
            fileName: f.fileName as string,
            fileSize: Number(f.fileSize),
            mimeType: (f.mimeType as string | null) ?? null,
          }))
        : [],
    })),
  };
}

/** True once payment has actually settled — only then are downloads allowed. */
export function isOrderPaid(order: DownloadOrder): boolean {
  return order.paymentStatus === "paid";
}

export function hasDigitalItems(order: DownloadOrder): boolean {
  return order.items.some((i) => i.productType === "digital");
}
