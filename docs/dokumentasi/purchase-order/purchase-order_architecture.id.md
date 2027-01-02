# Purchase Order: Architecture

Dokumen ini memuat bagian 1 dan 5-11, berdasarkan [design](purchase-order_design.id.md) yang sudah disetujui. Isinya adalah rancangan yang dituju.

## 1. Informasi dokumen

| Item | Isi |
|---|---|
| Penulis | Claude, dari hasil diskusi dengan Veronica Yudisthiana |
| Reviewer | Veronica Yudisthiana (pemilik project) |
| Status | Disetujui Veronica Yudisthiana pada 2027-01-02 |
| Versi | 0.1 |
| Tanggal | 2027-01-02 |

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
| Dokumen modul | Design, architecture, dan documentation disesuaikan saat perubahan ini dibuat |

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
    A->>D: Kunci PO dan hitung total setelah pembatalan
    alt Total di bawah yang sudah dibayar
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
| PO berubah setelah terakhir dimuat | 409; isi terbaru ditampilkan |
| Mengedit PO Cancelled atau barang yang sudah batal | 409 |
| Edit atau pembatalan membuat amount due di bawah yang sudah dibayar | 409 |
| Pembayaran melebihi outstanding, termasuk jika dua orang mencatat bersamaan | 409 |
| Menghapus data master yang sudah dipakai | 409; user diarahkan untuk menonaktifkan |
| Gagal saat menyimpan | 500; seluruh transaksi dibatalkan |
| Tidak ada koneksi | Pesan di halaman; web tidak mencoba ulang sendiri, supaya PO dan pembayaran tidak ganda |

Tombol simpan dinonaktifkan selama data sedang dikirim.

## 7. Desain data

ERD dan arti kolom ada di [design](purchase-order_design.id.md#erd). Bagian ini menambahkan tipe data, aturan, dan indeks. Semua kolom wajib kecuali ditulis boleh kosong, dan teks wajib tidak boleh hanya berisi spasi.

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

Skema `finance` dan `access` mungkin dipakai sistem lain. Skrip hanya menambah tabel dan baris, tidak mengubah yang sudah ada, dan **dijalankan setelah disetujui Veronica Yudisthiana**.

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
- **Role:** `purchasing` mendapat ketujuh izin itu. Role bisa menjadi role utama atau role tambahan di `access.user_role`. Akunnya ditentukan Veronica Yudisthiana.
- **Halaman Vendor:** izinnya berubah dari `master_data:view` menjadi `purchasing_master:manage`.
- **Harga:** hanya dikirim oleh endpoint `/api/purchasing`. Endpoint Purchase Request tidak pernah mengirim harga, jadi requester dan PR Admin tidak bisa melihatnya, termasuk lewat alat pengembang di browser.
- **Input:** divalidasi dengan `zod`; SQL selalu memakai parameter. User, nomor PO, total, status, dan waktu diisi server.
- **Data sensitif:** harga, NPWP owner, kontak vendor, dan catatan pembayaran. Modul tidak menyimpan nomor rekening atau kartu.
- **Audit:** setiap perubahan PO dan pembayaran dicatat di `purchase_order_log`. Perubahan data master tidak dicatat.

## 11. Operasional

- **Deployment:** sama seperti sebelumnya, satu image Docker untuk API dan web di port 3100.
- **Urutan:** cadangkan database, jalankan 013 dan 014, lalu segera deploy image baru. Halaman PO versi lama tidak berfungsi di antara kedua langkah itu. Migrasi dijalankan manual, di staging dulu baru live.
- **Syarat live:** migrasi Purchase Request (010 sampai 012) harus sudah ada di live, dan struktur live diperiksa dulu.
- **Data awal:** owner, ship to, dan COA harus diisi sebelum PO pertama bisa dibuat.
- **Pemeriksaan sebelum deploy:** `npm run typecheck` dan `npm run lint:modules` di `api/`, serta `npm run build` di `web/`.
- **Monitoring:** `GET /api/health` mengecek server dan koneksi databasenya. Error server ditulis ke log container.
- **Alert:** belum ada di project; alat dan penerimanya belum diputuskan.
- **Rollback:** jalankan skrip pembalik, lalu deploy image sebelumnya. Jika sudah ada PO baru, pembalik 013 berhenti supaya datanya tidak hilang, dan perbaikannya dibuat sebagai versi baru.

## Catatan untuk bagian 13 dan 14

### Keputusan

| Keputusan | Alasan atau alternatif |
|---|---|
| Tabel lama diganti nama, bukan dihapus | View nilai stok bergantung padanya |
| Pembulatan per barang ke 2 desimal | Tanpa itu, outstanding bisa tersisa pecahan yang tidak bisa dibayar |
| Mengunci baris request, bukan baris barang | Itu yang dikunci modul Purchase Request |
| Edit mengirim seluruh isi PO | Satu penyimpanan, satu pengecekan total. Alternatif: endpoint per barang |
| Laporan diunduh sebagai PDF lewat cetak browser | Diputuskan Veronica Yudisthiana pada 2027-01-02. Caranya sama dengan dokumen PO, tanpa pustaka baru, dan datanya tetap dicek izinnya oleh API. Alternatif: Excel |
| Kolom teks dengan check constraint, bukan enum database | Sama seperti modul Purchase Request |

### Pertanyaan terbuka

Pertanyaan terbuka di design tetap berlaku, kecuali tabel PO lama yang diputuskan di sini: diganti nama menjadi `*_old`.
