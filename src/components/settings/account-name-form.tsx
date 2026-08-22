"use client";

import { useActionState } from "react";
import { updateProfileNameAction, type ActionState } from "@/lib/actions/settings";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

const initialState: ActionState = {};

export function AccountNameForm({
  currentFullName,
  email,
}: {
  currentFullName: string;
  email: string;
}) {
  const [state, formAction, isPending] = useActionState(updateProfileNameAction, initialState);

  return (
    <form action={formAction} className="space-y-3" noValidate>
      {state.error && <Alert variant="error">{state.error}</Alert>}
      {state.success && !state.error && <Alert variant="success">Nama berhasil disimpan.</Alert>}

      <div>
        <Label htmlFor="full-name">Nama Lengkap</Label>
        <Input id="full-name" name="full_name" defaultValue={currentFullName} maxLength={80} required />
      </div>

      <div>
        <Label htmlFor="account-email">Email</Label>
        <Input id="account-email" defaultValue={email} disabled />
        <p className="mt-1 text-xs text-muted-foreground">
          Email login belum bisa diubah lewat halaman ini.
        </p>
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="sm" disabled={isPending}>
          {isPending ? "Menyimpan..." : "Simpan"}
        </Button>
      </div>
    </form>
  );
}
