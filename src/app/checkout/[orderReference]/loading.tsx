export default function CheckoutLoading() {
  return (
    <div className="min-h-screen w-full bg-muted">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8 sm:py-12">
        <div className="space-y-5 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <div className="space-y-2">
            <div className="h-3 w-24 animate-pulse rounded-md bg-muted" />
            <div className="h-5 w-40 animate-pulse rounded-md bg-muted" />
          </div>
          <div className="space-y-2 rounded-lg bg-slate-50 p-3">
            <div className="h-4 w-full animate-pulse rounded-md bg-muted" />
            <div className="h-4 w-2/3 animate-pulse rounded-md bg-muted" />
          </div>
          <div className="h-11 w-full animate-pulse rounded-lg bg-muted" />
        </div>
      </div>
    </div>
  );
}
