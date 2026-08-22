# Laporan Milestone 1 — Sidebar Activation: Analytics

Status: **Selesai**. Milestone 2 (Settings) belum dimulai.

1. **Yang diinspeksi**: `src/lib/nav.ts`, seluruh route di `src/app/(app)/*` (termasuk `dashboard`, `customers`, `notifications`, `settings/notifications`), `src/lib/dashboard/analytics.ts` dan `src/lib/dashboard/queries.ts`, seluruh komponen `src/components/dashboard/*`, `src/app/(app)/layout.tsx`, `src/components/layout/nav-list.tsx` dan `app-shell.tsx`, `docs/phase8-report.md`, `docs/phase9-report.md`, dan migrasi `supabase/migrations/0010_phase8_analytics.sql` (dibaca lewat isi `phase8-report.md`, tidak diubah).

2. **Kenapa Analytics masih "Segera"**: bukan karena fitur belum ada — Phase 8 (dashboard analitik) sudah selesai dan sudah dipakai di `/dashboard`. Penyebabnya murni satu baris: `NAV_ITEMS` di `nav.ts` mendefinisikan item "Analytics" dengan `href: "/analytics"`, tapi route `/analytics` itu sendiri tidak pernah dibuat — seluruh UI Phase 8 (metric grid, chart, tabel performa) di-mount di `src/app/(app)/dashboard/page.tsx`, bukan di halaman terpisah. `enabled: false` adalah konsekuensi dari route yang belum ada, bukan sebaliknya.

3. **Apakah Analytics sudah ada**: ya, secara data layer & komponen — 100% sudah ada dan production-ready dari Phase 8 (`getAnalyticsData`, 8 RPC Postgres, 10 komponen chart/tabel). Yang tidak ada hanyalah *route* dengan nav destination sendiri. Sesuai instruksi ("jangan rebuild"), tidak ada query, RPC, atau komponen baru yang dibuat — `/analytics` murni memanggil ulang `getAnalyticsData()` yang sama dan me-render ulang komponen yang sama persis dengan yang dipakai `/dashboard`.

4. **Pembagian konten Dashboard vs Analytics**: `/dashboard` (Phase 1–2, tidak disentuh) tetap berisi sapaan, kartu Workspace, Top Products, Recent Orders, dan Traffic placeholder — plus seluruh section Phase 8 seperti semula. `/analytics` (baru) hanya me-render section yang murni analitik: Metrics Grid (Revenue/Orders/Customers/AOV + Conversion Rate honest placeholder), Revenue chart + Revenue by Weekday, Orders chart + Order Breakdown, Customer Insights, Product Performance, Order Form Performance, Payment Performance, Digital Product Performance. Filter Date Range + toggle Bandingkan periode sebelumnya dipasang di kedua halaman (komponen `DateRangeFilter` yang sama, route-agnostic via `usePathname`). Tidak ada duplikasi angka: kedua halaman memanggil `getAnalyticsData`/`getDashboardData` masing-masing dengan query param URL sendiri, tidak berbagi state.

5. **File baru**:
   - `src/app/(app)/analytics/page.tsx` — halaman Analytics, auth via `getCurrentWorkspaceContext` (helper yang sudah ada, sama seperti dipakai `notifications`/`settings/notifications`), workspace-scoped, real data, tanpa data mock.
   - `src/app/(app)/analytics/loading.tsx` — skeleton, memakai ulang `DashboardSkeleton` yang sudah ada.
   - `src/app/(app)/analytics/error.tsx` — error boundary Next.js (`"use client"`, log ke console, tombol Coba Lagi), mengikuti pola persis `customers/error.tsx` dan `notifications/error.tsx`.
   - `docs/milestone1-analytics-report.md` — laporan ini.

6. **File yang diubah**:
   - `src/lib/nav.ts` — `Analytics.enabled` diubah dari `false` menjadi `true`; komentar header diperbarui untuk mencatat alasannya. Sembilan item lain (`Landing Pages`, `Courses`, `Affiliates`, `Storefront`, `Domains`, `Integrations`, `Settings`, `Billing`, `Admin`) **tidak disentuh**, tetap `enabled: false` sesuai instruksi eksplisit milestone ini.
   - `src/components/dashboard/error-state.tsx` — `DashboardErrorState` digeneralisasi menerima `title`/`description` opsional (default = teks lama, jadi pemanggilan `<DashboardErrorState />` di `/dashboard` tidak berubah perilakunya) supaya `/analytics` bisa memakai ulang komponen yang sama dengan teks "Data analitik gagal dimuat." alih-alih menduplikasi komponen kartu error.
   - Tidak ada file Phase 1–9 lain yang diubah. `/dashboard` (termasuk urutan section, style, logic Phase 8) sama persis seperti sebelum milestone ini.

7. **Route yang diverifikasi**: `/analytics` — dilindungi oleh `src/app/(app)/layout.tsx` (redirect ke `/login` jika belum autentikasi, berlaku untuk semua route di bawah route group `(app)`), workspace-scoped lewat `getCurrentWorkspaceContext()` (bukan RLS bypass — RPC di baliknya tetap `SECURITY INVOKER`, workspace_id murni parameter filter). `next build` menghasilkan 30 route total (naik dari 28 di akhir Phase 9), `/analytics` muncul sebagai route dinamis (`ƒ`), tidak ada route lama yang hilang atau berubah tipe.

8. **Database**: **tidak ada perubahan**. Tidak ada migrasi baru, tidak ada RPC baru, tidak ada perubahan RLS/policy. Milestone ini murni lapisan routing + UI di atas Phase 8 yang sudah ada, sesuai instruksi "create a NEW migration" hanya jika benar-benar diperlukan — di sini tidak diperlukan sama sekali.

9. **RLS/keamanan**: tidak berubah, karena tidak ada objek database baru. `get_advisors` tidak dijalankan ulang pada milestone ini karena tidak relevan (tidak ada perubahan skema) — baseline security/performance advisor tetap sama seperti akhir Phase 9.

10. **Hasil verifikasi teknis**:
    - `npx tsc --noEmit` — bersih, tidak ada error.
    - `npm run lint` — 0 error, 2 warning lama yang sudah ada sebelumnya di `src/lib/actions/checkout.ts` (`_prevState`/`_formData` tidak dipakai), tidak terkait milestone ini.
    - `npm run build` — sukses, 30 route ter-generate termasuk `/analytics`, tidak ada regresi pada 29 route lain (dashboard, products, orders, customers, order-forms, notifications, settings/notifications, checkout, download, webhook, auth, dsb.).

11. **Keterbatasan yang diketahui**: (a) `/analytics` dan `/dashboard` memanggil RPC yang sama secara independen (dua request server-side terpisah saat kedua halaman dibuka bergantian) — tidak ada caching lintas-halaman, konsisten dengan arsitektur Phase 8 yang sudah server-rendered per request, bukan regresi baru; (b) keterbatasan Phase 8 yang sudah didokumentasikan di `phase8-report.md` (tidak ada tracking konversi per-produk/per-order-form, breakdown metode pembayaran kosong sampai Duitku mengisi `payment_method`, belum ada filter Product/Order Form/Customer Type terpisah) tetap berlaku sama persis di `/analytics` karena memakai data layer yang identik; (c) belum dilakukan klik-manual end-to-end di browser sungguhan dalam sesi ini (di luar scope otomatis) — disarankan spot-check manual: buka `/analytics` di beberapa breakpoint (mobile/desktop), coba toggle Compare, ganti Top 10/25/50 pada Product Performance, dan cek workspace kosong untuk memastikan empty-state Phase 8 tetap tampil benar di halaman baru ini.

12. **Konfirmasi**: Analytics sekarang **AKTIF** di sidebar (`enabled: true`, badge "Segera" hilang, link `/analytics` berfungsi). Sembilan item sidebar lain (Landing Pages, Courses, Affiliates, Storefront, Domains, Integrations, Settings, Billing, Admin) **tetap "Segera"**, tidak diaktifkan atau dibangun di milestone ini.

**Milestone 1 selesai. Menunggu instruksi eksplisit untuk Milestone 2 (Settings). Tidak melanjutkan ke milestone lain atau Phase 10 secara otomatis.**
