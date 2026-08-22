import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrderFormBySlugPublic } from "@/lib/order-forms/queries";
import { submitOrderFormAction } from "@/lib/actions/order-form-submissions";
import { PublicOrderForm } from "@/components/order-forms/public-order-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const orderForm = await getOrderFormBySlugPublic(supabase, slug);

  if (!orderForm) {
    return { title: "Form Tidak Ditemukan - OrderFlow" };
  }

  const title = `${orderForm.title || orderForm.name} - OrderFlow`;
  const description =
    orderForm.subtitle || orderForm.product.description || `Pesan ${orderForm.product.name} sekarang.`;

  return {
    title,
    description,
    alternates: { canonical: `/f/${orderForm.slug}` },
    openGraph: {
      title,
      description,
      images: orderForm.product.coverImageUrl ? [orderForm.product.coverImageUrl] : undefined,
    },
  };
}

/**
 * Public, unauthenticated order form. Only servable when the order form is
 * status='active' — getOrderFormBySlugPublic relies entirely on the
 * order_forms_select_public_active RLS policy for that guarantee, so a
 * draft/archived form (or a form for a workspace the caller has no
 * membership in) resolves to null here regardless of what's requested.
 */
export default async function PublicOrderFormPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const orderForm = await getOrderFormBySlugPublic(supabase, slug);

  if (!orderForm) notFound();

  const fieldNames = orderForm.fields.map((f) => f.name);
  const boundAction = submitOrderFormAction.bind(null, slug, fieldNames);

  return <PublicOrderForm orderForm={orderForm} action={boundAction} />;
}
