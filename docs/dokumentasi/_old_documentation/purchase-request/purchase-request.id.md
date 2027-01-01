# Purchase Request

> Salinan bahasa Indonesia dari [purchase-request.md](purchase-request.md). Jika isinya berbeda, versi bahasa Inggris yang berlaku.
> Nama menu, tombol, dan status ditulis seperti yang tampil di aplikasi.

Dokumen hidup. Menjelaskan apa yang bisa dilakukan fitur Purchase Request (PR) saat ini, berdasarkan kode per 2027-01-01.
Rencana yang belum dikerjakan ditulis terpisah di "Belum dibuat".

## 1. Gambaran umum

PR mencatat barang yang dibutuhkan seseorang: apa, berapa banyak, untuk siapa, dan untuk departemen mana.
Admin request meninjau setiap barang, lalu meneruskannya ke Purchasing atau menolaknya.
Fitur ini punya section sendiri, terpisah dari Purchasing.

| Apa | Di mana |
|---|---|
| Halaman | `/purchase-request` (My Requests), `/purchase-request-list` (Purchase Request List, untuk admin request) |
| Endpoint | `/api/purchase-requests` |
| Kode API | `api/src/modules/purchase-request/index.ts` |
| Kode web | `web/src/pages/purchase-request/` |
| Tabel | `inventory.purchase_request`, `purchase_request_detail` |
| Migrasi | `api/sql/migrations/006` sampai `009`, sudah dijalankan di staging; tidak ada catatan sudah dijalankan di live |

## 2. Use case

| Use case | Izin | Siapa yang punya |
|---|---|---|
| Membuat request | `purchase_request:create` | Semua user aktif |
| Melihat request sendiri | `purchase_request:view` | Semua user aktif |
| Mengedit request sendiri sebelum ada barang yang diproses | `purchase_request:edit` | Semua user aktif |
| Melihat semua request; meneruskan atau menolak barang | `purchase_request:approve` | Admin Warehouse (admin request) |

Superadmin punya semua izin, tetapi Superadmin pun tidak bisa mengedit request yang dibuat orang lain.
Izin juga bisa dicabut untuk user tertentu. Kunci `purchase_request:cancel` sudah ada, tetapi belum dipakai endpoint mana pun.

### Status

Status disimpan per barang, karena satu request bisa mencakup beberapa departemen.

| Status | Arti |
|---|---|
| Submitted | Menunggu admin request |
| Forwarded | Sudah diteruskan ke Purchasing |
| Rejected | Tidak disetujui; alasannya tampil di barang tersebut |

```mermaid
stateDiagram-v2
    [*] --> Submitted
    Submitted --> Forwarded: diteruskan
    Submitted --> Rejected: ditolak dengan alasan
```

Setiap barang hanya bisa diputuskan satu kali. Ordered, Received, dan Handed Over sudah tampil sebagai langkah, tetapi belum ada
yang mengisinya. Request yang status barangnya berbeda-beda menampilkan jumlahnya, misalnya "2 statuses".

## 3. Panduan user

### Membuat request
1. Buka **Purchase Request**, lalu **My Requests**, dan klik **+ New Request**.
2. Isi tanggal (wajib), Purchase Purpose, dan Request Remarks.
3. Tambahkan barang. Item Name, Unit, Qty, Request By, dan Department wajib diisi. SKU dan Remarks opsional;
   memilih SKU akan mengisi nama dan satuan.
4. Klik **Save Request**. Nomor PR (misalnya `PR-000001`) dibuat otomatis.

### Memantau atau mengedit request Anda
- **My Requests** hanya menampilkan request yang Anda buat. **Active** masih punya barang yang belum selesai; **Completed** berarti semua barang sudah selesai.
- Untuk mengedit, buka request lalu klik **Edit**. Ini hanya bisa selama semua barang masih Submitted.
- Belum ada tombol batal; minta admin request menolak barangnya.

### Meninjau request (admin request)
1. Buka **Purchase Request List**. Halaman ini menampilkan request dari semua orang dan terbuka di tab **To Review**.
2. Buka sebuah request. Untuk setiap barang, klik **Forward to Purchasing**, atau **Reject** lalu isi alasannya.
3. Keputusan langsung tersimpan dan tidak bisa dibatalkan di aplikasi.

Jika muncul pesan bahwa barang sudah diproses, berarti orang lain sudah memutuskannya lebih dulu. Muat ulang halaman.
Purchasing belum punya halaman untuk barang yang diteruskan; gunakan tab **With Purchasing** untuk melihatnya.
Untuk mengedit request yang Anda buat sendiri, buka dari **My Requests**.

### Mencari
Klik ikon kaca pembesar, isi filter, lalu klik **Apply**. Filter yang tersedia: kata kunci, nomor PR, Request By, SKU,
dan rentang tanggal. Admin request juga bisa menyaring berdasarkan pembuat. Hapus filter dengan klik ✕ pada labelnya.

## 4. Frontend

| File | Fungsi |
|---|---|
| `PurchaseRequestPage.tsx` | Kedua halaman; memuat data dan berpindah antara daftar, detail, dan form |
| `RequestList.tsx` | Tab, pencarian, dan daftar |
| `RequestDetail.tsx` | Header, barang, dan langkah progres satu request |
| `ItemActions.tsx` | Forward dan Reject untuk satu barang |
| `RequestForm.tsx` | Form buat dan edit |
| `Dropdown.tsx` | Pilihan dengan gaya sendiri, termasuk yang bisa dicari |
| `data.ts`, `ui.tsx` | Tipe, pemetaan API, tab, dan aturan edit; gaya bersama dan label status |

- Di layar lebar (1024 px ke atas) detail terbuka di samping daftar. Di handphone dan tablet, detail tampil satu halaman penuh.
- Pencarian, filter, dan tab berjalan di browser terhadap seluruh daftar.
- `/purchase-request/report` adalah halaman kosong dan tidak ada di menu.

## 5. Endpoint

Semua path diawali `/api/purchase-requests` dan butuh login.

| Metode | Path | Izin | Hasil |
|---|---|---|---|
| GET | `/mine` | `purchase_request:view` | Request yang dibuat user, terbaru dulu |
| GET | `/` | `purchase_request:approve` | Semua request, terbaru dulu |
| GET | `/form-options` | `purchase_request:create` | SKU aktif dan daftar departemen |
| GET | `/:id` | `purchase_request:view` | Satu request; tanpa izin approve, hanya milik sendiri |
| POST | `/` | `purchase_request:create` | 201 dengan request baru |
| PATCH | `/:id` | `purchase_request:edit` | Request yang sudah diubah; hanya pembuatnya |
| POST | `/items/:id/forward` | `purchase_request:approve` | Seluruh request setelah keputusan |
| POST | `/items/:id/reject` | `purchase_request:approve` | Sama; body `{ "reason": "..." }`, wajib, maksimal 2000 karakter |

| Error | Kapan |
|---|---|
| 400 | Body tidak valid, SKU tidak dikenal, atau baris barang bukan milik request tersebut |
| 403 | User tidak punya izin |
| 404 | Tidak ditemukan, atau bukan request milik user |
| 409 | Mengedit request yang barangnya sudah ada yang diproses, atau memutuskan barang dua kali |

### Body POST dan PATCH

| Field | Aturan |
|---|---|
| `date` | Wajib, `YYYY-MM-DD` |
| `purchase_purpose`, `remarks` | Opsional, maksimal 2000 karakter |
| `lines` | Wajib, minimal satu |
| `lines[].prd_id` | Hanya PATCH: barang lama yang diubah. Tanpa ini, barang baru ditambahkan |
| `lines[].item_description` | Wajib, maksimal 255 karakter |
| `lines[].qty` | Wajib, minimal 0.001 |
| `lines[].unit` | Wajib, maksimal 20 karakter |
| `lines[].request_by` | Wajib, maksimal 150 karakter |
| `lines[].requested_department` | `inventory`, `machining`, `maintenance`, atau `other` |
| `lines[].sku_id`, `remarks` | Opsional |

```json
{
  "date": "2027-01-01",
  "purchase_purpose": "Workshop stock",
  "lines": [
    {
      "item_description": "Bolt M8",
      "qty": 20,
      "unit": "pcs",
      "request_by": "Requester name",
      "requested_department": "machining"
    }
  ]
}
```

PATCH mengirim daftar barang lengkap. Barang lama yang tidak disertakan di `lines` ditandai `cancelled`, tidak dihapus, dan tidak tampil lagi.
Setiap penyimpanan berjalan dalam satu transaksi, jadi jika gagal tidak ada yang tersimpan.

## 6. Database

```mermaid
erDiagram
    users ||--o{ purchase_request : user_id
    users |o--o{ purchase_request_detail : decided_by
    purchase_request ||--o{ purchase_request_detail : pr_id
    sku |o--o{ purchase_request_detail : sku_id
```

- `users` ada di skema `hr` dan hanya dibaca. Tabel lainnya ada di skema `inventory`.
- Primary key berupa UUID. Nomor PR berasal dari sequence, jadi nomornya bisa melompat.
- Header tidak punya status. Di tabel barang, `decision` berisi `pending` (dikirim API sebagai `submitted`), `forwarded`, atau
  `rejected`, sedangkan `status` hanya menandai baris itu `active` atau `cancelled`.
- Detail kolom ada di [erd.md](../../erd.md#purchase-request).

## 7. Keterbatasan saat ini

1. **Tidak ada notifikasi.** Admin request tidak diberi tahu soal request baru, dan pemohon tidak diberi tahu soal keputusan.
2. **Siapa yang memutuskan dan kapan sudah tersimpan, tetapi tidak ditampilkan** di aplikasi maupun dikirim oleh API.
3. **Edit tidak meninggalkan riwayat.** Nilai lama tertimpa; hanya barang yang dihapus yang tetap ada, sebagai cancelled.
4. **Request By berupa teks bebas**, tidak terhubung ke data pegawai, jadi nama orang yang sama bisa ditulis berbeda-beda.
5. **Request yang sedang dibuka tidak punya alamat sendiri.** Memuat ulang halaman akan kembali ke daftar.
6. **Semua request dimuat sekaligus**, tanpa paginasi.

## 8. Belum dibuat

- Membatalkan request atau barang.
- Purchasing melihat barang yang diteruskan dan membuat PO darinya; status Ordered (tahap 2).
- Menerima barang dan menyerahkannya ke departemen; status Received dan Handed Over (tahap 3).
- Laporan PR.

Rencana dan keputusan sebelumnya: [plan-backend-purchase-request.md](../../../plan/plan-backend-purchase-request.md).

## Riwayat perubahan

| Tanggal | Perubahan |
|---|---|
| 2027-01-01 | Dokumen dibuat. Panduan user dipindahkan ke sini dari `dokumentasi-dan-sop-user.md`. |
