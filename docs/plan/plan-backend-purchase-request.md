# Rencana backend Purchase Request

Diubah 2026-12-20 mengikuti struktur baru dari pemilik project. Menggantikan rencana sebelumnya (alur approve).

## Status
- Migrasi `api/sql/migrations/006_purchase_request.sql` sudah dijalankan di staging (`company_staging`). Live belum.
- Endpoint dan frontend belum dikerjakan.

## Struktur
- `purchase_request`: pr_id, pr_no, created_at, user_id, date, request_by, requested_department (`inventory`, `machining`, `maintenance`, `other`), purchase_purpose, remarks, status.
- `status` selalu `received` sampai revisi berikutnya.
- `purchase_request_detail`: prd_id, pr_id, sku_id, item_description, qty, unit, objects, remarks, status (`active`, `cancelled`).

## Endpoint (`/api/purchasing`)

| Endpoint | Izin |
|---|---|
| `GET /purchase-requests` | `purchase_request:view` |
| `GET /purchase-requests/form-options` | `purchase_request:create` |
| `GET /purchase-requests/:id` | `purchase_request:view` |
| `POST /purchase-requests` | `purchase_request:create` |
| `PATCH /purchase-requests/:id` | `purchase_request:edit` |

- Tanpa izin `approve`, user hanya melihat dan mengubah PR miliknya.
- Barang yang dihapus saat edit ditandai `cancelled`, tidak dihapus dari database.
- approve, decline, dan cancel tidak dibuat sampai revisi status.

## Perlu ditinjau sebelum eksekusi
- Form di web masih memakai PIC, Gudang Tujuan, dan tombol Approve/Tolak/Batalkan; perlu disesuaikan.
- Notifikasi `simulate-pr` dipicu tombol Approve; pemicunya perlu diputuskan.
