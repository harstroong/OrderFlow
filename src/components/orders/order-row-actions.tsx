"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setOrderArchivedAction } from "@/lib/actions/orders";

export function OrderRowActions({
  orderId,
  reference,
  archived,
  canEdit,
}: {
  orderId: string;
  reference: string;
  archived: boolean;
  canEdit: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleCopy() {
    navigator.clipboard.writeText(reference).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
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
    <div className="flex flex-col items-end gap-1">
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs font-medium">
        <Link href={`/orders/${orderId}`} className="text-primary hover:underline">
          Lihat
        </Link>
        <button type="button" onClick={handleCopy} className="text-ink hover:underline">
          {copied ? "Disalin!" : "Salin Reference"}
        </button>
        {canEdit && (
          <button
            type="button"
            onClick={handleToggleArchive}
            disabled={isPending}
            className="text-ink hover:underline disabled:opacity-60"
          >
            {isPending ? "Memproses..." : archived ? "Aktifkan" : "Arsipkan"}
          </button>
        )}
      </div>
    </div>
  );
}
