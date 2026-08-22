# Milestone 5 — Affiliates

Status: **Selesai (BLOCKED — sengaja tidak diaktifkan)**. Milestone 6 dan Phase 10 belum dimulai.

1. **Arsitektur yang diinspeksi**: `src/lib/nav.ts`; seluruh route `src/app/(app)/*`; seluruh `supabase/migrations/*` (14 migrasi lokal, `0001`–`0011` + tiga file fix Phase 1/5); skema live lewat `list_tables` (21 tabel di schema `public`, project Supabase "OrderFlow" `dxogmjaogjnjxitprsij`) dan `list_migrations` (14 migrasi, cocok dengan lokal — tidak ada gap kali ini); `grep -i "affiliate|referral|commission|payout|partner|ambassador|tracking|coupon|attribution"` menyeluruh di `src/` dan `supabase/`; `src/lib/supabase/middleware.ts` (untuk memastikan string `"/affiliates"` di sana hanyalah daftar prefix route terproteksi, bukan fitur tersembunyi); `src/components/dashboard/traffic-card.tsx` (placeholder card yang secara eksplisit menyebut "Phase 9 (Tracking: Meta Pixel, GA, GTM, UTM attribution)" sebagai fase yang **belum pernah dibangun** — Phase 9 yang sesungguhnya terealisasi adalah WhatsApp Notifications, bukan tracking/attribution).

2. **Tabel/skema yang ditemukan**: 21 tabel live — `profiles`, `workspaces`, `workspace_members`, `workspace_settings`, `products`, `customers`, `orders`, `order_items`, `product_files`, `order_forms`, `order_form_fields`, `order_form_submissions`, `payments`, `payment_events`, `_payment_internal_secrets`, `order_fulfillments`, `download_events`, `customer_notes`, `notification_settings`, `notification_events`, `notification_messages`. **Tidak ada satu pun** tabel, kolom, RPC, atau function bernama/berkaitan dengan affiliate, referral, commission, payout, partner, ambassador, referral tracking, coupon, atau attribution.

3. **Hasil grep**: 12 file di `src/` cocok dengan pola pencarian, tapi semuanya false positive setelah diperiksa isinya — hanya label nav ("Affiliates"), string route-matcher di middleware, dan kelas CSS Tailwind `tracking-wide`/`tracking-tight` (properti `letter-spacing`, tidak ada hubungannya dengan referral tracking). Satu file di `supabase/` cocok (`0010_phase8_analytics.sql`), juga false positive — dua baris komentar yang menjelaskan bahwa view-tracking untuk order form **tidak** diimplementasikan ("tidak difabrikasi").

4. **Klasifikasi: C — tidak ada backend affiliate sama sekali.** Berbeda dari Milestone 3 (Landing Pages) dan Milestone 4 (Courses), di mana entitas yang sudah ada (`order_forms`, `products`) secara jujur BISA direframe menjadi tampilan baru tanpa kehilangan makna, program affiliate secara fundamental membutuhkan konsep yang sama sekali tidak ada padanannya di skema manapun: identitas pihak ketiga yang mereferensikan (affiliate/partner), kode/link referral unik yang bisa dilacak, aturan komisi (persentase/nominal per penjualan), dan status pencairan (payout). Tidak ada satu pun tabel existing (`customers`, `orders`, `order_forms`, dll.) yang bisa direframe secara jujur menjadi ini tanpa menciptakan konsep baru yang tidak pernah ada.

5. **Keputusan (sesuai instruksi eksplisit untuk kasus C)**: **sidebar tetap "Segera" — `Affiliates.enabled` TIDAK diubah, tetap `false`. Tidak dibuat halaman placeholder.** Alasan memilih opsi ini dibanding "halaman placeholder informatif": komentar header `nav.ts` sendiri (ditulis sejak awal roadmap ini) secara eksplisit menyatakan filosofi "so we never ship a dead link or a fake page" untuk item yang dinonaktifkan. Membuat route `/affiliates` yang isinya hanya "fitur belum tersedia" akan menambah satu halaman kosong tanpa nilai fungsional apa pun bagi pengguna, dan berisiko membuat item sidebar terlihat "aktif" padahal kontennya kosong — bertentangan dengan disiplin yang sudah konsisten dipakai di seluruh roadmap ini (Courses/Affiliates/Storefront/Domains/Integrations/Billing/Admin semuanya sengaja dibiarkan disabled sampai ada backend nyata).

6. **Apa yang TIDAK dibuat (sesuai larangan eksplisit)**: tabel `affiliates`/`referrals`/`commissions`/`payouts`, engine komisi, sistem payout, referral tracking, dashboard affiliate, unique affiliate link/kode. Tidak ada satu pun dari ini dibangun.

7. **File baru**: hanya `docs/milestone5-affiliates-report.md` (laporan ini). Tidak ada route, komponen, query, atau action baru.

8. **File yang diubah**: **tidak ada**. `src/lib/nav.ts` tidak disentuh — `Affiliates.enabled` tetap `false` seperti sebelumnya. Tidak ada file lain yang diubah.

9. **Database**: **tidak ada perubahan**. No database changes were made or required for Milestone 5 — sesuai default "NO MIGRATION" karena tidak ada kebutuhan skema minimal yang bisa dijustifikasi tanpa terlebih dahulu mendesain seluruh model affiliate (di luar cakupan milestone ini).

10. **RLS/keamanan**: tidak relevan — tidak ada objek database, route, atau permukaan permission baru yang dibuat. Tidak ada workspace_id dari client yang dipercaya karena tidak ada kode baru yang ditulis sama sekali.

11. **Route verification**: `/affiliates` **tidak dibuat**. Tidak ada `page.tsx`/`loading.tsx`/`error.tsx` baru. `npm run build` mengonfirmasi 34 route yang sama persis dengan akhir Milestone 4 — tidak ada route baru, tidak ada route hilang.

12. **Navigasi**: `src/lib/nav.ts` tidak diubah sama sekali pada milestone ini. `Affiliates` tetap `{ label: "Affiliates", href: "/affiliates", enabled: false }`.

13. **Hasil tsc**: `npx tsc --noEmit` — bersih, tidak ada error (dijalankan untuk konfirmasi tidak ada regresi meski tidak ada file kode yang diubah).

14. **Hasil lint**: `npm run lint` — 0 error, 2 warning lama yang sudah ada sejak sebelum milestone ini di `src/lib/actions/checkout.ts`, tidak terkait Affiliates.

15. **Hasil build**: `npm run build` — sukses, 34 route ter-generate, identik dengan akhir Milestone 4 (tidak ada penambahan/pengurangan route, karena memang tidak ada kode yang diubah).

16. **Regresi**: tidak ditemukan, dan tidak mungkin terjadi — tidak ada satu pun file Phase 1–9 atau Milestone 1–4 yang disentuh pada milestone ini.

17. **Keterbatasan yang diketahui / rekomendasi ke depan**: jika produk memang ingin mengaktifkan Affiliates secara nyata di fase mendatang, dibutuhkan desain skema baru minimal berupa: (a) identitas affiliate/partner (bisa berupa tabel baru atau extend `customers`/`profiles` — perlu keputusan produk eksplisit), (b) kode/slug referral unik dan mekanisme pelacakan klik/konversi yang terhubung ke `orders`, (c) aturan komisi (persentase atau nominal, mungkin per-produk atau per-affiliate), (d) status dan riwayat payout. Ini semua di luar cakupan Milestone 5 dan sengaja tidak didesain di sini karena brief eksplisit melarang invent skema baru tanpa keputusan produk yang jelas.

**Milestone 5 selesai (dengan keputusan sadar untuk tidak mengaktifkan Affiliates). Menunggu instruksi eksplisit untuk Milestone 6. Tidak melanjutkan ke Storefront atau Phase 10 secara otomatis.**
