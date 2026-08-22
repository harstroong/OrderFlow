import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { ORDER_FORM_STATUSES, FIELD_TYPES } from "@/lib/validations/order-forms";

type Client = SupabaseClient<Database>;
export type OrderFormStatus = (typeof ORDER_FORM_STATUSES)[number];
export type FieldType = (typeof FIELD_TYPES)[number];

export interface OrderFormListItem {
  id: string;
  name: string;
  slug: string;
  status: OrderFormStatus;
  productId: string;
  productName: string;
  createdAt: string;
}

export async function listOrderForms(
  supabase: Client,
  workspaceId: string,
): Promise<OrderFormListItem[]> {
  const { data, error } = await supabase
    .from("order_forms")
    .select("id, name, slug, status, product_id, created_at, products(name)")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("listOrderForms failed", error);
    return [];
  }

  return (data ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    slug: f.slug,
    status: f.status as OrderFormStatus,
    productId: f.product_id,
    productName: (f.products as { name: string } | null)?.name ?? "-",
    createdAt: f.created_at,
  }));
}

export interface OrderFormFieldDef {
  id: string;
  label: string;
  fieldType: FieldType;
  name: string;
  placeholder: string | null;
  required: boolean;
  options: string[] | null;
  sortOrder: number;
}

export interface OrderFormProductSummary {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  coverImageUrl: string | null;
  status: string;
}

export interface OrderFormDetail {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  description: string | null;
  status: OrderFormStatus;
  title: string;
  subtitle: string | null;
  buttonText: string;
  successTitle: string;
  successMessage: string;
  collectName: boolean;
  collectEmail: boolean;
  collectPhone: boolean;
  collectAddress: boolean;
  primaryColor: string;
  backgroundColor: string;
  showProductCover: boolean;
  showProductDescription: boolean;
  showPrice: boolean;
  showSecureBadge: boolean;
  redirectAfterSubmit: string | null;
  createdAt: string;
  updatedAt: string;
  product: OrderFormProductSummary;
  fields: OrderFormFieldDef[];
}

function mapFields(rows: Array<Record<string, unknown>>): OrderFormFieldDef[] {
  return rows
    .map((r) => ({
      id: r.id as string,
      label: r.label as string,
      fieldType: r.field_type as FieldType,
      name: r.name as string,
      placeholder: (r.placeholder as string | null) ?? null,
      required: r.required as boolean,
      options: (r.options as string[] | null) ?? null,
      sortOrder: r.sort_order as number,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Owner/workspace-member view — used by the authenticated editor + list. */
export async function getOrderFormById(
  supabase: Client,
  workspaceId: string,
  id: string,
): Promise<OrderFormDetail | null> {
  const { data: form, error } = await supabase
    .from("order_forms")
    .select(
      `id, workspace_id, name, slug, description, status, title, subtitle, button_text,
       success_title, success_message, collect_name, collect_email, collect_phone, collect_address,
       primary_color, background_color, show_product_cover, show_product_description, show_price,
       show_secure_badge, redirect_after_submit, created_at, updated_at,
       products(id, name, description, price, currency, cover_image_url, status)`,
    )
    .eq("workspace_id", workspaceId)
    .eq("id", id)
    .maybeSingle();

  if (error || !form) return null;

  const product = form.products as unknown as {
    id: string;
    name: string;
    description: string | null;
    price: number;
    currency: string;
    cover_image_url: string | null;
    status: string;
  } | null;

  if (!product) return null;

  const { data: fields } = await supabase
    .from("order_form_fields")
    .select("id, label, field_type, name, placeholder, required, options, sort_order")
    .eq("order_form_id", id)
    .order("sort_order", { ascending: true });

  return {
    id: form.id,
    workspaceId: form.workspace_id,
    name: form.name,
    slug: form.slug,
    description: form.description,
    status: form.status as OrderFormStatus,
    title: form.title,
    subtitle: form.subtitle,
    buttonText: form.button_text,
    successTitle: form.success_title,
    successMessage: form.success_message,
    collectName: form.collect_name,
    collectEmail: form.collect_email,
    collectPhone: form.collect_phone,
    collectAddress: form.collect_address,
    primaryColor: form.primary_color,
    backgroundColor: form.background_color,
    showProductCover: form.show_product_cover,
    showProductDescription: form.show_product_description,
    showPrice: form.show_price,
    showSecureBadge: form.show_secure_badge,
    redirectAfterSubmit: form.redirect_after_submit,
    createdAt: form.created_at,
    updatedAt: form.updated_at,
    product: {
      id: product.id,
      name: product.name,
      description: product.description,
      price: Number(product.price),
      currency: product.currency,
      coverImageUrl: product.cover_image_url,
      status: product.status,
    },
    fields: mapFields((fields as unknown as Array<Record<string, unknown>>) ?? []),
  };
}

/**
 * Public view used by /f/[slug]. Relies entirely on the
 * order_forms_select_public_active / products_select_public_active_order_form
 * RLS policies — only ever returns a form that is status = 'active'. Product
 * may still come back null if the seller archived the product independently
 * of the form; callers must handle that as "produk tidak tersedia", not a
 * hard 404, since the form page itself is legitimate.
 */
export async function getOrderFormBySlugPublic(
  supabase: Client,
  slug: string,
): Promise<OrderFormDetail | null> {
  const { data: form, error } = await supabase
    .from("order_forms")
    .select(
      `id, workspace_id, name, slug, description, status, title, subtitle, button_text,
       success_title, success_message, collect_name, collect_email, collect_phone, collect_address,
       primary_color, background_color, show_product_cover, show_product_description, show_price,
       show_secure_badge, redirect_after_submit, created_at, updated_at, product_id`,
    )
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();

  if (error || !form) return null;

  const { data: product } = await supabase
    .from("products")
    .select("id, name, description, price, currency, cover_image_url, status")
    .eq("id", form.product_id)
    .eq("status", "active")
    .maybeSingle();

  const { data: fields } = await supabase
    .from("order_form_fields")
    .select("id, label, field_type, name, placeholder, required, options, sort_order")
    .eq("order_form_id", form.id)
    .order("sort_order", { ascending: true });

  return {
    id: form.id,
    workspaceId: form.workspace_id,
    name: form.name,
    slug: form.slug,
    description: form.description,
    status: form.status as OrderFormStatus,
    title: form.title,
    subtitle: form.subtitle,
    buttonText: form.button_text,
    successTitle: form.success_title,
    successMessage: form.success_message,
    collectName: form.collect_name,
    collectEmail: form.collect_email,
    collectPhone: form.collect_phone,
    collectAddress: form.collect_address,
    primaryColor: form.primary_color,
    backgroundColor: form.background_color,
    showProductCover: form.show_product_cover,
    showProductDescription: form.show_product_description,
    showPrice: form.show_price,
    showSecureBadge: form.show_secure_badge,
    redirectAfterSubmit: form.redirect_after_submit,
    createdAt: form.created_at,
    updatedAt: form.updated_at,
    product: product
      ? {
          id: product.id,
          name: product.name,
          description: product.description,
          price: Number(product.price),
          currency: product.currency,
          coverImageUrl: product.cover_image_url,
          status: product.status,
        }
      : {
          id: form.product_id,
          name: "",
          description: null,
          price: 0,
          currency: "IDR",
          coverImageUrl: null,
          status: "archived",
        },
    fields: mapFields((fields as unknown as Array<Record<string, unknown>>) ?? []),
  };
}

export interface SelectableProduct {
  id: string;
  name: string;
  price: number;
  currency: string;
  status: string;
}

/** For the product picker on /order-forms/new — excludes archived products. */
export async function listSelectableProducts(
  supabase: Client,
  workspaceId: string,
): Promise<SelectableProduct[]> {
  const { data, error } = await supabase
    .from("products")
    .select("id, name, price, currency, status")
    .eq("workspace_id", workspaceId)
    .neq("status", "archived")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("listSelectableProducts failed", error);
    return [];
  }

  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    price: Number(p.price),
    currency: p.currency,
    status: p.status,
  }));
}

/** Used by the delete flow to decide hard-delete vs. archive-only. */
export async function orderFormHasOrderHistory(supabase: Client, orderFormId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("order_form_id", orderFormId);

  if (error) {
    // Fail closed: if we can't verify, don't allow a hard delete.
    console.error("orderFormHasOrderHistory check failed", error);
    return true;
  }

  return (count ?? 0) > 0;
}
