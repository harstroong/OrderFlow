import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function Alert({
  children,
  variant = "error",
  className,
}: {
  children: ReactNode;
  variant?: "error" | "success" | "info";
  className?: string;
}) {
  const styles = {
    error: "bg-red-50 text-danger border-red-200",
    success: "bg-green-50 text-success border-green-200",
    info: "bg-blue-50 text-primary border-blue-200",
  } as const;

  return (
    <div
      role="status"
      className={cn("rounded-lg border px-3 py-2.5 text-sm", styles[variant], className)}
    >
      {children}
    </div>
  );
}
