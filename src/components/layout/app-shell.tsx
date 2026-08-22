"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, Menu, X } from "lucide-react";
import { NavList } from "@/components/layout/nav-list";
import { TopNav } from "@/components/layout/top-nav";
import { UserMenu } from "@/components/layout/user-menu";
import { Logo } from "@/components/ui/logo";

/**
 * Ad-hoc UI request (not part of the numbered Sidebar Activation roadmap):
 * replace the left sidebar shell with a horizontal top nav. Nothing about
 * the underlying nav source of truth changed — NAV_ITEMS/enabled flags in
 * src/lib/nav.ts are untouched, this is purely how that same data is
 * rendered. The bell icon links to the real /notifications page (Phase 9),
 * not a fabricated notification feed.
 */
export function AppShell({
  workspaceName,
  fullName,
  email,
  children,
}: {
  workspaceName: string;
  fullName: string;
  email: string;
  children: React.ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-muted">
      <header className="sticky top-0 z-30 border-b border-border bg-surface">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-lg p-2 text-ink hover:bg-muted lg:hidden"
            aria-label="Buka menu"
          >
            <Menu size={20} />
          </button>

          <Link href="/dashboard" className="flex shrink-0 items-center">
            <Logo textClassName="hidden text-base font-semibold sm:inline" />
          </Link>

          <div className="mx-2 hidden h-6 w-px bg-border lg:block" />

          <TopNav />

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <span className="hidden truncate text-xs font-medium text-muted-foreground md:inline">
              {workspaceName}
            </span>
            <Link
              href="/notifications"
              className="rounded-lg p-2 text-ink hover:bg-muted"
              aria-label="Notifikasi"
              title="Notifikasi"
            >
              <Bell size={18} />
            </Link>
            <UserMenu fullName={fullName} email={email} />
          </div>
        </div>
      </header>

      {/* Mobile drawer — reuses the same flat NavList as before; the top nav
          above is desktop-only (lg+), so small screens still get every item
          in one scrollable list rather than nested dropdowns. */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-surface shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-5">
              <Link href="/dashboard" className="flex items-center">
                <Logo textClassName="text-base font-semibold" />
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-2 text-ink hover:bg-muted"
                aria-label="Tutup menu"
              >
                <X size={20} />
              </button>
            </div>
            <div className="border-b border-border px-5 py-3">
              <p className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Workspace
              </p>
              <p className="truncate text-sm font-semibold text-ink">{workspaceName}</p>
            </div>
            <div className="flex-1 overflow-y-auto py-3">
              <NavList onNavigate={() => setDrawerOpen(false)} />
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 p-4 sm:p-6">{children}</main>
    </div>
  );
}
