# Purchase Request: System Design Document

Dokumen ini menggabungkan [design](purchase-request_design.id.md) dan [architecture](purchase-request_architecture.id.md), disesuaikan dengan hasil akhir. Jika isinya berbeda, dokumen ini yang berlaku.

## 1. Informasi dokumen

| Item | Isi |
|---|---|
| Penulis | Claude, dari hasil diskusi dengan pemilik project |
| Reviewer | Pemilik project |
| Status | Versi 1.0 disetujui pemilik project pada 2027-01-02. Versi 1.1 menyesuaikan modul ini dengan Purchase Order, dan versi 1.2 dengan Goods Received; keduanya belum disetujui |
| Versi | 1.2 |
| Tanggal | 2027-01-02 |
| Keadaan modul | Versi 1.0 selesai dibuat dan terpasang di database staging; pengujian di staging baru sebagian (bagian 12); belum di live. Versi 1.1 membutuhkan migrasi 013, yang sudah dijalankan di staging (hasil uji di bagian 12). Versi 1.2 membutuhkan migrasi 015, yang sudah dijalankan di staging pada 2027-01-02 |

## 2. Ringkasan

Permintaan barang saat ini dilakukan lewat WhatsApp, sehingga tidak ada pencatatan yang jelas. Modul Purchase Request mencatat setiap permintaan, meneruskannya ke PR Admin untuk diterima atau ditolak, dan menyediakan barang yang diterima untuk Purchasing dan Goods Received. Dengan begitu setiap permintaan tercatat, dan requester bisa memantau status barangnya sendiri.

## 3. Latar belakang dan tujuan

### Tujuan

- Requester dapat meminta barang untuk dibeli, dan sistem mencatatnya.
- Setiap request sampai ke PR Admin.
- Requester dapat melihat status barang yang dimintanya.

### Batasan masalah

1. **Tidak semua orang dapat memasukkan request.** Alurnya adalah person → Requester → PR Admin. Request ditampung oleh orang yang ditunjuk sebagai Requester. Misalnya, jika Budi ditunjuk sebagai Requester untuk bagian inventory, orang di bagian itu memintanya ke Budi dan tidak dapat membuat request sendiri. Requester tidak dibatasi satu departemen, jadi Budi juga bebas membuat request untuk departemen lain. Urusan antara person dan Requester terjadi di luar sistem.
2. **Status Received dan Completed** dihitung dari data Goods Received, dan membutuhkan migrasi 015.
3. **Akses:** peran dan izin mengikuti aturan project rental.
4. **Fitur notifikasi belum dibuat.**

## 4. Kebutuhan

| ID | Kebutuhan | Jenis |
|---|---|---|
| FR-1 | Requester dapat membuat request dengan satu atau beberapa barang | Fungsional |
| FR-2 | Requester dapat melihat request sendiri, status tiap barang, dan alasan barang ditolak atau ditutup | Fungsional |
| FR-3 | Requester dapat mengedit atau membatalkan barang selama masih Pending | Fungsional |
| FR-4 | PR Admin dapat melihat request dari semua requester | Fungsional |
| FR-5 | PR Admin dapat menerima satu barang atau semua barang Pending, dan wajib mengisi Purchase By | Fungsional |
| FR-6 | PR Admin dapat menolak satu barang atau semua barang Pending, dan wajib mengisi alasan | Fungsional |
| FR-7 | PR Admin dapat mengembalikan barang yang sudah diputuskan ke Pending selama belum ada PO atau GR | Fungsional |
| FR-8 | PR Admin dapat menutup barang yang sudah diterimanya dan belum Completed, dan wajib mengisi alasan | Fungsional |
| FR-9 | Barang yang diterima PR Admin tersedia untuk Purchasing dan Goods Received | Fungsional |
| FR-10 | Status barang mengikuti data PO dan GR setelah kedua modul itu siap | Fungsional |
| FR-11 | Setiap perubahan dicatat di log: siapa, kapan, serta nilai lama dan baru | Fungsional |
| NFR-1 | Nyaman digunakan di browser HP | Non-fungsional |
| NFR-2 | Setiap aksi hanya bisa dilakukan user yang memiliki izinnya | Non-fungsional |
| NFR-3 | Isi log tidak bisa diedit atau dihapus | Non-fungsional |
| NFR-4 | Performa, ketersediaan, dan skala: target belum diputuskan | Non-fungsional |

FR-1 sampai FR-8 dijelaskan satu per satu di Rincian fitur. Yang belum terpenuhi seluruhnya di versi ini:

- **FR-7 dan FR-8:** barang yang ada di PO aktif tidak bisa dikembalikan atau ditutup, dan barang yang memiliki GRC aktif tidak bisa dikembalikan. Sudah dibuat; penolakan return karena PO dan GRC juga diuji di staging.
- **FR-9 dan FR-10:** API Goods Received serta status Received dan Completed sudah dibuat dan diuji di staging.
- **NFR-4:** targetnya belum diputuskan; lihat bagian 14.

### Status barang

Status disimpan per barang, karena barang dalam satu request bisa memiliki hasil berbeda.

| Status | Kondisi | Sumber |
|---|---|---|
| Pending | Menunggu PR Admin | Disimpan |
| Rejected | Ditolak PR Admin, dengan alasan | Disimpan |
| Cancelled | Dibatalkan requester | Disimpan |
| Closed | Ditutup PR Admin karena qty tidak akan datang penuh, dengan alasan | Disimpan |
| On Purchasing | Diterima PR Admin; belum ada purchase order dan barang belum diterima penuh | Dihitung |
| Ordered | Diterima PR Admin; purchase order ada, barang belum diterima penuh | Dihitung |
| Received | Diterima PR Admin; barang diterima penuh, belum ada purchase order | Dihitung |
| Completed | Diterima PR Admin; purchase order dan penerimaan barang sudah lengkap | Dihitung |

Request selesai jika semua barangnya Completed, Rejected, Cancelled, atau Closed. Request sendiri tidak punya status tersimpan.

```mermaid
stateDiagram-v2
    state "On Purchasing, Ordered, atau Received" as Accepted
    [*] --> Pending
    Pending --> Pending: edit
    Pending --> Cancelled: batalkan
    Pending --> Rejected: tolak
    Pending --> Accepted: terima
    Accepted --> Pending: kembalikan, sebelum ada PO atau GR
    Rejected --> Pending: kembalikan
    Accepted --> Completed: PO dan GR lengkap
    Accepted --> Closed: tutup dengan alasan
```

### Rincian fitur

| ID | Fitur | Aktor | Izin |
|---|---|---|---|
| FR-1 | Membuat request | Requester | `purchase_request:create` |
| FR-2 | Melihat request sendiri | Requester | `purchase_request:view` |
| FR-3 | Mengedit atau membatalkan barang | Requester | `purchase_request:edit` |
| FR-4 | Melihat semua request | PR Admin | `purchase_request:view_all` |
| FR-5 | Menerima | PR Admin | `purchase_request:accept` |
| FR-6 | Menolak | PR Admin | `purchase_request:decline` |
| FR-7 | Mengembalikan ke Pending | PR Admin | `purchase_request:accept` |
| FR-8 | Menutup barang | PR Admin | `purchase_request:accept` |

Setiap aksi yang mengubah data juga dicatat sistem di log: siapa, kapan, serta nilai lama dan baru. User tidak perlu melakukan apa pun untuk ini.

#### 4.1 Membuat request (FR-1)

- **Gambaran besar:** requester mengisi tujuan pembelian dan satu atau beberapa barang. Request lalu muncul di dashboard PR Admin.
- **Hak akses:** hanya orang yang ditunjuk sebagai Requester, yang diberi `purchase_request:create`.
- **Batasan:**
  - Minimal satu barang.
  - Setiap barang wajib memiliki nama, qty, satuan, PIC, departemen, dan object. SKU opsional.
  - PIC adalah orang yang membutuhkan barang. Namanya bisa dipilih dari karyawan aktif atau diketik bebas, dan disimpan sebagai teks.
  - Satu baris barang untuk satu object (unit atau kebutuhan). Barang yang sama untuk dua object ditulis dalam dua baris.

```mermaid
flowchart TD
    A[Buka New Request] --> B[Isi tujuan pembelian]
    B --> C[Tambah barang]
    C --> D{Isian wajib lengkap?}
    D -->|Tidak| C
    D -->|Ya| E[Kirim]
    E --> F[Barang Pending dan terlihat oleh PR Admin]
```

#### 4.2 Melihat request sendiri (FR-2)

- **Gambaran besar:** requester melihat request miliknya dan status tiap barang, termasuk alasan barang ditolak atau ditutup.
- **Hak akses:** `purchase_request:view`.
- **Batasan:** hanya request yang dibuat user itu sendiri.

```mermaid
flowchart TD
    A[Buka My Requests] --> B[Pilih request]
    B --> C[Lihat barang, status, dan alasan]
```

#### 4.3 Mengedit atau membatalkan barang (FR-3)

- **Gambaran besar:** requester memperbaiki atau membatalkan barang yang belum diputuskan. Requester juga dapat menambah barang dan mengubah tujuan pembelian.
- **Hak akses:** `purchase_request:edit`.
- **Batasan:** hanya request sendiri dan barang yang masih Pending. Barang yang sudah diputuskan terkunci, tetapi barang lain yang masih Pending di request yang sama tetap bisa diubah. Barang yang dibatalkan tetap disimpan, tidak dihapus. Menambah barang dan mengubah tujuan hanya boleh selama belum ada barang yang diputuskan dan masih ada barang Pending.

```mermaid
flowchart TD
    A[Buka request sendiri] --> B{Barang masih Pending?}
    B -->|Tidak| C[Barang terkunci]
    B -->|Ya| D{Edit atau batalkan?}
    D -->|Edit| E[Ubah dan simpan: tetap Pending]
    D -->|Batalkan| F[Barang menjadi Cancelled]
```

#### 4.4 Melihat semua request (FR-4)

- **Gambaran besar:** PR Admin melihat request dari semua requester dan membuka salah satunya untuk memutuskan barangnya.
- **Hak akses:** `purchase_request:view_all`.
- **Batasan:** izin ini hanya untuk melihat. Setiap keputusan membutuhkan izinnya sendiri.

```mermaid
flowchart TD
    A[Buka Request List] --> B[Pilih request]
    B --> C[Tinjau barangnya]
```

#### 4.5 Menerima (FR-5)

- **Gambaran besar:** PR Admin menerima satu barang atau semua barang Pending dalam request, dan mengisi siapa yang akan membelinya. Barang yang diterima tersedia untuk dashboard Purchasing dan Goods Received.
- **Hak akses:** `purchase_request:accept`.
- **Batasan:** hanya barang Pending. Purchase By wajib dan diketik PR Admin. Tanggal diteruskan dicatat otomatis.

```mermaid
flowchart TD
    A[Buka request] --> B[Pilih satu barang atau semua yang Pending]
    B --> C[Isi Purchase By]
    C --> D[Terima]
    D --> E[Status menjadi On Purchasing]
    E --> F[Tersedia untuk Purchasing]
    E --> G[Tersedia untuk Goods Received]
```

#### 4.6 Menolak (FR-6)

- **Gambaran besar:** PR Admin menolak satu barang atau semua barang Pending dalam request. Requester melihat alasannya.
- **Hak akses:** `purchase_request:decline`.
- **Batasan:** hanya barang Pending. Alasan wajib diisi.

```mermaid
flowchart TD
    A[Buka request] --> B[Pilih satu barang atau semua yang Pending]
    B --> C[Isi alasan]
    C --> D[Tolak]
    D --> E[Status menjadi Rejected dan alasannya terlihat]
```

#### 4.7 Mengembalikan ke Pending (FR-7)

- **Gambaran besar:** PR Admin memperbaiki keputusan yang salah dengan mengembalikan barang yang diterima atau ditolak ke Pending.
- **Hak akses:** `purchase_request:accept`.
- **Batasan:** tidak bisa jika barang sudah memiliki purchase order atau penerimaan barang. Nilai keputusan saat ini dihapus dari barang dan tetap tersimpan di log.

```mermaid
flowchart TD
    A[Buka barang yang sudah diputuskan] --> B{Sudah ada PO atau GR?}
    B -->|Ya| C[Tidak bisa dikembalikan]
    B -->|Tidak| D[Kembalikan ke Pending]
    D --> E[Barang bisa diedit dan diputuskan lagi]
```

#### 4.8 Menutup barang (FR-8)

- **Gambaran besar:** PR Admin menutup barang jika qty tidak akan datang penuh, misalnya diminta 10 dan hanya datang 8.
- **Hak akses:** `purchase_request:accept`.
- **Batasan:** hanya barang yang sudah diterima PR Admin dan belum Completed. Alasan wajib diisi.

```mermaid
flowchart TD
    A[Buka barang yang sudah diterima PR Admin] --> B{Sudah Completed?}
    B -->|Ya| C[Tidak bisa ditutup]
    B -->|Tidak| D[Isi alasan]
    D --> E[Status menjadi Closed]
```

## 5. Arsitektur

```mermaid
flowchart LR
    B[Browser: HP atau desktop] --> W[Web: React]
    W -->|/api/purchase-requests| A[API: Express]
    A --> C[core: login, izin, koneksi database]
    A --> M[modul purchase-request]
    M -->|baca dan tulis| I[(inventory: tabel PR)]
    M -->|baca| S[(inventory: sku)]
    M -->|baca| H[(hr: users, employee)]
    C -->|baca| X[(access: izin)]
    M -.->|baca, setelah modulnya siap| P[(inventory: tabel PO dan GR)]
```

| Komponen | Lokasi | Peran |
|---|---|---|
| Halaman web | `web/src/pages/purchase-request/` | Tampilan untuk requester dan PR Admin |
| Modul API | `api/src/modules/purchase-request/` | Validasi, aturan, dan akses database modul ini |
| Kode API bersama | `api/src/core/` | Login, pengecekan izin, koneksi database |
| Database | PostgreSQL, skema `inventory` | Data request. Skema `hr` dan `access` dipakai bersama sistem lain |

**Teknologi:** yang sudah dipakai project, tanpa dependensi baru. API: Node.js 22, Express 5, TypeScript, `pg`, `zod`. Web: React 19, React Router 7, Vite, Tailwind CSS 4.

### Halaman

| Alamat | Halaman | Izin |
|---|---|---|
| `/purchase-request` | My Requests | `purchase_request:view` |
| `/purchase-request/new` | New Request | `purchase_request:create` |
| `/purchase-request/:pr_id` | Request sendiri; edit dan batalkan barang | `purchase_request:view` |
| `/purchase-request-list` | Request List untuk PR Admin | `purchase_request:view_all` |
| `/purchase-request-list/:pr_id` | Detail request dengan keputusan | `purchase_request:view_all` |

Di HP, barang ditampilkan sebagai kartu bersusun, bukan tabel lebar, dan tombol utama tetap mudah dijangkau. Setiap request punya alamat sendiri, sehingga halaman tetap terbuka saat dimuat ulang atau tautannya dibagikan.

### Update otomatis

Daftar dan detail mengambil data terbaru dari API setiap 15 detik selama halaman terlihat di layar. Teks yang sedang diketik dan panel yang sedang terbuka tidak hilang, dan request yang sedang dibuka tidak berganti saat ada request baru. Jika API tidak bisa dihubungi, data terakhir tetap tampil dengan keterangan. Ini berjalan di atas endpoint yang sama, tanpa teknologi tambahan.

### Hubungan dengan modul lain

- Antar modul tidak saling meng-import kode; ini diperiksa dengan `npm run lint:modules`.
- "Meneruskan" tidak menyalin data. Purchasing dan Goods Received membaca barang yang status tersimpannya `accepted`.
- Hanya modul ini yang menulis ke ketiga tabelnya.
- Sebelum Purchasing atau Goods Received menautkan data ke sebuah `prd_id`, modul itu harus mengunci baris barangnya dan memastikan statusnya `accepted`. Ini mencegah barang dikembalikan ke Pending pada saat yang sama.

## 6. Alur sistem

### Alur utama

```mermaid
sequenceDiagram
    actor R as Requester
    actor P as PR Admin
    participant A as API
    participant D as Database
    R->>A: Buat request
    A->>A: Cek izin dan validasi
    A->>D: Simpan request, barang, dan log dalam satu transaksi
    A-->>R: Request dengan nomor PR
    P->>A: Buka daftar request
    A-->>P: Request dengan barang Pending
    P->>A: Terima barang dengan Purchase By
    A->>D: Kunci request, pastikan semua barang Pending
    A->>D: Ubah barang dan tambah log dalam satu transaksi
    A-->>P: Request terbaru
    R->>A: Buka request sendiri
    A-->>R: Status On Purchasing
```

Setiap aksi yang mengubah data mengikuti langkah yang sama: cek izin, validasi, mulai transaksi, kunci baris request, cek status saat ini, ubah data, tambah baris log, lalu commit.

### Status yang dilihat user

Nilai tersimpan dipakai langsung, kecuali `accepted` yang dihitung saat data dibaca:

| PO ada | Barang diterima penuh | Ditampilkan sebagai |
|---|---|---|
| Tidak | Tidak | On Purchasing |
| Ya | Tidak | Ordered |
| Tidak | Ya | Received |
| Ya | Ya | Completed |

PO dihitung ada jika barang memiliki PO aktif. Qty diterima adalah jumlah dari semua GRC yang tidak dibatalkan; penerimaan sebagian tidak mengubah status.

### Alur gagal

| Situasi | Hasil |
|---|---|
| Data tidak valid atau kurang | 400; tidak ada yang disimpan dan isian form tetap ada |
| Sesi habis | 401; user login lagi |
| Tidak punya izin | 403 |
| Request tidak ada, atau milik orang lain | 404, dengan pesan yang sama untuk keduanya |
| Barang sudah diputuskan, tidak lagi Pending, atau dibatalkan | 409; halaman langsung menampilkan status terbaru beserta pesannya |
| Request berubah setelah terakhir dimuat PR Admin | 409; isi terbaru ditampilkan, teks yang sudah diketik tetap ada, dan PR Admin memutuskan lagi |
| Salah satu barang dalam keputusan bersama tidak lagi Pending | 409; tidak ada barang yang diubah |
| Mengembalikan ke Pending saat PO atau GR sudah ada | 409 jika ada PO aktif, dengan nomor PO-nya. Pengecekan GR menunggu modulnya |
| Gagal saat menyimpan | 500; seluruh transaksi dibatalkan |
| Tidak ada koneksi | Pesan di halaman; web tidak mencoba ulang sendiri supaya request tidak ganda |

Tombol kirim dinonaktifkan selama request sedang dikirim.

## 7. Desain data

### ERD

`purchase_order_detail` dan `goods_received_detail` milik modul lain dan hanya ditampilkan untuk relasinya. ERD semua modul ada di [erd.md](../erd.md).

```mermaid
erDiagram
    users ||--o{ purchase_request : requester_id
    purchase_request ||--|{ purchase_request_detail : pr_id
    sku |o--o{ purchase_request_detail : sku_id
    users |o--o{ purchase_request_detail : "decided_by, closed_by"
    purchase_request ||--o{ purchase_request_log : pr_id
    purchase_request_detail |o--o{ purchase_request_log : prd_id
    users ||--o{ purchase_request_log : user_id
    purchase_request_detail ||--o{ purchase_order_detail : prd_id
    purchase_request_detail |o--o{ goods_received_detail : prd_id
```

### Skema

**inventory.purchase_request**

| Kolom | Tipe | Aturan |
|---|---|---|
| pr_id | uuid | PK, dibuat otomatis |
| pr_no | varchar(20) | Unik, wajib, dari sequence, mis. `PR-000001`. Nomor bisa melompat |
| requester_id | uuid | Wajib, FK ke `hr.users`; user yang membuat request |
| created_at | timestamptz | Wajib, default waktu sekarang |
| purchase_purpose | text | Wajib; tujuan pembelian |

**inventory.purchase_request_detail**

| Kolom | Tipe | Aturan |
|---|---|---|
| prd_id | uuid | PK, dibuat otomatis |
| pr_id | uuid | Wajib, FK ke `purchase_request` |
| sku_id | varchar(20) | Boleh kosong, FK ke `inventory.sku` |
| item_name | varchar(255) | Wajib |
| qty | numeric(14,3) | Wajib, lebih dari 0 |
| unit | varchar(20) | Wajib |
| pic | varchar(150) | Wajib; teks bebas, bukan foreign key |
| department | varchar(50) | Wajib; salah satu dari `inventory`, `machining`, `maintenance`, `other` |
| object | varchar(255) | Wajib; satu object per baris |
| status | varchar(10) | Wajib, default `pending`, salah satu dari lima nilai tersimpan |
| decided_by, decided_at | uuid, timestamptz | Terisi untuk `accepted`, `rejected`, dan `closed`; selain itu kosong. Untuk barang yang diterima, ini tanggal diteruskan |
| purchase_by | varchar(150) | Terisi untuk `accepted` dan `closed`; selain itu kosong |
| reject_reason | text | Terisi hanya untuk `rejected` |
| closed_by, closed_at, close_reason | uuid, timestamptz, text | Terisi hanya untuk `closed` |

`decided_by` dan `closed_by` adalah FK ke `hr.users`. Aturan "terisi" dijaga oleh check constraint di database, jadi barang tidak mungkin ditolak tanpa alasan atau diterima tanpa Purchase By.

**inventory.purchase_request_log**

| Kolom | Tipe | Aturan |
|---|---|---|
| log_id | bigint | PK, identity otomatis |
| pr_id | uuid | Wajib, FK ke `purchase_request` |
| prd_id | uuid | Boleh kosong, FK ke `purchase_request_detail`; kosong jika yang berubah adalah request itu sendiri |
| action | varchar(20) | Wajib: `create`, `edit`, `cancel`, `accept`, `reject`, `return_to_pending`, atau `close` |
| changes | jsonb | Wajib, mis. `{"qty": {"old": 10, "new": 12}}` |
| user_id | uuid | Wajib, FK ke `hr.users` |
| created_at | timestamptz | Wajib, default waktu sekarang |

Baris barang menyimpan nilai saat ini, sedangkan log menyimpan riwayatnya; keduanya disimpan dalam satu transaksi. Trigger database menolak edit dan hapus pada tabel log. `changes` hanya memuat kolom yang benar-benar berubah; menyimpan tanpa perubahan tidak menambah log. Membuat request menambah satu baris `create` untuk request dan satu baris untuk setiap barang.

### Indeks

| Tabel | Kolom | Dipakai untuk |
|---|---|---|
| purchase_request | requester_id, created_at | My Requests |
| purchase_request | created_at | Request List, terbaru dulu |
| purchase_request_detail | pr_id | Barang dalam sebuah request |
| purchase_request_detail | status | Filter status; barang `accepted` untuk modul lain |
| purchase_request_log | pr_id, created_at | Riwayat sebuah request |

### Retensi

Request, barang, dan log disimpan permanen. Aplikasi tidak pernah menghapusnya.

### Migrasi

| Skrip | Isi |
|---|---|
| `010_purchase_request_redesign.sql` | Tiga tabel baru; tabel lama diganti nama |
| `011_purchase_request_roles.sql` | Tiga kunci izin baru, serta role `requester` dan `admin_pr` |
| `012_access_user_role.sql` | Tabel `access.user_role` untuk role tambahan |

Ketiganya ada di `api/sql/migrations/`, sudah dijalankan di staging pada 2027-01-01, dan belum di live. Skrip 010 mengganti nama tabel lama menjadi `purchase_request_old` dan `purchase_request_detail_old` tanpa mengubah isinya, lalu membuat tiga tabel baru yang kosong. Nomor PR melanjutkan sequence yang sama.

Data lama tidak disalin, karena barang yang dulu diteruskan tidak punya Purchase By, sedangkan struktur baru mewajibkannya. `date`, `remarks`, dan beberapa object pada satu barang juga tidak punya tempat. Nasib tabel lama diputuskan pemilik project.

Setiap skrip punya pembalik dengan nama yang sama di `api/sql/rollback/`. Pembalik 010 mengembalikan tabel lama, dan berhenti jika tabel baru sudah berisi request. Di staging ini sudah terjadi karena ada request uji PR-000004, jadi pembalik 010 tidak bisa langsung dipakai lagi di sana.

## 8. Desain API

Semua path diawali `/api/purchase-requests`. Request dan response berformat JSON. Id memakai UUID.

| Metode | Path | Izin | Hasil |
|---|---|---|---|
| GET | `/form-options` | `purchase_request:view` | SKU aktif, nama karyawan aktif, departemen |
| GET | `/mine` | `purchase_request:view` | Request sendiri, terbaru dulu |
| GET | `/` | `purchase_request:view_all` | Semua request, terbaru dulu, dan daftar nama requester untuk filter |
| GET | `/:pr_id` | `purchase_request:view` atau `purchase_request:view_all` | Satu request. Tanpa `purchase_request:view_all`, hanya request sendiri |
| POST | `/` | `purchase_request:create` | 201 dan request baru |
| PATCH | `/:pr_id` | `purchase_request:edit` | Ubah tujuan pembelian di request sendiri |
| POST | `/:pr_id/items` | `purchase_request:edit` | Tambah satu barang ke request sendiri |
| PATCH | `/items/:prd_id` | `purchase_request:edit` | Edit barang Pending di request sendiri |
| POST | `/items/:prd_id/cancel` | `purchase_request:edit` | Batalkan barang Pending di request sendiri |
| POST | `/:pr_id/accept` | `purchase_request:accept` | Terima satu atau beberapa barang Pending |
| POST | `/:pr_id/decline` | `purchase_request:decline` | Tolak satu atau beberapa barang Pending |
| POST | `/items/:prd_id/return` | `purchase_request:accept` | Kembalikan barang yang diterima atau ditolak ke Pending. 409 jika ada di PO aktif atau memiliki GRC aktif |
| POST | `/items/:prd_id/close` | `purchase_request:accept` | Tutup barang yang sudah diterima PR Admin. 409 jika ada di PO aktif, termasuk barang Completed |

Setiap aksi mengembalikan seluruh request terbaru, sehingga halaman diperbarui tanpa panggilan tambahan. Menambah barang dan mengubah tujuan pembelian hanya boleh selama belum ada barang yang diputuskan dan masih ada barang Pending; jika tidak, hasilnya 409. Satu request maksimal berisi 100 barang, termasuk yang dibatalkan. Di log, barang baru dicatat sebagai `create`, dan perubahan tujuan sebagai `edit` tanpa `prd_id`.

### Isi request

| Endpoint | Body |
|---|---|
| POST `/` | `purchase_purpose`, `items[]` (1 sampai 100) |
| PATCH `/:pr_id` | `purchase_purpose` |
| POST `/:pr_id/items` | Satu barang lengkap |
| PATCH `/items/:prd_id` | Barang lengkap, dengan field yang sama seperti di `items[]` |
| `accept` | `prd_ids[]`, `purchase_by`, `version` |
| `decline` | `prd_ids[]`, `reason`, `version` |
| `close` | `reason` |
| `cancel`, `return` | Tidak ada |

Field sebuah barang: `sku_id` (opsional), `item_name`, `qty`, `unit`, `pic`, `department`, `object`. Batas panjang mengikuti skema; `purchase_purpose` dan `reason` maksimal 2000 karakter. "Terima semua" mengirim id barang Pending yang tampil di halaman, jadi barang yang tidak terlihat di layar tidak pernah ikut diterima.

```json
{
  "purchase_purpose": "Repair of unit A",
  "items": [
    {
      "item_name": "Bolt M8",
      "qty": 20,
      "unit": "pcs",
      "pic": "PIC name",
      "department": "maintenance",
      "object": "Unit A"
    }
  ]
}
```

### Parameter dan response daftar

`/mine` dan `/` menerima parameter berikut, semuanya opsional:

| Parameter | Arti |
|---|---|
| `tab` | `all` (default), `active`, `review`, `purchasing`, atau `finished` |
| `q` | Mencari di nomor PR, requester, tujuan, dan isi barang |
| `no`, `pic`, `sku` | Mencari di satu kolom itu saja |
| `requester` | Nama requester, harus sama persis (dipilih dari daftar) |
| `status` | `pending`, `on_purchasing`, `ordered`, `received`, `completed`, `rejected`, `cancelled`, atau `closed` |
| `from`, `to` | Waktu dibuat, dalam format ISO dengan zona waktu; `to` tidak termasuk |
| `page`, `limit` | Default 1 dan 25; `limit` maksimal 100 |

Sebuah request cocok jika minimal satu barangnya cocok. Pengecualiannya tab `finished`: semua barangnya harus sudah selesai. Barang Completed dihitung selesai, sedangkan Received belum, karena masih menunggu PO. Response-nya `{ "requests": [...], "total": 120, "counts": { "all": 120, ... } }`. `total` mengikuti semua filter; `counts` adalah jumlah tiap tab tanpa filter. Daftar PR Admin (`/`) juga berisi `requesters`, yaitu pilihan nama untuk filter requester.

### Response satu request

```json
{
  "pr_id": "uuid",
  "pr_no": "PR-000001",
  "requester": "Requester name",
  "is_owner": true,
  "created_at": "2027-01-01T09:00:00Z",
  "purchase_purpose": "Repair of unit A",
  "version": "42",
  "items": [
    {
      "prd_id": "uuid",
      "sku_id": null,
      "item_name": "Bolt M8",
      "qty": 20,
      "unit": "pcs",
      "pic": "PIC name",
      "department": "maintenance",
      "object": "Unit A",
      "status": "on_purchasing",
      "decided_by": "PR Admin name",
      "decided_at": "2027-01-01T10:00:00Z",
      "purchase_by": "Buyer name",
      "reject_reason": null,
      "closed_by": null,
      "closed_at": null,
      "close_reason": null,
      "po_id": null,
      "po_cancellations": [{ "po_id": "PO-000016", "reason": "Vendor ran out of stock", "cancelled_at": "2027-01-02T10:00:00Z" }],
      "unavailable": null
    }
  ]
}
```

`version` adalah id log terakhir request itu, dan berubah setiap kali request berubah. `status` adalah status yang dilihat user: `pending`, `rejected`, `cancelled`, `closed`, `on_purchasing`, `ordered`, `received`, atau `completed`. `po_id` adalah PO yang aktif, dan `unavailable` berisi `reason` dan `created_at` jika Purchasing menandai barangnya. Harga tidak pernah dikirim.

### Kode error

Error memakai bentuk `{ "error": "message in English" }`.

| Kode | Kapan |
|---|---|
| 400 | Body atau parameter tidak valid, atau SKU tidak dikenal |
| 401 | Belum login |
| 403 | Tidak punya izin |
| 404 | Tidak ditemukan, atau bukan request milik user |
| 409 | Aksi bertentangan dengan status saat ini |
| 500 | Kesalahan server; detail hanya ada di log server |

## 9. Integrasi eksternal

Not applicable (tidak relevan). Modul ini tidak memanggil layanan luar. Modul hanya memakai database PostgreSQL project sendiri, jadi tidak perlu timeout, retry, atau fallback untuk layanan luar.

## 10. Keamanan

- **Autentikasi:** login yang sudah ada dengan `hr.users` dan cookie sesi `inventory.sid` (HTTP-only, 8 jam, hanya HTTPS di production). Setiap endpoint membutuhkan user aktif yang sudah login.
- **Otorisasi:** setiap endpoint mengecek izinnya di API. Menyembunyikan tombol di web hanya untuk kenyamanan.
- **Kepemilikan:** lihat, edit, dan batalkan juga memastikan request itu milik user. Ini berlaku untuk semua orang, termasuk Superadmin; hanya `purchase_request:view_all` yang membolehkan melihat request orang lain.
- **Kunci izin:** enam kunci terdaftar di `access.permission` (staging) dan diberikan per role atau user: `purchase_request:create`, `purchase_request:view`, `purchase_request:edit`, `purchase_request:view_all`, `purchase_request:accept`, `purchase_request:decline`. Superadmin memiliki semua izin. Tidak ada kunci yang otomatis diberikan ke semua user aktif, karena design membatasi request untuk orang yang punya akses.
- **Role:** `requester` mendapat `view`, `create`, dan `edit`; `admin_pr` mendapat `view_all`, `accept`, dan `decline`. Role utama tetap di `hr.users.role`. Role tambahan disimpan di `access.user_role` dan hanya dibaca inventory, jadi akses di rental tidak berubah. Izin user adalah gabungan semua rolenya; larangan di `access.user_permission` tetap menang. `Superadmin` tidak bisa menjadi role tambahan. Belum ada halaman untuk mengatur role tambahan.
- **Kunci lama:** `view`, `create`, dan `edit` dulu otomatis dimiliki semua user aktif; sekarang tidak lagi. `purchase_request:approve` tetap ada di database, tetapi tidak dipakai lagi.
- **Input:** divalidasi dengan `zod`; SQL selalu memakai parameter. User, nomor PR, status, dan waktu diisi server, tidak pernah diambil dari klien.
- **Data sensitif:** modul menyimpan nama karyawan, tetapi tidak menyimpan password atau data pembayaran. `form-options` hanya mengembalikan nama karyawan.
- **Audit:** setiap perubahan dicatat di `purchase_request_log`.

## 11. Operasional

- **Deployment:** API dan web dibangun menjadi satu image Docker yang melayani keduanya di port 3100. Database terpisah. Pengaturan seperti `DB_*` dan `SESSION_SECRET` berasal dari environment.
- **Urutan:** cadangkan database, jalankan migrasi (termasuk izin dan role di skrip 011 dan 012), deploy image baru, lalu beri role ke akun. Migrasi dijalankan manual, di staging dulu baru live. API ini membaca `access.user_role` saat mengecek user, jadi skrip 012 harus sudah jalan sebelum image baru dipakai.
- **Pemeriksaan sebelum deploy:** `npm run typecheck` dan `npm run lint:modules` di `api/`, serta `npm run build` di `web/`. Tidak ditemukan workflow CI di repository, jadi semuanya dijalankan manual.
- **Monitoring:** `GET /api/health` mengecek server dan koneksi databasenya. Error server ditulis ke log container.
- **Alert:** belum ada di repository. Sarannya adalah pengecekan uptime pada `/api/health`; alat dan penerimanya belum diputuskan.
- **Rollback:** deploy image sebelumnya dulu, lalu jalankan skrip pembalik dari 012 ke 010. Ketiganya berhenti tanpa mengubah apa pun jika sudah ada request baru, akun dengan role baru, atau role tambahan yang terpasang. Pulihkan cadangan hanya jika skrip pembalik tidak bisa memulihkan data, karena pemulihan juga menghapus data yang masuk setelah pencadangan.
- **Keterbatasan yang diketahui:** sesi disimpan di memori server, jadi setiap restart atau deploy membuat semua user harus login lagi. Ini masalah tingkat project, di luar modul ini.

## 12. Pengujian

Keadaan per 2027-01-02. "Database sementara" adalah PostgreSQL kosong di komputer pengembang yang diisi skrip migrasi yang sama; datanya dihapus setelah pengujian.

### Yang sudah diuji

| Yang diuji | Tempat | Hasil |
|---|---|---|
| Migrasi 010 dan 011 beserta pembaliknya | Database sementara | Lulus; pembalik mengembalikan keadaan semula |
| Migrasi 010 sampai 012 | Staging, 2027-01-01 | Berhasil; data lama tidak berubah |
| API: membuat, membaca, izin, dan kepemilikan | Database sementara | Lulus |
| API: edit, batalkan, terima, tolak, kembalikan, tutup, log, dan perubahan bersamaan (50 pengecekan, termasuk 15 putaran bersamaan) | Database sementara | Lulus. Satu kesalahan query ditemukan, diperbaiki, lalu diuji ulang |
| Halaman dengan API, untuk role `requester`, `admin_pr`, dan user tanpa role | Browser, database sementara, ukuran desktop dan HP | Lulus. Satu masalah ditemukan dan diperbaiki: request baru menggeser request yang sedang dibuka |
| Update otomatis 15 detik, penolakan saat `version` berubah, dan server tidak bisa dihubungi | Browser, database sementara | Lulus |
| Alur utama (T1, sebagian) | Staging lewat halaman, akun Superadmin, 2027-01-01 | Lulus; data dan 17 baris log sesuai (PR-000004) |
| `typecheck`, `lint:modules`, dan build web (T5) | Komputer pengembang, 2027-01-02 | Lulus |
| Versi 1.1: status Ordered, info PO tanpa harga, filter, serta penolakan return dan close | Database sementara dan staging dengan akun Superadmin, 2027-01-02. Filter hanya diuji di database sementara | Lulus |
| Versi 1.2: status dan filter Received dan Completed, tab, penolakan return, serta return dan penerimaan yang bersamaan (15 putaran) | Database sementara, 2027-01-02. Status dan penolakan return juga di staging | Lulus. Filter, tab, dan kondisi bersamaan belum diuji di staging |

### Yang belum diuji

| Yang belum | Keterangan |
|---|---|
| Alur gagal di staging (T1) | Sebagian besar sudah lulus di database sementara |
| Alur utama dengan akun `requester` dan `admin_pr` di staging (T1) | Menunggu akunnya dibuat |
| Akses per izin dan request milik orang lain di staging (T2) | Menunggu akunnya dibuat |
| Dua orang memproses barang yang sama di staging (T3) | Lulus di database sementara |
| Performa (T4) | Target NFR-4 belum diputuskan |
| Skrip pembalik 012 | Belum pernah dijalankan |
| HP sungguhan dan browser lain | HP baru diuji lewat simulasi ukuran layar |

## 13. Keputusan dan alternatif

| Keputusan | Alasan atau alternatif |
|---|---|
| Status per barang, bukan per request | Satu barang bisa ditolak sendiri |
| Ordered, Received, dan Completed dihitung, tidak disimpan | PO dan GR bisa datang dalam urutan apa pun, dan datanya milik modul lain |
| `purchase_by` dan `reject_reason` disimpan di barang dan di log | Alternatif: hanya di log. Setiap daftar harus mencari baris log terakhir, dan nilai wajib lebih sulit dipastikan |
| PIC berupa teks dengan pilihan, bukan foreign key | Dipilih pemilik project. Nama yang diketik bisa berbeda ejaan |
| Requester dapat membuat request untuk departemen mana pun | Dipilih pemilik project. Alternatif: menugaskan Requester per departemen, yang membutuhkan data tambahan |
| Departemen berupa daftar tetap | Diputuskan pemilik project |
| Satu object per baris | Qty untuk tiap object tetap jelas |
| Menambah barang dan mengubah tujuan hanya selama belum ada barang yang diputuskan | Disetujui pemilik project |
| Role `requester` dan `admin_pr`, dan satu akun dapat punya lebih dari satu role | Diputuskan pemilik project. Alternatif: memberi izin langsung ke akun |
| Kunci izin memakai awalan `purchase_request:` | Dipilih pemilik project; sama dengan kunci yang sudah ada |
| Update otomatis setiap 15 detik | Disetujui pemilik project. Alternatif: update seketika, yang lebih rumit |
| Keputusan ditolak jika request baru saja berubah | Disetujui pemilik project, supaya PR Admin tidak memutuskan isi yang belum dilihatnya |
| Keputusan untuk beberapa barang berhasil semua atau batal semua | PR Admin tidak perlu mencari barang mana yang terlewat |
| Daftar dibagi per halaman oleh server | Daftar terus bertambah karena request tidak pernah dihapus |
| Kolom teks dengan check constraint, bukan enum database | Nilainya lebih mudah diubah nanti |
| Tidak ada halaman untuk melihat log di versi pertama | Dipilih pemilik project; perubahan tetap dicatat |
| Data lama tidak disalin ke tabel baru | Barang lama tidak punya Purchase By, yang sekarang wajib |

## 14. Risiko dan pertanyaan terbuka

### Risiko

| Risiko | Dampak | Penanganan |
|---|---|---|
| Pengujian di staging belum lengkap | Masalah akses bisa baru terlihat saat dipakai | Selesaikan T1 sampai T3 sebelum rilis ke live |
| Belum ada akun `requester` dan `admin_pr` | Modul baru bisa dipakai Superadmin | Pemilik project membuat akunnya |
| Izin otomatis untuk semua user aktif sudah dihentikan | User tanpa role tidak bisa lagi membuka Purchase Request | Disengaja; beri role ke yang membutuhkan |
| Versi 1.2 membaca tabel dari migrasi 015 | Halaman Purchase Request gagal dimuat jika tabelnya belum ada | Jalankan migrasi 015 sebelum deploy versi ini |
| Live belum punya tabel Purchase Request | Skrip 010 membutuhkan hasil migrasi sebelumnya (006 sampai 009) | Periksa struktur live, termasuk skema `access`, sebelum D5 |
| Belum ada notifikasi | Request baru bisa terlambat dilihat | PR Admin membuka halamannya secara rutin |
| Sebagian nama SKU bisa memuat ganti baris, mis. HYWK-0093 | Nama ikut tersalin ke request | Jumlahnya belum dicek; perbaikannya di data SKU |
| Restart server mengakhiri semua sesi | Semua user harus login lagi | Masalah tingkat project, di luar modul ini |

### Pertanyaan terbuka

1. **Pemakaian (Q8):** berapa perkiraan user dan request per bulan, dan apa target untuk NFR-4?
2. **Tabel lama di staging (Q7):** `purchase_request_old` dan `purchase_request_detail_old` disimpan atau dihapus? Diputuskan sebelum D5.
3. **Purchase order lengkap:** sudah dijawab di modul Purchase Order. Satu barang hanya untuk satu PO aktif, jadi sisi PO dianggap lengkap begitu ada PO aktif.
4. **Pelacakan penerimaan:** sudah dijawab di modul Goods Received. `prd_id` wajib dan tidak pernah dikosongkan, jadi qty diterima selalu dihitung lewat barang PR.

## 15. Lampiran

### Panduan user: Requester

Buka menu **Purchase Request → My Requests**.

**Membuat request**

1. Tekan **+ New Request**.
2. Isi **Purchase Purpose**, yaitu tujuan pembelian.
3. Isi barangnya. **SKU** opsional; jika dipilih, nama dan satuan terisi sendiri. Kolom lainnya wajib.
4. Untuk barang lain, tekan **+ Add item**. Jika barang yang sama dibutuhkan untuk dua object, tulis dalam dua baris.
5. Tekan **Save Request**. Nomor PR dibuat otomatis dan barangnya berstatus Pending.

**Mengubah request**

- **Edit** dan **Cancel item** tersedia selama barangnya masih Pending. Barang yang dibatalkan tidak bisa diaktifkan lagi.
- **+ Add item** dan **Edit** pada Purchase Purpose tersedia selama belum ada barang yang diputuskan dan masih ada barang Pending.

**Memantau request**

- Status, Purchase By, dan alasan penolakan atau penutupan tampil di tiap barang.
- Tab **Active** berisi request yang masih berjalan; **Finished** berisi yang semua barangnya sudah selesai.
- Halaman diperbarui sendiri setiap 15 detik.

### Panduan user: PR Admin

Buka menu **Purchase Request → Purchase Request List**. Tab **To Review** berisi request yang masih punya barang Pending.

| Yang ingin dilakukan | Caranya |
|---|---|
| Menerima satu barang | Tekan **Accept**, isi **Purchase By**, lalu **Accept item** |
| Menolak satu barang | Tekan **Decline**, isi **Reason**, lalu **Decline item** |
| Memutuskan semua barang Pending | Tekan **Accept all pending** atau **Decline all pending**. Muncul jika barang Pending lebih dari satu; isiannya berlaku untuk semuanya |
| Memperbaiki keputusan | Tekan **Return to Pending**. Barang yang ada di PO aktif tidak bisa dikembalikan; Purchasing membatalkan PO-nya dulu |
| Menutup barang yang tidak akan datang penuh | Tekan **Close**, isi **Closing reason**, lalu **Close item**. Barang yang ditutup tidak bisa dibuka lagi, dan barang di PO aktif tidak bisa ditutup |
| Mencari request | Tekan ikon kaca pembesar, isi filternya, lalu **Apply** |

Jika muncul "This request was just changed. Please review it again", requester atau PR Admin lain baru saja mengubahnya. Periksa isi terbaru di layar, lalu putuskan lagi.

### Glosarium

| Istilah | Arti |
|---|---|
| PR | Purchase Request, permintaan pembelian barang |
| PO | Purchase Order, pesanan ke vendor |
| GR | Goods Received, penerimaan barang |
| Requester | Orang yang ditunjuk untuk memasukkan request |
| PR Admin | Orang yang menerima atau menolak barang dalam request |
| PIC | Orang yang membutuhkan barang |
| Purchase By | Orang yang akan membeli barang |
| Object | Unit atau kebutuhan yang memakai barang |
| SKU | Kode barang di data master |
| Version | Penanda perubahan terakhir sebuah request |

### Tautan terkait

- [Design](purchase-request_design.id.md)
- [Architecture](purchase-request_architecture.id.md)
- [Plan](purchase-request_plan.id.md)
- [ERD semua modul](../erd.md)
