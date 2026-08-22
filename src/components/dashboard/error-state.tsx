"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * Shown when any dashboard/analytics query fails (the `hasError` flag from
 * lib/dashboard/queries.ts or lib/dashboard/analytics.ts — those helpers
 * already catch and log every RPC error, this just renders the shared
 * fallback). Never surfaces the underlying database/SQL error to the user.
 * `title`/`description` default to the original Dashboard copy so the
 * existing call site on /dashboard is unaffected; /analytics passes its own.
 */
export function DashboardErrorState({
  title = "Data dashboard gagal dimuat.",
  description = "Terjadi kendala saat mengambil data. Coba muat ulang halaman ini.",
}: {
  title?: string;
  description?: string;
}) {
  const router = useRouter();

  return (
    <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
      <Button size="sm" onClick={() => router.refresh()}>
        Coba Lagi
      </Button>
    </Card>
  );
}
