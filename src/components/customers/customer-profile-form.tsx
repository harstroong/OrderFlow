"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/actions/customers";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

const initialState: ActionState = {};

/**
 * Editing a customer only ever writes to the customers row — no order or
 * order_items data is touched, so this can never rewrite historical order
 * snapshots (see updateCustomerAction).
 */
export function CustomerProfileForm({
  action,
  initialValues,
  canEdit,
}: {
  action: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
  initialValues: { name: string; email: string; phone: string };
  canEdit: boolean;
}) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error && <Alert variant="error">{state.error}</Alert>}
      {state.success && !state.error && (
        <Alert variant="success">Perubahan berhasil disimpan.</Alert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="name">Nama</Label>
          <Input id="name" name="name" defaultValue={initialValues.name} disabled={!canEdit} required />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={initialValues.email}
            disabled={!canEdit}
            required
          />
        </div>
        <div>
          <Label htmlFor="phone">Telepon</Label>
          <Input id="phone" name="phone" defaultValue={initialValues.phone} disabled={!canEdit} />
        </div>
      </div>

      {canEdit && (
        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm" disabled={isPending}>
            {isPending ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
        </div>
      )}
    </form>
  );
}
