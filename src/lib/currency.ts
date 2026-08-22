// Reusable Indonesian Rupiah formatter.
// Rp0, Rp10.000, Rp100.000, Rp1.250.000, Rp10.000.000 — no decimals, dot as
// thousands separator, no space between "Rp" and the number.
const numberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

export function formatIDR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "Rp0";
  }
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? "-" : "";
  return `${sign}Rp${numberFormatter.format(Math.abs(rounded))}`;
}

// For metrics that can be legitimately "no data" (e.g. average order value or
// conversion rate with zero denominator) rather than a real zero value.
export function formatIDROrEmpty(
  amount: number | null | undefined,
  hasData: boolean,
): string {
  if (!hasData) return "Belum ada data";
  return formatIDR(amount);
}
