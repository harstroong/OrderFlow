"use client";

import { useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import type { RangeKey } from "@/lib/dashboard/date-range";
import {
  DateRangePicker,
  rangeToday,
  rangeYesterday,
  rangeThisMonth,
  rangeLastMonth,
  rangeLastNDays,
  type DateRangeApplyResult,
  type DateRangePickerOption,
} from "@/components/dashboard/date-range-picker";
import { cn } from "@/lib/utils";

const OPTIONS: DateRangePickerOption[] = [
  { key: "yesterday", label: "Kemarin", range: rangeYesterday },
  { key: "today", label: "Hari ini", range: rangeToday },
  { key: "this_month", label: "Bulan ini", range: rangeThisMonth },
  { key: "last_month", label: "Bulan lalu", range: rangeLastMonth },
  { key: "7d", label: "7 Hari Terakhir", range: rangeLastNDays(7) },
  { key: "30d", label: "30 Hari Terakhir", range: rangeLastNDays(30) },
  { key: "90d", label: "90 Hari Terakhir", range: rangeLastNDays(90) },
];

export function DateRangeFilter({
  activeRange,
  customFrom,
  customTo,
  compare,
}: {
  activeRange: RangeKey;
  customFrom?: string;
  customTo?: string;
  /** Phase 8 "Compare with previous period" toggle state, when provided. */
  compare?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function pushParams(params: URLSearchParams) {
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  function handleApply(result: DateRangeApplyResult) {
    const params = new URLSearchParams(searchParams.toString());
    if (result.type === "preset") {
      params.set("range", result.key);
      params.delete("from");
      params.delete("to");
    } else {
      params.set("range", "custom");
      params.set("from", result.from);
      params.set("to", result.to);
    }
    pushParams(params);
  }

  function toggleCompare() {
    const params = new URLSearchParams(searchParams.toString());
    if (compare) {
      params.delete("compare");
    } else {
      params.set("compare", "1");
    }
    pushParams(params);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DateRangePicker
        options={OPTIONS}
        activeKey={activeRange}
        customFrom={customFrom}
        customTo={customTo}
        onApply={handleApply}
        isPending={isPending}
        align="left"
      />

      {compare !== undefined && (
        <button
          type="button"
          onClick={toggleCompare}
          aria-pressed={compare}
          className={cn(
            "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
            compare
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-surface text-ink hover:bg-muted",
          )}
        >
          Bandingkan dengan periode sebelumnya
        </button>
      )}
    </div>
  );
}
