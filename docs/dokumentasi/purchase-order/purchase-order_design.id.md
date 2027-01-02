# Purchase Order: Design

Status: disetujui Veronica Yudisthiana pada 2027-01-02.

Dokumen ini mencatat hasil diskusi dan menjadi dasar saat build. Nomor bagian mengikuti struktur dokumentasi modul. Bagian 1 dan 5-11 ada di [purchase-order_architecture.id.md](purchase-order_architecture.id.md).

## 2. Ringkasan

Barang yang diterima PR Admin perlu dibelikan, tetapi saat ini purchase order (PO) tidak terhubung ke request, sehingga pembelian tidak bisa dilacak sampai ke permintaannya. Modul Purchase Order melanjutkan modul Purchase Request: Purchasing membuat PO langsung dari barang yang diminta, mengelola perubahan, pembatalan, dan pembayarannya, lalu menyediakan data PO untuk Goods Received. Dengan begitu setiap pembelian terhubung ke request asalnya dan bisa dilaporkan.

## 3. Latar belakang dan tujuan

### Tujuan

- Purchasing melihat semua barang yang perlu dibelikan di satu halaman dan membuat PO dari sana.
- Requester dan PR Admin mengetahui barang mana yang sudah dipesan.
- Pembatalan oleh vendor tercatat beserta alasannya.
- Pembayaran dan sisa tagihan setiap PO diketahui.
- Pembelian bisa dilaporkan menurut tanggal.

### Di luar cakupan

- Pembayaran PO lewat jalur expenses, yang masih dikembangkan. Saat ini pembayaran berdiri sendiri di halaman PO Payment.
- Penerimaan barang. Modul ini hanya menyediakan data PO untuk Goods Received.
- Barang yang datang tanpa PO. **Belum dibuat**, karena menunggu modul Goods Received; lihat pertanyaan terbuka nomor 1.
- Perhitungan nilai stok. Modul ini hanya menyimpan harga dan tanda `inc_cogs`.
- Menutup request. Itu hak PR Admin.

### Asumsi dan batasan

1. Setiap barang PO berasal dari barang PR yang sudah diterima PR Admin.
2. Status Received belum bisa dipakai, karena modul Goods Received belum siap.
3. Peran dan izin mengikuti aturan project rental.
4. Semua modul memakai aplikasi dan database yang sama, jadi data tidak dikirim antar modul tetapi dibaca lewat relasinya.
5. PO lama hanya data dummy dan boleh dihapus. Perubahannya dilakukan di tahap backend, lewat skrip yang disetujui Veronica Yudisthiana.
6. Barang bisa datang sebelum ada PO, dan tetap bisa dibuatkan PO. Alurnya disesuaikan setelah modul Goods Received dibuat; lihat pertanyaan terbuka nomor 1.

## 4. Kebutuhan

| ID | Kebutuhan | Jenis |
|---|---|---|
| FR-1 | Purchasing dapat melihat barang PR berstatus On Purchasing, dikelompokkan per request | Fungsional |
| FR-2 | Purchasing dapat membuat PO dari barang tersebut | Fungsional |
| FR-3 | Purchasing dapat melihat daftar dan detail PO | Fungsional |
| FR-4 | Purchasing dapat mengedit PO selama masih Awaiting Receipt | Fungsional |
| FR-5 | Purchasing dapat membatalkan PO atau salah satu barangnya, dan wajib mengisi alasan | Fungsional |
| FR-6 | Purchasing dapat menandai barang Unavailable, dan wajib mengisi alasan | Fungsional |
| FR-7 | Purchasing dapat mencatat dan membatalkan pembayaran PO | Fungsional |
| FR-8 | Purchasing dapat melihat dan mengunduh laporan pembelian menurut tanggal | Fungsional |
| FR-9 | Purchasing dapat mengelola vendor, owner, ship to, dan cost of accounting | Fungsional |
| FR-10 | Status barang PR mengikuti PO: Ordered selama ada PO aktif | Fungsional |
| FR-11 | Requester dan PR Admin dapat melihat nomor PO, alasan batal, dan alasan Unavailable, tanpa harga | Fungsional |
| FR-12 | Data PO tersedia untuk Goods Received | Fungsional |
| FR-13 | Setiap perubahan PO dicatat di log: siapa, kapan, serta nilai lama dan baru | Fungsional |
| FR-14 | Purchasing dapat mengunduh PO sebagai PDF untuk vendor | Fungsional |
| NFR-1 | Setiap aksi hanya bisa dilakukan user yang memiliki izinnya | Non-fungsional |
| NFR-2 | Daftar PO dibagi per halaman, 20 PO per halaman | Non-fungsional |
| NFR-3 | Melayani kurang dari 10 user Purchasing | Non-fungsional |
| NFR-4 | Isi log tidak bisa diedit atau dihapus | Non-fungsional |
| NFR-5 | Ketersediaan: target belum diputuskan | Non-fungsional |

### Status PO

Status dihitung dari data, tidak disimpan.

| Status | Kondisi |
|---|---|
| Awaiting Receipt | PO memiliki barang aktif dan belum diterima penuh |
| Cancelled | Semua barangnya dibatalkan |
| Received | Barang diterima penuh. Dipakai setelah modul Goods Received siap |

```mermaid
stateDiagram-v2
    state "Awaiting Receipt" as Waiting
    [*] --> Waiting: PO disimpan
    Waiting --> Waiting: edit
    Waiting --> Cancelled: semua barang dibatalkan
    Waiting --> Received: barang diterima penuh
```

### Status pembayaran

Status ini juga dihitung dan terpisah dari status PO.

| Status | Kondisi |
|---|---|
| Unpaid | Belum ada pembayaran |
| Partially Paid | Sudah ada pembayaran, tetapi outstanding masih lebih dari 0 |
| Paid | Outstanding 0 |

### Perhitungan

- **Amount due** = jumlah (qty × unit price) barang aktif + jumlah biaya lain. Jika PO Cancelled, amount due adalah 0.
- **Outstanding** = amount due − jumlah pembayaran yang tidak dibatalkan.
- Pajak dicatat sebagai biaya lain bernilai positif dan tidak masuk COGS, jadi `inc_cogs`-nya tidak dicentang. Diskon untuk seluruh PO dicatat sebagai biaya lain bernilai negatif. Diskon untuk satu barang langsung diperhitungkan di unit price.
- `inc_cogs` menandai biaya lain yang ikut membentuk biaya barang. Pembagiannya ke setiap barang mengikuti nilai barang dan dihitung nanti bersama Goods Received.

### Hubungan antar modul

Garis penuh dibuat di modul ini. Garis putus-putus belum dibuat.

```mermaid
flowchart LR
    subgraph PR[Purchase Request]
        A[Barang diterima PR Admin]
        B[Status barang di PR]
        C[PR Admin menutup barang]
    end
    subgraph PO[Purchase Order]
        D[PO Request List]
        E[Purchase Order]
        F[PO Payment]
        G[PO Report]
        M[Vendor, owner, ship to, COA]
        U[Tanda Unavailable]
    end
    subgraph GR[Goods Received]
        H[Penerimaan barang]
    end
    X[Expenses]

    A -->|On Purchasing| D
    D -->|buat PO| E
    D -->|barang tidak tersedia| U
    M --> E
    E --> F
    E --> G
    E -->|PO aktif: Ordered| B
    E -->|PO batal: On Purchasing| D
    U -->|tanda dan alasan| B
    B --> C
    E -.->|data PO| H
    H -.->|Received| E
    H -.->|status penerimaan| B
    A -.->|barang datang tanpa PO| H
    X -.->|jalur pembayaran| F
```

| Dari | Ke | Data | Terhubung lewat | Keadaan |
|---|---|---|---|---|
| Purchase Request | Purchase Order | Barang yang diterima PR Admin | `prd_id` | Dibuat di modul ini |
| Purchase Order | Purchase Request | Ordered, nomor PO, alasan batal, tanda Unavailable | `prd_id` | Dibuat di modul ini |
| Purchase Order | Goods Received | PO dan barang yang menunggu diterima | `pod_id` | Datanya disediakan; halamannya menunggu modul Goods Received |
| Goods Received | Purchase Order dan Purchase Request | Status penerimaan | `pod_id` | Belum dibuat |
| Purchase Request | Goods Received | Barang yang datang tanpa PO | `prd_id` | Belum dibuat |
| Expenses | Purchase Order | Pembayaran PO | Belum ditentukan | Belum dibuat |

Semua modul memakai database yang sama. Setiap modul hanya mengubah datanya sendiri, dan modul lain membacanya.

### Hubungan dengan Purchase Request

| Kejadian di PO | Status barang di PR |
|---|---|
| Belum ada PO aktif | On Purchasing |
| PO dibuat | Ordered |
| PO atau barangnya dibatalkan | Kembali ke On Purchasing, dengan keterangan pembatalan |
| Ditandai Unavailable | Tetap On Purchasing, dengan tanda dan alasannya |

Setelah pembatalan atau tanda Unavailable, Purchasing dapat membuat PO baru, atau PR Admin menutup barangnya. Purchasing tidak dapat menutup request.

### Rincian fitur

| ID | Fitur | Aktor | Izin |
|---|---|---|---|
| FR-1 | PO Request List | Purchasing | `purchase_order:view` |
| FR-2 | Membuat PO | Purchasing | `purchase_order:create` |
| FR-3 | Daftar dan detail PO | Purchasing | `purchase_order:view` |
| FR-4 | Mengedit PO | Purchasing | `purchase_order:edit` |
| FR-5 | Membatalkan PO atau barangnya | Purchasing | `purchase_order:cancel` |
| FR-6 | Menandai Unavailable | Purchasing | `purchase_order:create` |
| FR-7 | PO Payment | Purchasing | `purchase_order:payment` |
| FR-8 | PO Report | Purchasing | `purchase_order:report` |
| FR-9 | Mengelola data master | Purchasing | `purchasing_master:manage` |

#### 4.1 PO Request List dan membuat PO (FR-1, FR-2)

- **Gambaran besar:** satu halaman dengan dua bagian. Bagian kiri menampilkan request beserta barangnya yang On Purchasing. Bagian kanan adalah form PO baru. Tombol **+** di barang memasukkan barang itu ke form, dan tombol **+** di request memasukkan semua barangnya.
- **Hak akses:** `purchase_order:view` untuk melihat, `purchase_order:create` untuk membuat PO.
- **Batasan:**
  - Satu PO untuk satu vendor, dan boleh berisi barang dari beberapa request.
  - Satu barang PR hanya boleh ada di satu PO aktif. Jika qty yang dipesan lebih kecil dari yang diminta, sisanya membutuhkan request baru.
  - Nama, qty, dan unit disalin dari PR dan boleh diubah di PO. Data asli di PR tidak berubah.
  - PO wajib memiliki vendor, owner, ship to, tanggal, mata uang, kurs, purchase type, dan minimal satu barang.
  - Setiap barang wajib memiliki nama, qty, unit, unit price, dan COA. SKU opsional.
  - Setiap biaya lain wajib memiliki COA dan amount.
  - Tidak ada draft atau persetujuan. PO langsung Awaiting Receipt saat disimpan.

```mermaid
flowchart TD
    A[Buka PO Request List] --> B[Tekan + pada barang atau request]
    B --> C[Barang masuk ke form PO]
    C --> D[Isi vendor, owner, ship to, harga, dan COA]
    D --> E[Tambah biaya lain jika ada]
    E --> F{Isian wajib lengkap?}
    F -->|Tidak| D
    F -->|Ya| G[Simpan]
    G --> H[PO Awaiting Receipt, barang PR menjadi Ordered]
```

#### 4.2 Daftar dan detail PO (FR-3)

- **Gambaran besar:** Purchasing mencari PO dan membuka detailnya: barang, nomor PR, biaya lain, pembayaran, dan riwayat perubahan.
- **Hak akses:** `purchase_order:view`.
- **Batasan:** 20 PO per halaman, yang terbaru di atas. PO yang dibatalkan tetap tampil.
- **Unduh PO (FR-14):** tombol **Download PO** di detail membuka dokumen PO ukuran A4 yang bisa disimpan sebagai PDF.
  - Isi: data owner sebagai kop, vendor, ship to, tanggal, payment method, mata uang, barang aktif, biaya lain, total, catatan, dan pembuat PO.
  - COA, kurs, pembayaran, nomor PR, dan barang yang dibatalkan tidak dicantumkan.
  - PO yang dibatalkan tidak bisa diunduh.
  - Tampilannya masih versi sederhana dan akan diubah Veronica Yudisthiana di v1.

```mermaid
flowchart TD
    A[Buka Purchase Order List] --> B[Cari, saring, atau pindah halaman]
    B --> C[Pilih PO]
    C --> D[Lihat detail dan riwayatnya]
```

#### 4.3 Mengedit PO (FR-4)

- **Gambaran besar:** Purchasing memperbaiki data PO, barang, dan biaya lainnya.
- **Hak akses:** `purchase_order:edit`.
- **Batasan:**
  - Hanya selama PO Awaiting Receipt.
  - Barang yang sudah dibatalkan tidak bisa diedit.
  - Barang yang tidak jadi dibeli dibatalkan dengan alasan, bukan dihapus.
  - Amount due tidak boleh menjadi lebih kecil dari yang sudah dibayar.

```mermaid
flowchart TD
    A[Buka PO] --> B{Awaiting Receipt?}
    B -->|Tidak| C[PO terkunci]
    B -->|Ya| D[Ubah data]
    D --> E{Amount due di bawah yang sudah dibayar?}
    E -->|Ya| D
    E -->|Tidak| F[Simpan dan catat di log]
```

#### 4.4 Membatalkan PO atau barangnya (FR-5)

- **Gambaran besar:** jika vendor membatalkan, Purchasing membatalkan satu barang atau seluruh PO. Barangnya kembali ke PO Request List beserta keterangan pembatalannya.
- **Hak akses:** `purchase_order:cancel`.
- **Batasan:**
  - Hanya selama PO Awaiting Receipt. Alasan wajib diisi.
  - PO yang memiliki pembayaran tidak bisa dibatalkan seluruhnya sebelum pembayarannya dibatalkan.
  - Membatalkan satu barang tidak boleh membuat amount due lebih kecil dari yang sudah dibayar.
  - Data yang dibatalkan tetap disimpan dan pembatalannya tidak bisa diurungkan. Untuk memesan lagi, buat PO baru.

```mermaid
flowchart TD
    A[Buka PO] --> B[Pilih satu barang atau seluruh PO]
    B --> C{Terhalang pembayaran?}
    C -->|Ya| D[Batalkan pembayarannya dulu]
    C -->|Tidak| E[Isi alasan dan batalkan]
    E --> F[Barang PR kembali ke On Purchasing]
    F --> G[Purchasing membuat PO baru]
    F --> H[PR Admin menutup barang]
```

#### 4.5 Menandai Unavailable (FR-6)

- **Gambaran besar:** jika barang tidak tersedia sebelum ada PO, Purchasing menandainya dengan alasan. PR Admin melihat tanda itu dan memutuskan apakah barangnya ditutup.
- **Hak akses:** `purchase_order:create`.
- **Batasan:** hanya barang On Purchasing. Status barang tidak berubah. Jika barang ternyata tersedia, tandanya dicabut sebelum PO dibuat, dan riwayatnya tetap tersimpan.

```mermaid
flowchart TD
    A[Pilih barang di PO Request List] --> B[Isi alasan dan tandai Unavailable]
    B --> C[Tanda terlihat oleh PR Admin dan requester]
    C --> D{Barang ternyata tersedia?}
    D -->|Ya| E[Cabut tanda, lalu buat PO]
    D -->|Tidak| F[PR Admin menutup barang]
```

#### 4.6 PO Payment (FR-7)

- **Gambaran besar:** satu halaman untuk mencatat pembayaran. PO dipilih dari drawer yang berisi PO dengan outstanding. Satu PO bisa dibayar beberapa kali.
- **Hak akses:** `purchase_order:payment`.
- **Batasan:**
  - Isian: PO, `cj_id`, amount, tanggal bayar, dan remarks. Hanya remarks yang opsional.
  - `cj_id` berupa teks biasa, tidak terhubung ke data lain dan tidak harus unik.
  - Amount lebih dari 0, tidak melebihi outstanding, dan memakai mata uang PO.
  - Pembayaran yang salah dibatalkan dengan alasan, tidak dihapus.

```mermaid
flowchart TD
    A[Buka PO Payment] --> B[Pilih PO dari drawer]
    B --> C[Isi cj_id, amount, dan tanggal bayar]
    C --> D{Amount melebihi outstanding?}
    D -->|Ya| C
    D -->|Tidak| E[Simpan]
    E --> F{Outstanding 0?}
    F -->|Ya| G[PO Paid dan hilang dari drawer]
    F -->|Tidak| H[PO Partially Paid dan tetap di drawer]
```

#### 4.7 PO Report (FR-8)

- **Gambaran besar:** laporan pembelian menurut `order_date`. User mengisi tanggal dari dan sampai, lalu melihat atau mengunduhnya sebagai PDF. Pada 2027-01-02 Veronica Yudisthiana memutuskan PDF saja, tanpa Excel.
- **Hak akses:** `purchase_order:report`.
- **Batasan:**
  - Satu baris per barang PO. Biaya lain tampil sebagai baris sendiri, supaya total laporan sama dengan total PO.
  - Kolom: tanggal, nomor PO, nomor PR, vendor, owner, purchase type, COA, nama barang, qty, unit, harga, total, mata uang, kurs, dan total dalam rupiah.
  - Barang yang dibatalkan dan biaya lain dari PO Cancelled tidak ikut dihitung.

```mermaid
flowchart TD
    A[Buka PO Report] --> B[Isi tanggal dari dan sampai]
    B --> C[Lihat laporan]
    C --> D[Unduh PDF]
```

#### 4.8 Mengelola data master (FR-9)

- **Gambaran besar:** halaman untuk vendor, owner, ship to, dan cost of accounting (COA). Datanya dipakai berulang kali di PO.
- **Hak akses:** `purchasing_master:manage`.
- **Batasan:** data yang belum pernah dipakai boleh dihapus. Data yang sudah dipakai hanya bisa dinonaktifkan: tidak muncul lagi di pilihan PO baru, tetapi PO lama tetap lengkap.

```mermaid
flowchart TD
    A[Buka halaman data master] --> B{Aksi?}
    B -->|Tambah atau edit| C[Isi data dan simpan]
    B -->|Hapus| D{Sudah pernah dipakai?}
    D -->|Tidak| E[Hapus]
    D -->|Ya| F[Nonaktifkan]
```

## ERD

`purchase_request_detail` dan `goods_received_detail` milik modul lain dan hanya ditampilkan untuk relasinya. Semua tabel baru ada di skema `inventory`, kecuali `cost_of_accounting` di skema `finance`. Kolom `created_by`, `cancelled_by`, `cleared_by`, dan `user_id` terhubung ke `hr.users`, dan tidak digambar.

```mermaid
erDiagram
    vendor ||--o{ purchase_order : vendor_id
    owner ||--o{ purchase_order : owner_id
    ship_to ||--o{ purchase_order : ship_to_id
    purchase_order ||--|{ purchase_order_detail : po_id
    purchase_order ||--o{ purchase_order_other_fee : po_id
    purchase_order ||--o{ purchase_order_payment : po_id
    purchase_order ||--o{ purchase_order_log : po_id
    purchase_order_detail |o--o{ purchase_order_log : pod_id
    purchase_request_detail ||--o{ purchase_order_detail : prd_id
    purchase_request_detail ||--o{ purchase_item_unavailable : prd_id
    sku |o--o{ purchase_order_detail : sku_id
    cost_of_accounting ||--o{ purchase_order_detail : coa_id
    cost_of_accounting ||--o{ purchase_order_other_fee : coa_id
    purchase_order_detail |o--o{ goods_received_detail : pod_id
```

### purchase_order

| Key | Kolom | Keterangan |
|---|---|---|
| PK | po_id | Dibuat otomatis, format `PO-000001` |
| FK | vendor_id | |
| FK | owner_id | |
| FK | ship_to_id | |
| | order_date | |
| | currency | |
| | exchange_rate | Kurs ke rupiah, lebih dari 0 |
| | purchase_type | `rental`, `maintenance`, `manufacture` |
| | payment_method | `Cash`, `Bank Transfer`, `Credit Term`, `Company Card` |
| | remarks | Boleh kosong |
| FK | created_by | Otomatis |
| | created_at | Otomatis |

### purchase_order_detail

| Key | Kolom | Keterangan |
|---|---|---|
| PK | pod_id | |
| FK | po_id | |
| FK | prd_id | Hanya boleh ada di satu barang PO aktif |
| FK | sku_id | Boleh kosong |
| FK | coa_id | |
| | item_name | |
| | qty | Lebih dari 0 |
| | unit | |
| | unit_price | Harga dari vendor, 0 atau lebih |
| | remarks | Boleh kosong |
| FK | cancelled_by | Boleh kosong |
| | cancelled_at | Boleh kosong |
| | cancel_reason | Wajib jika dibatalkan |

### purchase_order_other_fee

| Key | Kolom | Keterangan |
|---|---|---|
| PK | fee_id | |
| FK | po_id | |
| FK | coa_id | |
| | amount | Boleh negatif, untuk diskon |
| | inc_cogs | Ya atau tidak |

### purchase_order_payment

| Key | Kolom | Keterangan |
|---|---|---|
| PK | payment_id | |
| FK | po_id | |
| | cj_id | Teks biasa |
| | amount | Lebih dari 0, dalam mata uang PO |
| | payment_date | |
| | remarks | Boleh kosong |
| FK | created_by | Otomatis |
| | created_at | Otomatis |
| FK | cancelled_by | Boleh kosong |
| | cancelled_at | Boleh kosong |
| | cancel_reason | Wajib jika dibatalkan |

### purchase_item_unavailable

| Key | Kolom | Keterangan |
|---|---|---|
| PK | unavailable_id | |
| FK | prd_id | Hanya satu tanda aktif per barang |
| | reason | |
| FK | created_by | Otomatis |
| | created_at | Otomatis |
| FK | cleared_by | Boleh kosong |
| | cleared_at | Boleh kosong |

### purchase_order_log

| Key | Kolom | Keterangan |
|---|---|---|
| PK | log_id | |
| FK | po_id | |
| FK | pod_id | Boleh kosong; kosong jika yang berubah bukan barang |
| | action | Daftar nilainya ditentukan di architecture |
| | changes | Nilai lama dan baru |
| FK | user_id | Siapa yang mengubah |
| | created_at | Otomatis |

### owner

| Key | Kolom | Keterangan |
|---|---|---|
| PK | owner_id | |
| | name | |
| | address | |
| | npwp | |
| | phone | |
| | is_active | |

### ship_to

| Key | Kolom | Keterangan |
|---|---|---|
| PK | ship_to_id | |
| | address_name | |
| | type | `workshop`, `other` |
| | address | |
| | is_active | |

### finance.cost_of_accounting

| Key | Kolom | Keterangan |
|---|---|---|
| PK | coa_id | |
| | category_1 | |
| | category_2 | |
| | category_3 | |
| | name | |
| | remarks | Boleh kosong |
| | is_active | |

Tabel `vendor` sudah ada dan sudah memiliki `is_active`, jadi strukturnya tidak berubah.

## Perubahan pada modul Purchase Request

Struktur tabel Purchase Request tidak berubah. Yang berubah:

- Barang yang memiliki PO aktif ditampilkan sebagai Ordered, sesuai design yang sudah disetujui.
- Barang yang memiliki PO aktif tidak bisa dikembalikan ke Pending, sesuai design yang sudah disetujui.
- **Batasan baru:** PR Admin tidak bisa menutup barang yang memiliki PO aktif. Barang yang datang sebagian dibahas bersama Goods Received.
- **Tampilan baru:** nomor PO, alasan batal, dan tanda Unavailable.

Ini juga menjawab pertanyaan terbuka nomor 2 di design Purchase Request: karena satu barang hanya untuk satu PO aktif, sisi PO dianggap lengkap begitu barang memiliki PO aktif.

## Catatan untuk bagian 13 dan 14

### Keputusan

| Keputusan | Alasan atau alternatif |
|---|---|
| Ordered dihitung dari PO aktif, tidak ditulis ke tabel PR | Status tidak bisa berbeda antar modul. Jejak pembatalan tetap ada karena PO tidak dihapus |
| Purchasing hanya membatalkan PO, PR Admin yang menutup barang | Dipilih Veronica Yudisthiana. Alternatif: Purchasing dapat menutup barang |
| Satu barang PR untuk satu PO aktif | Unit boleh diubah di PO, jadi sisa qty tidak selalu bisa dihitung. Alternatif: satu barang dipecah ke beberapa PO |
| Cancelled disimpan di barang PO, Unavailable di tabel sendiri | Cancelled milik barang PO, Unavailable milik barang PR dan bisa berulang. Alternatif: satu tabel gabungan |
| Pajak dan diskon dicatat sebagai biaya lain | Dipilih Veronica Yudisthiana, karena tidak selalu ada |
| `unit_price` tetap harga vendor, biaya barang dihitung terpisah | Diskon dan ongkir tidak mengubah harga asli |
| Data master dinonaktifkan, tidak dihapus jika sudah dipakai | PO lama tetap lengkap |
| Nama tabel `finance.cost_of_accounting` | Dipilih Veronica Yudisthiana |

### Pertanyaan terbuka

1. **Penerimaan tanpa PO:** barang bisa datang sebelum ada PO dan masih bisa dibuatkan PO. Design Purchase Request sudah punya status untuk keadaan ini, yaitu Received. Usulan nama yang lebih jelas: **Received, PO Pending**. Setelah modul Goods Received dibuat, kembali ke dokumen ini untuk memutuskan nama statusnya, menampilkan barang itu di PO Request List, dan menghubungkan penerimaannya ke PO yang dibuat belakangan.
2. **Penerimaan sebagian:** kapan PO Received jika barang datang kurang atau lebih. Diputuskan bersama modul Goods Received.
3. **Tabel PO lama:** diputuskan di architecture, yaitu diganti nama menjadi `*_old`.
4. **Database live:** belum diperiksa. Dilakukan sebelum rilis ke live.

### Hasil pemeriksaan staging

Dibaca dari `company_staging` pada 2027-01-02, tanpa mengubah apa pun.

- Skema `finance` sudah ada dan berisi tabel expenses dan sales. Tabel `cost_of_accounting` belum ada, begitu juga tabel `owner` dan `ship_to` di skema `inventory`.
- Tabel PO lama berisi 7 PO, 12 barang, dan 1 biaya lain. Tabel `vendor` berisi 342 vendor dan tetap dipakai.
- Tabel `purchase_order_grd_match` (kosong) serta view `v_allocation_value` dan `v_sku_avg_cost` bergantung pada tabel PO lama. View `v_stock_value` memakai `v_sku_avg_cost`. Kode project ini tidak memakai semuanya.
- Biaya lain di tabel lama tidak boleh negatif. Tabel baru harus mengizinkannya untuk diskon.
- Izin `purchase_order:*` belum terdaftar di `access.permission`, dan belum ada role untuk Purchasing. Nama yang dipakai: `purchasing`, mengikuti pola `requester` dan `admin_pr`.
