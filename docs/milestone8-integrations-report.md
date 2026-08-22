# Milestone 8 — Integrations

Status: **Selesai (AKTIF — klasifikasi B, halaman status read-only dibangun)**. Phase 10 belum dimulai.

1. **Arsitektur yang diinspeksi**: `src/lib/nav.ts`; seluruh route `src/app/(app)/*`; seluruh `src/app/(app)/settings/*` (termasuk `/settings/notifications`); seluruh `src/lib/actions/*`; `src/lib/payments/config.ts`, `src/lib/payments/provider.ts`, `src/lib/payments/duitku.ts`, `src/lib/payments/midtrans.ts`; `src/lib/whatsapp/config.ts`, `src/lib/whatsapp/provider.ts`; `src/components/auth/google-button.tsx`; `src/components/dashboard/traffic-card.tsx` (rujuk ulang temuan Milestone 5); `src/components/ui/badge.tsx`, `src/components/ui/card.tsx`; `.env.example` (inventori env var lengkap); grep menyeluruh di `src/` untuk pola `integration|provider|api.?key|webhook|pixel|tracking|google|facebook|meta|stripe|duitku|midtrans|whatsapp|smtp|oauth|external|third.?party|connection` (71 file cocok, semua diklasifikasi manual).

2. **Dua abstraksi provider internal nyata ditemukan**:
   - **Payment** (`src/lib/payments/*`, Phase 5) — Duitku aktif/default, Midtrans legacy (tanpa auto-fallback). `getPaymentEnvConfig()` membaca env server-only (`PAYMENT_PROVIDER`, `PAYMENT_ENVIRONMENT`, kredensial per-provider) dan mengembalikan `null` jika ada field wajib yang hilang ("deliberately conservative"). `isPaymentProviderConfigured()` adalah wrapper boolean. **Tidak ada UI yang pernah menampilkan status provider ini di mana pun** — hanya dipakai secara internal di `payments/provider.ts` dan `app/checkout/[orderReference]/page.tsx` (untuk memutuskan alur checkout, bukan untuk ditampilkan ke seller).
   - **WhatsApp** (`src/lib/whatsapp/*`, Phase 9) — Meta Cloud API. `getWhatsAppEnvConfig()`/`isWhatsAppProviderConfigured()` pola identik. **Sudah punya UI status** di `/settings/notifications` (Card + Badge "Terkonfigurasi"/"Belum Dikonfigurasi", `<dl>` provider + phone number ID yang dimasking + bahasa template), tapi UI itu digabung dengan pengaturan toggle notifikasi per event — tidak ada halaman terpisah yang murni menunjukkan status koneksi provider secara umum.

3. **Yang secara eksplisit dikeluarkan (bukan integrasi nyata, akan fabrikasi jika ditampilkan)**:
   - Meta Pixel / Google Analytics / GTM / UTM attribution — dikonfirmasi ulang lewat `src/components/dashboard/traffic-card.tsx`, yang merupakan placeholder "not built" eksplisit (temuan Milestone 5, tidak berubah).
   - Google Sign-In (`src/components/auth/google-button.tsx`) — ini adalah `signInWithGoogleAction`, mekanisme login seller ke OrderFlow sendiri lewat Supabase Auth OAuth, bukan layanan pihak ketiga yang toko mereka hubungkan. Cocok dengan pola grep (`google`, `oauth`) tapi secara substansi bukan "integration" dari sudut pandang seller — tidak dimasukkan ke halaman ini.
   - Tidak ditemukan tabel/skema `integrations`, `webhooks`, `api_keys`, atau marketplace integrasi pihak ketiga apa pun di database maupun kode.

4. **Klasifikasi: B — data/abstraksi backend nyata sudah ada, hanya UI status yang belum ada.** Berbeda dari Milestone 6 (Storefront) dan 7 (Domains) yang C: di sini kedua provider (Payment, WhatsApp) sudah punya kontrak konfigurasi server-only yang eksplisit, sudah dipakai secara operasional di alur produksi (checkout, notifikasi transaksional), dan sudah punya helper aman-dipanggil-dari-Server-Component (`isXProviderConfigured()`/`getXEnvConfig()`) yang hanya mengembalikan field non-secret bila dipakai dengan benar. Membangun halaman status read-only ini murni reuse — tidak ada tabel baru, tidak ada mutation baru, tidak ada kapabilitas baru selain menampilkan apa yang sudah dikonfigurasi lewat env var oleh administrator teknis saat deploy.

5. **Halaman baru**: `src/app/(app)/integrations/page.tsx` (Server Component, async).
   - Dua `Card`: "Payment Provider" dan "WhatsApp Notifications". Masing-masing punya `Badge` (tone `success`/`neutral`) menampilkan "Terkonfigurasi"/"Belum Dikonfigurasi", memanggil `isPaymentProviderConfigured()`/`isWhatsAppProviderConfigured()` langsung.
   - Bila terkonfigurasi, `<dl>` grid menampilkan field non-secret saja: Payment → `provider` (capitalize), `environment` (Badge Production/Sandbox); WhatsApp → nama provider tetap ("Meta (WhatsApp Cloud API)") dan `templates.languageCode`.
   - **Tidak pernah** mendestrukturisasi atau merender: `merchantCode`, `apiKey`, `callbackUrl`, `returnUrl`, `serverKey` (Payment), atau `phoneNumberId`, `accessToken`, `appSecret`, `webhookVerifyToken` (WhatsApp) — sesuai larangan eksplisit brief "Do NOT expose secrets".
   - Bila belum terkonfigurasi: pesan teks mengarahkan ke "administrator teknis" (env var dikonfigurasi saat deploy, bukan lewat UI ini) — tidak ada tombol "Connect"/"Configure", tidak ada form input kredensial, tidak ada OAuth flow palsu.
   - Card WhatsApp menyertakan link keluar ke `/settings/notifications` ("Kelola Notifikasi →") alih-alih menduplikasi toggle notifikasi per event yang sudah ada di sana — konsisten dengan disiplin "satu permukaan CRUD per entitas" yang dipakai di semua milestone sebelumnya.
   - Halaman menangani state `!ctx` (workspace tidak ditemukan) dengan `Card` yang sama seperti pola di `/settings` dan halaman lain.
   - Tidak ada `loading.tsx`/`error.tsx` baru dibuat — ditelusuri bahwa `/settings` dan `/settings/notifications` (pola paling analog: halaman status berbasis Card, bukan halaman list/table seperti `/courses` atau `/landing-pages`) juga tidak punya file tersebut, jadi halaman ini mengikuti konvensi terdekat yang sama, bukan konvensi list-page.

6. **Keamanan**: Tidak ada objek database baru. Tidak ada RLS baru (halaman ini tidak melakukan query Supabase apa pun terhadap tabel — hanya membaca `process.env.*` lewat helper server-only yang sudah ada, dan memanggil `getCurrentWorkspaceContext()` untuk gating `!ctx`, pola identik dengan semua halaman `(app)` lain). `workspace_id` tidak pernah diambil dari client. Tidak ada nilai secret (API key, access token, merchant code, server key, webhook verify token) yang pernah dirender di server maupun dikirim ke client — dikonfirmasi lewat pembacaan penuh `page.tsx` dan kedua `config.ts`. Tidak ada perubahan eksposur publik — halaman ini berada di belakang `PROTECTED_PREFIXES` (`/integrations` sudah terdaftar sejak awal middleware, hanya belum ada route-nya).

7. **Navigasi**: `src/lib/nav.ts` — hanya `Integrations.enabled` diubah dari `false` menjadi `true`. Comment block di atas array diperluas untuk mendokumentasikan alasan Milestone 8 (pola yang sama dipakai untuk Milestone 3/4). `Domains`, `Storefront`, `Affiliates`, `Billing`, `Admin` **tidak disentuh** — tetap `false` seperti keputusan Milestone 5/6/7.

8. **File baru**: `src/app/(app)/integrations/page.tsx`, `docs/milestone8-integrations-report.md`.

9. **File yang diubah**: `src/lib/nav.ts` (satu baris `enabled` + perluasan comment block). Tidak ada file Phase 1–9 atau Milestone 1–7 lain yang disentuh — `payments/config.ts`, `whatsapp/config.ts`, `/settings/notifications/page.tsx` dibaca untuk referensi tapi tidak diubah sama sekali.

10. **Database**: **tidak ada perubahan**. Tidak ada migrasi baru — sesuai default "NO MIGRATION", karena halaman ini murni membaca env var lewat helper yang sudah ada sejak Phase 5 dan Phase 9.

11. **Route verification**: `/integrations` dibuat. `npm run build` mengonfirmasi 35 route (34 route akhir Milestone 7 + 1 route baru `/integrations`), tidak ada route lain yang hilang atau berubah.

12. **Hasil tsc**: `npx tsc --noEmit` — bersih, tidak ada error.

13. **Hasil lint**: `npm run lint` — 0 error, 2 warning lama yang sudah ada sejak sebelum milestone ini di `src/lib/actions/checkout.ts`, tidak terkait Integrations.

14. **Hasil build**: `npm run build` — sukses, 35 route ter-generate (`/integrations` baru ditambahkan sebagai route dinamis `ƒ`, konsisten dengan halaman `(app)` lain yang bergantung pada sesi user).

15. **Regresi**: tidak ditemukan. Tidak ada file Phase 1–9 atau Milestone 1–7 yang diubah selain satu baris flag + comment di `nav.ts`. `/settings/notifications` tetap berfungsi identik (tidak disentuh); alur checkout/payment dan notifikasi WhatsApp tidak disentuh sama sekali.

16. **Keterbatasan yang diketahui / rekomendasi ke depan**: Jika produk ke depan ingin integrasi pihak ketiga yang sesungguhnya baru (mis. Meta Pixel/GA untuk tracking, atau marketplace integrasi eksternal seperti Zapier), itu membutuhkan pekerjaan baru di luar cakupan reuse-first: skema tracking-config per workspace, UI input untuk pixel ID/measurement ID milik seller sendiri, dan kemungkinan tabel `integrations`/`webhooks` generik. Semua ini di luar cakupan Milestone 8 dan sengaja tidak dibangun di sini karena brief eksplisit melarang "invent third-party integrations" dan "fake integrations marketplace page". Halaman saat ini murni status directory read-only atas dua provider yang sudah nyata ada.

**Milestone 8 selesai (Integrations diaktifkan dengan klasifikasi B, halaman status read-only). Menunggu instruksi eksplisit untuk Milestone berikutnya. Tidak melanjutkan ke Phase 10 secara otomatis. Domains, Storefront, Affiliates, Billing, dan Admin tidak disentuh.**
