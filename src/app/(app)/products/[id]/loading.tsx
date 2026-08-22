import { Card } from "@/components/ui/card";

export default function ProductDetailLoading() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="h-4 w-32 animate-pulse rounded-md bg-muted" />
      <Card className="p-5">
        <div className="flex gap-4">
          <div className="h-24 w-24 shrink-0 animate-pulse rounded-xl bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-6 w-2/3 animate-pulse rounded-md bg-muted" />
            <div className="h-4 w-1/3 animate-pulse rounded-md bg-muted" />
            <div className="h-6 w-1/4 animate-pulse rounded-md bg-muted" />
          </div>
        </div>
      </Card>
      <Card className="p-5">
        <div className="h-24 w-full animate-pulse rounded-md bg-muted" />
      </Card>
    </div>
  );
}
