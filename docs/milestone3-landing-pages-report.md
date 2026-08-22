# Milestone 3 — Landing Pages

Status: **Selesai**. Milestone 4 dan Phase 10 belum dimulai.

1. **Arsitektur yang diinspeksi**: `src/lib/nav.ts`; seluruh route `src/app/(app)/*` (khususnya `/order-forms`, `/order-forms/[id]`, `/products`, `/dashboard`); seluruh route publik `src/app/f/[slug]/*` (`page.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`); data layer `src/lib/order-forms/queries.ts`, `src/lib/actions/order-forms.ts`; komponen `src/components/order-forms/order-form-row-actions.tsx`, `src/components/ui/badge.tsx`, `src/components/dashboard/empty-state.tsx`, `src/components/ui/card.tsx`, `src/components/ui/button.tsx`; sepuluh migrasi lokal (`0001`–`0011`, minus satu yang tidak tersimpan lokal — lihat poin 2); skema live lewat `list_tables` (17 tabel) dan `list_migrations` (14 migrasi) di project Supabase "OrderFlow" (`dxogmjaogjnjxitprsij`); RLS policy tabel `order_forms` lewat query langsung ke `pg_policies`; `grep -i landing` menyeluruh di `src/` dan `supabase/` untuk memastikan tidak ada entitas "landing page" lain yang tersembunyi.

2. **Catatan migrasi**: file migrasi lokal Phase 4 (`order_forms`) tidak ada di `supabase/migrations/` (urutan file lokal loncat dari `0003` ke `0005`), tapi migrasi tersebut **ada dan sudah diterapkan di database live** — dikonfirmasi lewat `list_migrations`: `20260821121223_phase4_order_forms`. Ini bukan masalah baru dari milestone ini (tidak disentuh), murni dicatat sebagai temuan inspeksi; skema sesungguhnya diverifikasi langsung dari database live, bukan dari file lokal yang hilang itu.

3. **Temuan inti — tidak ada tabel `landing_pages`**: dikonfirmasi lewat `list_tables` (17 tabel di skema `public`) dan `grep` menyeluruh di seluruh `src/` dan `supabase/migrations/` — tidak ada tabel, kolom, RPC, atau referensi kode apa pun bernama "landing page" di luar label sidebar itu sendiri.

4. **Entitas mana yang benar-benar menjadi landing page**: `order_forms`. Tabel ini (workspace-scoped, RLS lengkap) sudah memiliki seluruh kolom sebuah landing page halaman-tunggal: `title`, `subtitle`, `description`, `primary_color`, `background_color`, `show_product_cover`, `show_product_description`, `show_price`, `show_secure_badge`, `button_text`, `success_title`, `success_message`, `redirect_after_submit`, plus `slug` yang menentukan URL publiknya. Halaman ini sudah dilayani secara publik dan real-time di `/f/[slug]` sejak Phase 4, dibatasi RLS `order_forms_select_public_active` (`status = 'active'`, role `anon`+`authenticated`).

5. **Apakah manajemennya sudah ada**: ya — `/order-forms` (sudah aktif sejak Phase 4) sudah punya CRUD lengkap: list, create (`/order-forms/new`), edit dengan live preview (`/order-forms/[id]`), duplikat, arsipkan/aktifkan, hapus (hard-delete jika belum pernah dipakai, arsip jika sudah). Yang **belum ada** hanyalah sebuah tampilan yang membingkai entitas ini sebagai "Landing Pages" — `/order-forms` membingkainya di sekitar *pembuatan form* (field builder, editor), bukan di sekitar *halaman publik/link* itu sendiri.

6. **Keputusan skop (mengikuti aturan "jangan invent tabel baru jika entitas sudah ada")**: diklasifikasikan sebagai **B — backend ada, UI manajemen dengan framing berbeda belum ada**. `/landing-pages` dibangun sebagai tampilan baru yang 100% memakai ulang `listOrderForms()` (fungsi yang sama persis dipakai `/order-forms`) — tidak ada query baru, tidak ada tabel baru, tidak ada action baru. Fokus tampilan digeser dari "form apa saja field-nya" ke "halaman publik apa saja yang aktif & bisa dibagikan": nama halaman, produk terkait, status, link publik `/f/[slug]` (klik untuk buka jika aktif, teks pasif jika belum aktif), tanggal dibuat, dan link "Kelola" yang mengarahkan ke editor `/order-forms/[id]` yang sudah ada.

7. **Kenapa tidak dibangun sebagai halaman CRUD terpisah**: agar tidak ada dua sistem CRUD/permission untuk entitas yang sama. Create, edit, duplikat, arsipkan, dan hapus tetap **hanya** ada di `/order-forms` — `/landing-pages` murni membaca data yang sama dan menaut balik ke aksi yang sudah ada, bukan menduplikasi tombol atau server action apa pun.

8. **File baru**:
   - `src/app/(app)/landing-pages/page.tsx` — halaman utama, workspace-scoped via `getCurrentWorkspaceContext`, memakai `listOrderForms()`, `OrderFormStatusBadge`, `EmptyState`, `Card` yang sudah ada.
   - `src/app/(app)/landing-pages/loading.tsx` — skeleton, pola sama seperti `order-forms`/`products`/`settings`.
   - `src/app/(app)/landing-pages/error.tsx` — error boundary Next.js, pola identik `customers/error.tsx`/`settings/error.tsx`.
   - `docs/milestone3-landing-pages-report.md` — laporan ini.

9. **File yang diubah**: hanya `src/lib/nav.ts` — `Landing Pages.enabled` diubah dari `false` menjadi `true`, komentar header diperbarui untuk mencatat alasan arsitektur. Tujuh item lain (`Courses`, `Affiliates`, `Storefront`, `Domains`, `Integrations`, `Billing`, `Admin`) **tidak disentuh**, tetap `enabled: false`. Tidak ada satu pun file `/order-forms`, `/f/[slug]`, `/products`, `/checkout`, `/download`, atau webhook yang diubah.

10. **Database**: **tidak ada perubahan**. No database changes were required for Milestone 3. Seluruh kolom dan RLS yang dipakai (`order_forms_select_member`, `order_forms_select_public_active`, `order_forms_insert_editor`, `order_forms_update_editor`, `order_forms_delete_admin`) sudah ada sejak migrasi Phase 4 dan diverifikasi langsung dari database live.

11. **RLS/keamanan**: tidak ada objek database baru. `/landing-pages` memanggil `listOrderForms(supabase, ctx.workspaceId)` — query yang sama persis dengan `/order-forms`, dengan `workspaceId` selalu berasal dari `getCurrentWorkspaceContext()` sisi server (RLS `order_forms_select_member` via `is_workspace_member()`), tidak pernah dari input client. Tidak ada mutasi apa pun di halaman ini sehingga tidak ada permukaan permission baru; role-gating (`EDITOR_ROLES = ["owner","admin","editor"]`) hanya mengatur tampil/tidaknya tombol "Buat Landing Page" dan link "Kelola" — RLS tetap satu-satunya boundary sesungguhnya untuk mutasi, yang semuanya tetap terjadi di `/order-forms`.

12. **Routes dibuat**: `/landing-pages` saja. Tidak dibuat `/landing-pages/[id]` — tidak dibutuhkan karena detail/edit sepenuhnya memakai ulang `/order-forms/[id]` yang sudah ada, sesuai instruksi "jangan buat route hanya karena lazim di SaaS lain."

13. **Navigasi**: hanya `Landing Pages.enabled: false → true`. `Courses`, `Affiliates`, `Storefront`, `Domains`, `Integrations`, `Billing`, `Admin` tetap `enabled: false`, label/href/urutan tidak diubah.

14. **Kompatibilitas `/f/[slug]`**: tidak disentuh sama sekali — tidak ada perubahan pada `src/app/f/[slug]/*`, tidak ada perubahan skema slug, tidak ada migrasi URL, tidak ada sistem slug kedua. `/landing-pages` hanya menaut ke URL publik yang sudah ada (`/f/${f.slug}`) memakai `<a target="_blank">`, sama seperti pola yang sudah dipakai di `OrderFormRowActions` — tautan hanya aktif (klik) ketika `status === "active"`, konsisten dengan RLS `order_forms_select_public_active` (jika ditautkan saat draft/archived, publik akan mendapat halaman kosong karena RLS memang menutupnya).

15. **Hasil tsc**: `npx tsc --noEmit` — bersih, tidak ada error.

16. **Hasil lint**: `npm run lint` — 0 error, 2 warning lama yang sudah ada sebelum milestone ini di `src/lib/actions/checkout.ts` (`_prevState`/`_formData` tidak dipakai), tidak terkait Landing Pages.

17. **Hasil build**: `npm run build` — sukses, 33 route ter-generate (naik dari 32 di akhir Milestone 2), `/landing-pages` muncul sebagai route dinamis (`ƒ`). Seluruh route sebelumnya (dashboard, analytics, products, orders, customers, order-forms + `/order-forms/[id]` + `/order-forms/new`, notifications, settings + `/settings/notifications`, checkout, download, `/f/[slug]`, webhook, auth) tetap ada, tidak ada yang hilang atau berubah tipe render.

18. **Regresi**: tidak ditemukan. Tidak ada file di Phase 1–9, Milestone 1, atau Milestone 2 yang diubah — hanya `nav.ts` (satu baris + komentar) dan tiga file baru murni-baca di bawah `/landing-pages`.

19. **Keterbatasan yang diketahui**: (a) belum ada pengujian klik-manual end-to-end di browser sungguhan dalam sesi ini — disarankan spot-check: buka `/landing-pages` sebagai member non-editor (tombol "Buat"/"Kelola" harus hilang), klik link publik pada halaman berstatus aktif vs draft, dan cek tampilan mobile (scroll horizontal tabel); (b) halaman ini murni tampilan baca + tautan — tidak ada pencarian/filter status, konsisten dengan `/products` dan `/order-forms` yang juga belum punya search, jadi tidak menambahkan pola baru yang tidak ada preseden di codebase ini; (c) "Landing Pages" dan "Order Forms" secara sengaja tetap merujuk ke tabel dan baris data yang identik (satu entitas, dua lensa) — ini keputusan arsitektur eksplisit untuk menghindari tabel/CRUD ganda, bukan keterbatasan yang perlu "diperbaiki" nanti kecuali produk memang ingin memisahkan kedua konsep ini secara nyata (butuh migrasi baru, di luar cakupan milestone ini).

20. **Konfirmasi Phase 10**: tidak dimulai. Tidak ada perubahan pada Phase 5 (Duitku), Phase 6 (fulfillment/download), Phase 7 (customers), Phase 8 (analytics), Phase 9 (WhatsApp), atau Milestone 1/2.

21. **Konfirmasi Milestone 4**: tidak dimulai. `Courses`, `Affiliates`, `Storefront`, `Domains`, `Integrations`, `Billing`, `Admin` tetap `enabled: false`.

**Milestone 3 selesai. Menunggu instruksi eksplisit untuk Milestone 4. Tidak melanjutkan ke milestone lain atau Phase 10 secara otomatis.**
