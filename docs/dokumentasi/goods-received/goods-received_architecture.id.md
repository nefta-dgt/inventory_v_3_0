# Goods Received: Architecture

Dokumen ini memuat bagian 1 dan 5-11, berdasarkan [design](goods-received_design.id.md) yang sudah disetujui. Isinya adalah rancangan yang dituju.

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
    B[Browser HP atau komputer] --> W[Web: React]
    W -->|/api/goods-received| A[API: Express]
    A --> C[core: login, izin, koneksi database]
    A --> M[modul goods-received]
    A --> Q[modul purchase-request]
    A --> O[modul purchasing]
    M -->|baca dan tulis| G[(tabel goods received)]
    M -->|baca dan tulis| U[(folder foto)]
    M -->|baca| P[(tabel PR, PO, vendor)]
    Q -->|baca| G
    O -->|baca| G
```

| Komponen | Lokasi | Peran |
|---|---|---|
| Halaman web | `web/src/pages/goods-received/` | Tampilan untuk receiver |
| Modul API | `api/src/modules/goods-received/` | Validasi, aturan, foto, dan akses database modul ini |
| Modul Purchase Request | `api/src/modules/purchase-request/`, `web/src/pages/purchase-request/` | Menampilkan Received dan Completed, serta pengaman |
| Modul Purchasing | `api/src/modules/purchasing/` | Pengaman PO |
| Kode API bersama | `api/src/core/` | Login, pengecekan izin, koneksi database |
| Database | PostgreSQL, skema `inventory` | Data penerimaan |
| Folder foto | `api/uploads/goods-received/` | File foto surat jalan |

**Teknologi:** yang sudah dipakai project: Express 5, TypeScript, `pg`, `zod`, `multer`, React 19, React Router 7, Vite, Tailwind CSS 4. Tidak ada dependensi baru.

### Halaman

| Alamat | Halaman | Izin |
|---|---|---|
| `/goods-received` | Dashboard dan form GRC | `goods_received:view`; form butuh `goods_received:create` |
| `/goods-received/list` | Goods Received List | `goods_received:view` |
| `/goods-received/list/:gr_id` | Detail, foto, dan pembatalan | `goods_received:view` |

Alamatnya sama di HP dan komputer. Design yang tampil dipilih dari lebar layar:

| | Komputer (1024 px ke atas) | HP dan tablet (di bawah 1024 px) |
|---|---|---|
| Dashboard | Tabel di kiri, form di kanan | Kartu per barang, dengan tombol untuk melanjutkan ke form |
| Form | Selalu terlihat di samping daftar | Satu layar penuh, tombol simpan di bawah |
| Foto | Pilih file | Kamera atau galeri |
| Daftar GRC | Tabel | Kartu |

Di layar 1024 sampai 1279 px, daftar barang tetap berupa tabel, tetapi form-nya satu layar penuh seperti di HP.

Goods Received adalah bagian tersendiri di Switch section, terpisah dari Inventory. Layout dan tema terangnya sama dengan Purchasing (`PurchasingLayout`). Rincian tampilannya disetujui di tahap frontend.

Dashboard, daftar, dan detail mengambil data terbaru setiap 15 detik selama halamannya terlihat, sama seperti modul lain. Isian form tidak hilang. Jika barang di form tidak lagi bisa diterima, barang itu diberi tanda.

Route dan menu Goods Received Notes dan GRC Report dihapus, karena tidak dipakai di tahap ini.

### Hubungan dengan modul lain

- Antar modul tidak saling meng-import kode; ini diperiksa dengan `npm run lint:modules`. Setiap modul membaca tabel modul lain lewat SQL, dan hanya menulis ke tabelnya sendiri.
- **Qty diterima** sebuah barang adalah jumlah `goods_received_detail.qty` dengan `prd_id` itu, dari GRC yang `voided_at`-nya kosong.
- **Penguncian:** sebelum menyimpan, modul ini mengunci baris `purchase_request` yang memuat barangnya, menurut urutan `pr_id`. Modul Purchase Request dan Purchasing mengunci baris yang sama, jadi barang tidak bisa dikembalikan, ditutup, atau diterima dua orang melebihi batas pada saat bersamaan.
- **Urutan penguncian:** baris PO atau GRC dulu, lalu baris request. Urutan yang tetap mencegah dua proses saling menunggu.

Perubahan di modul Purchase Request:

| Bagian | Perubahan |
|---|---|
| Status yang ditampilkan | Tambah `received` dan `completed`, sesuai tabel status di design |
| Filter status | Tambah `received` dan `completed`; `on_purchasing` dan `ordered` hanya memuat barang yang belum diterima penuh |
| Tab request | Barang Completed dihitung selesai. Barang Received belum, karena masih menunggu PO |
| `return` | 409 jika ada GRC aktif |
| `close` | 409 jika barang sudah Completed. Ini sudah tercakup oleh aturan PO aktif yang ada sekarang |

Perubahan di modul Purchasing, hanya untuk barang yang memiliki GRC aktif:

| Bagian | Perubahan |
|---|---|
| Membuat dan mengedit PO | 409 jika qty di bawah yang sudah diterima, atau unit berbeda dari unit PR |
| Membatalkan PO atau barang | 409. Baris request ikut dikunci, juga saat mengedit PO |
| Menghapus vendor | Vendor yang dipakai GRC, baru maupun lama, tidak bisa dihapus |

Design, architecture, dan documentation kedua modul disesuaikan saat perubahan ini dibuat.

## 6. Alur sistem

### Alur utama

```mermaid
sequenceDiagram
    actor U as Receiver
    participant W as Web
    participant A as API
    participant D as Database
    U->>W: Buka dashboard
    W->>A: Minta barang yang menunggu diterima
    A-->>W: Barang accepted dengan sisa lebih dari 0
    U->>W: Pilih barang, isi qty, tambah foto
    W->>W: Perkecil foto yang besar
    U->>W: Simpan
    W->>A: Data GRC dan foto dalam satu request
    A->>A: Cek izin, validasi, simpan file foto
    A->>D: Kunci request, cek status, sisa, dan vendor
    A->>D: Simpan GRC, barang, dan data foto dalam satu transaksi
    A-->>W: GRC baru
    Note over A,D: Barang yang sisanya 0 tampil Received atau Completed di PR
```

### Alur pembatalan

```mermaid
sequenceDiagram
    actor U as Receiver
    participant A as API
    participant D as Database
    U->>A: Batalkan GRC, dengan alasan
    A->>D: Kunci GRC dan request barangnya
    alt Sudah dibatalkan
        A-->>U: 409
    else Masih aktif
        A->>D: Isi voided_by, voided_at, dan void_reason
        A-->>U: GRC terbaru
        Note over A,D: Qty kembali menjadi sisa dan status PR dihitung ulang
    end
```

GRC tetap bisa dibatalkan walaupun barang PR-nya sudah ditutup. Status barang itu tetap Closed.

### Aturan penyimpanan

- Web mengirim `received_before`, yaitu qty diterima yang dilihat user saat memilih barang. Jika nilainya sudah berbeda, hasilnya 409. Ini mencegah GRC ganda jika koneksi terputus lalu user menyimpan lagi, atau jika dua receiver mencatat kedatangan yang sama.
- Vendor yang dikirim harus sama dengan vendor PO aktif semua barang di GRC itu. Jika semua barangnya belum punya PO, vendor boleh kosong atau dipilih dari vendor aktif.
- Vendor di GRC adalah vendor saat barang dicatat. Jika vendor PO berubah setelahnya, GRC tidak ikut berubah.
- `received_date` dibandingkan dengan tanggal hari ini menurut waktu Jakarta (WIB).

### Foto

- Foto yang sisi terpanjangnya lebih dari 2000 px diperkecil di browser menjadi JPG sebelum dikirim.
- API memeriksa ukuran, jumlah, dan isi awal file, bukan hanya nama atau jenis yang dikirim browser.
- Nama file dibuat server. Nama asli tidak dipakai, dan nama filenya tidak pernah dikirim ke browser.
- Jika penyimpanan GRC gagal, file yang sudah terupload dihapus lagi.

### Alur gagal

| Situasi | Hasil |
|---|---|
| Data tidak valid atau kurang | 400; tidak ada yang disimpan dan isian form tetap ada |
| Foto terlalu besar, lebih dari 5, atau bukan JPG, PNG, atau WEBP | 400 |
| Sesi habis | 401; user login lagi |
| Tidak punya izin | 403 |
| GRC, barang, atau foto tidak ada | 404 |
| Barang dikembalikan ke Pending, ditutup, atau berubah setelah dipilih | 409; pesan menyebut nama barangnya |
| Qty melebihi sisa | 409 |
| Barang sudah diterima orang lain setelah dipilih | 409; user memuat data terbaru |
| Vendor tidak sama dengan vendor PO | 409 |
| Menambah foto ke GRC yang sudah dibatalkan, atau membatalkannya lagi | 409 |
| Gagal saat menyimpan | 500; seluruh transaksi dibatalkan |
| Tidak ada koneksi | Pesan di halaman; web tidak mencoba ulang sendiri |

Tombol simpan dinonaktifkan selama data sedang dikirim.

## 7. Desain data

ERD dan arti kolom ada di [design](goods-received_design.id.md#erd). Semua kolom wajib kecuali ditulis boleh kosong, dan teks wajib tidak boleh hanya berisi spasi.

### Skema

**inventory.goods_received**

| Kolom | Tipe | Aturan |
|---|---|---|
| gr_id | varchar(20) | PK, dari sequence, mis. `GR-000001`. Nomor bisa melompat |
| vendor_id | varchar(20) | Boleh kosong, FK ke `inventory.vendor` |
| received_date | date | Batas tanggal hari ini dicek API |
| delivery_note_no | varchar(100) | Boleh kosong, tidak harus unik |
| remarks | text | Boleh kosong |
| created_by | uuid | FK ke `hr.users` |
| created_at | timestamptz | Default waktu sekarang |
| voided_by, voided_at, void_reason | uuid, timestamptz, text | Terisi semua atau kosong semua |

**inventory.goods_received_detail**

| Kolom | Tipe | Aturan |
|---|---|---|
| grd_id | uuid | PK, dibuat otomatis |
| gr_id | varchar(20) | FK ke `goods_received` |
| prd_id | uuid | FK ke `purchase_request_detail`. Unik bersama `gr_id` |
| qty | numeric(14,3) | Lebih dari 0 |
| remarks | text | Boleh kosong |

**inventory.goods_received_photo**

| Kolom | Tipe | Aturan |
|---|---|---|
| photo_id | uuid | PK, dibuat otomatis |
| gr_id | varchar(20) | FK ke `goods_received` |
| file | varchar(100) | Nama file di folder foto, unik |
| created_by | uuid | FK ke `hr.users` |
| created_at | timestamptz | Default waktu sekarang |

Batas qty dan batas 5 foto dijaga API di dalam transaksi yang terkunci, bukan oleh constraint database.

### Indeks

| Tabel | Kolom | Dipakai untuk |
|---|---|---|
| goods_received | received_date, gr_id | Daftar GRC terbaru |
| goods_received | vendor_id | Cek pemakaian vendor |
| goods_received_detail | gr_id, prd_id (unik) | Barang dalam sebuah GRC |
| goods_received_detail | prd_id | Qty diterima sebuah barang |
| goods_received_photo | gr_id | Foto sebuah GRC |

### Retensi

GRC, barang, dan foto disimpan permanen, termasuk yang dibatalkan. Tidak ada endpoint untuk menghapusnya.

### Migrasi

| Skrip | Isi |
|---|---|
| `015_goods_received.sql` | Mengganti nama dua tabel lama menjadi `*_old`, lalu membuat tabel baru |
| `016_goods_received_roles.sql` | Mendaftarkan izin dan role `receiver` di skema `access` |

- Setiap skrip punya skrip pembalik di `api/sql/rollback/`. Pembalik 015 berhenti jika sudah ada GRC baru. Pembalik 016 berhenti jika role atau izinnya masih dipakai.
- Sequence `gr_id` dan nama indeks dibuat baru. Indeks dan constraint tabel lama ikut diganti namanya, supaya tidak bentrok dengan tabel baru.
- Pengecekan pemakaian vendor di modul Purchasing harus membaca `goods_received` dan `goods_received_old`, karena 38 vendor dipakai GRC lama.
- Data lama tidak disalin, karena tidak punya `prd_id`.
- Hasil pemeriksaan tabel lama di bawah ini berasal dari staging. Live belum diperiksa.

| Yang diperiksa di staging, 2027-01-02 | Hasil |
|---|---|
| `goods_received` | 65 GRC, tanggal terima 2026-09-01 sampai 2026-10-08. Tidak ada nomor lama yang berawalan `GR-` |
| `goods_received_detail` | 139 barang |
| `goods_received_allocation` | 139 baris, merujuk ke `goods_received_detail` |
| `purchase_order_grd_match` | Kosong, merujuk ke `goods_received_detail` |
| `maintenance_expenses` | 1 baris, merujuk ke `goods_received_detail` |
| View | `v_allocation_value` membaca `goods_received_allocation` dan `purchase_order_grd_match`. `v_sku_avg_cost` membaca `purchase_order_grd_match`, dan `v_stock_value` membaca `v_sku_avg_cost` |
| Trigger dan fungsi | Tidak ada |
| Izin `goods_received:*` dan role `receiver` di skema `access` | Belum ada |

Relasi dan view itu mengikuti tabel lama saat namanya diganti, sama seperti pada migrasi 013. Kode API yang berjalan hanya memakai tabel lama untuk mengecek pemakaian vendor.

- Skema `access` dipakai bersama rental. Skrip hanya menambah baris, dan berhenti jika role `receiver` ternyata sudah ada.

## 8. Desain API

Semua path diawali `/api`. Response berformat JSON, kecuali file foto.

| Metode | Path | Izin | Hasil |
|---|---|---|---|
| GET | `/goods-received/items` | `goods_received:view` | Barang yang menunggu diterima |
| GET | `/goods-received/vendors` | `goods_received:create` | Id dan nama vendor aktif |
| GET | `/goods-received` | `goods_received:view` | Daftar GRC |
| GET | `/goods-received/:gr_id` | `goods_received:view` | Satu GRC beserta barang dan foto |
| POST | `/goods-received` | `goods_received:create` | 201 dan GRC baru |
| POST | `/goods-received/:gr_id/photos` | `goods_received:create` | Tambah foto, lalu GRC terbaru |
| POST | `/goods-received/:gr_id/void` | `goods_received:void` | Batalkan, lalu GRC terbaru |
| GET | `/goods-received/photos/:photo_id` | `goods_received:view` | File foto |

### Isi request

| Endpoint | Body |
|---|---|
| POST `/goods-received` | `multipart/form-data`: `data` (JSON di bawah) dan `photos` (0 sampai 5 file) |
| POST `/goods-received/:gr_id/photos` | `multipart/form-data`: `photos` (minimal 1 file; total per GRC maksimal 5) |
| POST `/goods-received/:gr_id/void` | JSON: `reason` |

```json
{
  "vendor_id": null,
  "received_date": "2027-01-02",
  "delivery_note_no": "SJ-123",
  "remarks": null,
  "items": [
    {
      "prd_id": "uuid",
      "decided_at": "2027-01-01T10:00:00Z",
      "received_before": 0,
      "qty": 6,
      "remarks": "1 dus penyok"
    }
  ]
}
```

- `items` berisi 1 sampai 100 barang, dan satu `prd_id` hanya boleh sekali.
- `decided_at` adalah waktu barang diterima PR Admin. Jika sudah berbeda, barang itu sempat dikembalikan dan mungkin diubah, jadi hasilnya 409. Cara ini sama dengan modul PO.

### Parameter

| Endpoint | Parameter |
|---|---|
| `/goods-received/items` | `q` (nomor PR, requester, nama barang, nomor PO, vendor), `page`, `selected` (`prd_id` barang di form). Response memuat `missing`: barang dari `selected` yang sudah tidak bisa diterima |
| `/goods-received` | `q` (nomor GRC, nomor surat jalan, nomor PR, nomor PO, vendor, nama barang), `status` (`active` atau `voided`), `from`, `to`, `page` |

Setiap daftar berisi 20 baris per halaman, dengan response berisi baris dan `total`.

### Kode error

Error memakai bentuk `{ "error": "message in English" }`.

| Kode | Kapan |
|---|---|
| 400 | Data, parameter, atau foto tidak valid, atau vendor tidak dikenal atau tidak aktif |
| 401 | Belum login |
| 403 | Tidak punya izin |
| 404 | Tidak ditemukan |
| 409 | Aksi bertentangan dengan keadaan saat ini |
| 500 | Kesalahan server; detail hanya ada di log server |

## 9. Integrasi eksternal

Not applicable (tidak relevan). Modul ini tidak memanggil layanan luar. Foto disimpan di server sendiri.

## 10. Keamanan

- **Autentikasi:** login dan cookie sesi yang sudah ada. Setiap endpoint, termasuk file foto, membutuhkan user aktif yang sudah login.
- **Otorisasi:** setiap endpoint mengecek izinnya di API. Menyembunyikan tombol di web hanya untuk kenyamanan.
- **Kunci izin:** `goods_received:view`, `goods_received:create`, dan `goods_received:void`. Kunci `goods_received:link_po` dihapus dari kode, karena PO terhubung otomatis lewat `prd_id`.
- **Role:** `receiver` mendapat ketiga izin itu. Role bisa menjadi role utama atau role tambahan di `access.user_role`. Akunnya ditentukan Veronica Yudisthiana.
- **Harga:** endpoint modul ini tidak pernah mengirim harga, jadi receiver tidak bisa melihatnya, termasuk lewat alat pengembang di browser.
- **Input:** divalidasi dengan `zod`; SQL selalu memakai parameter. User, nomor GRC, dan waktu diisi server.
- **Foto:** dikirim dengan jenis file yang tetap dan header `nosniff`, supaya browser tidak menjalankannya sebagai halaman.
- **Data sensitif:** foto surat jalan bisa memuat nama, alamat, tanda tangan, atau harga yang dicetak vendor. Foto hanya bisa dibuka dengan `goods_received:view`.
- **Audit:** `created_by` dan `voided_by` beserta waktunya. Tabel log terpisah tidak diperlukan, karena GRC tidak bisa diedit.

## 11. Operasional

- **Deployment:** sama seperti sebelumnya, satu image Docker untuk API dan web di port 3100.
- **Urutan:** cadangkan database, jalankan 015 dan 016, lalu segera deploy image baru. Versi baru Purchase Request juga membaca tabel baru, jadi halamannya gagal dimuat jika 015 belum dijalankan. Migrasi dijalankan manual, di staging dulu baru live.
- **Rilis ke live:** ditahan sampai branch berikutnya selesai. Pastikan Auto Deploy di Coolify mati sebelum merge ke `main`.
- **Folder foto:** harus memakai volume permanen di `/app/api/uploads`, supaya foto tidak hilang saat deploy. Keadaannya di live belum diperiksa. Folder ini juga perlu ikut dicadangkan, karena cadangan database tidak memuat foto.
- **Pemeriksaan sebelum deploy:** `npm run typecheck` dan `npm run lint:modules` di `api/`, serta `npm run build` di `web/`.
- **Monitoring:** `GET /api/health` mengecek server dan koneksi databasenya. Error server ditulis ke log container.
- **Alert:** belum ada di project; alat dan penerimanya belum diputuskan.
- **Rollback:** jalankan skrip pembalik, lalu deploy image sebelumnya. Jika sudah ada GRC baru, pembalik 015 berhenti supaya datanya tidak hilang, dan perbaikannya dibuat sebagai versi baru.

## Catatan untuk bagian 13 dan 14

### Keputusan

| Keputusan | Alasan atau alternatif |
|---|---|
| Satu alamat untuk HP dan komputer | Tautan tetap sama di semua perangkat. Alternatif: alamat terpisah |
| Data dan foto dikirim dalam satu request | GRC dan fotonya tersimpan bersama atau tidak sama sekali. Alternatif: foto diupload terpisah |
| Foto diperkecil di browser | Upload lebih cepat di HP dan tidak butuh pustaka baru |
| `received_before` dikirim web | Mencegah penerimaan ganda |
| Batas qty dijaga API, bukan constraint database | Batasnya bergantung pada tabel lain. Penguncian membuatnya tetap aman |

### Risiko

| Risiko | Penanganan |
|---|---|
| Foto hilang jika folder upload live tidak memakai volume | Periksa sebelum rilis |
| Tabel lama masih dipakai tabel atau view lain | Sudah diperiksa di staging (bagian 7); live diperiksa sebelum migrasi di sana |
| Sesi login disimpan di memori server, jadi user harus login lagi setelah deploy | Sudah ada sebelum modul ini; deploy di luar jam kerja |

### Pertanyaan terbuka

Tidak ada. Tanggal penerimaan memakai WIB, sesuai architecture yang disetujui. Jika nanti ada receiver di zona waktu lain, aturan ini perlu ditinjau lagi.
