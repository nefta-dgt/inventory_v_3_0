# Purchase Request: Design

Status: disetujui pemilik project pada 2027-01-01.

Dokumen ini mencatat hasil diskusi dan menjadi dasar saat build. Nomor bagian mengikuti struktur dokumentasi modul. Bagian 1 dan 5-11 ada di [purchase-request_architecture.id.md](purchase-request_architecture.id.md).

## 2. Ringkasan

Permintaan barang saat ini dilakukan lewat WhatsApp, sehingga tidak ada pencatatan yang jelas. Modul Purchase Request mencatat setiap permintaan, meneruskannya ke PR Admin untuk diterima atau ditolak, dan menyediakan barang yang diterima untuk Purchasing dan Goods Received. Dengan begitu setiap permintaan tercatat, dan requester bisa memantau status barangnya sendiri.

## 3. Latar belakang dan tujuan

### Tujuan

- Requester dapat meminta barang untuk dibeli, dan sistem mencatatnya.
- Setiap request sampai ke PR Admin.
- Requester dapat melihat status barang yang dimintanya.

### Batasan masalah

1. **Tidak semua orang dapat memasukkan request.** Alurnya adalah person → Requester → PR Admin. Request ditampung oleh orang yang ditunjuk sebagai Requester. Misalnya, jika Budi ditunjuk sebagai Requester untuk bagian inventory, orang di bagian itu memintanya ke Budi dan tidak dapat membuat request sendiri. Requester tidak dibatasi satu departemen, jadi Budi juga bebas membuat request untuk departemen lain. Urusan antara person dan Requester terjadi di luar sistem.
2. **Untuk saat ini (2027-01-01), status hanya sampai On Purchasing**, karena modul lain seperti Purchasing dan Goods Received belum siap.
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

Angka untuk NFR-4 belum diputuskan, jadi targetnya tidak ditulis; lihat pertanyaan terbuka nomor 1. FR-1 sampai FR-8 dijelaskan satu per satu di Rincian fitur.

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

## ERD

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

### purchase_request

| Key | Kolom | Keterangan |
|---|---|---|
| PK | pr_id | |
| | pr_no | Unik, dibuat otomatis |
| FK | requester_id | User yang membuat request |
| | created_at | Otomatis |
| | purchase_purpose | Tujuan pembelian |

### purchase_request_detail

| Key | Kolom | Keterangan |
|---|---|---|
| PK | prd_id | |
| FK | pr_id | |
| FK | sku_id | Boleh kosong |
| | item_name | |
| | qty | Lebih dari 0 |
| | unit | Satuan |
| | pic | Teks, bukan foreign key |
| | department | |
| | object | Satu object per baris |
| | status | `pending`, `accepted`, `rejected`, `cancelled`, `closed` |
| FK | decided_by | Boleh kosong; siapa yang menerima atau menolak |
| | decided_at | Boleh kosong; untuk barang yang diterima, ini tanggal diteruskan |
| | purchase_by | Teks; wajib jika diterima |
| | reject_reason | Wajib jika ditolak |
| FK | closed_by | Boleh kosong |
| | closed_at | Boleh kosong |
| | close_reason | Wajib jika ditutup |

### purchase_request_log

| Key | Kolom | Keterangan |
|---|---|---|
| PK | log_id | |
| FK | pr_id | |
| FK | prd_id | Boleh kosong; kosong jika yang berubah adalah request itu sendiri |
| | action | `create`, `edit`, `cancel`, `accept`, `reject`, `return_to_pending`, `close` |
| | changes | Nilai lama dan baru, termasuk purchase_by dan reject_reason |
| FK | user_id | Siapa yang mengubah |
| | created_at | Otomatis |

Baris barang menyimpan nilai saat ini; log menyimpan riwayatnya. Keduanya disimpan dalam satu transaksi. Isi log hanya ditambah, tidak pernah diedit atau dihapus.

## Catatan untuk bagian 13 dan 14

### Keputusan

| Keputusan | Alasan atau alternatif |
|---|---|
| Status per barang, bukan per request | Satu barang bisa ditolak sendiri |
| Ordered, Received, dan Completed dihitung | PO dan GR bisa datang dalam urutan apa pun, dan datanya milik modul lain |
| purchase_by dan reject_reason disimpan di barang dan di log | Alternatif: hanya di log. Setiap daftar harus mencari baris log terakhir, dan nilai wajib lebih sulit dipastikan |
| PIC berupa teks dengan pilihan, bukan foreign key | Dipilih pemilik project. Nama yang diketik bisa berbeda ejaan |
| Requester dapat membuat request untuk departemen mana pun | Dipilih pemilik project. Alternatif: menugaskan Requester per departemen, yang membutuhkan data tambahan |
| Departemen berupa daftar tetap: `inventory`, `machining`, `maintenance`, `other` | Diputuskan pemilik project pada 2027-01-01 |
| Menambah barang dan mengubah tujuan boleh selama belum ada barang yang diputuskan | Disetujui pemilik project pada 2027-01-01 bersama frontend |
| Role Requester adalah `requester`, role PR Admin adalah `admin_pr` | Diputuskan pemilik project pada 2027-01-01; kedua role sudah ada di staging |
| Satu akun dapat punya lebih dari satu role | Disetujui pemilik project pada 2027-01-01. Alternatif: memberi izin langsung ke akun |
| Halaman memuat data terbaru sendiri setiap 15 detik | Disetujui pemilik project pada 2027-01-01. Alternatif: update seketika, yang lebih rumit |
| Keputusan ditolak jika request baru saja berubah | Disetujui pemilik project pada 2027-01-01, supaya PR Admin tidak memutuskan isi yang belum dilihatnya |
| Satu object per baris | Qty untuk tiap object tetap jelas |

### Pertanyaan terbuka

1. **Pemakaian:** berapa perkiraan user dan request per bulan?
2. **Purchase order lengkap:** jika baru sebagian qty yang dipesan, apakah sisi purchase order dianggap lengkap? Diputuskan bersama modul Purchasing.
3. **Pelacakan penerimaan:** menurut `erd.md`, `goods_received_detail.prd_id` dikosongkan saat PO dibuat. Qty yang diterima kemudian harus dilacak lewat barang PO. Diputuskan bersama modul Goods Received.
