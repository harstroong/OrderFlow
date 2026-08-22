"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { formatShortDay } from "@/lib/dashboard/date-range";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Shared two-month calendar dropdown, reused by every date-range filter in
 * the app (dashboard/analytics `DateRangeFilter` and the Orders page
 * `OrdersFilterBar`) so all date pickers look and behave identically.
 */

export type YMD = { y: number; m: number; d: number };

export type DateRangeApplyResult =
  | { type: "preset"; key: string }
  | { type: "custom"; from: string; to: string };

export interface DateRangePickerOption {
  key: string;
  label: string;
  /** Concrete day range this option represents relative to today, or null
   *  for options with no underlying range (e.g. "Semua Tanggal"). */
  range: (today: YMD) => { start: YMD; end: YMD } | null;
}

export function todayYMD(): YMD {
  const d = new Date();
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
}

function toDate(ymd: YMD): Date {
  return new Date(ymd.y, ymd.m - 1, ymd.d);
}

function fromDate(d: Date): YMD {
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
}

export function shiftDays(ymd: YMD, days: number): YMD {
  const d = toDate(ymd);
  d.setDate(d.getDate() + days);
  return fromDate(d);
}

function shiftMonth(v: { y: number; m: number }, delta: number) {
  const total = v.y * 12 + (v.m - 1) + delta;
  return { y: Math.floor(total / 12), m: (total % 12) + 1 };
}

export function daysInMonth(y: number, m: number): number {
  return new Date(y, m, 0).getDate();
}

export function ymdKey(ymd: YMD): string {
  return `${ymd.y}-${String(ymd.m).padStart(2, "0")}-${String(ymd.d).padStart(2, "0")}`;
}

export function compareYMD(a: YMD, b: YMD): number {
  const ka = ymdKey(a);
  const kb = ymdKey(b);
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}

export function parseYMD(value: string): YMD | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

// Reusable range factories for building an options list.
export function rangeToday(today: YMD) {
  return { start: today, end: today };
}
export function rangeYesterday(today: YMD) {
  const y = shiftDays(today, -1);
  return { start: y, end: y };
}
export function rangeThisMonth(today: YMD) {
  return { start: { y: today.y, m: today.m, d: 1 }, end: today };
}
export function rangeLastMonth(today: YMD) {
  const p = today.m === 1 ? { y: today.y - 1, m: 12 } : { y: today.y, m: today.m - 1 };
  return { start: { y: p.y, m: p.m, d: 1 }, end: { y: p.y, m: p.m, d: daysInMonth(p.y, p.m) } };
}
export function rangeLastNDays(n: number) {
  return (today: YMD) => ({ start: shiftDays(today, -(n - 1)), end: today });
}

function buildMonthGrid(y: number, m: number): (YMD | null)[] {
  const first = new Date(y, m - 1, 1);
  const startWeekday = (first.getDay() + 6) % 7; // Monday = 0 ... Sunday = 6
  const total = daysInMonth(y, m);
  const cells: (YMD | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push({ y, m, d });
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const WEEKDAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onOutside]);
  return ref;
}

function MonthCalendar({
  year,
  month,
  today,
  selection,
  onDayClick,
  onPrevMonth,
  onNextMonth,
}: {
  year: number;
  month: number;
  today: YMD;
  selection: { start: YMD | null; end: YMD | null };
  onDayClick: (ymd: YMD) => void;
  onPrevMonth?: () => void;
  onNextMonth?: () => void;
}) {
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);

  return (
    <div className="w-64">
      <div className="mb-3 flex items-center justify-between">
        {onPrevMonth ? (
          <button
            type="button"
            onClick={onPrevMonth}
            className="rounded p-1 text-primary hover:bg-muted"
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft size={16} />
          </button>
        ) : (
          <span className="w-6" />
        )}
        <p className="text-sm font-semibold text-ink">
          {MONTH_NAMES[month - 1]} {year}
        </p>
        {onNextMonth ? (
          <button
            type="button"
            onClick={onNextMonth}
            className="rounded p-1 text-primary hover:bg-muted"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight size={16} />
          </button>
        ) : (
          <span className="w-6" />
        )}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
        {WEEKDAY_LABELS.map((w, i) => (
          <span
            key={w}
            className={cn("py-1 font-medium", i === 6 ? "text-danger" : "text-muted-foreground")}
          >
            {w}
          </span>
        ))}
        {cells.map((cell, idx) => {
          if (!cell) return <span key={idx} />;
          const isSunday = idx % 7 === 6;
          const isToday = compareYMD(cell, today) === 0;
          const isEdge =
            (selection.start && compareYMD(cell, selection.start) === 0) ||
            (selection.end && compareYMD(cell, selection.end) === 0);
          const inRange =
            selection.start &&
            selection.end &&
            compareYMD(cell, selection.start) >= 0 &&
            compareYMD(cell, selection.end) <= 0;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => onDayClick(cell)}
              className={cn(
                "mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm tabular-nums transition-colors",
                isEdge && "bg-primary font-semibold text-primary-foreground",
                !isEdge && inRange && "bg-primary/10 text-ink",
                !isEdge && !inRange && isSunday && "text-danger hover:bg-muted",
                !isEdge && !inRange && !isSunday && "text-ink hover:bg-muted",
                isToday && !isEdge && "ring-1 ring-primary",
              )}
            >
              {cell.d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DateRangePicker({
  options,
  activeKey,
  customFrom,
  customTo,
  onApply,
  isPending,
  align = "left",
}: {
  options: DateRangePickerOption[];
  /** Currently applied preset key, or "custom" when a manual range is active. */
  activeKey: string;
  customFrom?: string;
  customTo?: string;
  onApply: (result: DateRangeApplyResult) => void;
  isPending?: boolean;
  /** Which edge of the trigger the panel's edge aligns to. Default "left"
   *  opens the panel to the right of the trigger (safe near the left side
   *  of the page, where this filter usually sits). */
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [today] = useState(todayYMD);
  const [viewMonth, setViewMonth] = useState(() => ({ y: today.y, m: today.m }));
  const [selection, setSelection] = useState<{ start: YMD | null; end: YMD | null }>({
    start: null,
    end: null,
  });
  const [activePreset, setActivePreset] = useState<string | null>(null);

  const containerRef = useClickOutside(() => setOpen(false));

  const currentLabel = useMemo(() => {
    if (activeKey === "custom" && customFrom) {
      const toLabel = customTo ?? customFrom;
      return `${formatShortDay(customFrom)} - ${formatShortDay(toLabel)}`;
    }
    return options.find((o) => o.key === activeKey)?.label ?? "Pilih tanggal";
  }, [activeKey, customFrom, customTo, options]);

  // Re-sync pending selection from the currently applied state whenever the
  // panel is opened, so "Batal" always reverts cleanly.
  function openPanel() {
    if (activeKey === "custom") {
      const from = customFrom ? parseYMD(customFrom) : null;
      const to = customTo ? parseYMD(customTo) : from;
      setSelection({ start: from, end: to });
      setActivePreset(null);
      setViewMonth(from ? { y: from.y, m: from.m } : { y: today.y, m: today.m });
    } else {
      const opt = options.find((o) => o.key === activeKey);
      const range = opt ? opt.range(today) : null;
      setSelection(range ?? { start: null, end: null });
      setActivePreset(activeKey);
      setViewMonth(range ? { y: range.start.y, m: range.start.m } : { y: today.y, m: today.m });
    }
    setOpen(true);
  }

  function togglePanel() {
    if (open) setOpen(false);
    else openPanel();
  }

  function onDayClick(ymd: YMD) {
    setActivePreset(null);
    setSelection((prev) => {
      if (!prev.start || (prev.start && prev.end)) {
        return { start: ymd, end: null };
      }
      if (compareYMD(ymd, prev.start) < 0) {
        return { start: ymd, end: prev.start };
      }
      return { start: prev.start, end: ymd };
    });
  }

  function onPresetClick(opt: DateRangePickerOption) {
    const range = opt.range(today);
    setActivePreset(opt.key);
    setSelection(range ?? { start: null, end: null });
    setViewMonth(range ? { y: range.start.y, m: range.start.m } : { y: today.y, m: today.m });
  }

  function applySelection() {
    if (activePreset) {
      onApply({ type: "preset", key: activePreset });
      setOpen(false);
      return;
    }
    if (!selection.start) {
      setOpen(false);
      return;
    }
    const end = selection.end ?? selection.start;
    onApply({ type: "custom", from: ymdKey(selection.start), to: ymdKey(end) });
    setOpen(false);
  }

  const nextMonth = shiftMonth(viewMonth, 1);
  const canApply = !!activePreset || !!selection.start;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={togglePanel}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium text-ink shadow-sm hover:bg-muted"
      >
        <CalendarDays size={16} className="text-muted-foreground" />
        {currentLabel}
        <ChevronDown
          size={14}
          className={cn("text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          className={cn(
            "absolute z-40 mt-2 flex flex-col rounded-xl border border-border bg-surface shadow-xl sm:flex-row",
            align === "left" ? "left-0" : "right-0",
          )}
        >
          <div className="flex shrink-0 flex-col gap-0.5 border-b border-border p-2 sm:w-44 sm:border-b-0 sm:border-r">
            {options.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onPresetClick(opt)}
                className={cn(
                  "rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
                  activePreset === opt.key
                    ? "bg-primary text-primary-foreground"
                    : "text-ink hover:bg-muted",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:gap-8">
              <MonthCalendar
                year={viewMonth.y}
                month={viewMonth.m}
                today={today}
                selection={selection}
                onDayClick={onDayClick}
                onPrevMonth={() => setViewMonth(shiftMonth(viewMonth, -1))}
              />
              <MonthCalendar
                year={nextMonth.y}
                month={nextMonth.m}
                today={today}
                selection={selection}
                onDayClick={onDayClick}
                onNextMonth={() => setViewMonth(shiftMonth(viewMonth, 1))}
              />
            </div>

            <div className="mt-4 flex items-center justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={applySelection}
                disabled={!canApply || isPending}
              >
                Terapkan
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
