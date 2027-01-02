# Peraturan endpoint API: Inventory v3.0

Dokumen hidup. Setiap penyesuaian atau penambahan endpoint wajib memperbarui dokumen ini
dan menambah baris di bagian "Riwayat perubahan" di bawah.

Status tiap aturan: **berlaku** (sudah ada di kode) atau **disepakati** (sudah diputuskan, belum diterapkan).

## 1. Dasar
- Semua endpoint berawalan `/api`. Body dan respons berformat JSON.
- Endpoint dipisah per section dengan prefix, dalam satu server dan satu root `/api`. Berlaku.
  - `/api/purchase-requests/...`: Purchase Request. Code in `api/src/modules/purchase-request/`.
  - `/api/purchasing/...`: Purchase Order, Vendor, dan pengadaan lain. Kode di `api/src/modules/purchasing/`.
  - `/api/inventory/...`: barang, stok, mutasi, gudang, penerimaan barang. Kode di `api/src/modules/inventory/` (belum ada endpoint).
  - Umum, tanpa prefix section: health, login, logout, me, notifications. Auth di `api/src/core/`, notifikasi di `api/src/modules/common/`.
- Modul purchasing dan inventory tidak saling meng-import. Yang dipakai bersama hanya `api/src/core/` (env, db, ids, auth, permissions). Berlaku.
- Stok hanya boleh diubah lewat modul inventory. Penerimaan barang dari PO dibuat sebagai endpoint inventory yang merujuk `po_id`. Disepakati.
- API berjalan di port 3100. Web (Vite) di port 5174 meneruskan `/api` ke API (proxy), jadi tidak ada CORS saat development. Berlaku.
- Pesan untuk pengguna dan nama endpoint dalam bahasa Inggris. Berlaku.

## 2. Autentikasi
- Login memakai `hr.users` (username + password yang di-hash bcrypt). Berlaku.
- Sesi memakai cookie `inventory.sid` (httpOnly, sameSite lax, secure di production, berlaku 8 jam). Berlaku.
  Nama cookie sengaja berbeda dari rental (`connect.sid`) karena cookie localhost dipakai bersama semua port.
- Endpoint publik hanya: `GET /api/health`, `POST /api/login`, `POST /api/logout`. Semua endpoint lain wajib login. Berlaku.
- Pesan gagal login selalu sama ("Incorrect username or password") agar tidak membocorkan apakah username ada. Berlaku.
- Respons tidak boleh memuat `password_hash` atau data rahasia lain. Berlaku.

## 3. Izin (permission)
- Format kunci `fitur:aksi`, contoh `goods_received:create`. Berlaku.
- Sumber kebenaran daftar kunci: `api/src/core/permissions.ts` (objek `PERM`). Endpoint memakai konstanta itu, bukan teks bebas. Berlaku.
- Setiap endpoint (selain yang publik) mendeklarasikan izin yang dibutuhkan dengan guard `requirePermission(...)`, dipasang setelah `requireAuth`. Berlaku.
- Jika guard diberi lebih dari satu kunci, user harus punya semuanya. Berlaku.
- Superadmin has `*`. Every active user has `purchase_request:view`, `create`, and `edit`; other permissions come from `access.role_permission` and `access.user_permission`. A key must exist in `access.permission` before it can be granted. In force.
- Menyembunyikan menu atau tombol di web hanya soal kenyamanan. Pengaman sebenarnya adalah guard di API. Berlaku.
- Aturan "milik sendiri" (misalnya requester hanya boleh membatalkan permintaannya sendiri) memakai kolom `scope`, bukan kunci tambahan. Disepakati.
- Izin tidak dicek lewat nama role di banyak tempat (`if role == ...`). Semua lewat `can()` dan `requirePermission`. Berlaku.

## 4. Penamaan dan bentuk rute
- Nama sumber daya: kebab-case, jamak. Contoh `/purchase-requests`, `/goods-received`. Disepakati.
- Pemetaan metode HTTP ke aksi:

| Metode | Arti | Kunci izin |
|---|---|---|
| `GET /sumber-daya` | daftar / pencarian | `fitur:view` |
| `GET /sumber-daya/:id` | detail | `fitur:view` |
| `POST /sumber-daya` | membuat | `fitur:create` |
| `PATCH /sumber-daya/:id` | mengubah (jika diizinkan SOP) | `fitur:edit` |
| `POST /sumber-daya/:id/<aksi>` | aksi khusus: `approve`, `cancel`, `void`, `link-po`, dan sejenisnya | `fitur:<aksi>` |

- Tidak ada `DELETE`. Dokumen tidak pernah dihapus; dibatalkan atau di-void (lihat bagian 7). Disepakati.
- Id di URL memakai UUID. Disepakati.
- Pengecualian: `purchase_order` (dan turunannya `purchase_order_detail`, `purchase_order_other_fee`) memakai id string
  format lama `PREFIX-000001` (mis. `PO-000016`), karena tabel dan sequence-nya (`inventory.po_id_seq`, dst.) sudah ada
  dari sistem sebelumnya dan dipakai bersama data produksi yang sudah berjalan. Endpoint baru lain tetap memakai UUID
  kecuali menyambung ke tabel lama yang sama. Berlaku.

## 5. Format respons
- Sukses: objek atau daftar JSON langsung, tanpa pembungkus tambahan. Berlaku.
- Error: `{ "error": "message in English" }`. Berlaku.
- Kode status:

| Kode | Dipakai untuk |
|---|---|
| 200 | berhasil (baca, ubah, aksi) |
| 201 | berhasil membuat data baru. Disepakati |
| 400 | body atau parameter tidak valid |
| 401 | belum login |
| 403 | login tapi tidak punya izin |
| 404 | data atau endpoint tidak ada |
| 409 | aksi bertentangan dengan status data (misalnya mengubah request yang sudah approved). Disepakati |
| 500 | kesalahan server. Detail hanya di log server, tidak dikirim ke klien. Berlaku |

## 6. Validasi
- Body divalidasi dengan zod sebelum diproses; gagal menghasilkan 400. Berlaku.
- Query SQL selalu berparameter (`$1`, `$2`), tidak menyambung string dari input. Berlaku.

## 7. Aturan data (dari ERD dan SOP Revisi 9)
- Dokumen tidak dihapus. Pembatalan dan void mencatat siapa, kapan, dan alasan (`voided_at/by/reason`). Alasan wajib diisi. Disepakati.
- Aksi yang menulis ke beberapa tabel dilakukan dalam satu transaksi database. Disepakati.
- Perubahan status penting dan pembatalan ditulis ke `change_log` (append-only) dalam transaksi yang sama. Disepakati.
- Setelah request di-approve, isinya tidak bisa diubah, hanya dibatalkan (SOP PR). Disepakati.
- API menulis ke skema `inventory`. Skema `hr` dan `access` milik bersama dan hanya dibaca dari inventory. Berlaku.

## 8. Belum diputuskan
- Format paginasi dan filter daftar.
- Format tanggal dan angka di JSON (qty memakai numeric 14,3 dan harga 14,4, jadi kemungkinan dikirim sebagai string).
- Pembatasan percobaan login dan penyimpanan sesi permanen (wajib sebelum production).

## 9. Daftar endpoint saat ini

| Metode | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/health` | publik | cek server dan koneksi database |
| POST | `/api/login` | publik | body `{ username, password }`; 400 jika kosong, 401 jika salah |
| POST | `/api/logout` | publik | menghapus sesi |
| GET | `/api/me` | login | data user dan daftar izin efektif |
| GET | `/api/purchasing/purchase-orders` | `purchase_order:view` | daftar PO + total per PO (join vendor, pegawai, gudang) |
| GET | `/api/purchasing/purchase-orders/form-options` | `purchase_order:create` | opsi dropdown form: vendor, pegawai, gudang, SKU aktif |
| GET | `/api/purchasing/purchase-orders/:po_id` | `purchase_order:view` | detail PO beserta item dan biaya lain. `po_id` format `PO-000001`, bukan UUID (lihat bagian 4) |
| POST | `/api/purchasing/purchase-orders` | `purchase_order:create` | body `{ vendor_id, lines: [...], ... }`; 400 jika tidak valid; membuat header + item + biaya lain dalam satu transaksi, id dibuat dari sequence (`PO-`, `POD-`, `FEE-`) |
| GET | `/api/notifications` | login | daftar notifikasi untuk izin yang dimiliki user (maks. 30, terbaru dulu) |
| POST | `/api/notifications/:id/read` | login | tandai satu notifikasi sudah dibaca |
| POST | `/api/notifications/read-all` | login | tandai semua notifikasi milik user (sesuai izin) sudah dibaca |
| POST | `/api/notifications/simulate-pr` | `purchase_request:create` atau `purchase_order:view` | tidak lagi dipanggil web sejak 2026-12-20 (PR belum punya alur approve); body `{ pr_number?, requested_by?, po_id? }` |
| GET | `/api/purchasing/vendors` | `master_data:view` | daftar vendor aktif, bisa difilter `?q=` (nama/kode/kontak) |
| GET | `/api/purchase-requests/mine` | `purchase_request:view` | requests created by the user |
| GET | `/api/purchase-requests` | `purchase_request:approve` | all requests |
| GET | `/api/purchase-requests/form-options` | `purchase_request:create` | active SKUs and departments |
| GET | `/api/purchase-requests/:id` | `purchase_request:view` | detail; without the approve permission only own requests; `id` is a UUID |
| POST | `/api/purchase-requests` | `purchase_request:create` | create a request with its items; 201 |
| PATCH | `/api/purchase-requests/:id` | `purchase_request:edit` | creator only; removed items are marked cancelled; 409 once any item is processed |
| POST | `/api/purchase-requests/items/:id/forward` | `purchase_request:approve` | forward one item to Purchasing; 409 if already processed |
| POST | `/api/purchase-requests/items/:id/reject` | `purchase_request:approve` | body `{ reason }`, required; 409 if already processed |

## 10. Draft endpoint ke izin (nama rute bisa berubah)

| Endpoint | Izin |
|---|---|
| `GET /inventory/goods-received` | `goods_received:view` |
| `POST /inventory/goods-received` | `goods_received:create` |
| `POST /inventory/goods-received/:id/link-po` | `goods_received:link_po` |
| `POST /inventory/goods-received/:id/void` | `goods_received:void` |
| `POST /valuations` | `valuation:approve` |

Daftar lengkap kunci izin: `api/src/core/permissions.ts` dan catatan `INVENTORY-v3.0-REVISI-9/13-Plan-izin-akses-inventory.md`.

## Riwayat perubahan

| Tanggal | Perubahan |
|---|---|
| 2026-11-11 | Dokumen dibuat. Memuat aturan dasar, autentikasi, izin, penamaan rute, format respons, aturan data, dan daftar endpoint awal (health, login, logout, me). |
| 2026-11-11 | Nama file diganti dari `api-endpoint-rules.md` menjadi `inventory-3-0-api-endpoint-rules.md`. Isi tidak berubah. |
| 2026-12-01 | Tambah modul Purchase Order (list, detail, form-options, create): `GET /purchase-orders`, `GET /purchase-orders/form-options`, `GET /purchase-orders/:po_id`, `POST /purchase-orders`. Menambahkan pengecualian format id di bagian 4 untuk `purchase_order` (id string lama, bukan UUID) karena tabelnya sudah ada dari sistem sebelumnya. Kunci izin `purchase_order:view`/`purchase_order:create` sudah ada di `api/src/permissions.ts`, tidak ada kunci baru. |
| 2026-12-01 | Tambah modul Notifikasi (dummy/demo, menunggu modul Purchase Request sungguhan): `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`, `POST /notifications/simulate-pr`. Notifikasi ditargetkan lewat kunci izin penerima (`recipient_permission`), bukan `user_id`, karena belum ada penugasan per-user. Tabel baru `inventory.notification` (id format `NOTIF-000001`, lihat pengecualian di bagian 4) dengan FK opsional ke `purchase_order.po_id`. Tidak ada kunci izin baru. |
| 2026-12-02 | `POST /notifications/simulate-pr` disambungkan ke tombol Approve sungguhan di halaman Purchase Request (menerima `pr_number`/`requested_by` asli), menggantikan tombol demo terpisah yang dihapus. Tambah `GET /vendors` (`master_data:view`, izin lama, bukan kunci baru) untuk menu Vendor baru di sidebar (grup "Purchase Order": Purchase Request, Purchase Order, Vendor). |
| 2026-12-09 | Endpoint dipisah per section: `/api/purchasing/*` dan `/api/inventory/*` (satu server, satu root `/api`). Path lama `/api/purchase-orders*` dan `/api/vendors` dipindah ke `/api/purchasing/purchase-orders*` dan `/api/purchasing/vendors`; path lama kini 404. Kode API disusun ulang: `core/` (env, db, ids, auth, permissions), `modules/common/` (notifications), `modules/purchasing/`, `modules/inventory/` (router kosong). Auth dan notifications tidak berubah. Tidak ada kunci izin baru. |
| 2026-12-20 | Tambah modul Purchase Request (daftar, form-options, detail, buat, ubah). Web tidak lagi memanggil `POST /notifications/simulate-pr`. Tidak ada kunci izin baru. |
| 2026-12-26 | Bahasa project menjadi Inggris: semua pesan API diterjemahkan dan `GET /assets/kategori` diganti menjadi `GET /assets/categories`. Nilai enum dan nama kolom database tidak berubah. |
| 2026-12-26 | Purchase Request became its own section: `/api/purchasing/purchase-requests*` moved to `/api/purchase-requests*` (old paths now return 404). Added `GET /mine`, `POST /items/:id/forward`, and `POST /items/:id/reject`; `GET /` now needs `purchase_request:approve`. Header `status` was removed; each item has its own `status`. No new permission keys. |
| 2026-12-26 | Permissions are read from schema `access`. Migration 009 registers the four `purchase_request:*` keys in use and grants `purchase_request:approve` to Admin Warehouse. No endpoint changed. |
