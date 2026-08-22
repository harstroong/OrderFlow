import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDownloadOrder } from "@/lib/download/queries";
import { DownloadView } from "@/components/download/download-view";

export const metadata: Metadata = {
  title: "Download - OrderFlow",
};

/**
 * Public, unauthenticated customer download/access page — the destination
 * the seller's "Salin Link Akses Customer" button (order-detail-actions.tsx)
 * builds. Entirely backed by download_get_order(), the only public-safe read
 * of order + fulfillment state (see lib/download/queries.ts). A missing
 * token or a (reference, token) pair that doesn't resolve both fall through
 * to the same not-found boundary — deliberately not distinguished, so this
 * page never confirms or denies that a given reference exists to someone
 * without the matching token.
 */
export default async function DownloadPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { reference } = await params;
  const { token } = await searchParams;

  if (!token) notFound();

  const supabase = await createClient();
  const order = await getDownloadOrder(supabase, reference, token);
  if (!order) notFound();

  return <DownloadView order={order} token={token} />;
}
