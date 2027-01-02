# Purchase Request: Plan

Status: disetujui pemilik project pada 2027-01-01. Terakhir diperbarui: 2027-01-02. Mulai tahap F4, dokumentasi hanya diperbarui dalam bahasa Indonesia.

Berdasarkan [design](purchase-request_design.id.md) dan [architecture](purchase-request_architecture.id.md). File ini diperbarui setiap ada progres: `[x]` sudah selesai, `[ ]` belum.

## Progres

| Tahap | Keadaan |
|---|---|
| 1. Diskusi | Selesai |
| 2. Design | Disetujui 2027-01-01 |
| 3. Architecture | Disetujui 2027-01-01 |
| 4. Plan | Disetujui 2027-01-01 |
| 5. Frontend | Disetujui 2027-01-01 |
| 6. Backend | B1 sampai B9 selesai; T1 sebagian, T5 selesai; T2 sampai T4 belum |
| 7. Documentation | Disetujui 2027-01-02 |
| 8. Push | Di-push ke branch `feature/purchase-request` 2027-01-02; belum di live (D5) |

## Keputusan yang dibutuhkan

| # | Pertanyaan | Dibutuhkan sebelum |
|---|---|---|
| Q7 | Apakah tabel lama di staging (`*_old`) disimpan atau dihapus? Sampai diputuskan, tabelnya disimpan. | D5 |
| Q8 | Berapa perkiraan user dan request, dan apa target untuk NFR-4? | T4 |

Dua pertanyaan terbuka lain, yaitu PO lengkap dan pelacakan penerimaan, diputuskan bersama modul Purchasing dan Goods Received dan tidak menghambat rencana ini.

## 5. Frontend

Tahap ini memakai data contoh, yang sudah dihapus di B8.

- [x] F1. Bandingkan halaman yang sudah ada dengan design, lalu berikan daftar yang dipertahankan, diubah, atau dihapus. **Pemilik project memutuskan sebelum F2 dimulai.** Diputuskan 2027-01-01, lihat di bawah.
- [x] F2. Alamat halaman, menu, dan data contoh. Daftar, detail, dan form sudah memakai kolom dan status baru
- [x] F3. Form New Request (FR-1)
- [x] F4. My Requests: daftar, pencarian, filter status, dan detail beserta alasan (FR-2)
- [x] F5. Edit dan batalkan barang Pending (FR-3)
- [x] F6. Request List dan detail untuk PR Admin (FR-4)
- [x] F7. Terima dan tolak, untuk satu barang atau semua barang Pending (FR-5, FR-6)
- [x] F8. Kembalikan ke Pending dan tutup (FR-7, FR-8)
- [x] F9. Periksa di ukuran HP dan desktop (NFR-1), dan jalankan build web
- [x] F10. Persetujuan frontend oleh pemilik project. Disetujui 2027-01-01, termasuk menambah barang dan mengubah tujuan

### Keputusan F1

Halaman yang sudah ada dipertahankan dan disesuaikan.

- Date dihapus; tanggal dibuat dicatat otomatis.
- Remarks dihapus dari request dan barang.
- Garis progres diganti label status dan info keputusan.
- Halaman laporan PR yang kosong dihapus.
- Tidak ada halaman riwayat di versi pertama. Perubahan tetap dicatat di log.

### Batas saat ini

- Filter status Received dan Completed membutuhkan migrasi 015, yang belum dijalankan di staging.

## 6. Backend

Dimulai setelah F10. Semuanya dikerjakan di staging dulu.

- [x] B1. Migrasi untuk ketiga tabel, beserta skrip pembaliknya. **Pemilik project menyetujui sebelum dijalankan di staging.** Skrip 010 dijalankan di staging 2027-01-01. Tabel lama tersimpan sebagai `*_old` (3 request, 5 barang).
- [x] B2. Daftarkan izin dan berikan ke role atau user (NFR-2). **Skema `access` dipakai bersama rental, jadi pemilik project menyetujui dulu.** Skrip 011 dan 012 dijalankan di staging 2027-01-01: role `requester` dan `admin_pr` serta tabel `access.user_role` sudah ada. API sudah membaca role tambahan, dan izin otomatis untuk semua user aktif dihentikan. Akunnya dibuat pemilik project.
- [x] B3. Membuat dan membaca request: `form-options`, `mine`, daftar, detail, buat (FR-1, FR-2, FR-4). Diuji di database sementara
- [x] B4. Edit dan batalkan barang, tambah barang, dan ubah tujuan (FR-3)
- [x] B5. Terima dan tolak, ditolak dengan 409 jika `version` sudah berubah (FR-5, FR-6)
- [x] B6. Kembalikan ke Pending dan tutup (FR-7, FR-8)
- [x] B7. Log untuk setiap perubahan, terlindungi dari edit dan hapus (FR-11, NFR-3)
- [x] B8. Hubungkan halaman ke API, update otomatis setiap 15 detik, dan hapus data contoh. Diuji di browser dengan database sementara
- [x] B9. Perbarui `erd.md` dengan struktur akhir. Dicocokkan dengan staging 2027-01-01

## Pengujian

B3 sampai B7 sudah diuji di database PostgreSQL sementara pada 2027-01-01, termasuk izin dan perubahan yang terjadi bersamaan. B8 diuji di browser dengan cara yang sama, tanpa halaman login. T1 sampai T3 tetap dijalankan di staging.

- [ ] T1. Semua alur utama dan alur gagal di architecture, di staging. **Sebagian:**
  - [x] Alur utama, 2027-01-01, dengan akun Superadmin. Semua aksi berhasil di halaman dan 17 baris log sesuai. Request ujinya PR-000004 ("TEST T1 - main flow"), semua barangnya sudah selesai
  - [ ] Alur gagal
  - [ ] Alur utama dengan akun `requester` dan `admin_pr`
- [ ] T2. Akses: setiap izin, user tanpa izin, dan request milik orang lain
- [ ] T3. Dua orang memproses barang yang sama pada saat bersamaan
- [ ] T4. Performa terhadap target NFR-4
- [x] T5. `typecheck`, `lint:modules`, dan build web. Lulus 2027-01-02

## 7. Dokumentasi dan rilis

- [x] D1. Gabungkan design dan architecture menjadi `purchase-request_documentation.id.md`, disesuaikan dengan hasil akhir
- [x] D2. Lengkapi bagian 12-15, termasuk hasil uji dan panduan user
- [x] D3. Persetujuan dokumentasi oleh pemilik project
- [x] D4. Push ke GitHub, atas perintah pemilik project
- [ ] D5. Migrasi dan deploy ke live, atas perintah pemilik project

## Menunggu modul lain

Bukan bagian dari rencana ini; dilanjutkan setelah modulnya siap.

- FR-9, FR-10, dan penolakan return untuk barang yang sudah diterima: dibuat lewat rencana Goods Received (B6), belum di staging.
- Notifikasi.

## Riwayat perubahan

| Tanggal | Perubahan |
|---|---|
| 2027-01-01 | Plan dibuat |
| 2027-01-01 | Plan disetujui; perbandingan F1 dibuat |
| 2027-01-01 | F1 diputuskan, F2 selesai |
| 2027-01-01 | Departemen diputuskan, F3 selesai |
| 2027-01-01 | F4 sampai F9 selesai; dokumentasi hanya bahasa Indonesia |
| 2027-01-01 | Frontend disetujui (F10); skrip migrasi B1 ditulis |
| 2027-01-01 | Kunci izin dan role diputuskan; skrip B2 ditulis |
| 2027-01-01 | Role tambahan, update otomatis, dan pengecekan `version` disetujui |
| 2027-01-01 | B3 selesai |
| 2027-01-01 | B4 sampai B7 selesai |
| 2027-01-01 | Skrip 010 sampai 012 dijalankan di staging; role tambahan dipasang di API |
| 2027-01-01 | B8 dan B9 selesai; batas Q7 dipindah ke sebelum D5 |
| 2027-01-01 | T1: alur utama lulus di staging dengan akun Superadmin |
| 2027-01-02 | Atas permintaan pemilik project, dokumentasi (D1, D2) dikerjakan sebelum T1 sampai T4 selesai; T5 lulus |
| 2027-01-02 | Dokumentasi disetujui (D3); push ke GitHub (D4) |
| 2027-01-02 | Status Ordered, info PO, dan penolakan return dan close untuk barang di PO aktif ditambahkan lewat rencana Purchase Order (B8). Migrasi 013 sudah di staging; pengujian di staging mengikuti T1 rencana itu |
| 2027-01-02 | Status Received dan Completed, filter, tab, dan penolakan return ditambahkan lewat rencana Goods Received (B6). Diuji di database sementara |
