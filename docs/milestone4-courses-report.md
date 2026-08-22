# Milestone 4 — Courses

Status: **Selesai**. Milestone 5 dan Phase 10 belum dimulai.

1. **Arsitektur yang diinspeksi**: `src/lib/nav.ts`; seluruh route `src/app/(app)/*` (khususnya `/products`, `/products/[id]`, `/products/[id]/edit`, `/orders`, `/orders/[id]`, `/customers`, `/customers/[id]`, `/dashboard`); route publik `src/app/download/[reference]/*`; `src/lib/products/queries.ts`; `src/lib/storage/products.ts` (`getDigitalFileSignedUrl`); `src/lib/download/queries.ts`; `src/components/products/*` (`product-form.tsx`, `product-actions.tsx`); `src/components/ui/badge.tsx`, `card.tsx`, `button.tsx`; `src/components/dashboard/empty-state.tsx`; sepuluh+ migrasi lokal (`0001`–`0011`); skema live lewat `list_tables` (17 tabel, dipakai ulang dari sesi Milestone 3) di project Supabase "OrderFlow"; `grep -i "course|lesson|module|chapter"` menyeluruh di `src/` dan `supabase/`; `docs/phase6-report.md` (fulfillment & download) dibaca penuh; `src/lib/supabase/middleware.ts` diperiksa untuk memastikan referensi string `"/courses"` di sana hanyalah daftar prefix route yang dilindungi auth, bukan fitur tersembunyi.

2. **Tidak ada arsitektur course yang sudah ada**: dikonfirmasi lewat `list_tables` (17 tabel) dan `grep` menyeluruh — tidak ada tabel/kolom/RPC bernama `courses`, `lessons`, `modules`, atau `chapters`. Satu-satunya jejak historis konsep "course" adalah kolom `products.type` di migrasi Phase 2 (`0002_phase2_commerce_dashboard.sql`), yang awalnya punya check constraint `in ('ebook','course','template','pdf','video','membership','other')` — sekadar placeholder kategori. Migrasi Phase 3 (`0003_phase3_digital_products.sql`) secara eksplisit **menghapus** constraint itu dan menggantinya dengan `type in ('digital', 'physical')`, dengan komentar migrasi sendiri menyatakan kategori lama (termasuk 'course') "zero real rows and no UI ever built against it." Jadi riwayat kode sendiri sudah pernah mempertimbangkan konsep course lalu sengaja meninggalkannya.

3. **Arsitektur digital-product yang sudah ada**: `products` (kolom `type='digital'/'physical'`, `status`, `price`, `description`, `cover_image_url`) + `product_files` (file deliverable, mendukung banyak file per produk meski Phase 3 baru pernah memakai satu "primary" file) + `order_fulfillments` (status `pending/available/delivered/failed`, entitlement pelanggan per item order, dari Phase 6) + `download_events` (audit log unduhan, dari Phase 6). Keempatnya sudah lengkap RLS dan workspace-scoped.

4. **Arsitektur manajemen produk/konten/akses yang sudah ada**: `/products` (list), `/products/new` (create), `/products/[id]` (detail — menampilkan file digital dengan tombol unduh via `getDigitalFileSignedUrl`, plus aksi kelola), `/products/[id]/edit` (edit), arsip/hapus lewat `product-actions.tsx`. Akses pelanggan sudah dilayani lewat `/download/[reference]?token=` (Phase 6), dengan endpoint aman `POST /api/download/[reference]` yang memvalidasi token → order → status bayar → item → file aktif sebelum membuat signed URL sementara.

5. **Klasifikasi**: **B — digital products architecture sudah ada, manajemen bertema "Courses" belum ada**. Sesuai instruksi eksplisit untuk kasus B, `/courses` dibangun sebagai management view minimal di atas data digital product yang sudah ada — tidak ada tabel/kolom/RPC baru, tidak ada query baru (memakai ulang `listProducts()` yang sama persis dengan `/products`), tidak ada action baru.

6. **Apa yang dipakai ulang**: `listProducts()` (`src/lib/products/queries.ts`, difilter `type === "digital"` di memori — nol query baru), `Card`, `EmptyState`, `ProductStatusBadge`, `formatIDR`, pola tabel/thumbnail identik `/products`, pola loading skeleton & error boundary identik `/landing-pages`/`/settings`.

7. **Apa yang dibangun**: satu halaman baca (`/courses`) yang menampilkan produk digital saja (bukan seluruh produk): nama+thumbnail+slug, harga, status, tanggal dibuat, dan link "Kelola" yang mengarah ke `/products/[id]` yang sudah ada. Tombol "Tambah Produk Digital" mengarah ke `/products/new` yang sudah ada. Tidak ada CRUD baru, tidak ada halaman detail baru.

8. **Kenapa tidak ada hierarki course/lesson/module**: skema tidak punya struktur itu sama sekali (`product_files` flat, tanpa kolom urutan), dan brief secara eksplisit melarang menciptakan hierarki Course→Module→Lesson, drag-and-drop, quiz, sertifikat, progress tracking, atau course player hanya karena lazim di produk LMS lain. Tidak satupun dibangun.

9. **Kenapa tidak ada `/courses/[id]`**: `/products/[id]` sudah menyediakan pengalaman manajemen yang benar (info produk, file digital + unduh, status, aksi kelola) untuk entitas yang sama persis. Membuat `/courses/[id]` hanya akan menduplikasi UI dan permukaan permission tanpa nilai baru.

10. **Kejujuran terminologi (Phase D brief)**: judul halaman tetap "Courses" (mengikuti label nav yang sudah ditentukan spesifikasi produk), tapi subjudul secara eksplisit menjelaskan realitas backend: "Produk digital yang bisa kamu jual sebagai konten yang diunduh pelanggan. Dibuat dan dikelola lewat Produk." Tidak ada istilah "Lessons", "Modules", "Progress", atau "Completion" dipakai di mana pun pada halaman ini.

11. **File baru**:
    - `src/app/(app)/courses/page.tsx` — halaman utama, workspace-scoped via `getCurrentWorkspaceContext`, memakai `listProducts()` yang difilter `type === "digital"`.
    - `src/app/(app)/courses/loading.tsx` — skeleton, pola sama seperti `products`/`landing-pages`/`settings`.
    - `src/app/(app)/courses/error.tsx` — error boundary Next.js, pola identik `customers/error.tsx`/`landing-pages/error.tsx`.
    - `docs/milestone4-courses-report.md` — laporan ini.

12. **File yang diubah**: hanya `src/lib/nav.ts` — `Courses.enabled` diubah dari `false` menjadi `true`, komentar header diperluas untuk mendokumentasikan alasan reuse. Enam item lain (`Affiliates`, `Storefront`, `Domains`, `Integrations`, `Billing`, `Admin`) **tidak disentuh**, tetap `enabled: false`. Tidak ada satu pun file `/products`, `/orders`, `/customers`, `/download`, `/f/[slug]`, `/checkout`, atau webhook yang diubah.

13. **Database**: **tidak ada perubahan**. No database changes were required for Milestone 4. Seluruh kolom dan RLS yang dipakai sudah ada sejak Phase 3 (`products`, `product_files`) dan Phase 6 (`order_fulfillments`, `download_events`).

14. **RLS/keamanan**: tidak ada objek database baru, tidak ada permukaan permission baru. `/courses` memanggil `listProducts(supabase, ctx.workspaceId)` — query yang sama persis dengan `/products`, `workspaceId` selalu berasal dari `getCurrentWorkspaceContext()` sisi server, tidak pernah dari input client. Tidak ada mutasi apa pun di halaman ini; role-gating (`EDITOR_ROLES = ["owner","admin","editor"]`) hanya mengatur tampil/tidaknya tombol "Tambah Produk Digital" dan link "Kelola" — RLS tetap satu-satunya boundary sesungguhnya untuk mutasi, yang semuanya tetap terjadi di `/products`.

15. **Routes dibuat**: `/courses` saja. Tidak dibuat `/courses/[id]` — tidak dibutuhkan karena detail/edit/file/unduh sepenuhnya memakai ulang `/products/[id]` yang sudah ada.

16. **Navigasi**: hanya `Courses.enabled: false → true`. `Affiliates`, `Storefront`, `Domains`, `Integrations`, `Billing`, `Admin` tetap `enabled: false`, label/href/urutan tidak diubah.

17. **Kompatibilitas URL publik**: tidak ada URL publik baru dibuat untuk Courses. `/f/[slug]` (order form) dan `/download/[reference]` (akses pelanggan digital) tidak disentuh sama sekali — tidak ada perubahan skema, tidak ada endpoint baru, tidak ada sistem akses kedua.

18. **Kompatibilitas produk/fulfillment/download**: tidak ada file di `src/lib/products/*`, `src/lib/download/*`, `src/lib/storage/products.ts`, `src/app/(app)/products/*`, `src/app/download/*`, atau `src/app/api/download/*` yang diubah. `/courses` murni membaca (`listProducts`) dan menaut balik ke halaman yang sudah ada, sama sekali tidak memanggil RPC unduh atau membuat signed URL apa pun.

19. **Hasil tsc**: `npx tsc --noEmit` — bersih, tidak ada error.

20. **Hasil lint**: `npm run lint` — 0 error, 2 warning lama yang sudah ada sebelum milestone ini di `src/lib/actions/checkout.ts` (`_prevState`/`_formData` tidak dipakai), tidak terkait Courses.

21. **Hasil build**: `npm run build` — sukses, 34 route ter-generate (naik dari 33 di akhir Milestone 3), `/courses` muncul sebagai route dinamis (`ƒ`). Seluruh route sebelumnya (dashboard, analytics, products + `/products/[id]` + `/products/[id]/edit` + `/products/new`, orders + `/orders/[id]`, customers + `/customers/[id]` + `/customers/export`, order-forms + `/order-forms/[id]` + `/order-forms/new`, landing-pages, notifications + `/notifications/[id]`, settings + `/settings/notifications`, checkout, download, `/f/[slug]`, webhook payment & WhatsApp, auth) tetap ada, tidak ada yang hilang atau berubah tipe render.

22. **Regresi**: tidak ditemukan. Tidak ada file di Phase 1–9, Milestone 1–3 yang diubah — hanya `nav.ts` (satu baris + komentar) dan tiga file baru murni-baca di bawah `/courses`.

23. **Keterbatasan yang diketahui**:
    - (a) "Courses" di sini secara harfiah berarti **semua produk bertipe digital**, bukan sub-kategori pedagogis "kursus" yang terpisah dari ebook/template/dsb — karena Phase 3 menghapus kolom kategori lama dan tidak ada penggantinya. Jika ke depannya produk memang ingin membedakan "kursus" dari jenis produk digital lain secara nyata, itu butuh keputusan skema baru (kolom kategori atau tabel terpisah), di luar cakupan milestone ini.
    - (b) Tidak ada konsep lesson/module/chapter, urutan konten, progress tracking, sertifikat, quiz, atau course player — sesuai instruksi, tidak satupun dibangun karena skema tidak mendukungnya.
    - (c) Belum ada pengujian klik-manual end-to-end di browser sungguhan dalam sesi ini — disarankan spot-check: buka `/courses` sebagai member non-editor (tombol "Tambah"/"Kelola" harus hilang), verifikasi hanya produk digital yang muncul (produk fisik tidak boleh muncul), dan cek tampilan mobile (scroll horizontal tabel).
    - (d) Halaman ini murni tampilan baca + tautan — tidak ada pencarian/filter tambahan, konsisten dengan `/products` dan `/landing-pages` yang juga belum punya search.
    - (e) "Courses" dan "Products" secara sengaja tetap merujuk ke tabel dan baris data yang identik (satu entitas, dua lensa, mirip pola Landing Pages/Order Forms di Milestone 3) — keputusan arsitektur eksplisit, bukan keterbatasan yang perlu "diperbaiki" nanti kecuali produk memang ingin memisahkan kedua konsep secara nyata.

**Milestone 4 selesai. Menunggu instruksi eksplisit untuk Milestone 5. Tidak melanjutkan ke milestone lain atau Phase 10 secara otomatis.**
