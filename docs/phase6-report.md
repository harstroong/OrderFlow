# Laporan Phase 6 — Order Management + Digital Product Fulfillment

Status: **Selesai**. Phase 7 belum dimulai.

1. **Halaman Orders (list)** — `src/app/(app)/orders/page.tsx`. Menampilkan semua order workspace dengan filter (status pembayaran, status fulfillment, pencarian, rentang tanggal), toggle Aktif/Diarsipkan, dan pagination 20 baris/halaman. Data diambil lewat `listOrders()` (`src/lib/orders/queries.ts`), scoped ke `workspaceId` milik seller yang login.

2. **Tampilan mobile untuk Orders** — tabel desktop (`hidden sm:block`) didampingi daftar kartu (`sm:hidden`) khusus untuk layar sempit, pola baru yang sebelumnya tidak ada di codebase manapun. Sengaja **tidak** diterapkan ke Products/Order Forms karena di luar scope Phase 6 dan melanggar batasan "jangan membangun ulang phase sebelumnya".

3. **Halaman Order Detail** — `src/app/(app)/orders/[id]/page.tsx` menampilkan ringkasan order, data pelanggan, daftar item/produk, dan status fulfillment per item, plus aksi seller (arsip/buka arsip) lewat `order-detail-actions.tsx`.

4. **Loading skeleton khusus Order Detail** — `src/app/(app)/orders/[id]/loading.tsx` (baru). Sebelumnya route ini mewarisi skeleton milik halaman list (bentuk baris tabel), yang menyesatkan saat navigasi langsung ke detail. Sekarang skeleton berbentuk kartu header + statistik pelanggan + daftar produk, sesuai bentuk halaman aslinya.

5. **Halaman download pelanggan** — `src/app/download/[reference]/page.tsx`, route publik (tanpa login) di luar grup `(app)`, mengikuti pola `checkout/[orderReference]` dari Phase 5. Wajib membawa `?token=` di URL; token salah atau order tidak ditemukan sama-sama menghasilkan `notFound()` (anti-enumeration, tidak membedakan dua kasus itu ke pengunjung).

6. **`download_get_order()` RPC** (SECURITY DEFINER, sudah ada dari migrasi 0007) — divalidasi ulang lewat pembacaan source SQL dan uji baca langsung dengan data order asli. Mengembalikan `null` untuk referensi salah maupun token salah; mengembalikan item & file terlepas dari status bayar (halaman yang menentukan apakah tombol unduh ditampilkan).

7. **`src/lib/download/queries.ts`** (baru) — wrapper `getDownloadOrder()` yang membungkus RPC di atas, mengikuti pola persis `src/lib/checkout/queries.ts` dari Phase 5, plus helper `isOrderPaid()` dan `hasDigitalItems()`.

8. **`DownloadView` component** (`src/components/download/download-view.tsx`, baru) — menampilkan status pembayaran, ringkasan order, daftar produk digital dengan tombol unduh per file, dan catatan terpisah untuk produk fisik ("dikirim langsung oleh penjual, tidak diunduh di halaman ini"). Jika order belum dibayar, hanya menampilkan alert "Pembayaran belum diterima." — tidak ada tombol unduh yang tampil.

9. **Endpoint unduh aman** — `POST /api/download/[reference]` (baru). Menerima `token` + `fileId`, memanggil `download_record_access()` (RPC SECURITY DEFINER dari migrasi 0007) yang memvalidasi rantai penuh: token → order → sudah dibayar → item order → produk digital → file aktif. Baru setelah RPC ini berhasil, endpoint memakai service-role client untuk membuat signed URL sementara (120 detik) ke Supabase Storage.

10. **Tidak ada link storage langsung** — halaman download tidak pernah menaruh path Storage mentah di HTML/JS sisi klien; hanya token order yang dikirim dari browser, signed URL dibuat di server setelah otorisasi lengkap, dan URL itu dipakai sekali (`window.location.href`) untuk redirect unduhan.

11. **Pencatatan akses unduhan** — setiap unduhan sukses dicatat di `download_events` (audit log, insert-only) dan meng-update `order_fulfillments.download_count` + `status = 'delivered'`, semua sebagai side effect dari `download_record_access()` — tidak ada logika baru di endpoint, murni memakai RPC yang sudah ada.

12. **IP di-hash sebelum disimpan** — endpoint mengambil `x-forwarded-for`, hash SHA-256 sebelum dikirim ke RPC sebagai `p_ip_hash`, mengikuti pola dynamic-import `node:crypto` yang sama seperti `duitku.ts` pakai untuk signature hashing. Tidak ada IP mentah yang disimpan.

13. **Migrasi baru untuk index performa** — `supabase/migrations/0008_phase6_fulfillment_indexes.sql` (baru, sudah diterapkan ke database live). Menambahkan index pada foreign key `order_fulfillments.order_item_id`, `order_fulfillments.product_id`, dan tiga foreign key di `download_events`, sesuai temuan performance advisor setelah migrasi 0007. Tidak ada file migrasi lama yang diubah.

14. **Tidak ada bypass pembayaran** — sepanjang Phase 6, tidak ada jalur untuk seller menandai order sebagai "paid" secara manual, tidak ada mock order, dan tidak ada webhook palsu. Status pembayaran selalu berasal dari alur Duitku yang sudah dibangun di Phase 5.

15. **Refund dan email provider belum diimplementasikan** — sesuai instruksi, keduanya di luar scope Phase 6. Fulfillment status `failed` dan kolom-kolom terkait sudah ada di skema untuk mengakomodasi refund di fase mendatang, tapi belum ada logika pemrosesan. Notifikasi email ke pelanggan (mis. saat file siap diunduh) juga **belum diimplementasikan** — didesain agar mudah ditambahkan nanti ("Segera"), tapi tidak ada provider email yang dipasang di Phase 6 ini.

16. **Verifikasi teknis** — `npx tsc --noEmit`, `npm run lint`, dan `npm run build` dijalankan bersih (tanpa error baru) dalam tiga tahap terpisah selama sesi ini: setelah kode Order List/Detail, setelah halaman download + endpoint unduh, dan setelah polish mobile. Satu-satunya lint warning yang muncul adalah dua warning lama yang tidak terkait (`_prevState`/`_formData` di `checkout.ts`), tidak disentuh.

17. **Review Supabase advisor** — `get_advisors` (security & performance) dijalankan ulang setelah migrasi 0008. Temuan performance (unindexed FK) sudah diperbaiki lewat migrasi 0008. Temuan security (fungsi SECURITY DEFINER yang bisa dieksekusi `anon`/`authenticated`) dinilai sesuai desain — setiap RPC publik (`download_get_order`, `download_record_access`, dst.) sudah memvalidasi otorisasinya sendiri secara internal (kecocokan token, status bayar), mengikuti pola yang sama seperti RPC checkout di Phase 5.

18. **Uji baca data asli (bukan mock)** — karena hanya ada 2 order asli di database (keduanya belum dibayar), `download_get_order()` diuji langsung dengan reference + token asli dan berhasil mengembalikan data yang benar. Uji tulis (`download_record_access()`) dengan token asli sempat dicoba tapi diblokir sistem karena berisiko membocorkan credential customer asli ke transcript — permintaan itu dihormati dan tidak dilakukan workaround; kebenaran logikanya divalidasi lewat pembacaan penuh source SQL RPC tersebut sebagai gantinya.

19. **Batasan yang sengaja tidak disentuh** — tidak ada `not-found.tsx` di level `(app)/orders/[id]`; ini kesenjangan lama yang juga ada di Products dan Order Forms, jadi dibiarkan konsisten (tidak diperbaiki hanya untuk Orders agar tidak menimbulkan inkonsistensi lintas fase).

20. **Cakupan akhir Phase 6**: Order Management (list + detail + arsip, desktop & mobile) dan Digital Product Fulfillment (halaman download pelanggan, endpoint unduh aman dengan validasi penuh, audit log unduhan, index performa) selesai dan terverifikasi. **Phase 7 belum dimulai**, sesuai instruksi.
