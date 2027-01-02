# Purchase Order: Plan

Status: disetujui Veronica Yudisthiana pada 2027-01-02. Terakhir diperbarui: 2027-01-02.

Berdasarkan [design](purchase-order_design.id.md) dan [architecture](purchase-order_architecture.id.md). File ini diperbarui setiap ada progres: `[x]` sudah selesai, `[ ]` belum.

## Progres

| Tahap | Keadaan |
|---|---|
| 1. Diskusi | Selesai |
| 2. Design | Disetujui 2027-01-02 |
| 3. Architecture | Disetujui 2027-01-02 |
| 4. Plan | Disetujui 2027-01-02 |
| 5. Frontend | Disetujui 2027-01-02 |
| 6. Backend | B1 sampai B10 selesai; T1 dan T5 selesai; T2 sampai T4 belum |
| 7. Documentation | Disetujui 2027-01-02 |
| 8. Push | Branch `feature/purchase_order` digabung ke `main` 2027-01-02. Di live sejak 2027-01-02 |

## Keputusan yang dibutuhkan

| # | Pertanyaan | Dibutuhkan sebelum |
|---|---|---|
| Q1 | Akun mana yang mendapat role `purchasing`? | T2 |
| Q2 | Apa isi awal owner, ship to, dan cost of accounting? | Pemakaian pertama. T1 memakai data TEST |

Penerimaan tanpa PO dan penerimaan sebagian diputuskan bersama modul Goods Received dan tidak menghambat rencana ini.

## 5. Frontend

Tahap ini memakai data contoh, yang dihapus di B9. Database dan API tidak diubah.

- [x] F1. Alamat halaman, menu Purchasing, dan data contoh. Halaman PO lama diganti sesuai hasil perbandingan di tahap diskusi
- [x] F2. PO Request List: bagian kiri berisi request dan barangnya, dengan pencarian dan tombol **+** (FR-1)
- [x] F3. Form PO di bagian kanan: header, barang, biaya lain, dan pratinjau total (FR-2)
- [x] F4. Tandai Unavailable dan cabut tandanya (FR-6)
- [x] F5. Purchase Order List dengan filter dan 20 PO per halaman, serta halaman detail dan riwayat (FR-3)
- [x] F6. Edit PO (FR-4)
- [x] F7. Batalkan PO atau salah satu barangnya (FR-5)
- [x] F8. PO Payment dengan drawer PO yang belum lunas, dan pembatalan pembayaran (FR-7)
- [x] F9. PO Report dengan filter tanggal. Tombol unduh PDF ditambahkan di B7 (FR-8)
- [x] F10. Halaman Vendor, Owner, Ship To, dan Cost of Accounting (FR-9)
- [x] F11. Di halaman Purchase Request: status Ordered, nomor PO, alasan batal, dan tanda Unavailable, tanpa harga (FR-10, FR-11)
- [x] F12. Periksa di desktop dan layar sempit, lalu jalankan build web
- [x] F14. Unduh PO sebagai PDF, tampilan sederhana (FR-14). Ditambahkan atas permintaan Veronica Yudisthiana
- [x] F13. Persetujuan frontend oleh Veronica Yudisthiana

## 6. Backend

Dimulai setelah F13. Semuanya dikerjakan di staging dulu.

- [x] B1. Tulis migrasi 013 (tabel) dan skrip pembaliknya, lalu uji di database sementara. Dijalankan di staging di B10
- [x] B2. Tulis migrasi 014 (izin dan role `purchasing`) dan skrip pembaliknya, lalu uji di database sementara. Dijalankan di staging di B10, atas persetujuan Veronica Yudisthiana
- [x] B3. Data master: vendor, owner, ship to, dan cost of accounting (FR-9)
- [x] B4. Daftar barang request, tanda Unavailable, serta membuat dan membaca PO, termasuk log dan data untuk dokumen PO (FR-1, FR-2, FR-3, FR-6, FR-13, FR-14)
- [x] B5. Edit dan pembatalan, dengan pengecekan `version` dan total yang sudah dibayar (FR-4, FR-5)
- [x] B6. Pembayaran dan pembatalannya (FR-7)
- [x] B7. Laporan dan unduhannya sebagai PDF, tanpa Excel (FR-8)
- [x] B8. Modul Purchase Request: status Ordered, info PO tanpa harga, serta penolakan `return` dan `close` jika ada PO aktif (FR-10, FR-11). Dokumen modul itu disesuaikan
- [x] B9. Hubungkan halaman ke API, update otomatis setiap 15 detik, dan hapus data contoh
- [x] B10. Jalankan migrasi di staging, lalu cocokkan `erd.md` dengan struktur akhirnya (FR-12)

## Pengujian

B3 sampai B8 diuji di database sementara saat dibuat. T1 sampai T4 dijalankan di staging.

- [x] T1. Semua alur utama dan alur gagal di architecture. Dijalankan di staging pada 2027-01-02 dengan akun Superadmin dan data berlabel TEST, kecuali:
  - Gagal saat menyimpan (500) diuji di database sementara, supaya staging tidak dirusak
  - Tidak punya izin (403) diuji ulang di staging pada T2, karena butuh akun lain
  - Dua orang mencatat pembayaran bersamaan diuji ulang di staging pada T3
- [ ] T2. Akses: setiap izin, user tanpa izin, dan harga yang tidak boleh sampai ke requester dan PR Admin
- [ ] T3. Dua orang bersamaan: memesan barang yang sama, membayar PO yang sama, dan membuat PO saat PR Admin mengembalikan barangnya
- [ ] T4. Perhitungan: pembulatan, diskon, pajak, mata uang asing, serta total laporan yang sama dengan total PO
- [x] T5. `typecheck`, `lint:modules`, dan build web

## 7. Dokumentasi dan rilis

- [x] D1. Gabungkan design dan architecture menjadi `purchase-order_documentation.id.md`, disesuaikan dengan hasil akhir
- [x] D2. Lengkapi bagian 12-15, termasuk hasil uji dan panduan user
- [x] D3. Persetujuan dokumentasi oleh Veronica Yudisthiana
- [x] D4. Push ke GitHub, atas perintah Veronica Yudisthiana
- [x] D5. Periksa database live, lalu migrasi dan deploy, atas perintah Veronica Yudisthiana. Migrasi Purchase Request harus sudah ada di live
  - [x] Database live diperiksa, dicadangkan, dan cadangannya diuji
  - [x] Migrasi 006 sampai 014 dijalankan di live
  - [x] Deploy `b120356` oleh Veronica Yudisthiana

## Menunggu modul lain

Bukan bagian dari rencana ini; dilanjutkan setelah modulnya siap.

- Barang yang datang tanpa PO, termasuk nama statusnya.
- Status Received dan penerimaan sebagian.
- Perhitungan biaya barang dari `inc_cogs`.
- Pembayaran PO lewat jalur expenses.

## Riwayat perubahan

| Tanggal | Perubahan |
|---|---|
| 2027-01-02 | Plan dibuat |
| 2027-01-02 | Plan disetujui; frontend dimulai |
| 2027-01-02 | F1-F12 selesai dengan data contoh dan diperiksa di browser. F11 diperiksa dengan response API tiruan |
| 2027-01-02 | Form PO dirampingkan; unduh PO sebagai PDF ditambahkan (F14) |
| 2027-01-02 | Frontend disetujui (F13). B1 selesai: migrasi 013 dan pembaliknya lolos 37 pengecekan aturan di database sementara, dan pembalik mengembalikan struktur semula |
| 2027-01-02 | B2 selesai: migrasi 014 dan pembaliknya diuji di database sementara |
| 2027-01-02 | B3-B6 selesai: API data master, request, PO, dan pembayaran lolos 254 pengecekan di database sementara, termasuk 15 putaran akses bersamaan. Halaman web belum dihubungkan (B9) |
| 2027-01-02 | Laporan diputuskan berupa PDF saja, tanpa Excel. B7 dan B8 selesai; semua API lolos 282 pengecekan di database sementara. API Purchase Request sekarang membutuhkan migrasi 013 |
| 2027-01-02 | B9 selesai: semua halaman memakai API dan data contoh dihapus. Alur utama dan alur gagal diuji di Chrome dengan API dan database sementara. Detail PO juga diperbarui setiap 15 detik |
| 2027-01-02 | B10 selesai: migrasi 013 dan 014 dijalankan di staging setelah dicadangkan. Data lama tidak berubah, dan `erd.md` cocok dengan staging. Role `purchasing` belum diberikan ke akun mana pun |
| 2027-01-02 | T1 lulus. Data ujinya PR-000005, PO-000016, dan PO-000017: semua barang, PO, dan pembayarannya sudah dibatalkan atau ditutup, dan data master TEST dinonaktifkan |
| 2027-01-02 | Atas permintaan Veronica Yudisthiana, dokumentasi (D1, D2) dikerjakan sebelum T2 sampai T4 selesai |
| 2027-01-02 | Dokumentasi Purchase Order 1.0 disetujui (D3) |
| 2027-01-02 | Branch `feature/purchase_order` di-push ke GitHub (D4) |
| 2027-01-02 | Live: migrasi 006 sampai 014 dijalankan setelah dicadangkan dan diuji di salinannya. Data lain tidak berubah; yang bertambah hanya izin dan role baru. Data PO lama masih ada di tabel `*_old`; Veronica Yudisthiana mengizinkan penghapusannya |
| 2027-01-02 | D5 selesai: versi `b120356` berjalan di live. Semua halaman Purchase Request dan Purchase Order terbuka dengan akun Superadmin; menyimpan data di live belum dicoba |
