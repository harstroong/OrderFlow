"use client";

import { useActionState } from "react";
import { updateWorkspaceNameAction, type ActionState } from "@/lib/actions/settings";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

const initialState: ActionState = {};

export function WorkspaceNameForm({
  currentName,
  canEdit,
}: {
  currentName: string;
  canEdit: boolean;
}) {
  const [state, formAction, isPending] = useActionState(updateWorkspaceNameAction, initialState);

  if (!canEdit) {
    return (
      <div>
        <p className="text-xs text-muted-foreground">Nama Workspace</p>
        <p className="mt-1 text-sm font-medium text-ink">{currentName}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          Hanya owner atau admin yang bisa mengubah nama workspace.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3" noValidate>
      {state.error && <Alert variant="error">{state.error}</Alert>}
      {state.success && !state.error && (
        <Alert variant="success">Nama workspace berhasil disimpan.</Alert>
      )}

      <div>
        <Label htmlFor="workspace-name">Nama Workspace</Label>
        <Input id="workspace-name" name="name" defaultValue={currentName} maxLength={80} required />
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="sm" disabled={isPending}>
          {isPending ? "Menyimpan..." : "Simpan"}
        </Button>
      </div>
    </form>
  );
}
