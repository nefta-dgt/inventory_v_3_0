# Rencana backend Purchase Request

Disetujui pemilik project (2026-12-20). Belum dieksekusi.

## Keputusan
1. ERD ditambah: `warehouse_id`, `purpose` (header); `sku_id` nullable dan `objects` berupa daftar teks (detail). Catatan form memakai `remarks`.
2. `pr_id` UUID; `pr_no` berurutan (`PR-000001`) untuk ditampilkan.
3. Barang yang dihapus saat edit PR Pending ditandai `cancelled` dan disembunyikan, tidak dihapus dari database.
4. Endpoint memakai pengecekan izin sekarang; pemberian izin per peran (mengikuti aturan rental) dikerjakan terpisah.

## Langkah
1. Migrasi `api/sql/migrations/006_purchase_request.sql`: `purchase_request`, `purchase_request_detail`, `change_log`.
2. `api/src/modules/purchasing/purchaseRequests.ts`, dipasang di router purchasing.
3. Approve membuat notifikasi dalam transaksi yang sama; `simulate-pr` dihapus.
4. Frontend: data contoh diganti panggilan API.
5. Cek: typecheck, uji tiap endpoint dan aturan status.

## Endpoint (`/api/purchasing`)

| Endpoint | Izin | Aturan |
|---|---|---|
| `GET /purchase-requests` | `purchase_request:view` | tanpa izin `approve`, hanya milik sendiri |
| `GET /purchase-requests/form-options` | `purchase_request:create` | gudang dan SKU |
| `GET /purchase-requests/:id` | `purchase_request:view` | aturan milik sendiri juga berlaku |
| `POST /purchase-requests` | `purchase_request:create` | status awal `pending` |
| `PATCH /purchase-requests/:id` | `purchase_request:edit` | hanya pembuat, saat `pending` |
| `POST /purchase-requests/:id/approve` | `purchase_request:approve` | saat `pending` |
| `POST /purchase-requests/:id/decline` | `purchase_request:approve` | saat `pending`, wajib alasan |
| `POST /purchase-requests/:id/cancel` | `purchase_request:cancel` | pembuat saat `pending`, atau admin saat `approved`; wajib alasan |

Status yang tidak cocok dijawab 409. Setiap aksi tulis berjalan dalam satu transaksi dan dicatat di `change_log`.

## Ditunda
`fulfilment_status`, qty dipesan/diterima, pembatalan per baris, Report PR.

## Belum dipastikan
- Apakah tabel PR sudah ada di database (ERD mencatat belum ada per 2026-11-28).
- Aturan izin di project rental belum dilihat.
