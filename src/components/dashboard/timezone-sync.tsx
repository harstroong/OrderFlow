"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const COOKIE_NAME = "of_tz";

/**
 * Detects the visitor's IANA timezone in the browser and persists it in a
 * cookie so server components (the dashboard) can compute local calendar-day
 * boundaries correctly. Renders nothing. Only refreshes the route when the
 * detected timezone actually differs from what the server already has,
 * so this never causes a refresh loop or an extra round-trip on repeat visits.
 */
export function TimezoneSync({ currentTz }: { currentTz?: string }) {
  const router = useRouter();

  useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && detected !== currentTz) {
        document.cookie = `${COOKIE_NAME}=${detected}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }
    } catch {
      // Intl timezone detection unavailable — keep using the server default.
    }
  }, [currentTz, router]);

  return null;
}

export { COOKIE_NAME as TIMEZONE_COOKIE_NAME };
