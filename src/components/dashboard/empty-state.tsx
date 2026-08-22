import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Generic empty-state block used across the dashboard (charts, tables,
 * traffic card). CTA is optional; if `href` is omitted or `ctaDisabled` is
 * true, the CTA renders as a disabled-looking control instead of a link, so
 * we never ship a button that pretends to work but goes nowhere.
 */
export function EmptyState({
  message,
  ctaLabel,
  href,
  ctaDisabled,
  className,
}: {
  message: string;
  ctaLabel?: string;
  href?: string;
  ctaDisabled?: boolean;
  className?: string;
}) {
  const showCta = !!ctaLabel;
  const disabled = ctaDisabled || !href;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border px-4 py-10 text-center",
        className,
      )}
    >
      <p className="text-sm text-muted-foreground">{message}</p>
      {showCta &&
        (disabled ? (
          <span className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground/70">
            {ctaLabel}
            <span className="rounded-full bg-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
              Segera
            </span>
          </span>
        ) : (
          <Link
            href={href!}
            className="inline-flex items-center rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover"
          >
            {ctaLabel}
          </Link>
        ))}
    </div>
  );
}
