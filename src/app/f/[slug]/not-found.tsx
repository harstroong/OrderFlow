import Link from "next/link";

export default function PublicOrderFormNotFound() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-muted px-4">
      <div className="max-w-sm space-y-3 rounded-2xl bg-white p-6 text-center shadow-sm">
        <p className="text-lg font-semibold text-ink">Form tidak ditemukan</p>
        <p className="text-sm text-muted-foreground">
          Link ini mungkin salah, sudah tidak aktif, atau formnya belum dipublikasikan oleh
          penjual.
        </p>
        <Link href="/" className="inline-block text-sm font-medium text-primary hover:underline">
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
