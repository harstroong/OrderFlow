"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  setOrderFormStatusAction,
  deleteOrderFormAction,
  duplicateOrderFormAction,
  type ActionState,
} from "@/lib/actions/order-forms";

const initialState: ActionState = {};

export function OrderFormRowActions({
  orderFormId,
  slug,
  status,
  canEdit,
  canDelete,
}: {
  orderFormId: string;
  slug: string;
  status: "draft" | "active" | "archived";
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [isTogglePending, startToggleTransition] = useTransition();
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteState, deleteAction, isDeletePending] = useActionState(
    deleteOrderFormAction,
    initialState,
  );
  const [, duplicateAction, isDuplicatePending] = useActionState(
    duplicateOrderFormAction,
    initialState,
  );

  function handleToggle() {
    setToggleError(null);
    const nextStatus = status === "active" ? "archived" : "active";
    startToggleTransition(async () => {
      const result = await setOrderFormStatusAction(orderFormId, nextStatus);
      if (result.error) setToggleError(result.error);
    });
  }

  function handleDuplicate() {
    const fd = new FormData();
    fd.set("order_form_id", orderFormId);
    duplicateAction(fd);
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      {toggleError && <p className="text-xs text-danger">{toggleError}</p>}
      {deleteState.error && <p className="text-xs text-danger">{deleteState.error}</p>}

      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs font-medium">
        {status === "active" && (
          <a
            href={`/f/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            Buka
          </a>
        )}

        {canEdit && (
          <Link href={`/order-forms/${orderFormId}`} className="text-ink hover:underline">
            Edit
          </Link>
        )}

        {canEdit && (
          <button
            type="button"
            onClick={handleDuplicate}
            disabled={isDuplicatePending}
            className="text-ink hover:underline disabled:opacity-60"
          >
            {isDuplicatePending ? "Menduplikat..." : "Duplikat"}
          </button>
        )}

        {canEdit && (
          <button
            type="button"
            onClick={handleToggle}
            disabled={isTogglePending}
            className="text-ink hover:underline disabled:opacity-60"
          >
            {isTogglePending ? "Memproses..." : status === "active" ? "Arsipkan" : "Aktifkan"}
          </button>
        )}

        {canDelete && (
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="text-danger hover:underline"
          >
            Hapus
          </button>
        )}
      </div>

      <ConfirmDialog
        open={dialogOpen}
        title="Hapus order form?"
        description="Jika form ini belum pernah dipakai untuk pesanan, form akan dihapus permanen. Jika sudah pernah dipakai, form akan diarsipkan agar riwayat pesanan tetap utuh."
        confirmLabel="Hapus"
        isPending={isDeletePending}
        onCancel={() => setDialogOpen(false)}
        onConfirm={() => {
          const fd = new FormData();
          fd.set("order_form_id", orderFormId);
          deleteAction(fd);
          setDialogOpen(false);
        }}
      />
    </div>
  );
}
