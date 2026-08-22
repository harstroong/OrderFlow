/**
 * Phase 9 notification message templates.
 *
 * Per spec section 23-24: pure, unit-testable render functions. No env
 * reads, no DB access, no I/O — every value the message needs (including
 * fully-built checkout_url / download_url) is passed in by the caller
 * (src/lib/notifications/queue.ts), which is the only place allowed to
 * resolve those URLs (reusing the existing /checkout/[orderReference] route
 * and Phase 6's secure /download/[reference]?token=... route respectively).
 *
 * Allowed template variables ONLY: customer_name, order_reference,
 * order_total, currency, payment_status, checkout_url, download_url,
 * product_name. Never workspace_id, DB UUIDs, API keys, tokens (the token
 * lives inside download_url, already opaque), or internal notes.
 *
 * Every render*() returns both:
 *   - text: a ready-to-send plain-text body (for sendTextMessage, used when
 *     the 24h customer service window is open)
 *   - bodyParams: the same values, ordered, for sendTemplateMessage's
 *     {{1}}, {{2}}, ... placeholders (used outside the 24h window / for
 *     first contact, which is the common case for transactional sends)
 *
 * Messages are concise (3-8 lines), Bahasa Indonesia, no marketing copy.
 */

import { formatIDR } from "@/lib/currency";

export interface RenderedMessage {
  text: string;
  bodyParams: string[];
}

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu",
  paid: "Dibayar",
  failed: "Gagal",
  expired: "Kedaluwarsa",
};

function paymentStatusLabel(status: string): string {
  return PAYMENT_STATUS_LABEL[status] ?? status;
}

export interface OrderCreatedParams {
  customerName: string;
  orderReference: string;
  orderTotal: number;
  checkoutUrl: string;
}

export function renderOrderCreated({
  customerName,
  orderReference,
  orderTotal,
  checkoutUrl,
}: OrderCreatedParams): RenderedMessage {
  const total = formatIDR(orderTotal);
  const text = [
    `Halo ${customerName},`,
    `Pesanan kamu #${orderReference} sudah kami terima.`,
    `Total: ${total}`,
    `Selesaikan pembayaran di: ${checkoutUrl}`,
  ].join("\n");

  return {
    text,
    bodyParams: [customerName, orderReference, total, checkoutUrl],
  };
}

export interface PaymentPendingParams {
  customerName: string;
  orderReference: string;
  orderTotal: number;
  checkoutUrl: string;
}

export function renderPaymentPending({
  customerName,
  orderReference,
  orderTotal,
  checkoutUrl,
}: PaymentPendingParams): RenderedMessage {
  const total = formatIDR(orderTotal);
  const text = [
    `Halo ${customerName},`,
    `Pembayaran untuk pesanan #${orderReference} (${total}) sedang menunggu konfirmasi.`,
    `Belum selesai bayar? Lanjutkan di: ${checkoutUrl}`,
  ].join("\n");

  return {
    text,
    bodyParams: [customerName, orderReference, total, checkoutUrl],
  };
}

export interface PaymentPaidParams {
  customerName: string;
  orderReference: string;
  orderTotal: number;
}

export function renderPaymentPaid({
  customerName,
  orderReference,
  orderTotal,
}: PaymentPaidParams): RenderedMessage {
  const total = formatIDR(orderTotal);
  const text = [
    `Halo ${customerName},`,
    `Pembayaran untuk pesanan #${orderReference} (${total}) sudah kami terima. Terima kasih!`,
    `Jika pesanan kamu berupa produk digital, tautan aksesnya akan menyusul di pesan berikutnya.`,
  ].join("\n");

  return {
    text,
    bodyParams: [customerName, orderReference, total],
  };
}

export interface PaymentFailedParams {
  customerName: string;
  orderReference: string;
  orderTotal: number;
  checkoutUrl: string;
}

export function renderPaymentFailed({
  customerName,
  orderReference,
  orderTotal,
  checkoutUrl,
}: PaymentFailedParams): RenderedMessage {
  const total = formatIDR(orderTotal);
  const text = [
    `Halo ${customerName},`,
    `Pembayaran untuk pesanan #${orderReference} (${total}) gagal diproses.`,
    `Silakan coba lagi di: ${checkoutUrl}`,
  ].join("\n");

  return {
    text,
    bodyParams: [customerName, orderReference, total, checkoutUrl],
  };
}

export interface PaymentExpiredParams {
  customerName: string;
  orderReference: string;
  orderTotal: number;
  checkoutUrl: string;
}

export function renderPaymentExpired({
  customerName,
  orderReference,
  orderTotal,
  checkoutUrl,
}: PaymentExpiredParams): RenderedMessage {
  const total = formatIDR(orderTotal);
  const text = [
    `Halo ${customerName},`,
    `Waktu pembayaran untuk pesanan #${orderReference} (${total}) sudah habis.`,
    `Ingin melanjutkan? Buat pembayaran baru di: ${checkoutUrl}`,
  ].join("\n");

  return {
    text,
    bodyParams: [customerName, orderReference, total, checkoutUrl],
  };
}

export interface DigitalProductReadyParams {
  customerName: string;
  orderReference: string;
  productName: string;
  downloadUrl: string;
}

export function renderDigitalProductReady({
  customerName,
  orderReference,
  productName,
  downloadUrl,
}: DigitalProductReadyParams): RenderedMessage {
  const text = [
    `Halo ${customerName},`,
    `Produk digital "${productName}" dari pesanan #${orderReference} sudah siap diunduh.`,
    `Unduh di: ${downloadUrl}`,
  ].join("\n");

  return {
    text,
    bodyParams: [customerName, orderReference, productName, downloadUrl],
  };
}

export { paymentStatusLabel };
