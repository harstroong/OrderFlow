"use client";

import { useEffect } from "react";

export default function PublicOrderFormError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Public order form error", error);
  }, [error]);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-muted px-4">
      <div className="max-w-sm space-y-3 rounded-2xl bg-white p-6 text-center shadow-sm">
        <p className="text-lg font-semibold text-ink">Gagal memuat halaman</p>
        <p className="text-sm text-muted-foreground">
          Terjadi kesalahan saat memuat form ini. Silakan coba lagi.
        </p>
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
        >
          Coba Lagi
        </button>
      </div>
    </div>
  );
}
