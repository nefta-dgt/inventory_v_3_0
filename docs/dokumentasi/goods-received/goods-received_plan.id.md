# Goods Received: Plan

Status: disetujui Veronica Yudisthiana pada 2027-01-02. Terakhir diperbarui: 2027-01-02.

Berdasarkan [design](goods-received_design.id.md) dan [architecture](goods-received_architecture.id.md). File ini diperbarui setiap ada progres: `[x]` sudah selesai, `[ ]` belum.

## Progres

| Tahap | Keadaan |
|---|---|
| 1. Diskusi | Selesai |
| 2. Design | Disetujui 2027-01-02 |
| 3. Architecture | Disetujui 2027-01-02 |
| 4. Plan | Disetujui 2027-01-02 |
| 5. Frontend | Disetujui 2027-01-02 |
| 6. Backend | Selesai (B1 sampai B9) |
| 7. Documentation | Versi 1.0 disetujui 2027-01-02 |
| 8. Push | Branch `modul/goods-receive` di-push 2027-01-02, belum digabung ke `main` |

## Keputusan yang dibutuhkan

| # | Pertanyaan | Dibutuhkan sebelum |
|---|---|---|
| Q1 | Bolehkah tabel penerimaan lama di staging dibaca, tanpa mengubah apa pun? **Dijawab: boleh, 2027-01-02** | B1 |
| Q2 | Akun mana yang mendapat role `receiver`? | T2 |
| Q3 | Apakah folder foto di live memakai volume permanen dan ikut dicadangkan? | Rilis ke live |

## 5. Frontend

Tahap ini memakai data contoh, yang dihapus di B8. Database dan API tidak diubah.

- [x] F1. Alamat halaman, menu Goods Received dan Goods Received List, dan data contoh. Menu Goods Received Notes dan GRC Report dihapus
- [x] F2. Dashboard versi komputer: tabel barang, pencarian, dan sisa qty (FR-1, NFR-1)
- [x] F3. Form GRC versi komputer: barang, qty, tanggal, vendor, nomor surat jalan, dan catatan (FR-2, FR-6)
- [x] F4. Dashboard dan form versi HP: kartu barang dan form satu layar penuh (FR-1, FR-2, NFR-1)
- [x] F5. Foto surat jalan: pilih file atau kamera, pratinjau, dan pengecilan otomatis (FR-3)
- [x] F6. Goods Received List dengan filter dan 20 GRC per halaman, versi komputer dan HP (FR-4, NFR-3)
- [x] F7. Detail GRC: barang, foto, dan menambah foto yang menyusul (FR-3, FR-4)
- [x] F8. Batalkan GRC dengan alasan (FR-5)
- [x] F9. Di halaman Purchase Request: status dan filter Received dan Completed (FR-7)
- [x] F10. Periksa di ukuran komputer dan HP, lalu jalankan build web
- [x] F11. Persetujuan frontend oleh Veronica Yudisthiana

## 6. Backend

Dimulai setelah F11. Semuanya dikerjakan di staging dulu.

- [x] B1. Periksa tabel lama di staging, hanya membaca: isi, sequence, serta tabel dan view yang bergantung padanya. Butuh jawaban Q1
- [x] B2. Tulis migrasi 015 (tabel) dan 016 (izin dan role `receiver`) beserta skrip pembaliknya, lalu uji di database sementara
- [x] B3. Daftar barang yang menunggu diterima dan pilihan vendor (FR-1)
- [x] B4. Membuat GRC beserta foto, dengan penguncian, batas qty, dan pencegahan penerimaan ganda (FR-2, FR-3, FR-6)
- [x] B5. Daftar, detail, file foto, foto menyusul, dan pembatalan (FR-3, FR-4, FR-5)
- [x] B6. Modul Purchase Request: status Received dan Completed, filter dan tab, serta penolakan `return`. Dokumen modul itu disesuaikan (FR-7, FR-8)
- [x] B7. Modul Purchasing: pengaman saat membuat, mengedit, dan membatalkan PO, serta menghapus vendor. Dokumen modul itu disesuaikan (FR-8)
- [x] B8. Hubungkan halaman ke API, update otomatis setiap 15 detik, dan hapus data contoh
- [x] B9. Cadangkan staging dan jalankan migrasi di sana, atas persetujuan Veronica Yudisthiana, lalu cocokkan `erd.md` dengan struktur akhirnya

## Pengujian

B3 sampai B7 diuji di database sementara saat dibuat. T1 sampai T4 dijalankan di staging.

- [x] T1. Semua alur utama dan alur gagal di architecture. Gagal saat menyimpan (500) diuji di database sementara
- [ ] T2. Akses: setiap izin, user tanpa izin, file foto, dan harga yang tidak boleh sampai ke receiver (NFR-2)
- [ ] T3. Dua orang bersamaan: menerima barang yang sama, menerima saat PR Admin mengembalikan barangnya, dan menerima saat Purchasing membatalkan PO-nya
- [ ] T4. Status PR: diterima sebagian, diterima penuh sebelum dan sesudah ada PO, serta setelah GRC dibatalkan
- [ ] T5. Di HP sungguhan: kamera, foto besar, dan koneksi terputus. Dilakukan bersama Veronica Yudisthiana atau receiver
- [x] T6. `typecheck`, `lint:modules`, dan build web

## 7. Dokumentasi dan rilis

- [x] D1. Gabungkan design dan architecture menjadi `goods-received_documentation.id.md`, disesuaikan dengan hasil akhir
- [x] D2. Lengkapi bagian 12-15, termasuk hasil uji dan panduan user
- [x] D3. Persetujuan dokumentasi oleh Veronica Yudisthiana
- [x] D4. Push branch ke GitHub, atas perintah Veronica Yudisthiana. Belum digabung ke `main`
- [ ] D5. Setelah branch berikutnya selesai: periksa Auto Deploy, folder foto (Q3), dan database live, lalu migrasi dan deploy, atas perintah Veronica Yudisthiana

## Branch berikutnya

Bukan bagian dari rencana ini, tetapi harus selesai sebelum rilis ke live.

- PR Admin dapat mengubah qty dan unit di PR, beserta history-nya.
- Qty dan unit di PO mengikuti PR.
- Status Received di PO.
- Penerimaan tampil di history PR.
- Menutup sisa barang yang tidak akan datang, untuk barang yang memiliki PO aktif.

## Menunggu modul lain

- Stok, gudang, dan nilai barang.
- Laporan GRC dan retur ke vendor.

## Riwayat perubahan

| Tanggal | Perubahan |
|---|---|
| 2027-01-02 | Plan dibuat |
| 2027-01-02 | Plan disetujui; frontend dimulai |
| 2027-01-02 | F1-F10 selesai dengan data contoh, diperiksa di browser pada ukuran 1440, 768, dan 375 px dengan API tiruan. Kamera belum diuji di HP sungguhan (T5). Filter Received dan Completed di Purchase Request baru berfungsi setelah B6 |
| 2027-01-02 | Atas permintaan Veronica Yudisthiana, Goods Received dikeluarkan dari Inventory menjadi bagian sendiri: alamat `/goods-received`, layout dan tema Purchasing, serta API direncanakan di `/api/goods-received`. Layout Inventory dikembalikan seperti semula. Diperiksa ulang pada lebar 1440, 1280, 1024, 768, dan 375 px |
| 2027-01-02 | Frontend disetujui (F11). B1 selesai: tabel lama di staging dibaca dalam transaksi hanya baca. Hasilnya ada di architecture bagian 7 |
| 2027-01-02 | B2 sampai B6 selesai. Migrasi dan pembaliknya diuji di database sementara dengan struktur tiruan, bukan salinan staging; 102 pengecekan API lulus, termasuk kondisi bersamaan. Staging belum diubah, jadi API di branch ini belum cocok dengan staging sampai B9 |
| 2027-01-02 | B7 dan B8 selesai dan diuji di database sementara dengan struktur tiruan. B7: 22 pengecekan dan 90 pengecekan kondisi bersamaan lulus, dan 102 pengecekan B3 sampai B6 tetap lulus. B8: halaman diuji di browser pada lebar 1440 dan 375 px dengan API sungguhan, dan data contoh dihapus. Halaman belum cocok dengan staging sampai B9 |
| 2027-01-02 | B9 selesai: staging dicadangkan, dan cadangannya terbukti bisa dipulihkan. Migrasi 015 dan 016 beserta pembaliknya lolos di salinan staging, lalu migrasinya dijalankan di staging. Data lama tidak berubah, dan `erd.md` cocok dengan staging. Role `receiver` belum diberikan ke akun mana pun |
| 2027-01-02 | T1 lulus di staging dengan akun Superadmin: alur utama dan pembatalan lewat halaman, alur gagal lewat halaman dan API. Koneksi terputus dan sesi habis ditiru di browser. Penolakan 403 masuk T2. Data ujinya PR-000006, PO-000018, dan GR-000001 sampai GR-000006; semuanya sudah dibatalkan atau ditutup, dan data master TEST dinonaktifkan lagi |
| 2027-01-02 | T6 lulus. Atas permintaan Veronica Yudisthiana, dokumentasi (D1, D2) dikerjakan sebelum T2 sampai T5 selesai, dan menunggu persetujuan (D3) |
| 2027-01-02 | Dokumentasi Goods Received 1.0 disetujui (D3) |
| 2027-01-02 | Branch `modul/goods-receive` di-push ke GitHub (D4), belum digabung ke `main` |
