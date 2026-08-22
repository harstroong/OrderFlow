"use client";

import { useState, useTransition } from "react";
import { sendTestMessageAction } from "@/lib/actions/notifications";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function SendTestMessageForm() {
  const [phone, setPhone] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleRequestSend() {
    setError(null);
    setSuccess(false);
    if (!phone.trim()) {
      setError("Masukkan nomor telepon terlebih dahulu.");
      return;
    }
    setConfirmOpen(true);
  }

  function handleConfirmSend() {
    startTransition(async () => {
      const result = await sendTestMessageAction(phone);
      if (result.error) setError(result.error);
      else setSuccess(true);
      setConfirmOpen(false);
    });
  }

  return (
    <div className="space-y-3">
      {error && <Alert variant="error">{error}</Alert>}
      {success && <Alert variant="success">Pesan test berhasil dikirim.</Alert>}

      <div>
        <Label htmlFor="test-phone">Nomor WhatsApp Tujuan</Label>
        <div className="mt-1.5 flex flex-wrap gap-2">
          <Input
            id="test-phone"
            type="tel"
            placeholder="08xx atau 62xx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="max-w-xs"
            disabled={isPending}
          />
          <Button type="button" variant="outline" onClick={handleRequestSend} disabled={isPending}>
            {isPending ? "Mengirim..." : "Kirim Pesan Test"}
          </Button>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Pesan test tidak tersimpan di riwayat notifikasi — hanya untuk memastikan koneksi WhatsApp berjalan.
        </p>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Kirim pesan test?"
        description={`Pesan test WhatsApp akan dikirim ke ${phone}. Pastikan nomor ini benar sebelum melanjutkan.`}
        confirmLabel="Kirim"
        onConfirm={handleConfirmSend}
        onCancel={() => setConfirmOpen(false)}
        isPending={isPending}
      />
    </div>
  );
}
