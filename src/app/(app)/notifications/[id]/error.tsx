"use client";

import { useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function NotificationDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Notification detail page error", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl">
      <Card className="flex flex-col items-center gap-3 p-8 text-center">
        <p className="text-base font-semibold text-ink">Gagal memuat detail notifikasi.</p>
        <p className="text-sm text-muted-foreground">
          Terjadi kesalahan saat mengambil detail notifikasi. Silakan coba lagi.
        </p>
        <Button type="button" variant="secondary" onClick={reset}>
          Coba Lagi
        </Button>
      </Card>
    </div>
  );
}
