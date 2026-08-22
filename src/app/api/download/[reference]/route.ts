import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getDigitalFileSignedUrl } from "@/lib/storage/products";

/**
 * Customer-facing secure download endpoint (Phase 6, spec sections 12-15).
 * The FULL authorization chain — token -> order -> paid -> order_item ->
 * product -> product_file — is validated entirely inside
 * download_record_access() (SECURITY DEFINER, see migration 0007). This
 * route never reads product_files or checks payment status itself; it only
 * passes the request through to that RPC and, once it returns a
 * storage_path, mints a short-lived signed URL. The service-role client is
 * required for that last step because the `product-files` Storage bucket's
 * RLS only grants SELECT to workspace members (see lib/supabase/service.ts)
 * — this anonymous customer was already authorized by the RPC, not by
 * bucket RLS, so bypassing bucket RLS here does not skip any check.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const { reference } = await params;

  let body: { token?: string; fileId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const token = body.token?.trim();
  const fileId = body.fileId?.trim();
  if (!reference || !token || !fileId) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor ? forwardedFor.split(",")[0]?.trim() || null : null;
  const userAgent = request.headers.get("user-agent") ?? undefined;

  let ipHash: string | undefined;
  if (ip) {
    const crypto = await import("node:crypto");
    ipHash = crypto.createHash("sha256").update(ip).digest("hex");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("download_record_access", {
    p_reference: reference,
    p_token: token,
    p_file_id: fileId,
    p_ip_hash: ipHash,
    p_user_agent: userAgent,
  });

  if (error) {
    console.error("download_record_access failed", error);
    return NextResponse.json({ error: "download_failed" }, { status: 500 });
  }

  const result = (data ?? null) as Record<string, unknown> | null;
  if (!result || typeof result.error === "string") {
    const code = (result?.error as string | undefined) ?? "download_failed";
    const status = code === "not_found" ? 404 : code === "not_paid" ? 402 : 400;
    return NextResponse.json({ error: code }, { status });
  }

  const storagePath = result.storagePath as string | undefined;
  const fileName = result.fileName as string | undefined;
  if (!storagePath || !fileName) {
    return NextResponse.json({ error: "download_failed" }, { status: 500 });
  }

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    console.error("download route: service client unavailable (missing env)");
    return NextResponse.json({ error: "download_failed" }, { status: 500 });
  }

  const signedUrl = await getDigitalFileSignedUrl(serviceClient, storagePath, 120);
  if (!signedUrl) {
    return NextResponse.json({ error: "download_failed" }, { status: 500 });
  }

  return NextResponse.json({ url: signedUrl, fileName });
}
