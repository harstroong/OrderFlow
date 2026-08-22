import { Card } from "@/components/ui/card";

export default function NewOrderFormLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <div className="h-4 w-32 animate-pulse rounded-md bg-muted" />
        <div className="h-7 w-48 animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-72 animate-pulse rounded-md bg-muted" />
      </div>
      <Card className="space-y-4 p-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-11 w-full animate-pulse rounded-lg bg-muted" />
        ))}
      </Card>
    </div>
  );
}
