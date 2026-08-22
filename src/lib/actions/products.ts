"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { productHasOrderHistory } from "@/lib/products/queries";
import {
  uploadCoverImage,
  deleteCoverImage,
  coverPathFromPublicUrl,
  uploadDigitalFile,
  deleteDigitalFile,
} from "@/lib/storage/products";
import {
  productFormSchema,
  MAX_COVER_BYTES,
  ACCEPTED_COVER_MIME_TYPES,
  MAX_DIGITAL_FILE_BYTES,
} from "@/lib/validations/products";

export type ActionState = {
  error?: string;
  success?: boolean;
  message?: string;
};

const EDITOR_ROLES = ["owner", "admin", "editor"];
const ADMIN_ROLES = ["owner", "admin"];

function isRealFile(file: FormDataEntryValue | null): file is File {
  return !!file && file instanceof File && file.size > 0;
}

/**
 * Cleans up any storage objects we already uploaded before a later step
 * failed, so a partial submit never leaves an orphaned file in a bucket.
 */
async function cleanupUploads(
  supabase: Awaited<ReturnType<typeof createClient>>,
  coverPath?: string | null,
  filePath?: string | null,
) {
  if (coverPath) await deleteCoverImage(supabase, coverPath);
  if (filePath) await deleteDigitalFile(supabase, filePath);
}

export async function createProductAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = productFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) {
    return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  }
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk membuat produk." };
  }

  const { name, slug, description, type, price, status } = parsed.data;

  const coverFile = formData.get("cover");
  const digitalFile = formData.get("digital_file");

  if (isRealFile(coverFile)) {
    if (coverFile.size > MAX_COVER_BYTES) {
      return { error: "Ukuran gambar cover maksimal 5 MB." };
    }
    if (!ACCEPTED_COVER_MIME_TYPES.includes(coverFile.type)) {
      return { error: "Format gambar cover harus JPG, PNG, atau WEBP." };
    }
  }

  if (type === "digital" && isRealFile(digitalFile) && digitalFile.size > MAX_DIGITAL_FILE_BYTES) {
    return { error: "Ukuran file digital maksimal 200 MB." };
  }

  // 1. Insert the product row first so we have an id to build storage paths.
  const { data: product, error: insertError } = await supabase
    .from("products")
    .insert({
      workspace_id: ctx.workspaceId,
      name,
      slug,
      description: description || null,
      type,
      price,
      status,
    })
    .select("id")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return { error: "Slug sudah dipakai. Pilih slug lain." };
    }
    console.error("createProductAction insert failed", insertError);
    return { error: "Gagal menyimpan produk. Silakan coba lagi." };
  }

  const productId = product.id;
  let coverPath: string | null = null;
  let filePath: string | null = null;

  // 2. Cover image (optional).
  if (isRealFile(coverFile)) {
    try {
      const uploaded = await uploadCoverImage(supabase, ctx.workspaceId, productId, coverFile);
      coverPath = uploaded.path;
      const { error: updateError } = await supabase
        .from("products")
        .update({ cover_image_url: uploaded.publicUrl })
        .eq("id", productId);
      if (updateError) throw updateError;
    } catch (err) {
      console.error("createProductAction cover upload failed", err);
      await cleanupUploads(supabase, coverPath, null);
      await supabase.from("products").delete().eq("id", productId);
      return { error: "Gagal mengunggah gambar cover. Produk tidak disimpan." };
    }
  }

  // 3. Digital file (only meaningful for digital products, optional).
  if (type === "digital" && isRealFile(digitalFile)) {
    try {
      const uploaded = await uploadDigitalFile(supabase, ctx.workspaceId, productId, digitalFile);
      filePath = uploaded.path;
      const { error: fileInsertError } = await supabase.from("product_files").insert({
        product_id: productId,
        workspace_id: ctx.workspaceId,
        file_name: digitalFile.name,
        storage_path: uploaded.path,
        file_size: digitalFile.size,
        mime_type: digitalFile.type || null,
      });
      if (fileInsertError) throw fileInsertError;
    } catch (err) {
      console.error("createProductAction file upload failed", err);
      await cleanupUploads(supabase, coverPath, filePath);
      await supabase.from("products").delete().eq("id", productId);
      return { error: "Gagal mengunggah file digital. Produk tidak disimpan." };
    }
  }

  revalidatePath("/products");
  redirect(`/products/${productId}?created=1`);
}

export async function updateProductAction(
  productId: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = productFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data tidak valid." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) {
    return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  }
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk mengubah produk." };
  }

  const { data: existing } = await supabase
    .from("products")
    .select("id, cover_image_url")
    .eq("id", productId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!existing) {
    return { error: "Produk tidak ditemukan." };
  }

  const { name, slug, description, type, price, status } = parsed.data;
  const coverFile = formData.get("cover");
  const digitalFile = formData.get("digital_file");
  const removeCover = formData.get("remove_cover") === "1";

  if (isRealFile(coverFile)) {
    if (coverFile.size > MAX_COVER_BYTES) {
      return { error: "Ukuran gambar cover maksimal 5 MB." };
    }
    if (!ACCEPTED_COVER_MIME_TYPES.includes(coverFile.type)) {
      return { error: "Format gambar cover harus JPG, PNG, atau WEBP." };
    }
  }

  if (type === "digital" && isRealFile(digitalFile) && digitalFile.size > MAX_DIGITAL_FILE_BYTES) {
    return { error: "Ukuran file digital maksimal 200 MB." };
  }

  // 1. Handle cover image change first (new upload or explicit removal)
  // so the update below writes the final cover_image_url in one pass.
  let newCoverUrl: string | null | undefined = undefined; // undefined = leave unchanged
  let uploadedCoverPath: string | null = null;

  if (isRealFile(coverFile)) {
    try {
      const uploaded = await uploadCoverImage(supabase, ctx.workspaceId, productId, coverFile);
      uploadedCoverPath = uploaded.path;
      newCoverUrl = uploaded.publicUrl;
    } catch (err) {
      console.error("updateProductAction cover upload failed", err);
      return { error: "Gagal mengunggah gambar cover baru." };
    }
  } else if (removeCover) {
    newCoverUrl = null;
  }

  // 2. Update the core product row.
  const { error: updateError } = await supabase
    .from("products")
    .update({
      name,
      slug,
      description: description || null,
      type,
      price,
      status,
      ...(newCoverUrl !== undefined ? { cover_image_url: newCoverUrl } : {}),
    })
    .eq("id", productId)
    .eq("workspace_id", ctx.workspaceId);

  if (updateError) {
    if (uploadedCoverPath) await deleteCoverImage(supabase, uploadedCoverPath);
    if (updateError.code === "23505") {
      return { error: "Slug sudah dipakai. Pilih slug lain." };
    }
    console.error("updateProductAction update failed", updateError);
    return { error: "Gagal menyimpan perubahan. Silakan coba lagi." };
  }

  // Old cover is only deleted after the DB write succeeds, and only if it
  // actually changed (new upload or explicit removal).
  if (newCoverUrl !== undefined) {
    const oldPath = coverPathFromPublicUrl(existing.cover_image_url);
    if (oldPath) await deleteCoverImage(supabase, oldPath);
  }

  // 3. Digital file: replace if a new one was uploaded, or drop it entirely
  // if the product type changed away from "digital".
  //
  // If this product has any order history, its existing file rows may be
  // exactly what a paid customer's download page/link still resolves to
  // (see download_get_order / download_record_access, which read
  // product_files by product_id + is_active=true). Hard-deleting those rows
  // or their storage objects would silently break an already-paid
  // customer's access. So when order history exists we archive
  // (is_active = false) instead of deleting — the row and the storage
  // object both stay intact, the file just stops being offered as "current"
  // for future purchases/UI. Only when there is zero order history is a
  // real hard-delete (row + storage object) safe.
  const { data: existingFiles } = await supabase
    .from("product_files")
    .select("id, storage_path")
    .eq("product_id", productId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  const currentFile = existingFiles?.[0] ?? null;
  const hasHistoryForFiles = await productHasOrderHistory(supabase, productId);

  if (type === "digital" && isRealFile(digitalFile)) {
    try {
      const uploaded = await uploadDigitalFile(supabase, ctx.workspaceId, productId, digitalFile);
      const { error: fileInsertError } = await supabase.from("product_files").insert({
        product_id: productId,
        workspace_id: ctx.workspaceId,
        file_name: digitalFile.name,
        storage_path: uploaded.path,
        file_size: digitalFile.size,
        mime_type: digitalFile.type || null,
      });
      if (fileInsertError) throw fileInsertError;

      // Retire every previous active file row for this product now that
      // the new one is safely recorded.
      if (existingFiles && existingFiles.length > 0) {
        const oldIds = existingFiles.map((f) => f.id);
        if (hasHistoryForFiles) {
          // Archive only — never touch storage, never delete the row.
          await supabase.from("product_files").update({ is_active: false }).in("id", oldIds);
        } else {
          for (const f of existingFiles) {
            await deleteDigitalFile(supabase, f.storage_path);
          }
          await supabase.from("product_files").delete().in("id", oldIds);
        }
      }
    } catch (err) {
      console.error("updateProductAction file upload failed", err);
      return { error: "Gagal mengunggah file digital baru. Perubahan lain sudah tersimpan." };
    }
  } else if (type !== "digital" && currentFile) {
    // Switched to physical: retire the now-irrelevant digital deliverable.
    if (hasHistoryForFiles) {
      await supabase.from("product_files").update({ is_active: false }).eq("id", currentFile.id);
    } else {
      await deleteDigitalFile(supabase, currentFile.storage_path);
      await supabase.from("product_files").delete().eq("id", currentFile.id);
    }
  }

  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  redirect(`/products/${productId}?updated=1`);
}

export async function setProductStatusAction(
  productId: string,
  nextStatus: "draft" | "active",
): Promise<ActionState> {
  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!EDITOR_ROLES.includes(ctx.role)) {
    return { error: "Kamu tidak punya izin untuk mengubah status produk." };
  }

  const { error } = await supabase
    .from("products")
    .update({ status: nextStatus })
    .eq("id", productId)
    .eq("workspace_id", ctx.workspaceId);

  if (error) {
    console.error("setProductStatusAction failed", error);
    return { error: "Gagal mengubah status produk." };
  }

  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  return { success: true };
}

/**
 * Safe delete: a product referenced by real order history is archived
 * instead of hard-deleted, so past orders never lose their product link.
 * Only when there is zero order history do we hard-delete the row and its
 * uploaded files.
 */
export async function deleteProductAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const productId = formData.get("product_id");
  if (typeof productId !== "string" || !productId) {
    return { error: "Produk tidak ditemukan." };
  }

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!ADMIN_ROLES.includes(ctx.role)) {
    return { error: "Hanya owner atau admin yang bisa menghapus produk." };
  }

  const { data: product } = await supabase
    .from("products")
    .select("id, cover_image_url")
    .eq("id", productId)
    .eq("workspace_id", ctx.workspaceId)
    .maybeSingle();

  if (!product) {
    return { error: "Produk tidak ditemukan." };
  }

  const hasHistory = await productHasOrderHistory(supabase, productId);

  if (hasHistory) {
    const { error } = await supabase
      .from("products")
      .update({ status: "archived" })
      .eq("id", productId)
      .eq("workspace_id", ctx.workspaceId);

    if (error) {
      console.error("deleteProductAction archive failed", error);
      return { error: "Gagal mengarsipkan produk." };
    }

    revalidatePath("/products");
    revalidatePath(`/products/${productId}`);
    redirect(`/products/${productId}?archived=1`);
  }

  // No order history -> safe to hard-delete, including uploaded files.
  const { data: files } = await supabase
    .from("product_files")
    .select("storage_path")
    .eq("product_id", productId);

  const { error: deleteError } = await supabase
    .from("products")
    .delete()
    .eq("id", productId)
    .eq("workspace_id", ctx.workspaceId);

  if (deleteError) {
    console.error("deleteProductAction delete failed", deleteError);
    return { error: "Gagal menghapus produk." };
  }

  const coverPath = coverPathFromPublicUrl(product.cover_image_url);
  if (coverPath) await deleteCoverImage(supabase, coverPath);
  if (files) {
    for (const f of files) {
      await deleteDigitalFile(supabase, f.storage_path);
    }
  }

  revalidatePath("/products");
  redirect("/products?deleted=1");
}
