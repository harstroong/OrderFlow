import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { slugify, randomSuffix } from "@/lib/utils";

/**
 * Ensures the currently authenticated user belongs to at least one workspace.
 * Called right after registration (when a session is issued immediately) and
 * from the auth callback route (after email confirmation / OAuth / password
 * recovery), since that is the only reliable place a fresh session exists.
 */
export async function ensureDefaultWorkspace(
  supabase: SupabaseClient<Database>,
  fallbackName?: string,
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: existing } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .limit(1);

  if (existing && existing.length > 0) {
    return existing[0].workspace_id;
  }

  const displayName =
    fallbackName || (user.user_metadata?.full_name as string | undefined) || "Saya";
  const firstName = displayName.trim().split(/\s+/)[0] || "Saya";
  const baseSlug = slugify(`${firstName}-store`) || "store";

  let lastError: unknown = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = `${baseSlug}-${randomSuffix()}`;
    const { data, error } = await supabase.rpc("create_workspace_for_current_user", {
      _name: `Toko ${firstName}`,
      _slug: slug,
    });

    if (!error) {
      return (data as { id: string } | null)?.id ?? null;
    }

    lastError = error;
    // 23505 = unique_violation (slug collision) -> retry with a new suffix
    if (error.code !== "23505") break;
  }

  console.error("ensureDefaultWorkspace failed", lastError);
  return null;
}

export interface CurrentWorkspaceContext {
  workspaceId: string;
  role: string;
}

/**
 * Derives the acting user's workspace + role server-side from the
 * authenticated session (never trust a client-submitted workspace_id/role).
 * Used by every product mutation server action to scope writes and to
 * authorize editor/admin-only operations.
 */
export async function getCurrentWorkspaceContext(
  supabase: SupabaseClient<Database>,
): Promise<CurrentWorkspaceContext | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) return null;

  return { workspaceId: membership.workspace_id, role: membership.role };
}
