import { Card } from "@/components/ui/card";

/**
 * Placeholder traffic/attribution card. No visitor, session, or conversion
 * numbers are fabricated here — this slot is wired up for real data once
 * Phase 9 (Tracking: Meta Pixel, GA, GTM, UTM attribution) ships.
 */
export function TrafficCard() {
  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-ink">Traffic</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Meta Pixel, Google Analytics, GTM, dan atribusi UTM akan tampil di sini pada fase berikutnya.
      </p>
      <div className="mt-4 rounded-lg border border-dashed border-border px-4 py-8 text-center">
        <p className="text-sm text-muted-foreground">Belum ada data traffic.</p>
      </div>
    </Card>
  );
}
