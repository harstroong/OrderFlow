"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";

export type ActionState = {
  error?: string;
  success?: boolean;
};

const ADMIN_ROLES = ["owner", "admin"];
const MAX_NAME_LENGTH = 80;

/**
 * Milestone 2 (Settings). Both fields below already had a real,
 * fully-defined backend before this milestone — `workspaces.name`
 * (migration 0001, RLS policy "workspaces_update_admin": owner/admin only)
 * and `profiles.full_name` (migration 0001, RLS policy
 * "profiles_update_own": row owner only). Neither table nor policy is new;
 * only the server action + form wiring them up is. No new migration,
 * no new table, no new RLS policy was needed for this milestone.
 */

function validateName(raw: FormDataEntryValue | null): { value: string } | { error: string } {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return { error: "Nama tidak boleh kosong." };
  if (value.length > MAX_NAME_LENGTH) {
    return { error: `Nama maksimal ${MAX_NAME_LENGTH} karakter.` };
  }
  return { value };
}

/**
 * "Nama Workspace" — owner/admin only, mirrors the "workspaces_update_admin"
 * RLS policy. This check is a friendlier error message, not the actual
 * security boundary; RLS enforces it either way via the request-scoped
 * client below (never the service role).
 */
export async function updateWorkspaceNameAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = validateName(formData.get("name"));
  if ("error" in parsed) return { error: parsed.error };

  const supabase = await createClient();
  const ctx = await getCurrentWorkspaceContext(supabase);
  if (!ctx) return { error: "Sesi kamu tidak valid. Silakan login ulang." };
  if (!ADMIN_ROLES.includes(ctx.role)) {
    return { error: "Hanya owner atau admin yang bisa mengubah nama workspace." };
  }

  const { error } = await supabase
    .from("workspaces")
    .update({ name: parsed.value })
    .eq("id", ctx.workspaceId);

  if (error) {
    console.error("updateWorkspaceNameAction failed", error);
    return { error: "Gagal menyimpan nama workspace. Silakan coba lagi." };
  }

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * "Nama Lengkap" (account) — any authenticated member can edit their own
 * profile, mirrors the "profiles_update_own" RLS policy (`auth.uid() = id`).
 * No role check needed: a user editing their own name isn't a
 * workspace-scoped operation.
 */
export async function updateProfileNameAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = validateName(formData.get("full_name"));
  if ("error" in parsed) return { error: parsed.error };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi kamu tidak valid. Silakan login ulang." };

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.value })
    .eq("id", user.id);

  if (error) {
    console.error("updateProfileNameAction failed", error);
    return { error: "Gagal menyimpan nama. Silakan coba lagi." };
  }

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");
  return { success: true };
}
