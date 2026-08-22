import { Card } from "@/components/ui/card";

export default function NotificationDetailLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="h-4 w-40 animate-pulse rounded-md bg-muted" />

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="h-5 w-32 animate-pulse rounded-md bg-muted" />
            <div className="h-3 w-24 animate-pulse rounded-md bg-muted" />
          </div>
          <div className="flex gap-2">
            <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
            <div className="h-6 w-16 animate-pulse rounded-full bg-muted" />
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <div className="h-4 w-16 animate-pulse rounded-md bg-muted" />
        <div className="mt-3 h-20 w-full animate-pulse rounded-lg bg-muted" />
      </Card>

      <Card className="p-5">
        <div className="h-4 w-32 animate-pulse rounded-md bg-muted" />
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 w-20 animate-pulse rounded-md bg-muted" />
              <div className="h-4 w-16 animate-pulse rounded-md bg-muted" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
