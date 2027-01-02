# Goods Received: System Design Document

Dokumen ini menggabungkan [design](goods-received_design.id.md) dan [architecture](goods-received_architecture.id.md), disesuaikan dengan hasil akhir. Jika isinya berbeda, dokumen ini yang berlaku.

## 1. Informasi dokumen

| Item | Isi |
|---|---|
| Penulis | Claude, dari hasil diskusi dengan Veronica Yudisthiana |
| Reviewer | Veronica Yudisthiana (pemilik project) |
| Status | Disetujui Veronica Yudisthiana pada 2027-01-02 |
| Versi | 1.0 |
| Tanggal | 2027-01-02 |
| Keadaan modul | Selesai dibuat, dan tabelnya terpasang di database staging. Pengujian di staging baru sebagian (bagian 12). Belum di live, dan rilisnya menunggu branch berikutnya (bagian 3) |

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

Hal berikut dikerjakan di **branch berikutnya**, karena mengubah modul PR dan PO. Semuanya harus selesai sebelum modul ini dirilis ke live:

- PR Admin dapat mengubah qty dan unit di PR, beserta history-nya. Saat ini PR Admin belum bisa; hanya requester yang bisa, selama barang masih Pending.
- Qty dan unit di PO mengikuti PR dan tidak bisa diubah Purchasing. Saat ini Purchasing masih bisa mengubahnya.
- Status Received di PO.
- Penerimaan tampil di history PR.
- Menutup sisa barang yang tidak akan datang, untuk barang yang memiliki PO aktif.

### Asumsi dan batasan

1. Dasar setiap penerimaan adalah barang PR (`prd_id`) yang sudah diterima PR Admin. Barang itu tampil sebagai On Purchasing atau Ordered.
2. PO tidak wajib ada saat barang diterima. Satu barang PR hanya memiliki satu PO aktif, jadi PO-nya ditemukan lewat `prd_id`, termasuk PO yang dibuat setelah barang datang.
3. Peran dan izin mengikuti aturan project rental.
4. Modul ini dan branch berikutnya dirilis ke live bersamaan. Sampai branch itu selesai, PO yang barangnya sudah diterima penuh masih tampil Awaiting Receipt.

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

### Yang belum terpenuhi

- **NFR-2:** akses per izin sudah diuji di database sementara, tetapi belum di staging.
- **NFR-4:** kinerjanya dengan beberapa receiver sekaligus belum diukur.
- **NFR-5:** targetnya belum diputuskan; lihat bagian 14.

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

Goods Received adalah bagian tersendiri, terpisah dari Inventory, dengan layout seperti Purchasing. Menunya: **Goods Received** (dashboard dan pencatatan) dan **Goods Received List** (daftar dan detail). Menu lama Goods Received Notes dan GRC Report sudah dihapus.

#### 4.1 Dashboard Goods Received (FR-1)

- **Gambaran besar:** menampilkan barang yang menunggu diterima: nomor PR, requester, nama barang, qty PR, qty diterima, unit, serta nomor PO dan vendor jika sudah ada PO. Sisanya tampil di form dan di layar yang lebar.
- **Hak akses:** `goods_received:view`.
- **Batasan:**
  - Hanya barang yang sudah diterima PR Admin, belum ditutup, dan belum diterima penuh.
  - Barang yang ditandai Unavailable oleh Purchasing tetap tampil beserta tandanya, dan boleh diterima jika ternyata datang.
  - Harga tidak ditampilkan.
  - 20 barang per halaman, yang terakhir diterima PR Admin di atas.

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
  - Satu GRC untuk satu kedatangan dari satu vendor, dan boleh berisi barang dari beberapa PR atau PO, maksimal 100 barang.
  - Wajib: tanggal diterima, minimal satu barang, dan qty setiap barang.
  - Opsional: nomor surat jalan, foto surat jalan, dan catatan.
  - Qty lebih dari 0, maksimal 3 desimal, dan tidak melebihi sisa. Nama dan unit mengikuti PR.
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
- **Batasan:** 20 GRC per halaman, yang terbaru di atas. Semua receiver melihat semua GRC. GRC yang dibatalkan tetap tampil, dan alasannya ada di detail. Nomor PO yang tampil adalah PO aktif barang itu saat ini, termasuk PO yang dibuat setelah barang datang. Harga tidak ditampilkan.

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

Goods Received adalah bagian tersendiri di Switch section, terpisah dari Inventory. Layout dan tema terangnya sama dengan Purchasing (`PurchasingLayout`).

Dashboard, daftar, dan detail mengambil data terbaru setiap 15 detik selama halamannya terlihat, sama seperti modul lain. Isian form tidak hilang. Jika barang di form berubah atau tidak lagi bisa diterima, barang itu diberi tanda.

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

Perubahan ini juga dicatat di dokumentasi [Purchase Request](../purchase-request/purchase-request_documentation.id.md) versi 1.2 dan [Purchase Order](../purchase-order/purchase-order_documentation.id.md) versi 1.1.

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

`purchase_request_detail`, `purchase_order_detail`, dan `vendor` milik modul lain dan hanya ditampilkan untuk relasinya. Semua tabel ada di skema `inventory`. Kolom `created_by` dan `voided_by` terhubung ke `hr.users` dan tidak digambar. ERD seluruh project ada di [erd.md](../erd.md).

```mermaid
erDiagram
    vendor |o--o{ goods_received : vendor_id
    goods_received ||--|{ goods_received_detail : gr_id
    goods_received ||--o{ goods_received_photo : gr_id
    purchase_request_detail ||--o{ goods_received_detail : prd_id
    purchase_request_detail ||--o{ purchase_order_detail : prd_id
```

Semua kolom wajib kecuali ditulis boleh kosong, dan teks wajib tidak boleh hanya berisi spasi.

### Skema

**inventory.goods_received**

| Kolom | Tipe | Aturan |
|---|---|---|
| gr_id | varchar(20) | PK, dari sequence, mis. `GR-000001`. Nomor bisa melompat |
| vendor_id | varchar(20) | Boleh kosong, FK ke `inventory.vendor` |
| received_date | date | Batas tanggal hari ini dicek API |
| delivery_note_no | varchar(100) | Nomor surat jalan. Boleh kosong, tidak harus unik |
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

**Keadaan:** keduanya sudah dijalankan di staging pada 2027-01-02, setelah databasenya dicadangkan dan skripnya diuji di salinan staging. Live belum. Karena staging sudah berisi GRC uji, pembalik 015 di sana akan berhenti; mengembalikan staging ke keadaan semula hanya lewat cadangan.

- Setiap skrip punya skrip pembalik di `api/sql/rollback/`. Pembalik 015 berhenti jika sudah ada GRC baru. Pembalik 016 berhenti jika role atau izinnya masih dipakai.
- Sequence `gr_id` dan nama indeks dibuat baru. Indeks dan constraint tabel lama ikut diganti namanya, supaya tidak bentrok dengan tabel baru.
- Pengecekan pemakaian vendor di modul Purchasing membaca `goods_received` dan `goods_received_old`, karena 38 vendor dipakai GRC lama.
- Data lama tidak disalin, karena tidak punya `prd_id`.
- Tabel lama di staging diperiksa sebelum migrasi, dengan hasil di bawah ini. Live belum diperiksa.

| Yang diperiksa di staging sebelum migrasi, 2027-01-02 | Hasil |
|---|---|
| `goods_received` | 65 GRC, tanggal terima 2026-09-01 sampai 2026-10-08. Tidak ada nomor lama yang berawalan `GR-` |
| `goods_received_detail` | 139 barang |
| `goods_received_allocation` | 139 baris, merujuk ke `goods_received_detail` |
| `purchase_order_grd_match` | Kosong, merujuk ke `goods_received_detail` |
| `maintenance_expenses` | 1 baris, merujuk ke `goods_received_detail` |
| View | `v_allocation_value` membaca `goods_received_allocation` dan `purchase_order_grd_match`. `v_sku_avg_cost` membaca `purchase_order_grd_match`, dan `v_stock_value` membaca `v_sku_avg_cost` |
| Trigger dan fungsi | Tidak ada |
| Izin `goods_received:*` dan role `receiver` di skema `access` | Belum ada |

Relasi dan view itu mengikuti tabel lama saat namanya diganti. Setelah migrasi, isi tabel lamanya tidak berubah. Kode API yang berjalan hanya memakai tabel lama untuk mengecek pemakaian vendor.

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

Semua aksi yang mengubah GRC mengembalikan GRC terbaru, supaya halaman langsung menampilkan isinya. Error memakai bentuk `{ "error": "message in English" }`.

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
- **Role:** `receiver` mendapat ketiga izin itu. Role bisa menjadi role utama atau role tambahan di `access.user_role`. Belum ada akun yang memilikinya; akunnya ditentukan Veronica Yudisthiana. `Superadmin` bisa memakai semua fitur modul ini.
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

## 12. Pengujian

Keadaan per 2027-01-02. "Database sementara" adalah PostgreSQL di komputer pengembang, yang dihapus setelah pengujian. Strukturnya tiruan, kecuali untuk uji migrasi yang memakai salinan staging. Atas permintaan Veronica Yudisthiana, dokumentasi dikerjakan sebelum T2 sampai T5 selesai.

### Yang sudah diuji

| Yang diuji | Tempat | Hasil |
|---|---|---|
| Migrasi 015 dan 016 beserta pembaliknya | Salinan staging | Lulus; data lama tetap sama, dan pembalik mengembalikan struktur semula |
| Migrasi 015 dan 016 | Staging | Berhasil; data lama tidak berubah |
| API Goods Received, izin, foto, serta status dan pengaman di Purchase Request (102 pengecekan) | Database sementara | Lulus |
| Pengaman di Purchasing (22 pengecekan) | Database sementara | Lulus |
| Dua orang bersamaan: menerima barang yang sama, dan menerima saat barangnya dikembalikan atau PO-nya diedit atau dibatalkan | Database sementara | Lulus; tidak ada penerimaan yang melebihi qty PR |
| Gagal saat menyimpan (500) | Database sementara | Lulus; data dan file foto tidak tersimpan |
| Halaman dengan API, update otomatis, dan akun tanpa izin | Browser, database sementara, lebar 1440 dan 375 px. Tablet hanya daftar barangnya | Lulus |
| Alur utama dan alur gagal (T1) | Staging, akun Superadmin, data berlabel TEST. Koneksi terputus dan sesi habis ditiru di browser | Lulus. Data ujinya PR-000006, PO-000018, dan GR-000001 sampai GR-000006, semuanya sudah dibatalkan atau ditutup |
| `typecheck`, `lint:modules`, dan build web (T6) | Komputer pengembang | Lulus |

### Yang belum diuji

| Yang belum | Keterangan |
|---|---|
| Akses per izin di staging (T2) | Lulus di database sementara; di staging menunggu akun `receiver` |
| Dua orang bersamaan di staging (T3) | Lulus di database sementara |
| Status PR di staging (T4) | Diterima sebagian, penuh tanpa PO, penuh dengan PO, dan setelah GRC dibatalkan sudah terlihat benar di T1. PO yang dibuat setelah barang diterima penuh baru diuji di database sementara |
| HP sungguhan: kamera, foto besar, dan koneksi terputus (T5) | Belum dicoba, termasuk di Safari |
| Performa | Belum diukur |

## 13. Keputusan dan alternatif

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
| Satu alamat untuk HP dan komputer | Tautan tetap sama di semua perangkat. Alternatif: alamat terpisah |
| Data dan foto dikirim dalam satu request | GRC dan fotonya tersimpan bersama atau tidak sama sekali. Alternatif: foto diupload terpisah |
| Foto diperkecil di browser | Upload lebih cepat di HP dan tidak butuh pustaka baru |
| `received_before` dikirim web | Mencegah penerimaan ganda |
| Batas qty dijaga API, bukan constraint database | Batasnya bergantung pada tabel lain. Penguncian membuatnya tetap aman |
| Goods Received menjadi bagian sendiri, dengan layout seperti Purchasing | Diminta Veronica Yudisthiana. Alternatif: menu di dalam Inventory |
| Tabel lama diganti nama, bukan dihapus atau disalin | Tabel dan view lain bergantung padanya, dan barang lama tidak punya `prd_id` |
| Tanggal penerimaan memakai WIB | Aturan ini ditinjau lagi jika ada receiver di zona waktu lain |

## 14. Risiko dan pertanyaan terbuka

### Risiko

| Risiko | Dampak | Penanganan |
|---|---|---|
| Qty atau unit di PO masih bisa berbeda dari PR | Contoh: PR 10 dan PO 12, maka hanya 10 yang bisa diterima | Diselesaikan di branch berikutnya, sebelum rilis ke live |
| PO yang barangnya sudah diterima penuh masih tampil Awaiting Receipt | Purchasing bisa mengira barangnya belum datang | Status Received di PO dibuat di branch berikutnya |
| Merge ke `main` pernah langsung masuk ke live | Aplikasi live rusak jika tabelnya belum ada | Tahan merge sampai branch berikutnya selesai, pastikan Auto Deploy mati, dan jalankan migrasi lebih dulu |
| Folder upload di live mungkin tidak memakai volume permanen | Foto hilang saat deploy | Periksa sebelum rilis |
| Foto tidak ikut dalam cadangan database | Foto tidak bisa dipulihkan dari cadangan database saja | Cadangkan folder foto juga |
| Pengujian di staging dan di HP belum lengkap | Masalah akses atau kamera bisa baru terlihat saat dipakai | Selesaikan T2 sampai T5 sebelum rilis ke live |
| Belum ada akun `receiver` | Modul baru bisa dipakai Superadmin | Veronica Yudisthiana menentukan akunnya |
| Tabel penerimaan lama di live belum diperiksa | Migrasi bisa berhenti, atau ada hal lain yang bergantung padanya | Periksa sebelum migrasi di live |
| Setelah ada GRC baru, migrasi 015 tidak bisa dibalik dengan skrip | Kembali ke versi lama hanya lewat cadangan, dan GRC baru hilang | Cadangkan sebelum migrasi; perbaiki lewat versi baru |
| Sesi login disimpan di memori server | User harus login lagi setelah deploy | Sudah ada sebelum modul ini; deploy di luar jam kerja |
| Tabel notifikasi tidak ada di staging | Permintaan notifikasi gagal di semua halaman | Masalah tingkat project, di luar modul ini |

### Pertanyaan terbuka

1. **Akun (Q2):** akun mana yang mendapat role `receiver`?
2. **Folder foto (Q3):** apakah folder foto di live memakai volume permanen dan ikut dicadangkan?
3. **Ketersediaan (NFR-5):** apa targetnya?
4. **Tabel penerimaan lama:** kapan tabel `*_old` dihapus? View nilai stok bergantung padanya, jadi diputuskan bersama modul Inventory.

## 15. Lampiran

### Panduan user: Receiver

Semua halaman ada di bagian **Goods Received**. Menunya ada dua: **Goods Received** untuk mencatat barang yang datang, dan **Goods Received List** untuk melihat catatannya.

**Mencatat barang yang datang**

1. Buka **Goods Received**. Cari barangnya dengan nama barang, nomor PR, nomor PO, requester, atau vendor.
2. Tekan **Receive** pada setiap barang yang datang. Satu GRC untuk satu kedatangan dari satu vendor. Di layar yang lebih kecil, lanjutkan dengan **Continue with ... items**.
3. Isi **Quantity received**, atau tekan **All** jika semua sisanya datang. Untuk desimal, pakai titik.
4. Periksa **Date received**. Vendor terisi otomatis jika barangnya sudah punya PO. Jika belum, pilih vendornya atau kosongkan.
5. Jika ada, isi **Delivery note no.** dan **Remarks**. Barang yang rusak atau salah kirim tidak dihitung sebagai diterima; tulis di catatan.
6. Tambahkan foto surat jalan jika ada, maksimal 5. Di HP, pakai **Take photo** atau **From gallery**; di komputer, pakai **Choose photos**.
7. Tekan **Save GRC**. Nomor GRC dibuat otomatis. Barang yang belum datang semua tetap tampil beserta jumlah yang sudah diterima.

**Setelah GRC disimpan**

| Yang ingin dilakukan | Caranya |
|---|---|
| Mencari GRC | Buka **Goods Received List**, lalu cari atau saring menurut status dan tanggal |
| Menambah foto | Buka GRC, lalu pilih fotonya. Foto langsung tersimpan dan tidak bisa dihapus |
| Memperbaiki GRC yang salah | GRC tidak bisa diedit. Buka GRC, tekan **Void GRC**, isi **Reason**, tekan **Void GRC** lagi, lalu catat ulang dengan benar |

**Jika muncul pesan**

| Pesan | Yang dilakukan |
|---|---|
| Different vendor: this GRC is for ... | Buat GRC lain untuk barang dari vendor itu |
| This item has changed since you chose it | Hapus barangnya dari form, lalu pilih lagi |
| The received quantity of ... has just changed | Periksa dulu di Goods Received List apakah kedatangan ini sudah dicatat. Jika belum, hapus barangnya dari form dan pilih lagi |
| ... has only ... left to receive | Periksa qty-nya. Jika barang yang datang memang lebih banyak, hubungi PR Admin |
| ... can no longer be received | Barangnya dikembalikan ke Pending atau ditutup. Hubungi PR Admin |
| ... is ordered from another vendor in PO-... | Vendor atau PO-nya baru berubah. Hapus barangnya dari form, lalu pilih lagi |
| Photos must be JPG, PNG, or WEBP | Pilih foto dengan format itu |
| Not signed in | Login lagi. Isian form hilang jika halamannya ditinggalkan, jadi catat dulu isinya |
| Unable to reach the server | Tunggu koneksi kembali, lalu tekan **Save GRC** lagi. Penerimaan yang sama tidak akan tercatat dua kali |

### Untuk requester, PR Admin, dan Purchasing

- **Requester:** barang yang sudah diterima penuh berstatus **Received** jika belum ada PO, atau **Completed** jika sudah ada. Jumlah yang baru diterima sebagian belum tampil di PR.
- **PR Admin:** barang yang sudah diterima tidak bisa dikembalikan ke Pending sebelum GRC-nya dibatalkan.
- **Purchasing:** barang berstatus Received masih perlu dibuatkan PO. Jika barangnya bertanda Unavailable, cabut tandanya dulu. PO yang barangnya sudah diterima tidak bisa dibatalkan, qty-nya tidak bisa di bawah jumlah yang diterima, dan unitnya harus sama dengan PR.

### Glosarium

| Istilah | Arti |
|---|---|
| PR | Purchase Request, permintaan pembelian barang |
| PO | Purchase Order, pesanan ke vendor |
| PO aktif | PO yang memuat barang itu dan belum dibatalkan |
| GRC | Satu catatan penerimaan, yaitu satu kedatangan barang |
| GRC aktif | GRC yang belum dibatalkan |
| Voided | GRC yang dibatalkan. Datanya tetap ada, tetapi qty-nya tidak dihitung |
| Delivery note | Surat jalan dari vendor |
| Sisa | Qty PR dikurangi qty yang sudah diterima |
| WIB | Waktu Indonesia Barat, dipakai untuk tanggal penerimaan |

### Tautan terkait

- [Design](goods-received_design.id.md), [architecture](goods-received_architecture.id.md), dan [rencana kerja](goods-received_plan.id.md)
- [ERD keseluruhan](../erd.md)
- Dokumentasi [Purchase Request](../purchase-request/purchase-request_documentation.id.md) dan [Purchase Order](../purchase-order/purchase-order_documentation.id.md)
