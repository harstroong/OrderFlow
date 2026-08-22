import Link from "next/link";

export default function DownloadNotFound() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-muted px-4">
      <div className="max-w-sm space-y-3 rounded-2xl bg-white p-6 text-center shadow-sm">
        <p className="text-lg font-semibold text-ink">Akses pesanan tidak valid.</p>
        <p className="text-sm text-muted-foreground">
          Link ini tidak valid atau sudah tidak berlaku. Hubungi penjual untuk mendapatkan link
          akses yang baru.
        </p>
        <Link href="/" className="inline-block text-sm font-medium text-primary hover:underline">
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
