import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { PRODUCT_STATUSES, PRODUCT_TYPES } from "@/lib/validations/products";

type Client = SupabaseClient<Database>;
export type ProductType = (typeof PRODUCT_TYPES)[number];
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  type: ProductType;
  status: ProductStatus;
  price: number;
  currency: string;
  coverImageUrl: string | null;
  createdAt: string;
}

/**
 * List view only needs metadata, never the digital file — keeps the query
 * fast regardless of how many files get attached in later phases.
 */
export async function listProducts(
  supabase: Client,
  workspaceId: string,
): Promise<ProductListItem[]> {
  const { data, error } = await supabase
    .from("products")
    .select("id, name, slug, type, status, price, currency, cover_image_url, created_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("listProducts failed", error);
    return [];
  }

  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    type: p.type as ProductType,
    status: p.status as ProductStatus,
    price: Number(p.price),
    currency: p.currency,
    coverImageUrl: p.cover_image_url,
    createdAt: p.created_at,
  }));
}

export interface ProductFile {
  id: string;
  fileName: string;
  storagePath: string;
  fileSize: number;
  mimeType: string | null;
}

export interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  type: ProductType;
  status: ProductStatus;
  price: number;
  currency: string;
  coverImageUrl: string | null;
  createdAt: string;
  updatedAt: string;
  file: ProductFile | null;
}

export async function getProductById(
  supabase: Client,
  workspaceId: string,
  productId: string,
): Promise<ProductDetail | null> {
  const { data: product, error } = await supabase
    .from("products")
    .select(
      "id, name, slug, description, type, status, price, currency, cover_image_url, created_at, updated_at",
    )
    .eq("workspace_id", workspaceId)
    .eq("id", productId)
    .maybeSingle();

  if (error || !product) return null;

  const { data: files } = await supabase
    .from("product_files")
    .select("id, file_name, storage_path, file_size, mime_type")
    .eq("product_id", productId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1);

  const f = files?.[0];
  const file: ProductFile | null = f
    ? {
        id: f.id,
        fileName: f.file_name,
        storagePath: f.storage_path,
        fileSize: f.file_size,
        mimeType: f.mime_type,
      }
    : null;

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    type: product.type as ProductType,
    status: product.status as ProductStatus,
    price: Number(product.price),
    currency: product.currency,
    coverImageUrl: product.cover_image_url,
    createdAt: product.created_at,
    updatedAt: product.updated_at,
    file,
  };
}

/** Used by the delete flow to decide hard-delete vs. archive-only. */
export async function productHasOrderHistory(
  supabase: Client,
  productId: string,
): Promise<boolean> {
  const { count, error } = await supabase
    .from("order_items")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId);

  if (error) {
    // Fail closed: if we can't verify, don't allow a hard delete.
    console.error("productHasOrderHistory check failed", error);
    return true;
  }

  return (count ?? 0) > 0;
}
