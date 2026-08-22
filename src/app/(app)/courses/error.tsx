"use client";

import { useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function CoursesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Courses error", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-5xl">
      <Card className="flex flex-col items-center gap-3 p-8 text-center">
        <p className="text-base font-semibold text-ink">Gagal memuat courses.</p>
        <p className="text-sm text-muted-foreground">
          Terjadi kesalahan saat mengambil data produk digital. Silakan coba lagi.
        </p>
        <Button type="button" variant="secondary" onClick={reset}>
          Coba Lagi
        </Button>
      </Card>
    </div>
  );
}
