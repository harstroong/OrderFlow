import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureDefaultWorkspace } from "@/lib/workspace";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .single();

  let { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id, workspaces(name)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) {
    // Defensive fallback: guarantees every authenticated user always lands
    // on a workspace, even if the post-registration/callback step failed.
    await ensureDefaultWorkspace(supabase, profile?.full_name ?? undefined);
    const retry = await supabase
      .from("workspace_members")
      .select("workspace_id, workspaces(name)")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();
    membership = retry.data;
  }

  const workspaceName =
    (membership?.workspaces as { name: string } | null)?.name ?? "Workspace";

  return (
    <AppShell
      workspaceName={workspaceName}
      fullName={profile?.full_name || "Pengguna"}
      email={user.email ?? ""}
    >
      {children}
    </AppShell>
  );
}
