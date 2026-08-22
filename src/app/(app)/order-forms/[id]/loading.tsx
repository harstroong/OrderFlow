import { Card } from "@/components/ui/card";

export default function OrderFormEditorLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-2">
        <div className="h-4 w-40 animate-pulse rounded-md bg-muted" />
        <div className="h-7 w-56 animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-40 animate-pulse rounded-md bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="space-y-3 p-5">
              <div className="h-4 w-32 animate-pulse rounded-md bg-muted" />
              <div className="h-11 w-full animate-pulse rounded-lg bg-muted" />
              <div className="h-11 w-full animate-pulse rounded-lg bg-muted" />
            </Card>
          ))}
        </div>
        <Card className="h-[500px] animate-pulse bg-muted p-5" />
      </div>
    </div>
  );
}
