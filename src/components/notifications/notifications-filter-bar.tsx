"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Semua Status" },
  { value: "queued", label: "Antre" },
  { value: "sending", label: "Mengirim" },
  { value: "sent", label: "Terkirim ke Provider" },
  { value: "delivered", label: "Delivered" },
  { value: "failed", label: "Gagal" },
  { value: "cancelled", label: "Dibatalkan" },
];

const EVENT_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Semua Event" },
  { value: "order_created", label: "Order Dibuat" },
  { value: "payment_pending", label: "Menunggu Pembayaran" },
  { value: "payment_paid", label: "Pembayaran Berhasil" },
  { value: "payment_failed", label: "Pembayaran Gagal" },
  { value: "payment_expired", label: "Pembayaran Kedaluwarsa" },
  { value: "digital_product_ready", label: "Produk Siap Diunduh" },
];

export function NotificationsFilterBar({
  status,
  eventType,
  search,
}: {
  status: string;
  eventType: string;
  search: string;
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

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
      <div className="sm:col-span-2">
        <Input
          placeholder="Cari reference, nama, email, telepon..."
          value={searchInput}
          onChange={(e) => handleSearchChange(e.target.value)}
          aria-label="Cari notifikasi"
        />
      </div>
      <Select
        value={status}
        onChange={(e) =>
          pushParams((params) => {
            if (e.target.value) params.set("status", e.target.value);
            else params.delete("status");
          })
        }
        aria-label="Filter status"
      >
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>
      <Select
        value={eventType}
        onChange={(e) =>
          pushParams((params) => {
            if (e.target.value) params.set("event_type", e.target.value);
            else params.delete("event_type");
          })
        }
        aria-label="Filter tipe event"
      >
        {EVENT_TYPE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
