// Timezone-aware dashboard date range resolution.
//
// The dashboard filter works with local calendar days ("Hari ini", "7 hari
// terakhir", ...), not raw 24h windows, so day boundaries must be computed in
// the *user's* timezone, not the server's. The browser tells us its IANA
// timezone (Intl.DateTimeFormat().resolvedOptions().timeZone); we persist it
// in a cookie via <TimezoneSync /> and read it on the server for every query,
// falling back to Asia/Jakarta (WIB) for first paint / no-JS.
//
// Boundaries are computed with the Intl API only (no extra date library):
// we ask Intl what wall-clock time a given UTC instant maps to in the target
// timezone, then correct a UTC "guess" for local midnight by that offset.
// This is exact for fixed-offset zones (all Indonesian zones have no DST)
// and correct for the vast majority of real-world cases in DST zones; only
// the exact instant of a DST transition could be off by the transition
// delta, which is an acceptable, documented edge case for a dashboard filter.

export type RangeKey =
  | "today"
  | "yesterday"
  | "this_month"
  | "last_month"
  | "7d"
  | "30d"
  | "90d"
  | "custom";

export interface RangeOption {
  key: RangeKey;
  label: string;
}

export const RANGE_OPTIONS: RangeOption[] = [
  { key: "yesterday", label: "Kemarin" },
  { key: "today", label: "Hari ini" },
  { key: "this_month", label: "Bulan ini" },
  { key: "last_month", label: "Bulan lalu" },
  { key: "7d", label: "7 Hari Terakhir" },
  { key: "30d", label: "30 Hari Terakhir" },
  { key: "90d", label: "90 Hari Terakhir" },
  { key: "custom", label: "Custom" },
];

export const DEFAULT_RANGE: RangeKey = "30d";
export const DEFAULT_TZ = "Asia/Jakarta";

export interface ResolvedDateRange {
  /** Inclusive start instant (UTC), local midnight of the first day. */
  from: Date;
  /** Exclusive end instant (UTC), local midnight of the day *after* the last day. */
  to: Date;
  tz: string;
  range: RangeKey;
  label: string;
}

function getZonedYMD(date: Date, tz: string): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }

  return { y: Number(map.year), m: Number(map.month), d: Number(map.day) };
}

function getTimeZoneOffsetMs(tz: string, date: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }

  const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    hour,
    Number(map.minute),
    Number(map.second),
  );

  return asUtc - date.getTime();
}

/** UTC instant corresponding to local midnight of {y-m-d} in the given tz. */
function zonedStartOfDayToUtc(y: number, m: number, d: number, tz: string): Date {
  const guessMs = Date.UTC(y, m - 1, d, 0, 0, 0);
  const offset = getTimeZoneOffsetMs(tz, new Date(guessMs));
  return new Date(guessMs - offset);
}

function shiftYMD(y: number, m: number, d: number, days: number) {
  const asUtcContainer = new Date(Date.UTC(y, m - 1, d));
  asUtcContainer.setUTCDate(asUtcContainer.getUTCDate() + days);
  return {
    y: asUtcContainer.getUTCFullYear(),
    m: asUtcContainer.getUTCMonth() + 1,
    d: asUtcContainer.getUTCDate(),
  };
}

function formatDayLabel(y: number, m: number, d: number) {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function resolveDateRange(
  range: RangeKey,
  tz: string = DEFAULT_TZ,
  customFrom?: string | null,
  customTo?: string | null,
): ResolvedDateRange {
  const safeTz = isValidTimeZone(tz) ? tz : DEFAULT_TZ;
  const today = getZonedYMD(new Date(), safeTz);

  switch (range) {
    case "today": {
      const from = zonedStartOfDayToUtc(today.y, today.m, today.d, safeTz);
      const next = shiftYMD(today.y, today.m, today.d, 1);
      const to = zonedStartOfDayToUtc(next.y, next.m, next.d, safeTz);
      return { from, to, tz: safeTz, range, label: "Hari ini" };
    }
    case "yesterday": {
      const prev = shiftYMD(today.y, today.m, today.d, -1);
      const from = zonedStartOfDayToUtc(prev.y, prev.m, prev.d, safeTz);
      const to = zonedStartOfDayToUtc(today.y, today.m, today.d, safeTz);
      return { from, to, tz: safeTz, range, label: "Kemarin" };
    }
    case "this_month": {
      const from = zonedStartOfDayToUtc(today.y, today.m, 1, safeTz);
      const nextM =
        today.m === 12 ? { y: today.y + 1, m: 1 } : { y: today.y, m: today.m + 1 };
      const to = zonedStartOfDayToUtc(nextM.y, nextM.m, 1, safeTz);
      return { from, to, tz: safeTz, range, label: "Bulan ini" };
    }
    case "last_month": {
      const prevM =
        today.m === 1 ? { y: today.y - 1, m: 12 } : { y: today.y, m: today.m - 1 };
      const from = zonedStartOfDayToUtc(prevM.y, prevM.m, 1, safeTz);
      const to = zonedStartOfDayToUtc(today.y, today.m, 1, safeTz);
      return { from, to, tz: safeTz, range, label: "Bulan lalu" };
    }
    case "7d":
    case "30d":
    case "90d": {
      const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
      const start = shiftYMD(today.y, today.m, today.d, -(days - 1));
      const next = shiftYMD(today.y, today.m, today.d, 1);
      const from = zonedStartOfDayToUtc(start.y, start.m, start.d, safeTz);
      const to = zonedStartOfDayToUtc(next.y, next.m, next.d, safeTz);
      const labelMap: Record<string, string> = {
        "7d": "7 hari terakhir",
        "30d": "30 hari terakhir",
        "90d": "90 hari terakhir",
      };
      return { from, to, tz: safeTz, range, label: labelMap[range] };
    }
    case "custom": {
      const parsedFrom = customFrom ? parseYMD(customFrom) : today;
      const parsedTo = customTo ? parseYMD(customTo) : today;
      const next = shiftYMD(parsedTo.y, parsedTo.m, parsedTo.d, 1);
      const from = zonedStartOfDayToUtc(parsedFrom.y, parsedFrom.m, parsedFrom.d, safeTz);
      const to = zonedStartOfDayToUtc(next.y, next.m, next.d, safeTz);
      const label = `${formatDayLabel(parsedFrom.y, parsedFrom.m, parsedFrom.d)} - ${formatDayLabel(
        parsedTo.y,
        parsedTo.m,
        parsedTo.d,
      )}`;
      return { from, to, tz: safeTz, range, label };
    }
    default: {
      // Exhaustiveness fallback — should be unreachable given RangeKey.
      return resolveDateRange(DEFAULT_RANGE, safeTz);
    }
  }
}

function parseYMD(value: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    const now = new Date();
    return getZonedYMD(now, DEFAULT_TZ);
  }
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

export function isValidTimeZone(tz: string | undefined | null): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function isRangeKey(value: string | undefined | null): value is RangeKey {
  return !!value && RANGE_OPTIONS.some((opt) => opt.key === value);
}

/** Short "21 Agu" style label for a yyyy-mm-dd day string, used on chart axes. */
export function formatShortDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
}

/**
 * The same-length period immediately preceding a resolved range — used for
 * the Phase 8 "Compare with previous period" toggle. For "7 hari terakhir"
 * this returns the 7 days before that. Pure millisecond arithmetic on the
 * already-resolved UTC instants; deliberately not a second date-range
 * system, per the Phase 8 spec's "reuse resolveDateRange exactly" rule.
 */
export function getPreviousPeriodRange(
  resolved: Pick<ResolvedDateRange, "from" | "to">,
): { from: Date; to: Date } {
  const durationMs = resolved.to.getTime() - resolved.from.getTime();
  const to = new Date(resolved.from.getTime());
  const from = new Date(resolved.from.getTime() - durationMs);
  return { from, to };
}
