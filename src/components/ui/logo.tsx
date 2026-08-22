import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Canonical OrderFlow brand mark. The path data below is traced directly
 * from the official brand asset (vectorized 1:1, not hand-redrawn) so the
 * icon stays pixel-faithful to the source file. This is the ONLY place the
 * icon geometry is defined — every usage across the app (header, mobile
 * drawer, auth pages, favicon) renders this component (or the static SVG
 * derived from it) so the mark never drifts out of sync.
 *
 * `useId` keeps the gradient id unique per render so multiple instances
 * (e.g. desktop header + mobile drawer mounted at the same time) don't
 * collide on the same `<linearGradient id="...">`.
 */
export function OrderFlowIcon({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <svg
      viewBox="0 0 1220 1004"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="6%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradientId})`}
        d="M452 24h120v4h24v4h20v4h20v4h12v4h12v4h12v4h12v4h12v4h8v4h8v4h8v4h8v4h8v4h8v4h8v4h8v4h4v4h8v4h4v4h8v4h4v4h8v4h4v4h4v4h8v4h4v4h4v4h4v4h4v4h8v4h4v4h4v4h4v4h4v4h4v4h4v4h4v8h4v4h4v4h4v4h4v4h4v4h4v8h4v4h4v4h4v8h4v4h4v8h4v4h4v8h4v4h4v8h4v8h4v8h4v8h4v4h4v8h4v8h4v8H784v-8h-4v-4h-4v-4h-4v-4h-4v-8h-4v-4h-4v-4h-4v-4h-4v-4h-4v-4h-4v-4h-4v-4h-4v-4h-4v-4h-8v-4h-4v-4h-4v-4h-4v-4h-4v-4h-8v-4h-4v-4h-8v-4h-4v-4h-8v-4h-8v-4h-8v-4h-8v-4h-8v-4h-12v-4h-8v-4h-12v-4h-16v-4h-20v-4h-20v-4h-92v4h-24v4h-20v4h-16v4h-12v4h-8v4h-12v4h-8v4h-8v4h-8v4h-8v4h-8v4h-4v4h-8v4h-4v4h-4v4h-8v4h-4v4h-4v4h-4v4h-4v4h-8v4h-4v4h-4v4h-4v4h-4v4h-4v8h-4v4h-4v4h-4v4h-4v8h-4v4h-4v8h-4v4h-4v8h-4v4h-4v8h-4v8h-4v8h-4v8h-4v12h-4v8h-4v12h-4v12h-4v16h-4v16h-4v24h-4v68h4v24h4v20h4v16h4v12h4v8h4v12h4v8h4v8h4v8h4v8h4v4h4v8h4v8h4v4h4v4h4v8h4v4h4v8h4v4h4v4h4v8h4v4h4v4h4v4h4v4h4v4h8v4h4v4h4v4h4v4h8v4h4v-4h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-8h4v-12h4v-12h4v-12h4v-8h4v-12h4v-4h4v-8h4v-8h4v-4h4v-8h4v-4h4v-8h4v-4h4v-8h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h8v-4h4v-4h4v-4h8v-4h8v-4h4v-4h8v-4h8v-4h8v-4h12v-4h12v-4h16v-4h12v-4h36v-4h452v-4h-4v-24h-4v-28h4v-4h12v4h4v4h4v4h8v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v4h4v12h-4v8h-8v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-16v-4h-4v-24h4v-20h4v-8H616v4h-16v4h-8v4h-12v4h-8v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v8h-4v8h-4v8h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v8h-4v16h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v8h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v12h-4v4h-8v-4h-16v-4h-12v-4h-12v-4h-12v-4h-8v-4h-12v-4h-8v-4h-8v-4h-8v-4h-8v-4h-8v-4h-8v-4h-8v-4h-4v-4h-8v-4h-8v-4h-4v-4h-8v-4h-4v-4h-8v-4h-4v-4h-4v-4h-4v-4h-8v-4h-4v-4h-4v-4h-4v-4h-8v-4h-4v-4h-4v-4h-4v-4h-4v-4h-4v-4h-4v-4h-4v-8h-4v-4h-4v-4h-4v-4h-4v-4h-4v-4h-4v-8h-4v-4h-4v-4h-4v-8h-4v-4h-4v-8h-4v-4h-4v-8h-4v-4h-4v-8h-4v-8h-4v-4h-4v-8h-4v-8h-4v-8h-4v-8h-4v-8h-4v-12h-4v-8h-4v-12h-4v-12h-4v-12h-4v-16h-4v-20h-4v-20h-4v-36h-4v-88h4v-32h4v-20h4v-20h4v-16h4v-12h4v-12h4v-8h4v-12h4v-8h4v-8h4v-12h4v-8h4v-4h4v-8h4v-8h4v-8h4v-4h4v-8h4v-8h4v-4h4v-4h4v-8h4v-4h4v-4h4v-8h4v-4h4v-4h4v-4h4v-4h4v-8h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h8v-4h4v-4h4v-4h4v-4h8v-4h4v-4h8v-4h4v-4h8v-4h4v-4h8v-4h8v-4h8v-4h8v-4h8v-4h4v-4h12v-4h8v-4h8v-4h8v-4h12v-4h8v-4h12v-4h16v-4h16v-4h16v-4h20v-4h24z"
      />
      <path
        fill={`url(#${gradientId})`}
        d="M600 572h392v24h-4v20h-4v16h-4v16h-4v8h-4v12h-4v12h-4v8h-4v12h-4v8h-4v8h-4v8h-4v8h-4v8h-4v4h-4v8h-4v8h-4v8h-4v4h-4v8h-4v4h-4v8h-4v4h-4v4h-4v8h-4v4h-4v4h-4v4h-4v4h-4v8h-4v4h-8v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-4v4h-8v4h-4v4h-4v4h-4v4h-8v4h-4v4h-8v4h-4v4h-8v4h-4v4h-8v4h-4v4h-8v4h-8v4h-8v4h-8v4h-8v4h-8v4h-8v4h-12v4h-12v4h-12v4h-12v4h-12v4h-16v4h-24v4h-24v4h-88v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-12h4v-8h32v-4h24v-4h16v-4h16v-4h12v-4h12v-4h8v-4h8v-4h8v-4h8v-4h8v-4h8v-4h4v-4h8v-4h4v-4h8v-4h4v-4h4v-4h4v-4h4v-4h8v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-4h4v-8h4v-4h4v-4H556v-4h-4v-12h4v-12h4v-8h4v-12h4v-16h4v-16h4v-8h4v-12h4v-12h4v-12h4v-12h4v-4h4z"
      />
    </svg>
  );
}

/**
 * Icon + "OrderFlow" wordmark — "Order" in ink, "Flow" in the same
 * purple-to-indigo gradient as the icon. Pass `iconOnly` to drop the
 * wordmark entirely (tight mobile spaces); `textClassName` accepts
 * responsive utility classes (e.g. `"hidden sm:inline"`) for layouts that
 * show the icon everywhere but only show the wordmark above a breakpoint.
 */
export function Logo({
  className,
  iconClassName = "h-8 w-8",
  textClassName = "text-lg font-semibold",
  iconOnly = false,
}: {
  className?: string;
  iconClassName?: string;
  textClassName?: string;
  iconOnly?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <OrderFlowIcon className={cn("shrink-0", iconClassName)} />
      {!iconOnly && (
        <span className={cn("tracking-tight", textClassName)}>
          <span className="text-ink">Order</span>
          <span className="bg-gradient-to-br from-[#8B5CF6] to-[#4338CA] bg-clip-text text-transparent">
            Flow
          </span>
        </span>
      )}
    </span>
  );
}
