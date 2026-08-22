"use client";

import { useState, useTransition } from "react";
import { archiveCustomerAction } from "@/lib/actions/customers";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function CustomerArchiveToggle({
  customerId,
  archived,
}: {
  customerId: string;
  archived: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleToggle() {
    setError(null);
    startTransition(async () => {
      const result = await archiveCustomerAction(customerId, !archived);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {error && <Alert variant="error">{error}</Alert>}
      <Button type="button" variant="outline" size="sm" onClick={handleToggle} disabled={isPending}>
        {isPending ? "Memproses..." : archived ? "Aktifkan Pelanggan" : "Arsipkan Pelanggan"}
      </Button>
    </div>
  );
}
