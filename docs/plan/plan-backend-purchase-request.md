# Rencana backend Purchase Request

> **Update 2026-12-26.** Purchase Request is now its own section, so the paths, statuses, and decisions 1-2 further below are history.
> Current endpoints: `docs/plan/inventory-3-0-api-endpoint-rules.md`.
>
> | Stage | Scope | State |
> |---|---|---|
> | 1 | Own module and endpoints, per-item forward and reject (migration 008) | Done on staging; live not migrated |
> | Access | Every active user can request; Admin Warehouse is the request admin (migration 009) | Done on staging; live not migrated |
> | 2 | Link PO items to request items; Purchasing sees forwarded items; status Ordered | Not started |
> | 3 | Goods received by the request admin and handover to the department; statuses Received and Handed Over | Not started |

Diubah 2026-12-20 mengikuti struktur baru dari pemilik project. Menggantikan rencana sebelumnya (alur approve).

## Status
- Migrasi `api/sql/migrations/006_purchase_request.sql` dan `007_pr_requester_to_detail.sql` sudah dijalankan di staging (`company_staging`). Live belum.
- Endpoint dan frontend sudah dikerjakan (2026-12-20). Endpoint diuji di staging; tampilan belum diuji dengan login.

## Struktur
- `purchase_request`: pr_id, pr_no, created_at, user_id, date, purchase_purpose, remarks, status.
- `status` selalu `received` sampai revisi berikutnya.
- `purchase_request_detail`: prd_id, pr_id, sku_id, item_description, qty, unit, objects, remarks, request_by, requested_department (`inventory`, `machining`, `maintenance`, `other`), status (`active`, `cancelled`).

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

## Keputusan (disetujui 2026-12-20)
1. PR boleh diedit oleh pembuatnya walau berstatus `received`, sampai revisi status.
2. Belum ada cancel; salah input diperbaiki lewat edit.
3. Notifikasi untuk PR dimatikan dulu: web tidak lagi memanggil `simulate-pr`.
4. Object disembunyikan dari form; kolom `objects` tetap ada.
5. `change_log` belum dibuat.
6. Wajib: `date`, minimal satu barang (nama, qty > 0, satuan, `request_by`, `requested_department`).

## Data dan validasi
- Kirim (POST/PATCH): `date`, `purchase_purpose?`, `remarks?`, `lines[]` berisi `prd_id?`, `sku_id?`, `item_description`, `qty`, `unit`, `remarks?`, `request_by`, `requested_department`.
- `user_id`, `pr_no`, dan `status` diisi server/database, tidak diterima dari klien.
- Terima: header, nama pembuat, dan `lines[]` yang `active`. Daftar menyertakan barisnya untuk pencarian, urut terbaru.
- `form-options`: SKU aktif (`sku_id`, `sku_name`, `uom`) dan daftar departemen.
- Validasi zod; 400 data tidak valid, 403 tanpa izin, 404 tidak ada atau bukan miliknya. Simpan dalam satu transaksi.

## Langkah
1. `api/src/modules/purchasing/purchaseRequests.ts`, pasang di router purchasing.
2. Frontend `web/src/pages/purchase-request/`: ganti data contoh dengan API; field PIC menjadi `request_by` dan departemen di tiap baris barang; hapus Gudang Tujuan, Object, tombol Approve/Tolak/Batalkan, pemanggilan `simulate-pr`, dan filter status lama.
3. Cek: typecheck; uji buat, daftar, detail, edit, validasi, dan akses milik sendiri di staging.
4. Perbarui dokumen aturan endpoint, arsitektur, dan SOP user.

## Di luar rencana ini
- Tabel `inventory.notification` tidak ada di staging (dicek 2026-12-20).
- Izin selain Superadmin belum diberikan.
- Migrasi ke live.
