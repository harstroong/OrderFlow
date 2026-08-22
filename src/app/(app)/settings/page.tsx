import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace";
import { Card } from "@/components/ui/card";
import { WorkspaceNameForm } from "@/components/settings/workspace-name-form";
import { AccountNameForm } from "@/components/settings/account-name-form";

export const metadata: Metadata = {
  title: "Pengaturan - OrderFlow",
};

const ADMIN_ROLES = ["owner", "admin"];

/**
 * Milestone 2 — Settings hub. Only exposes sections that already have real,
 * verified backend support (see docs/milestone2-settings-report.md for the
 * A/B/C classification): Workspace name (workspaces.name, RLS
 * "workspaces_update_admin"), Notifications (Phase 9, unchanged — this page
 * only links out to it, never duplicates its toggles/test-send), and
 * Account name (profiles.full_name, RLS "profiles_update_own"). No mock
 * data, no speculative sections.
 */
export default async function SettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const ctx = await getCurrentWorkspaceContext(supabase);

  const [{ data: workspace }, { data: profile }] = await Promise.all([
    ctx
      ? supabase.from("workspaces").select("name, slug, created_at").eq("id", ctx.workspaceId).single()
      : Promise.resolve({ data: null }),
    user
      ? supabase.from("profiles").select("full_name").eq("id", user.id).single()
      : Promise.resolve({ data: null }),
  ]);

  const canManageWorkspace = !!ctx && ADMIN_ROLES.includes(ctx.role);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Pengaturan</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kelola workspace, notifikasi, dan akun kamu.
        </p>
      </div>

      {!ctx || !workspace ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-8 text-center">
          <p className="text-sm font-medium text-ink">Workspace tidak ditemukan.</p>
          <p className="text-xs text-muted-foreground">Sesi kamu tidak valid. Silakan login ulang.</p>
        </Card>
      ) : (
        <>
          <Card className="p-5">
            <p className="text-sm font-semibold text-ink">Workspace</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Informasi dasar workspace ini. Peran kamu:{" "}
              <span className="font-medium capitalize text-ink">{ctx.role}</span>.
            </p>
            <div className="mt-4">
              <WorkspaceNameForm currentName={workspace.name} canEdit={canManageWorkspace} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Slug</dt>
                <dd className="font-medium text-ink">{workspace.slug}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Dibuat</dt>
                <dd className="font-medium text-ink">
                  {new Date(workspace.created_at).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">Notifikasi</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Notifikasi WhatsApp transaksional untuk pelanggan.
                </p>
              </div>
              <Link
                href="/settings/notifications"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-muted px-3 text-sm font-medium text-ink transition-colors hover:bg-border"
              >
                Kelola Notifikasi &rarr;
              </Link>
            </div>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-semibold text-ink">Akun</p>
            <p className="mt-1 text-xs text-muted-foreground">Informasi akun kamu sendiri.</p>
            <div className="mt-4">
              <AccountNameForm
                currentFullName={profile?.full_name ?? ""}
                email={user?.email ?? ""}
              />
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
