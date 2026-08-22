"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { archiveCustomerAction } from "@/lib/actions/customers";

export function CustomerRowActions({
  customerId,
  archived,
  canEdit,
}: {
  customerId: string;
  archived: boolean;
  canEdit: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleToggleArchive() {
    setError(null);
    startTransition(async () => {
      const result = await archiveCustomerAction(customerId, !archived);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs font-medium">
        <Link href={`/customers/${customerId}`} className="text-primary hover:underline">
          Lihat
        </Link>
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
