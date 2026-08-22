"use client";

import { useState, useTransition } from "react";
import { retryNotificationMessageAction } from "@/lib/actions/notifications";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function NotificationRetryButton({ messageId }: { messageId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function handleRetry() {
    setError(null);
    startTransition(async () => {
      const result = await retryNotificationMessageAction(messageId);
      if (result.error) setError(result.error);
      else setDone(true);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {error && <Alert variant="error">{error}</Alert>}
      {done && !error && <Alert variant="success">Notifikasi dikirim ulang.</Alert>}
      <Button type="button" variant="outline" size="sm" onClick={handleRetry} disabled={isPending}>
        {isPending ? "Mengirim ulang..." : "Kirim Ulang"}
      </Button>
    </div>
  );
}
