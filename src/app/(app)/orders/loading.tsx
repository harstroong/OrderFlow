import { Card } from "@/components/ui/card";

export default function OrdersLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-2">
        <div className="h-7 w-32 animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-80 animate-pulse rounded-md bg-muted" />
      </div>
      <div className="h-9 w-40 animate-pulse rounded-lg bg-muted" />
      <Card className="p-5">
        <div className="h-11 w-full animate-pulse rounded-lg bg-muted" />
      </Card>
      <Card className="p-5">
        <div className="space-y-2.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-12 w-full animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </Card>
    </div>
  );
}
