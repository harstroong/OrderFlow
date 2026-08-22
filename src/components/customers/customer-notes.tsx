"use client";

import { useActionState, useState, useTransition } from "react";
import {
  createCustomerNoteAction,
  updateCustomerNoteAction,
  deleteCustomerNoteAction,
  type ActionState,
} from "@/lib/actions/customers";
import type { CustomerNote } from "@/lib/customers/queries";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const initialState: ActionState = {};

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function NewNoteForm({ customerId }: { customerId: string }) {
  const boundAction = createCustomerNoteAction.bind(null, customerId);
  const [state, formAction, isPending] = useActionState(boundAction, initialState);

  return (
    <form action={formAction} className="space-y-2">
      {state.error && <Alert variant="error">{state.error}</Alert>}
      <Textarea
        name="content"
        placeholder="Tulis catatan internal tentang pelanggan ini... (tidak pernah terlihat oleh pelanggan)"
        rows={3}
        required
      />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="sm" disabled={isPending}>
          {isPending ? "Menyimpan..." : "Tambah Catatan"}
        </Button>
      </div>
    </form>
  );
}

function NoteItem({
  note,
  customerId,
  canEdit,
  canDelete,
}: {
  note: CustomerNote;
  customerId: string;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletePending, startDeleteTransition] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [updatePending, startUpdateTransition] = useTransition();
  const [updateError, setUpdateError] = useState<string | null>(null);

  function handleDelete() {
    setDeleteError(null);
    startDeleteTransition(async () => {
      const result = await deleteCustomerNoteAction(note.id, customerId);
      if (result.error) {
        setDeleteError(result.error);
        setConfirmingDelete(false);
      }
    });
  }

  function handleUpdate(formData: FormData) {
    setUpdateError(null);
    startUpdateTransition(async () => {
      const result = await updateCustomerNoteAction(note.id, customerId, initialState, formData);
      if (result.error) {
        setUpdateError(result.error);
      } else {
        setEditing(false);
      }
    });
  }

  if (editing) {
    return (
      <form action={handleUpdate} className="space-y-2 rounded-lg border border-border p-3">
        {updateError && <Alert variant="error">{updateError}</Alert>}
        <Textarea name="content" defaultValue={note.content} rows={3} required />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>
            Batal
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={updatePending}>
            {updatePending ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="rounded-lg border border-border p-3">
      {deleteError && <Alert variant="error" className="mb-2">{deleteError}</Alert>}
      <p className="whitespace-pre-wrap text-sm text-ink">{note.content}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {note.authorName} &middot; {formatDateTime(note.createdAt)}
          {note.updatedAt !== note.createdAt && " (diubah)"}
        </span>
        <div className="flex items-center gap-3 font-medium">
          {canEdit && (
            <button type="button" onClick={() => setEditing(true)} className="text-ink hover:underline">
              Edit
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="text-danger hover:underline"
            >
              Hapus
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        title="Hapus catatan?"
        description="Catatan ini akan dihapus permanen dan tidak bisa dikembalikan."
        confirmLabel="Hapus"
        isPending={deletePending}
        onConfirm={handleDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
  );
}

export function CustomerNotes({
  customerId,
  notes,
  canEdit,
  canDelete,
}: {
  customerId: string;
  notes: CustomerNote[];
  canEdit: boolean;
  canDelete: boolean;
}) {
  return (
    <div className="space-y-4">
      {canEdit && <NewNoteForm customerId={customerId} />}

      {notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada catatan internal untuk pelanggan ini.</p>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <NoteItem
              key={note.id}
              note={note}
              customerId={customerId}
              canEdit={canEdit}
              canDelete={canDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
