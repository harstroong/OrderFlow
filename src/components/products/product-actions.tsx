"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  setProductStatusAction,
  deleteProductAction,
  type ActionState,
} from "@/lib/actions/products";

const initialState: ActionState = {};

export function ProductActions({
  productId,
  status,
  canEdit,
  canDelete,
}: {
  productId: string;
  status: "draft" | "active" | "archived";
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [isTogglePending, startToggleTransition] = useTransition();
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteState, deleteAction, isDeletePending] = useActionState(
    deleteProductAction,
    initialState,
  );

  function handleToggle() {
    setToggleError(null);
    const nextStatus = status === "active" ? "draft" : "active";
    startToggleTransition(async () => {
      const result = await setProductStatusAction(productId, nextStatus);
      if (result.error) setToggleError(result.error);
    });
  }

  if (status === "archived") {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          Produk ini diarsipkan karena sudah punya riwayat pesanan. Tidak bisa diubah statusnya
          lagi.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {toggleError && <Alert variant="error">{toggleError}</Alert>}
      {deleteState.error && <Alert variant="error">{deleteState.error}</Alert>}

      <div className="flex flex-wrap gap-3">
        {canEdit && (
          <Link
            href={`/products/${productId}/edit`}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-muted"
          >
            Edit
          </Link>
        )}

        {canEdit && (
          <Button type="button" variant="secondary" onClick={handleToggle} disabled={isTogglePending}>
            {isTogglePending
              ? "Memproses..."
              : status === "active"
                ? "Nonaktifkan"
                : "Aktifkan"}
          </Button>
        )}

        {canDelete && (
          <Button
            type="button"
            variant="outline"
            className="border-danger text-danger hover:bg-red-50"
            onClick={() => setDialogOpen(true)}
          >
            Hapus
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={dialogOpen}
        title="Hapus produk?"
        description="Produk ini akan dihapus dan tidak dapat dipulihkan. Jika produk pernah dipakai di pesanan, produk akan diarsipkan (bukan dihapus) agar riwayat pesanan tetap utuh."
        confirmLabel="Hapus Produk"
        isPending={isDeletePending}
        onCancel={() => setDialogOpen(false)}
        onConfirm={() => {
          const formData = new FormData();
          formData.set("product_id", productId);
          deleteAction(formData);
        }}
      />
    </div>
  );
}
