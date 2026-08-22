# Laporan Milestone 2 — Sidebar Activation: Settings

Status: **Selesai**. Milestone 3 dan Phase 10 belum dimulai.

1. **Yang diinspeksi**: `src/lib/nav.ts`, `src/app/(app)/settings/notifications/page.tsx` (referensi pola Phase 9), seluruh migrasi `supabase/migrations/0001_phase1_auth_workspace.sql` (skema `profiles`, `workspaces`, `workspace_members`, `workspace_settings`, helper `is_workspace_member`/`has_workspace_role`, RPC `create_workspace_for_current_user`), `src/lib/workspace.ts` (`getCurrentWorkspaceContext`), `src/lib/actions/auth.ts`, `src/components/customers/customer-profile-form.tsx` (pola form acuan), `src/components/ui/input.tsx`, `label.tsx`, `alert.tsx`, `button.tsx`, serta pencarian menyeluruh (`grep`) untuk memastikan belum ada `from("workspaces").update`/`from("profiles").update`/`workspace_settings` yang dipakai di manapun sebelumnya.

2. **Kenapa Settings masih "Segera"**: bukan karena tidak ada UI framework — melainkan karena belum pernah ada halaman `/settings` sama sekali dan belum pernah ada server action untuk mengubah `workspaces.name` atau `profiles.full_name`, meskipun kedua tabel dan RLS policy-nya (`workspaces_update_admin`, `profiles_update_own`) sudah ada sejak migrasi 0001 (Phase 1) dan tidak pernah dipakai.

3. **Klasifikasi A/B/C**:
   - **A (siap, tinggal reuse/link)**: Notifikasi — `/settings/notifications` (Phase 9) sudah lengkap (toggle, test-send). Halaman ini hanya ditautkan lewat tombol "Kelola Notifikasi", tidak diduplikasi atau dibangun ulang sedikit pun.
   - **B (backend ada tapi belum ada action/UI, dibangun minimal di milestone ini)**: Nama Workspace (`workspaces.name`, RLS `workspaces_update_admin` — owner/admin only) dan Nama Lengkap Akun (`profiles.full_name`, RLS `profiles_update_own` — pemilik baris saja).
   - **C (backend belum siap, sengaja TIDAK dibangun)**: `workspace_settings` (selling_type/main_goal/onboarding_*) — skema dan RLS sudah ada di migrasi 0001 tapi tidak pernah dipakai di manapun di `src/`, di luar cakupan minimal milestone ini sehingga tidak disentuh; upload avatar (tidak ada storage bucket/UI upload); ubah email login (perlu alur `auth.updateUser` + rekonfirmasi, belum ada); manajemen anggota/undangan role (tidak ada alur invite yang sudah ada); Billing, Integrations, Domains, Admin — tetap "Segera" sesuai instruksi eksplisit.

4. **Apa yang sebenarnya dibangun**: satu halaman `/settings` dengan tiga section — Workspace (nama workspace, read-only untuk non-admin/owner, editable untuk admin/owner, plus slug & tanggal dibuat), Notifikasi (link-out saja ke `/settings/notifications`), Akun (nama lengkap editable, email read-only dengan catatan belum bisa diubah dari halaman ini).

5. **File baru**:
   - `src/app/(app)/settings/page.tsx` — halaman utama, auth via `getCurrentWorkspaceContext` (helper yang sudah ada), fetch `workspace` dan `profile` paralel, role-aware (`ADMIN_ROLES = ["owner","admin"]` untuk kontrol edit nama workspace).
   - `src/app/(app)/settings/loading.tsx` — skeleton, mengikuti pola `Card` skeleton yang sudah dipakai di `customers/loading.tsx`.
   - `src/app/(app)/settings/error.tsx` — error boundary Next.js (`"use client"`, log ke console, tombol Coba Lagi), pola identik `customers/error.tsx`.
   - `src/lib/actions/settings.ts` — dua server action: `updateWorkspaceNameAction` (cek role admin/owner sebagai pesan error yang lebih ramah, RLS `workspaces_update_admin` tetap jadi boundary sesungguhnya lewat client request-scoped, bukan service role) dan `updateProfileNameAction` (cek `auth.getUser()`, update baris milik sendiri, RLS `profiles_update_own` jadi boundary).
   - `src/components/settings/workspace-name-form.tsx` — client form, `useActionState`, menampilkan tampilan read-only bila `canEdit=false`.
   - `src/components/settings/account-name-form.tsx` — client form, `useActionState`, email selalu read-only.
   - `docs/milestone2-settings-report.md` — laporan ini.

6. **File yang diubah**:
   - `src/lib/nav.ts` — `Settings.enabled` diubah dari `false` menjadi `true`; komentar header diperbarui. Delapan item lain (`Landing Pages`, `Courses`, `Affiliates`, `Storefront`, `Domains`, `Integrations`, `Billing`, `Admin`) **tidak disentuh**, tetap `enabled: false`.
   - Tidak ada file Phase 1–9 atau Milestone 1 lain yang diubah. `/settings/notifications` sama persis seperti sebelumnya (hanya ditautkan, tidak disentuh).

7. **Bug yang ditemukan & diperbaiki sebelum verifikasi**: draf awal halaman sempat memakai `<Button asChild><Link>...</Link></Button>` untuk tombol "Kelola Notifikasi". Setelah diperiksa, `Button` (`src/components/ui/button.tsx`) adalah wrapper `<button>` native tanpa dukungan `asChild`/Slot — pola itu akan gagal typecheck atau menghasilkan `<a>` di dalam `<button>` (HTML tidak valid). Diperbaiki dengan mengganti ke `<Link>` yang di-styling langsung memakai kelas yang sama dengan varian `secondary`/`sm` milik `Button`, tanpa membuat komponen baru.

8. **Route yang diverifikasi**: `/settings` — dilindungi `src/app/(app)/layout.tsx` (redirect ke `/login` bila belum autentikasi), workspace-scoped lewat `getCurrentWorkspaceContext()`. `next build` sukses, menghasilkan 32 route total, `/settings` muncul sebagai route dinamis (`ƒ`). Seluruh route Phase 1–9 dan Milestone 1 (dashboard, analytics, products, orders, customers, order-forms, notifications, settings/notifications, checkout, download, webhook, auth, dsb.) tetap ada, tidak ada yang hilang atau berubah tipe.

9. **Database**: **tidak ada perubahan**. No database changes were required for Milestone 2. Kedua field (`workspaces.name`, `profiles.full_name`) dan kedua RLS policy (`workspaces_update_admin`, `profiles_update_own`) sudah ada sejak migrasi 0001; milestone ini murni menambahkan server action + form yang memanggilnya lewat client Supabase request-scoped (bukan service role).

10. **RLS/keamanan**: tidak ada objek database baru sehingga tidak ada RLS baru. Boundary keamanan sesungguhnya tetap RLS Postgres (`workspaces_update_admin` untuk update nama workspace, `profiles_update_own` untuk update nama akun) — pengecekan role di server action (`ADMIN_ROLES.includes(ctx.role)`) hanyalah pesan error yang lebih ramah, bukan satu-satunya lapisan proteksi. Tidak ada `workspace_id` dari client yang dipercaya sebagai otoritas; `ctx.workspaceId` selalu berasal dari `getCurrentWorkspaceContext()` sisi server. Tidak ada sistem izin kedua yang dibuat.

11. **Secrets**: tidak ada secret baru yang diekspos. Halaman `/settings` tidak menyentuh env WhatsApp/Duitku/service role sama sekali; email hanya ditampilkan read-only dari sesi user yang sedang login, tidak dari sumber lain.

12. **`workspace_settings`**: dikonfirmasi ulang sebagai skema mati (ada tabel + RLS sejak migrasi 0001, tidak pernah dipakai di `src/` manapun selain type generated). Sengaja tidak disentuh — di luar cakupan minimal (A/B) milestone ini, akan didokumentasikan untuk pertimbangan milestone berikutnya bila memang diperlukan.

13. **Hasil verifikasi teknis**:
    - `npx tsc --noEmit` — bersih, tidak ada error.
    - `npm run lint` — 0 error, 2 warning lama yang sudah ada sebelumnya di `src/lib/actions/checkout.ts` (`_prevState`/`_formData` tidak dipakai), tidak terkait milestone ini.
    - `npm run build` — sukses, 32 route ter-generate termasuk `/settings`, tidak ada regresi pada route lain.

14. **Regresi**: tidak ditemukan. `/dashboard`, `/analytics`, `/products`, `/orders`, `/customers`, `/order-forms`, `/notifications`, `/settings/notifications`, alur checkout/download/webhook — semuanya tetap ada di daftar route hasil build dan tidak ada file di luar daftar §5/§6 yang diubah.

15. **Konsistensi pola**: form memakai `useActionState` + `<form action={formAction}>` (pola yang sama seperti `customer-profile-form.tsx`), `ActionState = { error?; success? }` per-file (bukan tipe tersentralisasi, konsisten dengan `settings.ts` sebelumnya), `Alert` untuk pesan error/success, `revalidatePath` mencakup `/settings`, `/dashboard`, dan layout root.

16. **Keterbatasan yang diketahui**: (a) email login belum bisa diubah lewat halaman ini — perlu alur konfirmasi email terpisah yang belum ada; (b) tidak ada UI upload avatar meski kolom `avatar_url` sudah ada di `profiles` — tidak ada storage bucket yang disiapkan untuk ini; (c) tidak ada manajemen anggota/undangan role dari halaman Settings — ini fitur tersendiri di luar cakupan minimal milestone; (d) belum dilakukan klik-manual end-to-end di browser sungguhan dalam sesi ini — disarankan spot-check manual: ubah nama workspace sebagai admin vs non-admin (harus read-only), ubah nama akun, cek responsif di mobile, dan pastikan link "Kelola Notifikasi" mengarah ke halaman Phase 9 yang benar.

17. **Cakupan yang sengaja tidak diperluas**: tidak ada migrasi baru dibuat (sesuai instruksi default "no migration"), tidak ada tabel/RLS baru, tidak ada perubahan pada `docs/phase*-report.md` atau `docs/milestone1-analytics-report.md`, tidak ada perubahan pada sembilan-menjadi-delapan item sidebar lain yang masih "Segera".

18. **Kesesuaian dengan brief**: seluruh section yang dibangun (Workspace name, Notifications link-out, Account name) sepenuhnya berbasis skema dan RLS yang sudah terverifikasi ada sebelumnya — tidak ada data mock, tidak ada field spekulatif, tidak ada UI yang terlihat berfungsi tapi sebenarnya tidak tersambung ke backend nyata.

19. **Konfirmasi**: Settings sekarang **AKTIF** di sidebar (`enabled: true`, badge "Segera" hilang, link `/settings` berfungsi, role-aware). Delapan item sidebar lain (Landing Pages, Courses, Affiliates, Storefront, Domains, Integrations, Billing, Admin) **tetap "Segera"**, tidak diaktifkan atau dibangun di milestone ini.

20. **No database changes were required for Milestone 2.**

**Milestone 2 selesai. Menunggu instruksi eksplisit untuk Milestone 3. Tidak melanjutkan ke milestone lain atau Phase 10 secara otomatis.**
