import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Service-role Supabase client — bypasses RLS and Storage RLS entirely.
 *
 * Two narrow, deliberate uses in this codebase:
 *
 * 1. The customer-facing digital download flow, only AFTER the full
 *    authorization chain has already been validated by the
 *    download_record_access() Postgres RPC (token -> order -> paid ->
 *    order_item -> product -> product_file, all matched server-side). That
 *    customer is an anonymous, non-workspace-member actor: the
 *    `product-files` Storage bucket's RLS only grants SELECT to workspace
 *    members (see migration 0003), so minting a signed URL for an
 *    already-authorized anonymous customer requires bypassing that bucket
 *    RLS with the service role key — never to skip the RPC's own checks.
 *
 * 2. The Phase 9 notification queue (src/lib/notifications/queue.ts), which
 *    runs as a side effect right after order-form submission, checkout
 *    payment creation, and the payment webhook — all entry points that can
 *    be hit by an anonymous customer or an unauthenticated provider
 *    callback, not a logged-in workspace member. The queue only ever reads/
 *    writes notification_settings, notification_events, notification_messages,
 *    orders, and customers rows already scoped to a specific event that a
 *    SECURITY DEFINER RPC already created earlier in the same request — it
 *    never uses the service role to skip a business-state check.
 *
 * Never import this in a Client Component or any code path that runs in
 * the browser. `server-only` enforces that at build time. Never log the
 * key, never send it to the client, never use it for anything a
 * SECURITY DEFINER RPC could do instead.
 */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return null;
  }

  return createSupabaseClient<Database>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
