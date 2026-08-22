"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FulfillmentStatusBadge } from "@/components/ui/badge";
import { formatIDR } from "@/lib/currency";
import { isOrderPaid, type DownloadOrder, type DownloadOrderFile } from "@/lib/download/queries";

function formatDateTime(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

/**
 * Per-file download button. Calls the secure download endpoint (which
 * re-validates the full token -> order -> paid -> file chain server-side via
 * download_record_access()) and, on success, navigates the browser to the
 * short-lived signed URL it returns. Never links directly to storage.
 */
function DownloadFileButton({
  reference,
  token,
  file,
}: {
  reference: string;
  token: string;
  file: DownloadOrderFile;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload() {
    setError(null);
    setIsLoading(true);
    try {
      const res = await fetch(`/api/download/${encodeURIComponent(reference)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, fileId: file.fileId }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setError("Download tidak dapat dilakukan.");
        return;
      }
      window.location.href = json.url;
    } catch {
      setError("Download tidak dapat dilakukan.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="min-w-0 truncate text-slate-700">{file.fileName}</span>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-xs text-slate-400">{formatBytes(file.fileSize)}</span>
          <Button type="button" size="sm" variant="outline" onClick={handleDownload} disabled={isLoading}>
            {isLoading ? "Memproses..." : "Unduh"}
          </Button>
        </div>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function DownloadView({ order, token }: { order: DownloadOrder; token: string }) {
  const paid = isOrderPaid(order);
  const digitalItems = order.items.filter((i) => i.productType === "digital");
  const physicalItems = order.items.filter((i) => i.productType === "physical");

  return (
    <div className="min-h-screen w-full bg-muted">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-4 py-8 sm:py-12">
        <div className="space-y-5 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <div>
            <p className="text-xs text-slate-500">Nomor Pesanan</p>
            <p className="font-mono text-base font-semibold text-slate-900">{order.reference}</p>
            <p className="mt-1 text-xs text-slate-400">Dibuat {formatDateTime(order.createdAt)}</p>
          </div>

          <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
            {order.customerName && (
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Pelanggan</span>
                <span className="font-medium text-slate-900">{order.customerName}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total</span>
              <span className="font-medium text-slate-900">{formatIDR(order.total)}</span>
            </div>
          </div>

          {!paid ? (
            <Alert variant="info">Pembayaran belum diterima.</Alert>
          ) : (
            <>
              {digitalItems.length === 0 ? (
                <Alert variant="info">Tidak ada produk digital pada pesanan ini.</Alert>
              ) : (
                <div className="space-y-3">
                  {digitalItems.map((item) => (
                    <div key={item.orderItemId} className="rounded-lg border border-border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-ink">{item.productName}</p>
                        <FulfillmentStatusBadge status={item.fulfillmentStatus ?? "pending"} />
                      </div>
                      <div className="mt-2 space-y-2">
                        {item.files.length > 0 ? (
                          item.files.map((f) => (
                            <DownloadFileButton
                              key={f.fileId}
                              reference={order.reference}
                              token={token}
                              file={f}
                            />
                          ))
                        ) : (
                          <p className="text-xs text-muted-foreground">File tidak tersedia.</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {physicalItems.length > 0 && (
                <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                  <p className="font-medium text-slate-600">Produk fisik</p>
                  {physicalItems.map((item) => (
                    <p key={item.orderItemId}>
                      {item.productName}
                      {item.quantity > 1 ? ` × ${item.quantity}` : ""} — dikirim langsung oleh
                      penjual, tidak diunduh di halaman ini.
                    </p>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
