# Goods Received: Design

Status: disetujui Veronica Yudisthiana pada 2027-01-02.

Dokumen ini mencatat hasil diskusi dan menjadi dasar saat build. Nomor bagian mengikuti struktur dokumentasi modul. Bagian 1 dan 5-11 ada di [goods-received_architecture.id.md](goods-received_architecture.id.md).

## 2. Ringkasan

Penerimaan barang masih dicatat di spreadsheet dan tidak terhubung ke permintaannya. Modul Goods Received melanjutkan modul Purchase Request: receiver mencatat barang yang datang berdasarkan barang PR yang sudah diterima PR Admin, beserta qty dan foto surat jalannya. Dengan begitu setiap penerimaan terhubung ke permintaan asalnya, dan requester bisa melihat bahwa barangnya sudah diterima.

Di dokumen ini, **GRC** berarti satu catatan penerimaan, yaitu satu kedatangan barang.

### Gambaran dasar hubungan antar modul

```mermaid
flowchart LR
    A[Purchase Request] -->|"Cabang 1: prd_id yang sudah di-acc PR Admin"| B[Goods Received]
    A -->|"Cabang 2: prd_id yang sudah di-acc PR Admin"| C[Purchase Order]
```

Goods Received dan Purchase Order adalah dua cabang sejajar dari Purchase Request. Keduanya mengambil barang yang sama, yaitu `prd_id` yang sudah di-acc PR Admin (status tersimpan `accepted`), dan tidak saling menunggu: barang bisa diterima sebelum atau sesudah PO dibuat.

## 3. Latar belakang dan tujuan

### Tujuan

- Receiver melihat semua barang yang menunggu diterima di satu halaman.
- Setiap kedatangan tercatat: barang, qty, tanggal, penerima, dan foto surat jalan.
- Barang bisa diterima bertahap, dan sisanya selalu diketahui.
- Status barang di PR berubah setelah barang diterima penuh.

### Batasan masalah

1. **Goods Received bergantung pada Purchase Request.** Qty PR = qty PO = qty diterima, begitu juga unitnya. Jika qty atau unit perlu berubah, PR Admin yang mengubahnya di PR, bukan Purchasing atau receiver. Selama barang datang bertahap, qty diterima boleh lebih kecil, tetapi tidak pernah melebihi qty PR.
2. **Tidak ada barang yang bisa diterima tanpa PR** yang sudah disetujui PR Admin.
3. **Tidak ada hubungannya dengan stok dan SKU.** Penerimaan tidak menambah stok, dan SKU tidak dipakai.

### Di luar cakupan

- Goods received valuation (nilai barang dan COGS).
- Laporan GRC.
- Retur ke vendor.

Hal berikut dikerjakan di **branch berikutnya**, karena mengubah modul PR dan PO:

- PR Admin dapat mengubah qty dan unit di PR, beserta history-nya. Saat ini PR Admin belum bisa; hanya requester yang bisa, selama barang masih Pending.
- Qty dan unit di PO mengikuti PR dan tidak bisa diubah Purchasing. Saat ini Purchasing masih bisa mengubahnya.
- Status Received di PO.
- Penerimaan tampil di history PR.
- Menutup sisa barang yang tidak akan datang, untuk barang yang memiliki PO aktif.

### Asumsi dan batasan

1. Dasar setiap penerimaan adalah barang PR (`prd_id`) yang sudah diterima PR Admin. Barang itu tampil sebagai On Purchasing atau Ordered.
2. PO tidak wajib ada saat barang diterima. Satu barang PR hanya memiliki satu PO aktif, jadi PO-nya ditemukan lewat `prd_id`, termasuk PO yang dibuat setelah barang datang.
3. Peran dan izin mengikuti aturan project rental.
4. Modul ini dan branch berikutnya sebaiknya dirilis ke live bersamaan. Sebelum itu, PO yang barangnya sudah diterima penuh masih tampil Awaiting Receipt.

## 4. Kebutuhan

| ID | Kebutuhan | Jenis |
|---|---|---|
| FR-1 | Receiver dapat melihat barang PR yang sudah diterima PR Admin dan belum diterima penuh, beserta sisanya | Fungsional |
| FR-2 | Receiver dapat mencatat GRC berisi satu atau beberapa barang | Fungsional |
| FR-3 | Receiver dapat mengupload foto surat jalan di setiap GRC | Fungsional |
| FR-4 | Receiver dapat melihat daftar dan detail GRC | Fungsional |
| FR-5 | Receiver dapat membatalkan GRC, dan wajib mengisi alasan | Fungsional |
| FR-6 | Total qty yang diterima per barang tidak melebihi qty PR | Fungsional |
| FR-7 | Status barang di PR menjadi Received atau Completed setelah diterima penuh | Fungsional |
| FR-8 | Barang yang sudah ada penerimaannya dilindungi dari perubahan di PR dan PO yang membuat data bertentangan | Fungsional |
| NFR-1 | Tersedia dua design tampilan: HP dan komputer | Non-fungsional |
| NFR-2 | Setiap aksi hanya bisa dilakukan user yang memiliki izinnya | Non-fungsional |
| NFR-3 | Daftar GRC dibagi per halaman, 20 GRC per halaman | Non-fungsional |
| NFR-4 | Melayani kurang dari 10 receiver | Non-fungsional |
| NFR-5 | Ketersediaan: target belum diputuskan | Non-fungsional |

### Alur utama

```mermaid
flowchart TD
    A[Barang PR diterima PR Admin] --> B[Muncul di dashboard Goods Received]
    B --> C[Receiver memilih barang, mengisi data dan qty]
    C --> D{Total diterima melebihi qty PR?}
    D -->|Ya| C
    D -->|Tidak| E[Upload foto surat jalan jika ada]
    E --> F[Simpan, nomor GRC dibuat]
    F --> G{Total diterima = qty PR?}
    G -->|Belum| H[Tetap di dashboard dengan sisanya]
    H --> C
    G -->|Ya| I[Status barang di PR menjadi Received atau Completed]
```

### Perhitungan

- **Qty diterima** = jumlah qty barang itu di semua GRC yang tidak dibatalkan.
- **Sisa** = qty PR − qty diterima.
- **Diterima penuh** = sisa 0.

Ketiganya dihitung dari data, tidak disimpan.

### Status barang di PR

Status dihitung per barang, mengikuti design Purchase Request yang sudah disetujui. Dalam satu PR, sebagian barang bisa sudah Received dan sebagian belum.

| Diterima penuh? | Ada PO aktif? | Status |
|---|---|---|
| Belum | Tidak | On Purchasing |
| Belum | Ya | Ordered |
| Ya | Tidak | Received |
| Ya | Ya | Completed |

- Penerimaan sebagian tidak mengubah status. Dashboard menampilkan jumlahnya, misalnya 6/10.
- Barang Received tetap ada di PO Request List, supaya Purchasing bisa membuat PO-nya. Setelah PO dibuat, statusnya menjadi Completed.
- Jika GRC dibatalkan, status dihitung ulang.

GRC sendiri hanya memiliki dua keadaan: aktif atau dibatalkan (Voided).

### Pengaman di PR dan PO

Berlaku untuk barang yang memiliki GRC aktif.

| Modul | Aturan |
|---|---|
| Purchase Request | Barang tidak bisa dikembalikan ke Pending |
| Purchase Order | PO atau barangnya tidak bisa dibatalkan |
| Purchase Order | Qty tidak boleh lebih kecil dari yang sudah diterima |
| Purchase Order | Unit harus sama dengan unit yang sudah diterima |

Dua aturan terakhir juga berlaku saat membuat PO untuk barang yang sudah datang. Keduanya hanya sementara, sampai qty dan unit di PO dikunci mengikuti PR di branch berikutnya.

### Rincian fitur

Role baru: `receiver`, dengan ketiga izin di bawah.

| ID | Fitur | Aktor | Izin |
|---|---|---|---|
| FR-1 | Dashboard Goods Received | Receiver | `goods_received:view` |
| FR-2, FR-3, FR-6 | Mencatat GRC dan foto surat jalan | Receiver | `goods_received:create` |
| FR-4 | Daftar dan detail GRC | Receiver | `goods_received:view` |
| FR-5 | Membatalkan GRC | Receiver | `goods_received:void` |

Goods Received adalah bagian tersendiri, terpisah dari Inventory, dengan layout seperti Purchasing. Menunya: **Goods Received** (dashboard dan pencatatan) dan **Goods Received List** (daftar dan detail). Menu Goods Received Notes dan GRC Report yang sekarang berisi "Coming soon" tidak dipakai di tahap ini.

#### 4.1 Dashboard Goods Received (FR-1)

- **Gambaran besar:** menampilkan barang yang menunggu diterima: nomor PR, requester, nama barang, qty PR, qty diterima, sisa, unit, serta nomor PO dan vendor jika sudah ada PO.
- **Hak akses:** `goods_received:view`.
- **Batasan:**
  - Hanya barang yang sudah diterima PR Admin, belum ditutup, dan belum diterima penuh.
  - Barang yang ditandai Unavailable oleh Purchasing tetap tampil beserta tandanya, dan boleh diterima jika ternyata datang.
  - Harga tidak ditampilkan.

```mermaid
flowchart TD
    A[Buka Goods Received] --> B[Cari barang, nomor PR, nomor PO, atau vendor]
    B --> C[Lihat sisa yang belum datang]
    C --> D[Pilih barang yang datang]
```

#### 4.2 Mencatat GRC (FR-2, FR-3, FR-6)

- **Gambaran besar:** receiver memilih barang yang datang, mengisi qty dan data kedatangan, mengupload foto surat jalan, lalu menyimpan.
- **Hak akses:** `goods_received:create`.
- **Batasan:**
  - Satu GRC untuk satu kedatangan dari satu vendor, dan boleh berisi barang dari beberapa PR atau PO.
  - Wajib: tanggal diterima, minimal satu barang, dan qty setiap barang.
  - Opsional: nomor surat jalan, foto surat jalan, dan catatan.
  - Qty lebih dari 0 dan tidak melebihi sisa. Nama dan unit mengikuti PR.
  - Tanggal diterima tidak boleh di masa depan.
  - Vendor terisi otomatis dari PO. Barang dari PO dengan vendor berbeda tidak bisa digabung. Jika belum ada PO, receiver memilih vendor dan boleh mengosongkannya.
  - Satu GRC boleh memiliki maksimal 5 foto, masing-masing maksimal 5 MB, berformat JPG, PNG, atau WEBP. Foto yang besar diperkecil otomatis. Di HP, foto bisa diambil langsung dari kamera.
  - Barang rusak atau salah tidak dihitung sebagai diterima, dan cukup ditulis di catatan.
  - Setelah disimpan, GRC tidak bisa diedit. Yang masih bisa ditambahkan hanya foto, selama GRC tidak dibatalkan. Foto yang sudah ada tidak bisa dihapus.

```mermaid
flowchart TD
    A[Pilih satu atau beberapa barang] --> B{Vendor PO-nya sama?}
    B -->|Tidak| A
    B -->|Ya, atau belum ada PO| C[Isi tanggal, qty, dan data lain]
    C --> D[Upload foto surat jalan jika ada]
    D --> E{Isian benar dan qty tidak melebihi sisa?}
    E -->|Tidak| C
    E -->|Ya| F[Simpan, nomor GRC dibuat]
```

#### 4.3 Daftar dan detail GRC (FR-4)

- **Gambaran besar:** receiver mencari GRC dan membuka detailnya: barang, qty, nomor PR, nomor PO, vendor, foto surat jalan, dan siapa yang mencatat.
- **Hak akses:** `goods_received:view`.
- **Batasan:** 20 GRC per halaman, yang terbaru di atas. Semua receiver melihat semua GRC. GRC yang dibatalkan tetap tampil beserta alasannya. Harga tidak ditampilkan.

```mermaid
flowchart TD
    A[Buka Goods Received List] --> B[Cari, saring, atau pindah halaman]
    B --> C[Pilih GRC]
    C --> D[Lihat detail dan foto surat jalan]
```

#### 4.4 Membatalkan GRC (FR-5)

- **Gambaran besar:** GRC yang salah catat dibatalkan, lalu dicatat ulang.
- **Hak akses:** `goods_received:void`. Semua receiver boleh membatalkan GRC, termasuk yang dicatat receiver lain.
- **Batasan:**
  - Yang dibatalkan adalah seluruh GRC, bukan satu barang di dalamnya.
  - Alasan wajib diisi, dan pembatalan tidak bisa diurungkan.
  - Data dan fotonya tetap disimpan.

```mermaid
flowchart TD
    A[Buka detail GRC] --> B[Isi alasan dan batalkan]
    B --> C[Qty kembali menjadi sisa]
    C --> D[Status barang di PR dihitung ulang]
    D --> E[Catat GRC baru jika perlu]
```

## ERD

`purchase_request_detail`, `purchase_order_detail`, dan `vendor` milik modul lain dan hanya ditampilkan untuk relasinya. Semua tabel ada di skema `inventory`. Kolom `created_by` dan `voided_by` terhubung ke `hr.users` dan tidak digambar.

```mermaid
erDiagram
    vendor |o--o{ goods_received : vendor_id
    goods_received ||--|{ goods_received_detail : gr_id
    goods_received ||--o{ goods_received_photo : gr_id
    purchase_request_detail ||--o{ goods_received_detail : prd_id
    purchase_request_detail ||--o{ purchase_order_detail : prd_id
```

### goods_received

| Key | Kolom | Keterangan |
|---|---|---|
| PK | gr_id | Dibuat otomatis, format `GR-000001` |
| FK | vendor_id | Boleh kosong |
| | received_date | Tidak boleh di masa depan |
| | delivery_note_no | Nomor surat jalan, boleh kosong |
| | remarks | Boleh kosong |
| FK | created_by | Otomatis |
| | created_at | Otomatis |
| FK | voided_by | Boleh kosong |
| | voided_at | Boleh kosong |
| | void_reason | Wajib jika dibatalkan |

### goods_received_detail

| Key | Kolom | Keterangan |
|---|---|---|
| PK | grd_id | |
| FK | gr_id | |
| FK | prd_id | Satu barang hanya sekali di satu GRC |
| | qty | Lebih dari 0, dalam unit PR |
| | remarks | Boleh kosong, misalnya "1 dus penyok" |

### goods_received_photo

| Key | Kolom | Keterangan |
|---|---|---|
| PK | photo_id | |
| FK | gr_id | |
| | file | Lokasi file foto |
| FK | created_by | Otomatis |
| | created_at | Otomatis |

Tabel lama `goods_received` dan `goods_received_detail` strukturnya berbeda. Usulannya sama seperti di modul PO, yaitu diganti nama menjadi `*_old`. Isi dan hal yang bergantung padanya diperiksa dulu sebelum backend.

## Catatan untuk bagian 13 dan 14

### Keputusan

| Keputusan | Alasan atau alternatif |
|---|---|
| Penerimaan berdasar `prd_id`, bukan PO | Barang bisa datang sebelum ada PO. `pod_id` tidak disimpan karena PO ditemukan lewat `prd_id` |
| `prd_id` tetap disimpan setelah PO dibuat | Asal barang tidak hilang. Ini mengganti rancangan ERD lama dan menjawab pertanyaan terbuka nomor 3 di design Purchase Request |
| Qty PR = qty PO = qty diterima, dan hanya PR Admin yang mengubah qty atau unit | Dipilih Veronica Yudisthiana. Alternatif: Purchasing mengubahnya di PO dan PR mengikuti, atau batas penerimaan memakai qty PO |
| Kerangka dasar dulu, penyesuaian qty dan status PO di branch berikutnya | Dipilih Veronica Yudisthiana. Status dihitung dari data, jadi bisa ditambahkan tanpa mengubah tabel penerimaan |
| Tidak terhubung ke stok dan SKU | Dipilih Veronica Yudisthiana |
| GRC dibatalkan, tidak diedit atau dihapus | Jejak tetap ada, dan tabel log terpisah tidak diperlukan |
| Gudang tidak dicatat | Modul ini belum menambah stok |
| Nama status Received dan Completed tetap | Sesuai design Purchase Request. Usulan nama "Received, PO Pending" tidak dipakai |
| Foto boleh menyusul, tetapi tidak bisa dihapus | Foto bisa lupa diupload, dan bukti yang sudah ada harus tetap ada |
| Batas foto mengikuti modul Assets, dengan pengecilan otomatis | Foto kamera HP bisa melebihi 5 MB |
| Barang Unavailable yang ternyata datang boleh diterima | Barangnya memang sudah ada; tandanya tetap terlihat |
| Barang rusak atau salah cukup ditulis di catatan | Alternatif: pencatatan khusus, bersama retur ke vendor |
| PR Admin boleh mengubah qty dan unit setelah ada PO atau GRC (branch berikutnya) | Qty tidak boleh di bawah yang sudah diterima, dan PO ikut berubah selama totalnya tidak di bawah yang sudah dibayar. Unit hanya boleh diubah selama belum ada barang yang diterima |

### Risiko

| Risiko | Penanganan |
|---|---|
| Qty atau unit di PO masih bisa berbeda dari PR. Contoh: PR 10 dan PO 12, maka hanya 10 yang bisa diterima | Diselesaikan di branch berikutnya, sebelum rilis ke live |
| Merge ke `main` pernah langsung masuk ke live | Tahan merge sampai branch berikutnya selesai, dan jalankan migrasi lebih dulu |

### Pertanyaan terbuka

Tidak ada. Lima pertanyaan sebelumnya sudah diputuskan saat design disetujui, dan hasilnya ada di tabel Keputusan.
