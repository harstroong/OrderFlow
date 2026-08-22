"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, type NavItem } from "@/lib/nav";

/**
 * Top nav restructuring (ad-hoc UI request, not part of the numbered
 * Sidebar Activation roadmap). OrderFlow has 16 nav entries total (11
 * enabled) — too many for a flat horizontal bar, so they're grouped into
 * dropdowns the same way a typical SaaS top nav groups related tools. The
 * groupings below reflect OrderFlow's actual feature set (there is no
 * "Channel"/"Finance" concept here), not a literal copy of any other
 * product's menu labels. Enabled/disabled state and the "Segera" treatment
 * are read from the exact same NAV_ITEMS source of truth used everywhere
 * else — this component does not introduce a second nav config.
 */
function findItem(href: string): NavItem | undefined {
  return NAV_ITEMS.find((i) => i.href === href);
}

const TOKO_GROUP = ["/order-forms", "/landing-pages", "/courses"];
const LAINNYA_GROUP = [
  "/notifications",
  "/integrations",
  "/settings",
  "/affiliates",
  "/storefront",
  "/domains",
  "/billing",
  "/admin",
];

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onOutside]);
  return ref;
}

function NavLink({ item, isActive }: { item: NavItem; isActive: boolean }) {
  if (!item.enabled) {
    return (
      <span
        aria-disabled="true"
        title="Segera hadir"
        className="flex cursor-not-allowed select-none items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground/60"
      >
        {item.label}
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
          Segera
        </span>
      </span>
    );
  }

  return (
    <Link
      href={item.href}
      className={cn(
        "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        isActive ? "bg-primary/10 text-primary" : "text-ink hover:bg-muted",
      )}
    >
      {item.label}
    </Link>
  );
}

function NavGroupDropdown({
  label,
  hrefs,
  pathname,
}: {
  label: string;
  hrefs: string[];
  pathname: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const items = hrefs.map(findItem).filter((i): i is NavItem => Boolean(i));
  const isGroupActive = items.some(
    (i) => pathname === i.href || pathname.startsWith(`${i.href}/`),
  );

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          isGroupActive ? "bg-primary/10 text-primary" : "text-ink hover:bg-muted",
        )}
      >
        {label}
        <ChevronDown size={14} className={cn("transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute left-0 z-30 mt-1 w-56 rounded-lg border border-border bg-surface py-1 shadow-lg">
          {items.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            if (!item.enabled) {
              return (
                <span
                  key={item.href}
                  aria-disabled="true"
                  title="Segera hadir"
                  className="flex cursor-not-allowed select-none items-center justify-between px-3 py-2 text-sm text-muted-foreground/60"
                >
                  {item.label}
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                    Segera
                  </span>
                </span>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "block px-3 py-2 text-sm",
                  isActive ? "bg-primary/10 text-primary" : "text-ink hover:bg-muted",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TopNav() {
  const pathname = usePathname();

  const dashboard = findItem("/dashboard");
  const products = findItem("/products");
  const orders = findItem("/orders");
  const customers = findItem("/customers");
  const analytics = findItem("/analytics");

  return (
    <nav className="hidden items-center gap-1 lg:flex">
      {dashboard && (
        <NavLink
          item={dashboard}
          isActive={pathname === dashboard.href || pathname.startsWith(`${dashboard.href}/`)}
        />
      )}
      {orders && (
        <NavLink
          item={orders}
          isActive={pathname === orders.href || pathname.startsWith(`${orders.href}/`)}
        />
      )}
      {products && (
        <NavLink
          item={products}
          isActive={pathname === products.href || pathname.startsWith(`${products.href}/`)}
        />
      )}
      <NavGroupDropdown label="Toko" hrefs={TOKO_GROUP} pathname={pathname} />
      {customers && (
        <NavLink
          item={customers}
          isActive={pathname === customers.href || pathname.startsWith(`${customers.href}/`)}
        />
      )}
      {analytics && (
        <NavLink
          item={analytics}
          isActive={pathname === analytics.href || pathname.startsWith(`${analytics.href}/`)}
        />
      )}
      <NavGroupDropdown label="Lainnya" hrefs={LAINNYA_GROUP} pathname={pathname} />
    </nav>
  );
}
