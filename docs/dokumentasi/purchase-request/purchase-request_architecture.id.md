# Purchase Request: Architecture

Dokumen ini memuat bagian 1 dan 5-11, berdasarkan [design](purchase-request_design.id.md) yang sudah disetujui. Isinya adalah rancangan yang dituju. Perbandingan dengan kode yang sudah ada dilakukan di tahap frontend.

## 1. Informasi dokumen

| Item | Isi |
|---|---|
| Penulis | Claude, dari hasil diskusi dengan pemilik project |
| Reviewer | Pemilik project |
| Status | Disetujui pemilik project pada 2027-01-01 |
| Versi | 0.1 |
| Tanggal | 2027-01-01 |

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
| Ya | Ya, dan PO lengkap | Completed |

Barang yang diterima penuh tetapi PO-nya belum lengkap ditampilkan sebagai Ordered. Definisi PO lengkap masih terbuka. Sampai modul Purchasing dan Goods Received siap, `accepted` selalu ditampilkan sebagai On Purchasing.

### Alur gagal

| Situasi | Hasil |
|---|---|
| Data tidak valid atau kurang | 400; tidak ada yang disimpan dan isian form tetap ada |
| Sesi habis | 401; user login lagi |
| Tidak punya izin | 403 |
| Request tidak ada, atau milik orang lain | 404, dengan pesan yang sama untuk keduanya |
| Barang sudah diputuskan, tidak lagi Pending, atau dibatalkan | 409; user memuat ulang untuk melihat status terbaru |
| Request berubah setelah terakhir dimuat PR Admin | 409; isi terbaru ditampilkan dan PR Admin memutuskan lagi |
| Salah satu barang dalam keputusan bersama tidak lagi Pending | 409; tidak ada barang yang diubah |
| Mengembalikan ke Pending saat PO atau GR sudah ada | 409 |
| Gagal saat menyimpan | 500; seluruh transaksi dibatalkan |
| Tidak ada koneksi | Pesan di halaman; web tidak mencoba ulang sendiri supaya request tidak ganda |

Tombol kirim dinonaktifkan selama request sedang dikirim.

## 7. Desain data

ERD dan arti kolom ada di [design](purchase-request_design.id.md#erd). Bagian ini menambahkan tipe data, aturan, dan indeks.

### Skema

**inventory.purchase_request**

| Kolom | Tipe | Aturan |
|---|---|---|
| pr_id | uuid | PK, dibuat otomatis |
| pr_no | varchar(20) | Unik, wajib, dari sequence, mis. `PR-000001`. Nomor bisa melompat |
| requester_id | uuid | Wajib, FK ke `hr.users` |
| created_at | timestamptz | Wajib, default waktu sekarang |
| purchase_purpose | text | Wajib |

**inventory.purchase_request_detail**

| Kolom | Tipe | Aturan |
|---|---|---|
| prd_id | uuid | PK, dibuat otomatis |
| pr_id | uuid | Wajib, FK ke `purchase_request` |
| sku_id | varchar(20) | Boleh kosong, FK ke `inventory.sku` |
| item_name | varchar(255) | Wajib |
| qty | numeric(14,3) | Wajib, lebih dari 0 |
| unit | varchar(20) | Wajib |
| pic | varchar(150) | Wajib |
| department | varchar(50) | Wajib; salah satu dari `inventory`, `machining`, `maintenance`, `other` |
| object | varchar(255) | Wajib |
| status | varchar(10) | Wajib, default `pending`, salah satu dari lima nilai tersimpan |
| decided_by, decided_at | uuid, timestamptz | Terisi untuk `accepted`, `rejected`, dan `closed`; selain itu kosong |
| purchase_by | varchar(150) | Terisi untuk `accepted` dan `closed`; selain itu kosong |
| reject_reason | text | Terisi hanya untuk `rejected` |
| closed_by, closed_at, close_reason | uuid, timestamptz, text | Terisi hanya untuk `closed` |

`decided_by` dan `closed_by` adalah FK ke `hr.users`. Aturan "terisi" dijaga oleh check constraint di database, jadi barang tidak mungkin ditolak tanpa alasan atau diterima tanpa Purchase By.

**inventory.purchase_request_log**

| Kolom | Tipe | Aturan |
|---|---|---|
| log_id | bigint | PK, identity otomatis |
| pr_id | uuid | Wajib, FK ke `purchase_request` |
| prd_id | uuid | Boleh kosong, FK ke `purchase_request_detail` |
| action | varchar(20) | Wajib, salah satu dari tujuh aksi |
| changes | jsonb | Wajib, mis. `{"qty": {"old": 10, "new": 12}}` |
| user_id | uuid | Wajib, FK ke `hr.users` |
| created_at | timestamptz | Wajib, default waktu sekarang |

Trigger database menolak edit dan hapus pada tabel ini. `changes` hanya memuat kolom yang benar-benar berubah; menyimpan tanpa perubahan tidak menambah log. Membuat request menambah satu baris `create` untuk request dan satu baris untuk setiap barang.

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

Dijalankan di staging pada 2027-01-01; belum di live. Migrasi `api/sql/migrations/010_purchase_request_redesign.sql` mengganti nama tabel lama menjadi `purchase_request_old` dan `purchase_request_detail_old` tanpa mengubah isinya, lalu membuat tiga tabel baru yang kosong. Nomor PR melanjutkan sequence yang sama.

Data lama tidak disalin, karena barang yang dulu diteruskan tidak punya Purchase By, sedangkan struktur baru mewajibkannya. `date`, `remarks`, dan beberapa object pada satu barang juga tidak punya tempat. Nasib tabel lama diputuskan pemilik project.

Skrip pembaliknya, `api/sql/rollback/010_purchase_request_redesign.sql`, mengembalikan tabel lama. Skrip itu berhenti jika tabel baru sudah berisi request.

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
| POST | `/items/:prd_id/return` | `purchase_request:accept` | Kembalikan barang yang diterima atau ditolak ke Pending |
| POST | `/items/:prd_id/close` | `purchase_request:accept` | Tutup barang yang sudah diterima PR Admin dan belum Completed |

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
| `status` | `pending`, `on_purchasing`, `rejected`, `cancelled`, atau `closed` |
| `from`, `to` | Waktu dibuat, dalam format ISO dengan zona waktu; `to` tidak termasuk |
| `page`, `limit` | Default 1 dan 25; `limit` maksimal 100 |

Sebuah request cocok jika minimal satu barangnya cocok. Pengecualiannya tab `finished`: semua barangnya harus sudah selesai. Response-nya `{ "requests": [...], "total": 120, "counts": { "all": 120, ... } }`. `total` mengikuti semua filter; `counts` adalah jumlah tiap tab tanpa filter. Daftar PR Admin (`/`) juga berisi `requesters`, yaitu pilihan nama untuk filter requester.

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
      "close_reason": null
    }
  ]
}
```

`version` adalah id log terakhir request itu, dan berubah setiap kali request berubah. `status` adalah status yang dilihat user: `pending`, `rejected`, `cancelled`, `closed`, `on_purchasing`, `ordered`, `received`, atau `completed`.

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
- **Kunci izin:** enam kunci harus didaftarkan di `access.permission` dan diberikan per role atau user: `purchase_request:create`, `purchase_request:view`, `purchase_request:edit`, `purchase_request:view_all`, `purchase_request:accept`, `purchase_request:decline`. Superadmin memiliki semua izin. Tidak ada kunci yang otomatis diberikan ke semua user aktif, karena design membatasi request untuk orang yang punya akses.
- **Role:** `requester` mendapat `view`, `create`, dan `edit`; `admin_pr` mendapat `view_all`, `accept`, dan `decline`. Role utama tetap di `hr.users.role`. Role tambahan disimpan di `access.user_role` dan hanya dibaca inventory, jadi akses di rental tidak berubah. Izin user adalah gabungan semua rolenya; larangan di `access.user_permission` tetap menang. `Superadmin` tidak bisa menjadi role tambahan. Belum ada halaman untuk mengatur role tambahan.
- **Kunci lama:** `view`, `create`, dan `edit` dulu otomatis dimiliki semua user aktif; sekarang tidak lagi. `purchase_request:approve` tetap ada di database, tetapi tidak dipakai lagi.
- **Input:** divalidasi dengan `zod`; SQL selalu memakai parameter. User, nomor PR, status, dan waktu diisi server, tidak pernah diambil dari klien.
- **Data sensitif:** modul menyimpan nama karyawan, tetapi tidak menyimpan password atau data pembayaran. `form-options` hanya mengembalikan nama karyawan.
- **Audit:** setiap perubahan dicatat di `purchase_request_log`.

## 11. Operasional

- **Deployment:** API dan web dibangun menjadi satu image Docker yang melayani keduanya di port 3100. Database terpisah. Pengaturan seperti `DB_*` dan `SESSION_SECRET` berasal dari environment.
- **Urutan:** cadangkan database, jalankan migrasi, daftarkan izin, lalu deploy image baru. Migrasi dijalankan manual, di staging dulu baru live.
- **Pemeriksaan sebelum deploy:** `npm run typecheck` dan `npm run lint:modules` di `api/`, serta `npm run build` di `web/`. Tidak ditemukan workflow CI di repository, jadi semuanya dijalankan manual.
- **Monitoring:** `GET /api/health` mengecek server dan koneksi databasenya. Error server ditulis ke log container.
- **Alert:** belum ada di repository. Sarannya adalah pengecekan uptime pada `/api/health`; alat dan penerimanya belum diputuskan.
- **Rollback:** deploy image sebelumnya dan jalankan skrip pembalik yang ditulis bersama migrasinya. Pulihkan cadangan hanya jika skrip pembalik tidak bisa memulihkan data, karena pemulihan juga menghapus data yang masuk setelah pencadangan.
- **Keterbatasan yang diketahui:** sesi disimpan di memori server, jadi setiap restart atau deploy membuat semua user harus login lagi. Ini masalah tingkat project, di luar modul ini.

## Catatan untuk bagian 13 dan 14

### Keputusan

| Keputusan | Alasan |
|---|---|
| Satu endpoint untuk memutuskan satu atau beberapa barang | "Satu barang" dan "semua" mengikuti aturan yang sama dan disimpan bersama |
| Keputusan bersama berhasil semua atau batal semua | PR Admin tidak perlu mencari barang mana yang terlewat |
| Daftar dibagi per halaman oleh server | Daftar terus bertambah karena request tidak pernah dihapus |
| Kolom teks dengan check constraint, bukan enum database | Nilainya lebih mudah diubah nanti |
| Kunci izin memakai awalan `purchase_request:` | Dipilih pemilik project; sama dengan kunci yang sudah ada |
| Tidak ada halaman untuk melihat log di versi pertama | Dipilih pemilik project; perubahan tetap dicatat |

### Pertanyaan terbuka

Pertanyaan terbuka di design tetap berlaku. Tidak ada tambahan.
