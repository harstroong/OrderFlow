export default function PublicOrderFormLoading() {
  return (
    <div className="min-h-screen w-full bg-muted">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8 sm:py-12">
        <div className="space-y-5 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <div className="h-40 w-full animate-pulse rounded-xl bg-muted sm:h-48" />
          <div className="space-y-2">
            <div className="h-6 w-3/4 animate-pulse rounded-md bg-muted" />
            <div className="h-4 w-1/2 animate-pulse rounded-md bg-muted" />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-11 w-full animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
          <div className="h-11 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      </div>
    </div>
  );
}
