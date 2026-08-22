import { Card } from "@/components/ui/card";

export default function NotificationSettingsLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <div className="h-7 w-56 animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-72 animate-pulse rounded-md bg-muted" />
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div className="h-4 w-28 animate-pulse rounded-md bg-muted" />
          <div className="h-5 w-24 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 w-20 animate-pulse rounded-md bg-muted" />
              <div className="h-4 w-16 animate-pulse rounded-md bg-muted" />
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <div className="h-4 w-40 animate-pulse rounded-md bg-muted" />
        <div className="mt-4 space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="h-4 w-32 animate-pulse rounded-md bg-muted" />
                <div className="h-3 w-56 animate-pulse rounded-md bg-muted" />
              </div>
              <div className="h-6 w-11 animate-pulse rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
