# Laporan Phase 8 — Analytics + Advanced Dashboard

Status: **Selesai**. Phase 9 belum dimulai.

1. **Cakupan**: dashboard diupgrade dari ringkasan dasar (Phase 2) menjadi dashboard analitik commerce lengkap — Revenue, Orders, Customers, AOV, performa produk, performa customer, tren order, performa pembayaran, performa order form, dan performa produk digital — seluruhnya dari data database asli, tanpa data mock, tanpa persentase karangan, tanpa metrik bisnis hardcoded.

2. **Struktur halaman `/dashboard` (`src/app/(app)/dashboard/page.tsx`)** dipertahankan lalu diperluas: `TimezoneSync`, sapaan, kartu Workspace, dan `DateRangeFilter` tidak disentuh. Urutan section baru: Metric row (Revenue/Orders/Customers/AOV dengan badge perbandingan) → kartu Revenue (`RevenueChart` + `RevenueWeekday`) & kartu Pesanan (`OrdersChart` + `OrderBreakdown`) berdampingan → `CustomerInsights` → `TopProducts` (Phase 2, tetap) → `ProductPerformance` (baru) → `OrderFormPerformance` → `PaymentPerformance` → `DownloadPerformance` → `RecentOrders` (Phase 2, tetap) → `TrafficCard` (placeholder, tidak disentuh).

3. **Migrasi database**: hanya satu file baru, `supabase/migrations/0010_phase8_analytics.sql`, sudah diterapkan ke project Supabase live. Migrasi 0001–0009 tidak diubah sama sekali.

4. **8 RPC analitik baru**, semua `LANGUAGE sql STABLE SET search_path TO 'public'`, SECURITY INVOKER (tanpa `SECURITY DEFINER`) — `_workspace_id` murni parameter filter, RLS tabel dasar (`orders`, `payments`, `customers`, `products`, `order_items`, `order_forms`, `download_events`) tetap berlaku di baliknya:
   - `analytics_order_breakdown` — Total/Paid/Pending/Processing/Completed/Cancelled/Failed/Refunded.
   - `analytics_order_series` — Paid/Pending/Failed per hari (tz-aware).
   - `analytics_revenue_by_weekday` — revenue + jumlah order per hari-dalam-minggu (ISO, Senin–Minggu), paid saja.
   - `analytics_product_performance` — Product/Orders/Units Sold/Revenue/AOV, urut revenue desc.
   - `analytics_customer_performance` — jumlah customer aktif per segmen, repeat purchase count, revenue per segmen, kartu highlight (highest spending/most orders/newest customer).
   - `analytics_payment_performance` — Success/Failed/Pending/Expired/Cancelled/Refunded count + revenue + method breakdown (jsonb).
   - `analytics_order_form_performance` — Form/Submissions/Orders/Paid Orders/Revenue (tanpa Views).
   - `analytics_download_performance` — total download, unique downloader, Digital vs Fisik revenue/orders, daftar produk digital (jsonb).

   Dua RPC lama (`dashboard_summary`, `dashboard_revenue_series` dari migrasi 0002) **dipakai ulang apa adanya** — dipanggil dua kali (periode saat ini + periode sebelumnya) untuk fitur "Bandingkan dengan periode sebelumnya", tanpa RPC comparison baru.

5. **3 index baru** untuk pola query all-status yang belum tercakup index lama: `idx_orders_workspace_created`, `idx_payments_workspace_status_created`, `idx_download_events_workspace_accessed`.

6. **Definisi revenue & order yang dipakai konsisten di semua RPC baru**: `payment_status = 'paid' AND created_at` dalam rentang `[_from, _to)` — identik dengan `dashboard_summary`/`dashboard_revenue_series`/`dashboard_top_products` yang sudah ada. `order.status` (processing/completed/cancelled) dan `payment_status` (paid/pending/failed/refunded) tidak pernah dicampur — `analytics_order_breakdown` membaca kolom yang tepat untuk tiap kategori.

7. **AOV** = Revenue / Paid Orders, dihitung di layer TypeScript (`src/lib/dashboard/analytics.ts`) dari angka yang sama dengan `dashboard_summary`. 0 paid order → `null` → UI menampilkan "Belum ada data", tidak pernah "Rp0".

8. **Perbandingan periode sebelumnya**: `getPreviousPeriodRange()` (helper murni aritmetika, sudah ada di `src/lib/dashboard/date-range.ts`, sekarang benar-benar dipakai oleh `analytics.ts` — sebelumnya sempat ada duplikasi logika lokal di `analytics.ts`, sudah dihapus dan diganti import langsung ke helper yang sama, supaya tidak ada "second date-range implementation"). Delta memakai `computeComparison`/`computeNullableComparison` (`src/lib/dashboard/comparison.ts`, sudah ada) — 0 di periode sebelumnya selalu menghasilkan delta `null` ("Tidak ada data pembanding"), tidak pernah `Infinity`/`NaN`. Toggle `compare=1` di URL query, dipasang di `DateRangeFilter` yang sudah ada (bukan filter baru).

9. **Customer analytics** memakai definisi segmentasi Phase 7 persis (VIP > Returning > New, berbasis lifetime paid orders/spend) — dihitung ulang di SQL (`analytics_customer_performance`) dengan aturan yang sama seperti `src/lib/customers/segmentation.ts`, bukan diciptakan ulang secara independen. Repeat purchase rate = (customer lifetime ≥2 paid order) / (customer aktif ≥1 paid order di periode) × 100; denominator 0 → "Belum ada data".

10. **Revenue per segmen customer** mutually exclusive (satu customer masuk satu segmen: VIP > Returning > New), dijumlah langsung di RPC dari data periode yang difilter.

11. **Product Performance table** (`src/components/dashboard/product-performance.tsx`, baru): Product/Orders/Units Sold/Revenue/AOV/% of Revenue, urut revenue desc, toggle Top 10/25/50 lewat `next/link` yang mempertahankan query param lain. % of Revenue dihitung di TS dari total revenue periode yang sama (bukan RPC re-derive terpisah, mencegah dua sumber angka berbeda). Insight "produk terlaris (unit)" vs "produk revenue tertinggi" ditampilkan terpisah karena keduanya bisa berbeda produk.

12. **Product-level conversion sengaja tidak dibuat** — skema tidak punya tracking view/klik produk, jadi tidak ada elemen UI yang mengklaim angka konversi.

13. **Order Form Performance table** (`order-form-performance.tsx`, baru): Form/Submission/Pesanan/Pesanan Dibayar/Revenue. Kolom Views sengaja tidak ada — catatan header eksplisit "Views belum tersedia" karena `order_forms`/`order_form_submissions` tidak punya kolom tracking view; tidak ada estimasi/fabrikasi.

14. **Payment Performance** (`payment-performance.tsx`, baru): Success/Failure/Pending rate dari status Duitku yang sudah dikonfirmasi webhook (`payments.status`), bukan hasil tebakan. Method breakdown ditampilkan hanya jika ada baris `payment_method` terisi; karena field ini terkonfirmasi tidak pernah diisi oleh webhook saat ini, UI menampilkan fallback teks "Payment method tracking belum tersedia" — bukan chart kosong yang menyesatkan.

15. **Revenue by day of week** (`revenue-weekday.tsx`, baru) + insight "hari terbaik" — paid orders saja, 7 hari selalu ditampilkan penuh (RPC hanya mengembalikan hari yang ada datanya, layer TS mengisi nol untuk hari yang kosong), tanpa fabrikasi distribusi saat semua nol.

16. **Digital Product Performance** (`download-performance.tsx`, baru): tabel Product/Orders/Revenue/Downloads. Revenue Digital vs Fisik memakai `products.type` sebagai satu-satunya sumber kebenaran, sesuai instruksi. Total Download/Unique Downloader ditampilkan "Belum ada download" (bukan angka 0 biasa) saat memang kosong. `ip_hash`, storage path, dan `user_agent` dari `download_events` tidak pernah diekspos ke response RPC maupun UI, konsisten dengan Phase 6/7.

17. **Filter**: hanya Date Range (existing) + toggle Compare (baru, di komponen filter yang sama) + toggle Top 10/25/50 pada Product Performance. Semua lewat URL query param (`range`, `from`, `to`, `compare`, `productLimit`), tidak ada data customer sensitif di URL. Filter Product/Order Form/Customer Type terpisah tidak dibuat (di luar cakupan wajib, tidak diminta secara eksplisit sebagai blocker).

18. **Perhitungan 100% server-side** — setiap angka datang dari agregasi RPC Postgres (`sum`/`count`/`group by`), tidak ada penjumlahan data mentah di browser. Layer TS (`src/lib/dashboard/analytics.ts`) hanya melakukan pembagian (AOV, %, rate) dari angka yang sudah teragregasi, dan konversi tipe (`toNumber` untuk numeric/bigint-as-string dari Postgres).

19. **RLS/keamanan**: seluruh 8 RPC baru SECURITY INVOKER, tervalidasi lewat `get_advisors(type: security)` — tidak muncul di daftar WARN Supabase Security Advisor (hanya temuan lama dari Phase 1–7 yang tetap ada, tidak disentuh Phase 8).

20. **Performance advisor**: satu-satunya temuan terkait Phase 8 adalah INFO "unused index" pada salah satu dari 3 index baru — wajar karena database dev bertrafik rendah, bukan indikasi desain index yang salah. Tidak ada temuan baru `auth_rls_initplan` atau `multiple_permissive_policies` yang muncul akibat perubahan Phase 8.

21. **File yang diubah/ditambahkan sesi ini**:
    - Baru: `supabase/migrations/0010_phase8_analytics.sql`, `src/lib/dashboard/analytics.ts`, `src/components/dashboard/comparison-badge.tsx`, `src/components/dashboard/customer-insights.tsx`, `src/components/dashboard/product-performance.tsx`, `src/components/dashboard/payment-performance.tsx`, `src/components/dashboard/order-form-performance.tsx`, `src/components/dashboard/download-performance.tsx`, `src/components/dashboard/order-breakdown.tsx`, `src/components/dashboard/revenue-weekday.tsx`, `docs/phase8-report.md`.
    - Diubah: `src/lib/dashboard/comparison.ts` (+`formatPercent`), `src/components/dashboard/metric-card.tsx` (+slot `badge`), `src/components/dashboard/metrics-grid.tsx` (sumber data `AnalyticsSummary` + `compare`), `src/components/dashboard/revenue-chart.tsx` (overlay periode sebelumnya), `src/components/dashboard/orders-chart.tsx` (stacked Paid/Pending/Failed), `src/components/dashboard/date-range-filter.tsx` (+toggle Compare), `src/components/dashboard/skeletons.tsx` (`DashboardSkeleton` mengikuti jumlah section baru), `src/app/(app)/dashboard/page.tsx` (wiring penuh).
    - Tidak diubah: seluruh halaman/komponen Phase 1–7 lain (`/products`, `/order-forms`, `/orders`, `/customers`, checkout, download pelanggan, dsb.) serta migrasi 0001–0009.

22. **Rute yang terpengaruh**: hanya `/dashboard`. `next build` menghasilkan 24 rute seperti sebelumnya (17 halaman + rute API/dinamis), tidak ada rute baru maupun rute yang hilang.

23. **Verifikasi teknis**: `npx tsc --noEmit` bersih, `npm run lint` bersih (0 error, 2 warning lama tak terkait di `checkout.ts`), `npm run build` bersih — dijalankan ulang setelah pembersihan duplikasi `getPreviousPeriodRange` di langkah terakhir sesi ini untuk memastikan perubahan itu tidak merusak apa pun.

24. **Regresi Phase 1–7**: tidak ada file di luar dashboard yang disentuh; `next build` berhasil membangun seluruh 24 rute (termasuk `/products`, `/order-forms`, `/orders`, `/customers`, `/checkout/[orderReference]`, `/download/[reference]`, `/f/[slug]`, endpoint webhook & download) tanpa error kompilasi — indikasi kuat tidak ada regresi struktural. Tidak dilakukan klik-manual end-to-end per halaman lama dalam sesi ini (di luar scope otomatis); disarankan spot-check manual sebelum dianggap 100% aman untuk produksi.

25. **Keterbatasan yang diketahui & saran uji manual**: (a) tidak ada tracking konversi per-produk atau per-order-form (skema memang tidak punya kolom view/klik) — UI menampilkan pesan eksplisit, bukan estimasi; (b) breakdown metode pembayaran akan tetap kosong sampai webhook Duitku benar-benar mengisi `payments.payment_method`; (c) filter Product/Order Form/Customer Type terpisah belum dibuat, hanya Date Range + Compare + Top N; (d) disarankan uji manual: buka `/dashboard` dengan berbagai preset Date Range, aktifkan toggle Compare pada workspace dengan & tanpa data periode sebelumnya, ganti Top 10/25/50 pada Product Performance, dan cek workspace lain (baru/kosong) untuk memastikan semua 5 empty-state string persis sesuai spec muncul dengan benar di layar sempit (mobile) maupun lebar.

**Phase 8 selesai. Sesuai instruksi, Phase 9 tidak dimulai.**
