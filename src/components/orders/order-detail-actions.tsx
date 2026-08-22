"use client";

import { useState, useTransition } from "react";
import { setOrderArchivedAction } from "@/lib/actions/orders";
import { Button } from "@/components/ui/button";

export function OrderDetailActions({
  orderId,
  reference,
  accessLink,
  archived,
  canEdit,
}: {
  orderId: string;
  reference: string;
  accessLink: string;
  archived: boolean;
  canEdit: boolean;
}) {
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleCopyReference() {
    navigator.clipboard.writeText(reference).then(() => {
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1500);
    });
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(accessLink).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1500);
    });
  }

  function handleToggleArchive() {
    setError(null);
    startTransition(async () => {
      const result = await setOrderArchivedAction(orderId, !archived);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-xs text-danger">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={handleCopyReference}>
          {copiedRef ? "Reference disalin!" : "Salin Order Reference"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={handleCopyLink}>
          {copiedLink ? "Link disalin!" : "Salin Link Akses Customer"}
        </Button>
        {canEdit && (
          <Button type="button" variant="outline" size="sm" onClick={handleToggleArchive} disabled={isPending}>
            {isPending ? "Memproses..." : archived ? "Aktifkan Order" : "Arsipkan Order"}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground/70">
          Kirim Ulang Akses via Email
          <span className="rounded-full bg-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
            Segera
          </span>
        </span>
        <span className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground/70">
          Refund
          <span className="rounded-full bg-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
            Segera
          </span>
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        Pengiriman email dan proses refund belum tersedia di fase ini — bagikan link akses secara
        manual ke customer untuk sekarang.
      </p>
    </div>
  );
}
