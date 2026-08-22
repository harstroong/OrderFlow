import { Card } from "@/components/ui/card";

export default function SettingsLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <div className="h-7 w-40 animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-64 animate-pulse rounded-md bg-muted" />
      </div>

      {Array.from({ length: 3 }).map((_, i) => (
        <Card key={i} className="space-y-3 p-5">
          <div className="h-4 w-32 animate-pulse rounded-md bg-muted" />
          <div className="h-11 w-full animate-pulse rounded-lg bg-muted" />
        </Card>
      ))}
    </div>
  );
}
