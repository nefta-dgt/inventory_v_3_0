# Purchase Order: System Design Document

Dokumen ini menggabungkan [design](purchase-order_design.id.md) dan [architecture](purchase-order_architecture.id.md), disesuaikan dengan hasil akhir. Jika isinya berbeda, dokumen ini yang berlaku.

## 1. Informasi dokumen

| Item | Isi |
|---|---|
| Penulis | Claude, dari hasil diskusi dengan Veronica Yudisthiana |
| Reviewer | Veronica Yudisthiana (pemilik project) |
| Status | Versi 1.0 disetujui Veronica Yudisthiana pada 2027-01-02. Perubahan versi 1.1, yaitu pengaman untuk barang yang sudah diterima, **belum disetujui** |
| Versi | 1.1 |
| Tanggal | 2027-01-02 |
| Keadaan modul | Selesai dibuat dan terpasang di database staging; pengujian di staging baru sebagian (bagian 12); belum di live |

## 2. Ringkasan

Barang yang diterima PR Admin perlu dibelikan, tetapi sebelumnya purchase order (PO) tidak terhubung ke request, sehingga pembelian tidak bisa dilacak sampai ke permintaannya. Modul Purchase Order melanjutkan modul Purchase Request: Purchasing membuat PO langsung dari barang yang diminta, mengelola perubahan, pembatalan, dan pembayarannya, lalu menyediakan data PO untuk Goods Received. Dengan begitu setiap pembelian terhubung ke request asalnya dan bisa dilaporkan.

## 3. Latar belakang dan tujuan

### Tujuan

- Purchasing melihat semua barang yang perlu dibelikan di satu halaman dan membuat PO dari sana.
- Requester dan PR Admin mengetahui barang mana yang sudah dipesan.
- Pembatalan oleh vendor tercatat beserta alasannya.
- Pembayaran dan sisa tagihan setiap PO diketahui.
- Pembelian bisa dilaporkan menurut tanggal.

### Di luar cakupan

- Pembayaran PO lewat jalur expenses, yang masih dikembangkan. Saat ini pembayaran berdiri sendiri di halaman PO Payment.
- Penerimaan barang, termasuk barang yang datang tanpa PO. Itu dicatat di modul [Goods Received](../goods-received/goods-received_design.id.md).
- Perhitungan nilai stok. Modul ini hanya menyimpan harga dan tanda `inc_cogs`.
- Menutup request. Itu hak PR Admin.

### Asumsi dan batasan

1. Setiap barang PO berasal dari barang PR yang sudah diterima PR Admin.
2. Status Received di PO belum dipakai. Status itu dibuat di branch setelah Goods Received.
3. Peran dan izin mengikuti aturan project rental.
4. Semua modul memakai aplikasi dan database yang sama, jadi data tidak dikirim antar modul tetapi dibaca lewat relasinya.
5. PO lama di staging hanya data dummy. Tabelnya disimpan dengan nama `*_old` dan tidak ditampilkan di aplikasi.
6. Barang bisa datang sebelum ada PO, dan tetap bisa dibuatkan PO. Qty dan unitnya lalu mengikuti aturan di bagian 4.3.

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

Semua kebutuhan fungsional sudah dibuat. Yang belum terpenuhi seluruhnya di versi ini:

- **FR-12:** data PO dibaca modul Goods Received.
- **Status Received** belum muncul di PO, karena dibuat di branch berikutnya.
- **NFR-5:** targetnya belum diputuskan; lihat bagian 14.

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
| Unpaid | Belum ada pembayaran, dan outstanding lebih dari 0 |
| Partially Paid | Sudah ada pembayaran, tetapi outstanding masih lebih dari 0 |
| Paid | Outstanding 0, termasuk PO bernilai 0 |

### Perhitungan

- **Amount due** = jumlah (qty × unit price, dibulatkan ke 2 desimal per barang) barang aktif + jumlah biaya lain. Jika PO Cancelled, amount due adalah 0.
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
| Purchase Order | Goods Received | Nomor PO dan vendor barang yang menunggu diterima | `prd_id` | Dibuat di modul Goods Received |
| Goods Received | Purchase Order | Qty yang sudah diterima, untuk pengaman PO | `prd_id` | Dibuat; status Received di PO belum |
| Purchase Request | Goods Received | Barang yang diterima PR Admin, dengan atau tanpa PO | `prd_id` | Dibuat di modul Goods Received |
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
  - Untuk barang yang sudah diterima, qty tidak boleh di bawah jumlah yang diterima dan unit harus sama dengan unit di PR. Aturan ini juga berlaku saat membuat PO. GRC yang dibatalkan tidak dihitung.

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
  - Barang yang sudah diterima tidak bisa dibatalkan, dan PO yang memuatnya tidak bisa dibatalkan seluruhnya, sebelum GRC-nya dibatalkan.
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

- **Gambaran besar:** laporan pembelian menurut `order_date`. User mengisi tanggal dari dan sampai, lalu melihat atau mengunduhnya sebagai PDF.
- **Hak akses:** `purchase_order:report`.
- **Batasan:**
  - Satu baris per barang PO. Biaya lain tampil sebagai baris sendiri, supaya total laporan sama dengan total PO.
  - Kolom: tanggal, nomor PO, nomor PR, vendor, owner, purchase type, COA, nama barang, qty, unit, harga, total, mata uang, kurs, dan total dalam rupiah.
  - Rentang tanggal maksimal 366 hari.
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

### Perubahan pada modul Purchase Request

Struktur tabel Purchase Request tidak berubah. Yang berubah:

- Barang yang memiliki PO aktif ditampilkan sebagai Ordered, sesuai design yang sudah disetujui.
- Barang yang memiliki PO aktif tidak bisa dikembalikan ke Pending, sesuai design yang sudah disetujui.
- **Batasan baru:** PR Admin tidak bisa menutup barang yang memiliki PO aktif. Barang yang datang sebagian dibahas bersama Goods Received.
- **Tampilan baru:** nomor PO, alasan batal, dan tanda Unavailable.

Ini juga menjawab pertanyaan terbuka nomor 2 di design Purchase Request: karena satu barang hanya untuk satu PO aktif, sisi PO dianggap lengkap begitu barang memiliki PO aktif.

## 5. Arsitektur

```mermaid
flowchart LR
    B[Browser] --> W[Web: React]
    W -->|/api/purchasing| A[API: Express]
    A --> C[core: login, izin, koneksi database]
    A --> M[modul purchasing]
    A --> Q[modul purchase-request]
    M -->|baca dan tulis| I[(inventory: tabel PO, vendor, owner, ship_to)]
    M -->|baca dan tulis| F[(finance: cost_of_accounting)]
    M -->|baca| P[(inventory: tabel PR, sku)]
    Q -->|baca dan tulis| P
    Q -->|baca| I
    C -->|baca| X[(access: izin)]
```

| Komponen | Lokasi | Peran |
|---|---|---|
| Halaman web | `web/src/pages/purchase-order/` dan `web/src/pages/purchasing-master/` | Tampilan untuk Purchasing |
| Modul API | `api/src/modules/purchasing/` | Validasi, aturan, dan akses database modul ini |
| Modul Purchase Request | `api/src/modules/purchase-request/`, `web/src/pages/purchase-request/` | Menampilkan Ordered, nomor PO, alasan batal, dan Unavailable |
| Kode API bersama | `api/src/core/` | Login, pengecekan izin, koneksi database |
| Database | PostgreSQL, skema `inventory` dan `finance` | Data PO dan data master |

**Teknologi:** yang sudah dipakai project: Express 5, TypeScript, `pg`, `zod`, React 19, React Router 7, Vite, Tailwind CSS 4. Tidak ada dependensi baru: PDF dibuat lewat fitur cetak browser.

### Halaman

| Alamat | Halaman | Izin |
|---|---|---|
| `/purchasing/request-list` | PO Request List dan form PO (split view) | `purchase_order:view`; form butuh `purchase_order:create` |
| `/purchasing/purchase-order` | Purchase Order List | `purchase_order:view` |
| `/purchasing/purchase-order/:po_id` | Detail, pembatalan, pembayaran, dan riwayat | `purchase_order:view` |
| `/purchasing/purchase-order/:po_id/edit` | Edit PO | `purchase_order:edit` |
| `/purchasing/purchase-order/:po_id/document` | Dokumen PO ukuran A4. Disimpan sebagai PDF lewat fitur cetak browser, tanpa pustaka tambahan | `purchase_order:view` |
| `/purchasing/report/document?from=&to=` | Dokumen laporan ukuran A4 mendatar, disimpan sebagai PDF dengan cara yang sama | `purchase_order:report` |
| `/purchasing/payment` | PO Payment | `purchase_order:payment` |
| `/purchasing/report` | PO Report | `purchase_order:report` |
| `/purchasing/vendor` | Vendor | `purchasing_master:manage` |
| `/purchasing/owner` | Owner | `purchasing_master:manage` |
| `/purchasing/ship-to` | Ship To | `purchasing_master:manage` |
| `/purchasing/cost-of-accounting` | Cost of Accounting | `purchasing_master:manage` |

Halaman memakai tema terang Purchasing yang sudah ada. Di layar sempit, split view menjadi dua bagian bersusun: daftar di atas dan form di bawah.

PO Request List, daftar dan detail PO, PO Payment, serta halaman data master mengambil data terbaru setiap 15 detik selama halamannya terlihat, sama seperti modul Purchase Request. Isian form yang sedang diketik tidak hilang. Jika barang yang sudah masuk form tidak lagi tersedia, barang itu diberi tanda.

### Hubungan dengan modul Purchase Request

- Antar modul tidak saling meng-import kode; ini diperiksa dengan `npm run lint:modules`. Setiap modul membaca tabel modul lain lewat SQL, dan hanya menulis ke tabelnya sendiri.
- **PO aktif** sebuah barang adalah baris `purchase_order_detail` dengan `prd_id` itu dan `cancelled_at` kosong.
- **Penguncian:** sebelum menautkan data ke sebuah `prd_id`, modul ini mengunci baris `purchase_request` yang memuatnya, lalu memastikan status barangnya `accepted`. Modul Purchase Request mengunci baris yang sama untuk setiap perubahannya, jadi barang tidak mungkin dikembalikan atau ditutup pada saat PO-nya dibuat. Architecture Purchase Request menyebut baris barang yang dikunci; yang benar baris request-nya, karena itu yang dikunci kodenya.
- **Urutan penguncian:** baris PO dulu, lalu baris request menurut urutan `pr_id`. Urutan yang tetap mencegah dua proses saling menunggu.

Perubahan di modul Purchase Request:

| Bagian | Perubahan |
|---|---|
| Status yang ditampilkan | `accepted` menjadi `ordered` jika ada PO aktif, selain itu `on_purchasing` |
| Filter status | Tambah `ordered`; `on_purchasing` hanya memuat barang tanpa PO aktif |
| Response barang | Tambah `po_id`, `po_cancellations[]` (nomor PO, alasan, waktu), dan `unavailable` (alasan, waktu), tanpa harga |
| `return` dan `close` | 409 jika ada PO aktif |
| Dokumen modul | `purchase-request_documentation.id.md` disesuaikan menjadi versi 1.1. Design dan architecture Purchase Request tidak diubah |

## 6. Alur sistem

### Alur utama

```mermaid
sequenceDiagram
    actor U as Purchasing
    participant A as API
    participant D as Database
    U->>A: Buka PO Request List
    A-->>U: Barang accepted tanpa PO aktif
    U->>A: Simpan PO
    A->>A: Cek izin dan validasi
    A->>D: Kunci request, pastikan barang accepted dan belum dipesan
    A->>D: Simpan PO, barang, biaya lain, dan log dalam satu transaksi
    A-->>U: PO Awaiting Receipt
    Note over A,D: Barang PR kini tampil sebagai Ordered
    U->>A: Catat pembayaran
    A->>D: Kunci PO, hitung outstanding, simpan pembayaran dan log
    A-->>U: PO terbaru dengan sisa tagihan
```

Setiap aksi yang mengubah data mengikuti langkah yang sama: cek izin, validasi, mulai transaksi, kunci baris, cek keadaan saat ini, ubah data, tambah log, lalu commit.

### Alur pembatalan

```mermaid
sequenceDiagram
    actor U as Purchasing
    participant A as API
    participant D as Database
    U->>A: Batalkan barang atau PO, dengan alasan
    A->>D: Kunci PO dan request barangnya, baca penerimaan, hitung total setelah pembatalan
    alt Barang sudah diterima
        A-->>U: 409, batalkan GRC-nya dulu
    else Total di bawah yang sudah dibayar
        A-->>U: 409, batalkan pembayarannya dulu
    else Boleh
        A->>D: Tandai barang cancelled dan tambah log
        A-->>U: PO terbaru
        Note over A,D: Barang PR kembali tampil On Purchasing
    end
```

### Aturan perhitungan

- Nilai satu barang = qty × unit price, dibulatkan ke 2 desimal. Pembulatan dilakukan per barang, supaya outstanding bisa tepat 0.
- Amount due = jumlah nilai barang aktif + jumlah biaya lain. PO Cancelled bernilai 0.
- Amount due tidak boleh negatif.
- Payment status: Paid jika outstanding 0, termasuk PO bernilai 0; Unpaid jika belum ada pembayaran; selain itu Partially Paid.
- Nilai rupiah = nilai × `exchange_rate`, dibulatkan ke 2 desimal.
- Semua perhitungan resmi dilakukan di database. Angka di form hanya pratinjau.

### Alur gagal

| Situasi | Hasil |
|---|---|
| Data tidak valid atau kurang | 400; tidak ada yang disimpan dan isian form tetap ada |
| Sesi habis | 401; user login lagi |
| Tidak punya izin | 403 |
| PO, barang, atau data master tidak ada | 404 |
| Barang sudah dipesan di PO lain, dikembalikan ke Pending, atau ditutup PR Admin | 409; pesan menyebut nama barangnya |
| Barang berubah di PR setelah dimasukkan ke form | 409; user memuat data terbaru |
| Barang masih bertanda Unavailable | 409; tandanya dicabut dulu |
| PO berubah setelah terakhir dimuat | 409; halaman detail menampilkan isi terbaru, sedangkan halaman edit meminta user memuat ulang |
| Mengedit PO Cancelled atau barang yang sudah batal | 409 |
| Edit atau pembatalan membuat amount due di bawah yang sudah dibayar | 409 |
| Membuat atau mengedit PO dengan qty di bawah yang sudah diterima, atau unit yang berbeda dari PR | 409; pesan menyebut nama barangnya |
| Membatalkan barang yang sudah diterima | 409; pesan menyebut nomor GRC |
| Pembayaran melebihi outstanding, termasuk jika dua orang mencatat bersamaan | 409 |
| Menghapus data master yang sudah dipakai | 409; user diarahkan untuk menonaktifkan |
| Gagal saat menyimpan | 500; seluruh transaksi dibatalkan |
| Tidak ada koneksi | Pesan di halaman; web tidak mencoba ulang sendiri, supaya PO dan pembayaran tidak ganda |

Tombol simpan dinonaktifkan selama data sedang dikirim.

## 7. Desain data

### ERD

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

Semua kolom di bawah ini wajib kecuali ditulis boleh kosong, dan teks wajib tidak boleh hanya berisi spasi. Strukturnya sudah dicocokkan dengan staging; ERD semua modul ada di [erd.md](../erd.md).

### Skema

**inventory.purchase_order**

| Kolom | Tipe | Aturan |
|---|---|---|
| po_id | varchar(20) | PK, dari `inventory.po_id_seq`, mis. `PO-000008`. Melanjutkan nomor lama dan bisa melompat |
| vendor_id | varchar(20) | FK ke `inventory.vendor` |
| owner_id | uuid | FK ke `inventory.owner` |
| ship_to_id | uuid | FK ke `inventory.ship_to` |
| order_date | date | |
| currency | char(3) | Huruf besar, default `IDR` |
| exchange_rate | numeric(18,6) | Lebih dari 0, default 1. Harus 1 jika mata uangnya `IDR` |
| purchase_type | varchar(20) | `rental`, `maintenance`, atau `manufacture` |
| payment_method | varchar(20) | `Cash`, `Bank Transfer`, `Credit Term`, atau `Company Card` |
| remarks | text | Boleh kosong |
| created_by | uuid | FK ke `hr.users` |
| created_at | timestamptz | Default waktu sekarang |

**inventory.purchase_order_detail**

| Kolom | Tipe | Aturan |
|---|---|---|
| pod_id | uuid | PK, dibuat otomatis |
| po_id | varchar(20) | FK ke `purchase_order` |
| prd_id | uuid | FK ke `purchase_request_detail`. Unik di antara barang yang belum batal |
| sku_id | varchar(20) | Boleh kosong, FK ke `inventory.sku` |
| coa_id | varchar(20) | FK ke `finance.cost_of_accounting` |
| item_name | varchar(255) | |
| qty | numeric(14,3) | Lebih dari 0 |
| unit | varchar(20) | |
| unit_price | numeric(18,4) | 0 atau lebih |
| remarks | text | Boleh kosong |
| cancelled_by, cancelled_at, cancel_reason | uuid, timestamptz, text | Terisi semua atau kosong semua |

**inventory.purchase_order_other_fee**

| Kolom | Tipe | Aturan |
|---|---|---|
| fee_id | uuid | PK, dibuat otomatis |
| po_id | varchar(20) | FK ke `purchase_order` |
| coa_id | varchar(20) | FK ke `finance.cost_of_accounting` |
| amount | numeric(18,2) | Tidak boleh 0; negatif untuk diskon |
| inc_cogs | boolean | Default tidak |

**inventory.purchase_order_payment**

| Kolom | Tipe | Aturan |
|---|---|---|
| payment_id | uuid | PK, dibuat otomatis |
| po_id | varchar(20) | FK ke `purchase_order` |
| cj_id | varchar(50) | Teks biasa, tidak unik |
| amount | numeric(18,2) | Lebih dari 0 |
| payment_date | date | |
| remarks | text | Boleh kosong |
| created_by, created_at | uuid, timestamptz | Diisi server |
| cancelled_by, cancelled_at, cancel_reason | uuid, timestamptz, text | Terisi semua atau kosong semua |

**inventory.purchase_item_unavailable**

| Kolom | Tipe | Aturan |
|---|---|---|
| unavailable_id | uuid | PK, dibuat otomatis |
| prd_id | uuid | FK ke `purchase_request_detail`. Unik di antara tanda yang belum dicabut |
| reason | text | |
| created_by, created_at | uuid, timestamptz | Diisi server |
| cleared_by, cleared_at | uuid, timestamptz | Terisi keduanya atau kosong keduanya |

**inventory.purchase_order_log**

| Kolom | Tipe | Aturan |
|---|---|---|
| log_id | bigint | PK, identity otomatis |
| po_id | varchar(20) | FK ke `purchase_order` |
| pod_id | uuid | Boleh kosong, FK ke `purchase_order_detail` |
| action | varchar(20) | `create`, `edit`, `cancel`, `payment`, atau `cancel_payment` |
| changes | jsonb | Nilai lama dan baru, hanya kolom yang berubah |
| user_id | uuid | FK ke `hr.users` |
| created_at | timestamptz | Default waktu sekarang |

Trigger database menolak edit dan hapus pada log. Biaya lain yang ditambah, diubah, atau dihapus dicatat sebagai `edit`. Tanda Unavailable tidak masuk log ini, karena tabelnya sendiri menyimpan siapa dan kapan.

**inventory.owner:** `owner_id` uuid (PK), `name` varchar(150), `address` text, `npwp` varchar(30), `phone` varchar(60), `is_active` boolean.

**inventory.ship_to:** `ship_to_id` uuid (PK), `address_name` varchar(150), `type` varchar(20) (`workshop` atau `other`), `address` text, `is_active` boolean.

**finance.cost_of_accounting:** `coa_id` varchar(20) (PK, diketik user), `category_1`, `category_2`, `category_3`, dan `name` varchar(150), `remarks` text (boleh kosong), `is_active` boolean.

`coa_id` tidak bisa diubah setelah dibuat. `is_active` default ya.

### Indeks

| Tabel | Kolom | Dipakai untuk |
|---|---|---|
| purchase_order | order_date, po_id | Daftar PO terbaru dan laporan |
| purchase_order | vendor_id | Cek pemakaian vendor |
| purchase_order_detail | po_id | Barang dalam sebuah PO |
| purchase_order_detail | prd_id, unik jika belum batal | Mencegah dua PO aktif; status di PR |
| purchase_order_detail | prd_id | Riwayat PO sebuah barang |
| purchase_order_other_fee | po_id | Biaya sebuah PO |
| purchase_order_payment | po_id | Pembayaran sebuah PO |
| purchase_item_unavailable | prd_id, unik jika belum dicabut | Tanda aktif |
| purchase_order_log | po_id, created_at | Riwayat sebuah PO |

### Retensi

PO, barang, pembayaran, tanda Unavailable, dan log disimpan permanen. Yang bisa dihapus hanya biaya lain saat PO diedit (nilainya tetap di log) dan data master yang belum pernah dipakai.

### Migrasi

| Skrip | Isi |
|---|---|
| `013_purchase_order_redesign.sql` | Mengganti nama tiga tabel PO lama menjadi `*_old`, lalu membuat semua tabel baru |
| `014_purchase_order_roles.sql` | Mendaftarkan izin dan role `purchasing` di skema `access` |

Setiap skrip punya skrip pembalik di `api/sql/rollback/`. Pembalik 013 berhenti jika sudah ada PO baru, tanda Unavailable, atau data owner, ship to, dan COA, supaya tidak ada data yang hilang. Pembalik 014 berhenti jika masih ada akun atau role lain yang memakai role atau izinnya.

Tabel lama diganti nama, bukan dihapus, karena `purchase_order_grd_match` dan dua view nilai stok bergantung padanya. Setelah nama diganti, view itu tetap membaca tabel lama, jadi hasilnya tidak berubah. Datanya tidak disalin karena PO lama tidak punya `prd_id`.

Skema `finance` dan `access` mungkin dipakai sistem lain. Skrip hanya menambah tabel dan baris, tidak mengubah yang sudah ada, dan dijalankan setelah disetujui Veronica Yudisthiana.

**Keadaan:** 013 dan 014 sudah dijalankan di staging pada 2027-01-02, setelah databasenya dicadangkan. Live belum. Karena staging sudah berisi PO uji, pembalik 013 di sana akan berhenti; mengembalikan staging ke keadaan semula hanya bisa lewat cadangan itu.

Tabel `vendor` sudah ada sebelum modul ini dan strukturnya tidak berubah.

## 8. Desain API

Semua path diawali `/api/purchasing`. Request dan response berformat JSON.

| Metode | Path | Izin | Hasil |
|---|---|---|---|
| GET | `/request-items` | `purchase_order:view` | Request beserta barang `accepted` yang belum punya PO aktif |
| POST | `/request-items/:prd_id/unavailable` | `purchase_order:create` | Tandai Unavailable |
| POST | `/request-items/:prd_id/available` | `purchase_order:create` | Cabut tanda |
| GET | `/purchase-orders/form-options` | `purchase_order:create` atau `purchase_order:edit` | Vendor, owner, ship to, COA, dan SKU yang aktif |
| GET | `/purchase-orders` | `purchase_order:view` | Daftar PO |
| GET | `/purchase-orders/:po_id` | `purchase_order:view` | Satu PO beserta barang, biaya lain, pembayaran, dan riwayat, serta alamat dan kontak vendor dan owner untuk dokumen PO |
| POST | `/purchase-orders` | `purchase_order:create` | 201 dan PO baru |
| PUT | `/purchase-orders/:po_id` | `purchase_order:edit` | Simpan hasil edit |
| POST | `/purchase-orders/:po_id/cancel` | `purchase_order:cancel` | Batalkan semua barang yang masih aktif |
| POST | `/purchase-orders/:po_id/items/:pod_id/cancel` | `purchase_order:cancel` | Batalkan satu barang |
| GET | `/payments/outstanding` | `purchase_order:payment` | PO dengan outstanding, untuk drawer |
| GET | `/payments` | `purchase_order:payment` | Daftar pembayaran, terbaru dulu |
| POST | `/payments` | `purchase_order:payment` | 201 dan pembayaran baru |
| POST | `/payments/:payment_id/cancel` | `purchase_order:payment` | Batalkan pembayaran |
| GET | `/reports/purchase-orders` | `purchase_order:report` | Isi laporan menurut `from` dan `to`, beserta jumlah PO dan total dalam rupiah. Dipakai untuk layar dan PDF |
| GET, POST | `/vendors`, `/owners`, `/ship-tos`, `/cost-of-accounting` | `purchasing_master:manage` | Daftar; tambah data |
| PATCH, DELETE | Path di atas + `/:id` | `purchasing_master:manage` | Edit, aktifkan, atau nonaktifkan; hapus |

### Isi request

| Endpoint | Body |
|---|---|
| POST `/purchase-orders` | Header, `items[]` (1 sampai 100), `other_fees[]` (maksimal 20) |
| PUT `/purchase-orders/:po_id` | Sama, ditambah `version` |
| `cancel` PO atau barang | `reason`, `version` |
| `unavailable` | `reason` |
| POST `/payments` | `po_id`, `cj_id`, `amount`, `payment_date`, `remarks` (opsional) |
| `cancel` pembayaran | `reason` |

```json
{
  "vendor_id": "<vendor_id>",
  "owner_id": "uuid",
  "ship_to_id": "uuid",
  "order_date": "2027-01-02",
  "currency": "IDR",
  "exchange_rate": 1,
  "purchase_type": "maintenance",
  "payment_method": "Bank Transfer",
  "remarks": null,
  "items": [
    {
      "prd_id": "uuid",
      "decided_at": "2027-01-01T10:00:00Z",
      "sku_id": null,
      "coa_id": "<coa_id>",
      "item_name": "Bolt M8",
      "qty": 20,
      "unit": "pcs",
      "unit_price": 1500,
      "remarks": null
    }
  ],
  "other_fees": [{ "coa_id": "<coa_id>", "amount": 25000, "inc_cogs": true }]
}
```

- `decided_at` adalah waktu barang diterima PR Admin. Jika nilainya sudah berbeda, barang itu sempat dikembalikan dan mungkin diubah, jadi hasilnya 409.
- `version` adalah id log terakhir PO, dan berubah setiap kali PO berubah.
- Saat edit, barang lama dikirim dengan `pod_id` dan barang baru dengan `prd_id`. Semua barang aktif harus ikut dikirim; barang yang tidak jadi dibeli dibatalkan lewat `cancel`. Biaya lain yang tidak dikirim dihapus.
- Setiap aksi pada PO mengembalikan seluruh PO terbaru. Aksi pembayaran mengembalikan pembayarannya saja.
- Log menyimpan id beserta nama data master, supaya riwayat tetap terbaca. Biaya lain dicatat sebagai daftar lama dan daftar baru.

### Parameter

| Endpoint | Parameter |
|---|---|
| `/request-items` | `q`, `page`, `selected` (`prd_id` barang yang sudah ada di form). Response memuat `missing`: barang dari `selected` yang sudah tidak bisa dipesan |
| `/purchase-orders` | `q` (nomor PO, nomor PR, vendor, nama barang), `status`, `payment_status`, `purchase_type`, `from`, `to`, `page` |
| `/payments/outstanding`, `/payments` | `q`, `page` |
| `/reports/purchase-orders` | `from` dan `to`, wajib, rentang maksimal 366 hari |
| Data master | `q`, `status` (`active` atau `inactive`), `page` |

Setiap daftar berisi 20 baris per halaman, dengan response berisi baris dan `total`. Laporan tidak dibagi per halaman.

Kolom laporan mengikuti design. Total keseluruhan ditampilkan dalam rupiah, karena PO bisa memakai mata uang berbeda.

### Kode error

Error memakai bentuk `{ "error": "message in English" }`.

| Kode | Kapan |
|---|---|
| 400 | Body atau parameter tidak valid, atau data master tidak dikenal atau tidak aktif |
| 401 | Belum login |
| 403 | Tidak punya izin |
| 404 | Tidak ditemukan |
| 409 | Aksi bertentangan dengan keadaan saat ini |
| 500 | Kesalahan server; detail hanya ada di log server |

Data master yang dinonaktifkan tetap boleh dipertahankan saat mengedit PO yang sudah memakainya.

## 9. Integrasi eksternal

Not applicable (tidak relevan). Modul ini tidak memanggil layanan luar. Kurs diketik user, dan pembayaran tidak terhubung ke bank atau ke modul expenses.

## 10. Keamanan

- **Autentikasi:** login dan cookie sesi yang sudah ada. Setiap endpoint membutuhkan user aktif yang sudah login.
- **Otorisasi:** setiap endpoint mengecek izinnya di API. Menyembunyikan tombol di web hanya untuk kenyamanan.
- **Kunci izin:** `purchase_order:view`, `purchase_order:create`, `purchase_order:edit`, `purchase_order:cancel`, `purchase_order:payment`, `purchase_order:report`, dan `purchasing_master:manage`. Kunci `purchase_order:void` dan `purchase_order:correct_price` dihapus dari kode karena tidak pernah dipakai.
- **Role:** `purchasing` mendapat ketujuh izin itu. Role bisa menjadi role utama atau role tambahan di `access.user_role`. Belum ada akun yang memilikinya; akunnya ditentukan Veronica Yudisthiana. `Superadmin` bisa memakai semua fitur modul ini.
- **Halaman Vendor:** izinnya berubah dari `master_data:view` menjadi `purchasing_master:manage`.
- **Harga:** hanya dikirim oleh endpoint `/api/purchasing`. Endpoint Purchase Request tidak pernah mengirim harga, jadi requester dan PR Admin tidak bisa melihatnya, termasuk lewat alat pengembang di browser.
- **Input:** divalidasi dengan `zod`; SQL selalu memakai parameter. User, nomor PO, total, status, dan waktu diisi server.
- **Data sensitif:** harga, NPWP owner, kontak vendor, dan catatan pembayaran. Modul tidak menyimpan nomor rekening atau kartu.
- **Audit:** setiap perubahan PO dan pembayaran dicatat di `purchase_order_log`. Perubahan data master tidak dicatat.

## 11. Operasional

- **Deployment:** sama seperti sebelumnya, satu image Docker untuk API dan web di port 3100.
- **Urutan:** cadangkan database, jalankan 013 dan 014, lalu segera deploy image baru. Halaman PO versi lama tidak berfungsi di antara kedua langkah itu, dan versi baru Purchase Request juga membutuhkan 013. Migrasi dijalankan manual, di staging dulu baru live.
- **Syarat live:** migrasi Purchase Request (010 sampai 012) harus sudah ada di live, dan struktur live diperiksa dulu.
- **Data awal:** owner, ship to, dan COA harus diisi sebelum PO pertama bisa dibuat, lewat menu Master Data.
- **Pemeriksaan sebelum deploy:** `npm run typecheck` dan `npm run lint:modules` di `api/`, serta `npm run build` di `web/`.
- **Monitoring:** `GET /api/health` mengecek server dan koneksi databasenya. Error server ditulis ke log container.
- **Alert:** belum ada di project; alat dan penerimanya belum diputuskan.
- **Rollback:** jalankan skrip pembalik, lalu deploy image sebelumnya. Jika sudah ada PO baru, pembalik 013 berhenti supaya datanya tidak hilang, dan perbaikannya dibuat sebagai versi baru.

## 12. Pengujian

Keadaan per 2027-01-02. "Database sementara" adalah PostgreSQL di komputer pengembang dengan struktur salinan staging; datanya dihapus setelah pengujian. Atas permintaan Veronica Yudisthiana, dokumentasi dikerjakan sebelum T2 sampai T4 selesai.

### Yang sudah diuji

| Yang diuji | Tempat | Hasil |
|---|---|---|
| Migrasi 013 dan 014 beserta pembaliknya, serta 37 pengecekan aturan tabel | Database sementara | Lulus; pembalik mengembalikan struktur semula |
| Migrasi 013 dan 014 | Staging | Berhasil; data lama tidak berubah |
| API: data master, request, PO, pembayaran, laporan, izin, perhitungan, dan perubahan di Purchase Request (282 pengecekan) | Database sementara | Lulus |
| Dua orang bersamaan: memesan barang yang sama, membayar, mengedit, dan membuat PO saat barangnya dikembalikan (15 putaran, bagian dari 282 pengecekan) | Database sementara | Lulus |
| Gagal saat menyimpan | Database sementara | Lulus; tidak ada yang tersimpan |
| Halaman dengan API: semua fitur, update otomatis, dan role `requester` | Chrome, database sementara, ukuran desktop | Lulus |
| Form, detail, dan pembayaran di layar sempit | Simulasi ukuran HP, dengan data contoh sebelum terhubung ke API | Lulus |
| PDF PO dan laporan, termasuk yang lebih dari satu halaman | Chrome | Lulus |
| Alur utama dan alur gagal (T1) | Staging, akun Superadmin, data berlabel TEST | Lulus. Data ujinya PR-000005, PO-000016, dan PO-000017, semuanya sudah dibatalkan atau ditutup |
| Pengaman untuk barang yang sudah diterima (versi 1.1), termasuk menerima barang saat PO-nya diedit atau dibatalkan | Database sementara; penolakannya juga di staging | Lulus; kondisi bersamaan belum diuji di staging |
| `typecheck`, `lint:modules`, dan build web (T5) | Komputer pengembang | Lulus |

### Yang belum diuji

| Yang belum | Keterangan |
|---|---|
| Akses per izin di staging, dengan akun `purchasing`, `requester`, dan `admin_pr` (T2) | Lulus di database sementara; di staging menunggu akunnya |
| Dua orang bersamaan di staging (T3) | Lulus di database sementara |
| Perhitungan di staging, termasuk mata uang asing dan pajak (T4) | Lulus di database sementara, kecuali contoh pajak tersendiri; pajak dihitung sama seperti biaya lain |
| HP sungguhan dan Safari, termasuk menyimpan PDF | Belum dicoba |
| Performa | Belum diukur |

## 13. Keputusan dan alternatif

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
| Tabel lama diganti nama, bukan dihapus | View nilai stok bergantung padanya |
| Pembulatan per barang ke 2 desimal | Tanpa itu, outstanding bisa tersisa pecahan yang tidak bisa dibayar |
| Mengunci baris request, bukan baris barang | Itu yang dikunci modul Purchase Request |
| Edit mengirim seluruh isi PO | Satu penyimpanan, satu pengecekan total. Alternatif: endpoint per barang |
| Laporan diunduh sebagai PDF lewat cetak browser | Diputuskan Veronica Yudisthiana pada 2027-01-02. Caranya sama dengan dokumen PO, tanpa pustaka baru, dan datanya tetap dicek izinnya oleh API. Alternatif: Excel |
| Kolom teks dengan check constraint, bukan enum database | Sama seperti modul Purchase Request |
| Satu unduhan PO dalam format A4 sederhana | Diminta Veronica Yudisthiana; tampilannya akan diubah di v1 |
| Detail PO, PO Payment, dan data master juga diperbarui setiap 15 detik | Sama dengan detail Purchase Request |
| PO bernilai 0 berstatus Paid | Tidak ada yang bisa dibayar. Alternatif: Unpaid, tetapi PO itu tidak akan pernah bisa dilunasi |

## 14. Risiko dan pertanyaan terbuka

### Risiko

| Risiko | Dampak | Penanganan |
|---|---|---|
| Pengujian di staging belum lengkap | Masalah akses bisa baru terlihat saat dipakai | Selesaikan T2 sampai T4 sebelum rilis ke live |
| Belum ada akun `purchasing` | Modul baru bisa dipakai Superadmin | Veronica Yudisthiana menentukan akunnya |
| Owner, ship to, dan COA yang aktif masih kosong | PO belum bisa dibuat | Isi lewat menu Master Data |
| Live belum diperiksa, dan tabel PO lamanya mungkin berisi data asli | PO lama tidak tampil di halaman baru, walau datanya tetap ada di tabel `*_old` | Periksa isi dan struktur live, lalu putuskan sebelum D5 |
| Live belum punya tabel Purchase Request | Migrasi 013 gagal tanpa hasil migrasi 010 sampai 012 | Jalankan migrasi Purchase Request lebih dulu |
| Setelah ada PO baru, migrasi 013 tidak bisa dibalik dengan skrip | Kembali ke versi lama hanya lewat cadangan, dan PO baru hilang | Cadangkan sebelum migrasi; perbaiki lewat versi baru |
| Kurs diketik manual | Nilai rupiah di laporan bisa salah | User memeriksa kurs; perubahannya tercatat di riwayat |
| Harga dengan lebih dari 2 desimal ditampilkan 2 desimal | Qty × harga yang terlihat bisa berbeda 0,01 dari total. Totalnya tetap benar | Belum diputuskan apakah tampilannya diubah |
| Perubahan data master tidak dicatat | Tidak diketahui siapa yang mengubah vendor atau COA. PO lama juga menampilkan nama terbaru | Batasi izin `purchasing_master:manage` |
| Tabel notifikasi tidak ada di staging | Permintaan notifikasi gagal di semua halaman | Masalah tingkat project, di luar modul ini |

### Pertanyaan terbuka

1. **Penerimaan tanpa PO:** sudah diputuskan di Goods Received. Barang yang diterima penuh tanpa PO berstatus Received di PR, dan menjadi Completed setelah ada PO. Penerimaan dan PO terhubung lewat barang PR (`prd_id`). Yang masih terbuka: tampilannya di PO Request List.
2. **Penerimaan sebagian:** jumlah yang diterima tidak pernah melebihi qty PR. Kapan PO berstatus Received, dan cara menutup sisa yang tidak dikirim, dibuat di branch setelah Goods Received.
3. **Ketersediaan (NFR-5):** apa targetnya?
4. **Tabel PO lama:** kapan tabel `*_old` dihapus? View nilai stok bergantung padanya, jadi diputuskan bersama modul Inventory.
5. **Tampilan PDF PO:** perubahan untuk v1 ditentukan Veronica Yudisthiana.

## 15. Lampiran

### Panduan user: Purchasing

Semua halaman ada di bagian **Purchasing**, di menu **Purchase Order** dan **Master Data**. Menu yang tampil mengikuti izin akun.

**Sebelum membuat PO pertama**

Isi **Vendor**, **Owner**, **Ship To**, dan **Cost of Accounting** di menu **Master Data**. COA ID diketik sendiri dan tidak bisa diubah setelah disimpan.

**Membuat PO**

1. Buka **PO Request List**. Bagian kiri berisi barang yang perlu dibelikan.
2. Tekan **+** pada barang, atau **+ All** untuk semua barang dalam satu request. Satu PO hanya untuk satu vendor.
3. Isi **Vendor**, **Owner**, **Ship To**, **Order Date**, **Purchase Type**, **Payment Method**, dan **Currency**. Jika mata uangnya bukan IDR, isi juga **Rate to IDR**.
4. Isi **Price** dan **COA** setiap barang. SKU dan catatan ada di **SKU & remarks**.
5. Untuk ongkir, pajak, atau diskon, tekan **+ Add fee**. Diskon diisi dengan angka negatif. Centang **In COGS** jika biayanya ikut membentuk biaya barang; pajak tidak dicentang.
6. Tekan **Create PO**. Nomor PO dibuat otomatis, dan barangnya menjadi Ordered di Purchase Request.

**Mengelola PO**

| Yang ingin dilakukan | Caranya |
|---|---|
| Mencari PO | Buka **Purchase Order List**, lalu cari atau saring menurut status, pembayaran, tipe, dan tanggal |
| Mengubah PO | Buka PO, tekan **Edit**, ubah isinya, lalu **Save changes** |
| Membatalkan satu barang | Buka PO, tekan **Cancel item**, isi **Reason**, lalu **Yes, cancel the item**. Barangnya kembali ke PO Request List |
| Membatalkan seluruh PO | Buka PO, tekan **Cancel PO**, isi **Reason**, lalu **Yes, cancel the PO**. Batalkan dulu pembayarannya jika ada |
| Mengirim PO ke vendor | Buka PO, tekan **Download PO**, lalu **Save as PDF** dan pilih simpan sebagai PDF di jendela cetak |
| Menandai barang yang tidak tersedia | Di PO Request List, tekan **Mark unavailable**, isi **Reason**, lalu **Mark as unavailable**. PR Admin yang menutup barangnya |
| Mencabut tanda itu | Tekan **Mark as available** |

**Mencatat pembayaran**

1. Buka **PO Payment**, tekan **Open list**, lalu pilih PO.
2. Isi **CJ ID**, **Amount**, dan **Payment Date**, lalu tekan **Save payment**. Satu PO bisa dibayar beberapa kali.
3. Jika salah catat, tekan **Cancel payment** dan isi alasannya, lalu catat yang benar.

**Melihat laporan**

Buka **PO Report**, isi **From date** dan **To date**, lalu tekan **Show report**. Untuk menyimpannya, tekan **Download PDF**, lalu **Save as PDF**.

**Mengelola data master**

Tekan **Edit** pada datanya. **Delete** hanya ada untuk data yang belum pernah dipakai; selain itu, tekan **Deactivate** supaya datanya tidak muncul lagi di PO baru.

**Jika muncul pesan**

| Pesan | Yang dilakukan |
|---|---|
| This PO was just changed by someone else | Periksa isi terbaru, lalu ulangi perubahannya. Di halaman edit, muat ulang halamannya dulu |
| This item can no longer be ordered | Barangnya baru saja dipesan, dikembalikan, ditutup, atau ditandai Unavailable. Hapus dari form |
| ... was just changed in its request | Hapus barangnya dari form, lalu tambahkan lagi |
| The total would be lower than the amount already paid | Batalkan pembayarannya dulu di PO Payment |
| ... already has ... received, so its qty cannot be lower | Isi qty minimal sejumlah yang sudah diterima |
| ... has been received in ..., so its unit must be ... | Pakai unit yang disebut di pesan |
| ... has been received in GR-... Void that record before cancelling | Barangnya sudah datang. Jika GRC-nya salah, minta receiver membatalkannya dulu |
| This data is already in use | Nonaktifkan datanya, jangan dihapus |
| Unable to reach the server | Periksa dulu di daftar apakah datanya sudah tersimpan, lalu tekan simpan lagi jika belum |

### Untuk PR Admin dan requester

Barang yang sudah dipesan berstatus **Ordered** dan menampilkan nomor PO-nya. Jika PO dibatalkan atau barangnya tidak tersedia, alasannya tampil di barang itu, dan PR Admin dapat menutupnya. Barang yang masih ada di PO aktif tidak bisa dikembalikan atau ditutup.

### Glosarium

| Istilah | Arti |
|---|---|
| PR | Purchase Request, permintaan pembelian barang |
| PO | Purchase Order, pesanan ke vendor |
| PO aktif | PO yang memuat barang itu dan belum dibatalkan |
| Owner | Perusahaan yang menerbitkan PO |
| Ship To | Alamat pengiriman barang |
| COA | Cost of Accounting, akun biaya untuk barang dan biaya lain |
| COGS | Biaya barang. Biaya lain bertanda In COGS ikut membentuknya |
| CJ ID | Nomor referensi pembayaran, diketik user |
| Amount due | Total yang harus dibayar untuk sebuah PO |
| Outstanding | Sisa yang belum dibayar |
| Unavailable | Barang yang tidak bisa dibeli, ditandai sebelum ada PO |
| Version | Penanda perubahan terakhir sebuah PO |

### Tautan terkait

- [Design](purchase-order_design.id.md)
- [Architecture](purchase-order_architecture.id.md)
- [Plan](purchase-order_plan.id.md)
- [Dokumentasi Purchase Request](../purchase-request/purchase-request_documentation.id.md)
- [ERD semua modul](../erd.md)
