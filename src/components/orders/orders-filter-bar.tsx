"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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

const PAYMENT_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Semua Pembayaran" },
  { value: "pending", label: "Menunggu" },
  { value: "paid", label: "Dibayar" },
  { value: "failed", label: "Gagal" },
  { value: "expired", label: "Kedaluwarsa" },
  { value: "cancelled", label: "Dibatalkan" },
  { value: "refunded", label: "Refund" },
];

const FULFILLMENT_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Semua Fulfillment" },
  { value: "pending", label: "Menunggu" },
  { value: "available", label: "Siap Diunduh" },
  { value: "delivered", label: "Terkirim" },
  { value: "failed", label: "Gagal" },
];

type DatePreset =
  | "all"
  | "today"
  | "yesterday"
  | "this_month"
  | "last_month"
  | "7d"
  | "30d"
  | "90d"
  | "custom";

const DATE_OPTIONS: DateRangePickerOption[] = [
  { key: "all", label: "Semua Tanggal", range: () => null },
  { key: "yesterday", label: "Kemarin", range: rangeYesterday },
  { key: "today", label: "Hari ini", range: rangeToday },
  { key: "this_month", label: "Bulan ini", range: rangeThisMonth },
  { key: "last_month", label: "Bulan lalu", range: rangeLastMonth },
  { key: "7d", label: "7 Hari Terakhir", range: rangeLastNDays(7) },
  { key: "30d", label: "30 Hari Terakhir", range: rangeLastNDays(30) },
  { key: "90d", label: "90 Hari Terakhir", range: rangeLastNDays(90) },
];

export function OrdersFilterBar({
  paymentStatus,
  fulfillmentStatus,
  search,
  datePreset,
  customFrom,
  customTo,
}: {
  paymentStatus: string;
  fulfillmentStatus: string;
  search: string;
  datePreset: DatePreset;
  customFrom?: string;
  customTo?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const [searchInput, setSearchInput] = useState(search);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function pushParams(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    mutate(params);
    params.delete("page");
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  function handleSearchChange(value: string) {
    setSearchInput(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      pushParams((params) => {
        if (value.trim()) params.set("search", value.trim());
        else params.delete("search");
      });
    }, 400);
  }

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function handleDateApply(result: DateRangeApplyResult) {
    pushParams((params) => {
      if (result.type === "preset") {
        if (result.key === "all") params.delete("range");
        else params.set("range", result.key);
        params.delete("from");
        params.delete("to");
      } else {
        params.set("range", "custom");
        params.set("from", result.from);
        params.set("to", result.to);
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Input
          placeholder="Cari reference, nama, email, telepon..."
          value={searchInput}
          onChange={(e) => handleSearchChange(e.target.value)}
          aria-label="Cari order"
        />
        <Select
          value={paymentStatus}
          onChange={(e) =>
            pushParams((params) => {
              if (e.target.value) params.set("payment", e.target.value);
              else params.delete("payment");
            })
          }
          aria-label="Filter status pembayaran"
        >
          {PAYMENT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
        <Select
          value={fulfillmentStatus}
          onChange={(e) =>
            pushParams((params) => {
              if (e.target.value) params.set("fulfillment", e.target.value);
              else params.delete("fulfillment");
            })
          }
          aria-label="Filter status fulfillment"
        >
          {FULFILLMENT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <DateRangePicker
          options={DATE_OPTIONS}
          activeKey={datePreset}
          customFrom={customFrom}
          customTo={customTo}
          onApply={handleDateApply}
          align="left"
        />
      </div>
    </div>
  );
}
