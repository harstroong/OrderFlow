import type { OrderBreakdown as OrderBreakdownData } from "@/lib/dashboard/analytics";

/**
 * Compact order-status chip row shown under the Orders Trend chart.
 * `order.status` and `payment_status` are two independent columns in the
 * schema (see analytics_order_breakdown in migration 0010) — this reads
 * exactly what the RPC returns, never conflates the two.
 */
export function OrderBreakdown({ data }: { data: OrderBreakdownData }) {
  const chips: { label: string; value: number }[] = [
    { label: "Total", value: data.total },
    { label: "Dibayar", value: data.paid },
    { label: "Menunggu", value: data.pending },
    { label: "Diproses", value: data.processing },
    { label: "Selesai", value: data.completed },
    { label: "Dibatalkan", value: data.cancelled },
    { label: "Gagal", value: data.failed },
    { label: "Refund", value: data.refunded },
  ];

  return (
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {chips.map((c) => (
        <div key={c.label} className="rounded-lg border border-border p-2.5">
          <p className="text-[11px] text-muted-foreground">{c.label}</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{c.value}</p>
        </div>
      ))}
    </div>
  );
}
