// Shared "compare with previous period" math for Phase 8 analytics.
//
// One rule, enforced in exactly one place: a zero (or otherwise unusable)
// previous-period value can never produce a percentage delta — that would
// either be Infinity (0 -> N) or NaN (0 -> 0), both of which are explicitly
// forbidden by the Phase 8 spec. Whenever `previous` is 0, `deltaPct` is
// `null` and every consuming component must render "—" / "Tidak ada data
// pembanding" instead of a number.

export interface ComparisonValue {
  current: number;
  previous: number;
  /** null when previous is 0/unusable — never Infinity, never NaN. */
  deltaPct: number | null;
}

export function computeComparison(current: number, previous: number): ComparisonValue {
  const safeCurrent = Number.isFinite(current) ? current : 0;
  const safePrevious = Number.isFinite(previous) ? previous : 0;
  const rawDelta =
    safePrevious > 0 ? ((safeCurrent - safePrevious) / safePrevious) * 100 : null;
  return {
    current: safeCurrent,
    previous: safePrevious,
    deltaPct: rawDelta !== null && Number.isFinite(rawDelta) ? rawDelta : null,
  };
}

/**
 * Same idea for metrics that can legitimately be "no data" even before any
 * comparison happens (e.g. AOV with zero paid orders) — current/previous are
 * nullable, and a delta is only ever computed when both sides are real,
 * positive-denominator numbers.
 */
export interface NullableComparisonValue {
  current: number | null;
  previous: number | null;
  deltaPct: number | null;
}

export function computeNullableComparison(
  current: number | null,
  previous: number | null,
): NullableComparisonValue {
  if (current === null || previous === null || previous <= 0) {
    return { current, previous, deltaPct: null };
  }
  const rawDelta = ((current - previous) / previous) * 100;
  return { current, previous, deltaPct: Number.isFinite(rawDelta) ? rawDelta : null };
}

/**
 * Single formatter for every percentage shown across Phase 8 analytics
 * (comparison deltas, success/failure/pending rates, repeat purchase rate,
 * % of revenue). `null`/non-finite always renders "—", never "NaN%" or
 * "Infinity%".
 */
export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 10) / 10;
  return `${rounded.toLocaleString("id-ID", { maximumFractionDigits: 1, minimumFractionDigits: 0 })}%`;
}
