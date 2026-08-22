"use client";

import { useState, useTransition } from "react";
import { updateNotificationSettingAction } from "@/lib/actions/notifications";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import type { NotificationSettings } from "@/lib/notifications/queries";

type SettingsColumn =
  | "whatsapp_enabled"
  | "order_created_enabled"
  | "payment_paid_enabled"
  | "payment_failed_enabled"
  | "payment_expired_enabled"
  | "digital_product_ready_enabled";

const TOGGLES: { column: SettingsColumn; key: keyof NotificationSettings; label: string; description: string }[] = [
  {
    column: "whatsapp_enabled",
    key: "whatsappEnabled",
    label: "Aktifkan WhatsApp",
    description: "Saklar utama. Jika mati, semua notifikasi WhatsApp berhenti terkirim.",
  },
  {
    column: "order_created_enabled",
    key: "orderCreatedEnabled",
    label: "Order Dibuat",
    description: "Kirim notifikasi saat pelanggan membuat order baru.",
  },
  {
    column: "payment_paid_enabled",
    key: "paymentPaidEnabled",
    label: "Pembayaran Berhasil",
    description: "Kirim notifikasi saat pembayaran terverifikasi lunas.",
  },
  {
    column: "payment_failed_enabled",
    key: "paymentFailedEnabled",
    label: "Pembayaran Gagal",
    description: "Kirim notifikasi saat pembayaran gagal diproses.",
  },
  {
    column: "payment_expired_enabled",
    key: "paymentExpiredEnabled",
    label: "Pembayaran Kedaluwarsa",
    description: "Kirim notifikasi saat batas waktu pembayaran habis.",
  },
  {
    column: "digital_product_ready_enabled",
    key: "digitalProductReadyEnabled",
    label: "Produk Digital Siap",
    description: "Kirim notifikasi saat file/akses produk digital siap diunduh.",
  },
];

function ToggleSwitch({
  checked,
  disabled,
  onClick,
}: {
  checked: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        checked ? "bg-primary" : "bg-muted",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
          checked ? "translate-x-[22px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

export function NotificationSettingsForm({ settings }: { settings: NotificationSettings }) {
  const [values, setValues] = useState(settings);
  const [pendingColumn, setPendingColumn] = useState<SettingsColumn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleToggle(column: SettingsColumn, key: keyof NotificationSettings) {
    const nextValue = !values[key];
    setError(null);
    setPendingColumn(column);
    startTransition(async () => {
      const result = await updateNotificationSettingAction(column, nextValue);
      if (result.error) {
        setError(result.error);
      } else {
        setValues((prev) => ({ ...prev, [key]: nextValue }));
      }
      setPendingColumn(null);
    });
  }

  return (
    <div className="space-y-4">
      {error && <Alert variant="error">{error}</Alert>}

      <div className="divide-y divide-border">
        {TOGGLES.map(({ column, key, label, description }) => {
          const disabled = key !== "whatsappEnabled" && !values.whatsappEnabled;
          return (
            <div key={column} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm font-medium text-ink">{label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
              </div>
              <ToggleSwitch
                checked={values[key] as boolean}
                disabled={disabled || (isPending && pendingColumn === column)}
                onClick={() => handleToggle(column, key)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
