import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type Client = SupabaseClient<Database>;

export const COVERS_BUCKET = "product-covers";
export const FILES_BUCKET = "product-files";

function extFromName(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

// Storage object names only need to be unique within the product's folder;
// keep them simple and ASCII-safe (original file names can contain spaces /
// unicode / characters storage keys don't like).
function safeSegment(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Uploads a product cover image to the public `product-covers` bucket at
 * `{workspaceId}/{productId}/cover-{unique}.{ext}` and returns its public URL
 * (the bucket is public, so this URL is directly usable, no signing needed).
 */
export async function uploadCoverImage(
  supabase: Client,
  workspaceId: string,
  productId: string,
  file: File,
): Promise<{ path: string; publicUrl: string }> {
  const path = `${workspaceId}/${productId}/cover-${safeSegment()}${extFromName(file.name)}`;
  const { error } = await supabase.storage.from(COVERS_BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw error;

  const { data } = supabase.storage.from(COVERS_BUCKET).getPublicUrl(path);
  return { path, publicUrl: data.publicUrl };
}

export async function deleteCoverImage(supabase: Client, path: string): Promise<void> {
  await supabase.storage.from(COVERS_BUCKET).remove([path]);
}

/**
 * The DB only stores the public cover URL (`products.cover_image_url`), not
 * the raw storage path. To delete the old file on replace/removal, recover
 * the path from the URL's well-known `/object/public/{bucket}/` segment.
 */
export function coverPathFromPublicUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/object/public/${COVERS_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  try {
    return decodeURIComponent(url.slice(idx + marker.length));
  } catch {
    return null;
  }
}

/**
 * Uploads the digital deliverable to the private `product-files` bucket at
 * `{workspaceId}/{productId}/file-{unique}.{ext}`. No public URL is ever
 * generated for this bucket — downloads must go through a signed URL created
 * on demand.
 */
export async function uploadDigitalFile(
  supabase: Client,
  workspaceId: string,
  productId: string,
  file: File,
): Promise<{ path: string }> {
  const path = `${workspaceId}/${productId}/file-${safeSegment()}${extFromName(file.name)}`;
  const { error } = await supabase.storage.from(FILES_BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw error;
  return { path };
}

export async function deleteDigitalFile(supabase: Client, path: string): Promise<void> {
  await supabase.storage.from(FILES_BUCKET).remove([path]);
}

/**
 * Short-lived signed URL for downloading the private digital file — used by
 * the product detail page so an editor/owner can verify what was uploaded.
 */
export async function getDigitalFileSignedUrl(
  supabase: Client,
  path: string,
  expiresInSeconds = 300,
): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from(FILES_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error) return null;
  return data.signedUrl;
}
