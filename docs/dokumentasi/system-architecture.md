# System Architecture: Inventory v3.0

Dokumen hidup. Perbarui setiap ada perubahan struktur, stack, atau cara modul berhubungan.
Detail endpoint ada di `docs/plan/inventory-3-0-api-endpoint-rules.md`.

## 1. Gambaran umum

```
Browser ──► Web (React + Vite, port 5174)
              │  semua request /api diteruskan (proxy Vite)
              ▼
            API (Express 5 + TypeScript, port 3100)
              │
              ▼
            PostgreSQL (skema inventory, hr, access)
```

- Satu server API, satu root `/api`. Section dipisah lewat prefix URL, bukan server terpisah.
- Project ini terpisah dari project rental (port rental: web 5173, API 3200).
- Jalankan web dan API sekaligus dari folder root: `npm run dev`.

## 2. Stack

| Bagian | Teknologi |
|---|---|
| API | Node.js, Express 5, TypeScript, `pg` (driver PostgreSQL), `zod` (validasi), `express-session`, `bcryptjs` |
| Web | React 19, React Router 7, Vite 6, Tailwind CSS 4 |
| Database | PostgreSQL. Konfigurasi lewat file env (default `.env.staging`, contoh di `api/.env.example`) |

## 3. Struktur API (`api/src/`)

```
index.ts                  titik masuk: menyalakan server, sesi, dan membagi route per section
core/                     dipakai bersama semua modul
  env.ts                  membaca konfigurasi dari file env
  db.ts                   koneksi database (pool)
  ids.ts                  pembuat id dokumen dari sequence (PO-000001, dst.)
  auth.ts                 login, logout, me, guard requireAuth
  permissions.ts          daftar kunci izin (PERM), can(), requirePermission()
modules/
  common/
    notifications.ts      notifikasi (dipakai semua section)
  purchasing/
    index.ts              router gabungan section purchasing
    purchaseOrders.ts     Purchase Order
    vendors.ts            Vendor
  purchase-request/
    index.ts              Purchase Request: create, list, edit, forward, reject
  inventory/
    index.ts              router section inventory (belum ada endpoint)
```

## 4. Section dan prefix URL

| Prefix | Section | Isi saat ini | Rencana |
|---|---|---|---|
| `/api` | umum | health, login, logout, me, notifications | |
| `/api/purchase-requests` | purchase-request | requests, per-item forward and reject | handover to department |
| `/api/purchasing` | purchasing | purchase-orders, vendors | list of forwarded request items |
| `/api/inventory` | inventory | (kosong) | barang, stok, mutasi, gudang, penerimaan barang (goods-received) |

Alur sebuah request, contoh daftar PO:

```
Web memanggil api('/purchasing/purchase-orders')     (web/src/api.ts menambah /api)
  → /api/purchasing/purchase-orders
  → index.ts: prefix /api/purchasing + requireAuth → purchasingRouter
  → purchasingRouter: /purchase-orders → purchaseOrders.ts (cek izin, query DB)
  → respons JSON ke web
```

## 5. Aturan antar modul

1. Modul `purchasing` dan `inventory` tidak saling meng-import. Yang dipakai bersama hanya `core/`.
   Kode yang dipakai lebih dari satu section ditaruh di `modules/common/` atau `core/`.
2. Stok hanya boleh diubah oleh modul inventory. Penerimaan barang dari PO dibuat sebagai
   endpoint inventory yang merujuk `po_id` (disepakati, belum dibuat).
3. Endpoint baru ditaruh di modul section-nya dan didaftarkan di `index.ts` modul itu,
   bukan di `api/src/index.ts`.
4. Aturan import ditegakkan otomatis oleh `dependency-cruiser` (konfigurasi `api/.dependency-cruiser.cjs`).
   Jalankan dari folder `api/`: `npm run lint:modules`. Yang dilarang:
   - satu section meng-import section lain (`purchase-request`, `purchasing`, `inventory`, `assets`);
   - `core/` atau `modules/common/` meng-import section mana pun;
   - `core/` meng-import apa pun dari `modules/`.
   Section baru harus ditambahkan ke daftar `SECTIONS` di file konfigurasi itu, kalau tidak aturannya
   tidak berlaku untuk section tersebut. Aturan ini hanya memeriksa import kode; akses SQL lintas
   skema (mis. `purchasing` membaca `inventory.sku`) belum dicakup.
   Parser memakai `swc` karena TypeScript 7.0 belum didukung `dependency-cruiser`.
   Perintah ini belum dipasang di CI atau hook git; baru dijalankan manual.

## 6. Autentikasi dan izin

- Login memakai tabel `hr.users`, sesi cookie `inventory.sid`. Sesi masih disimpan di memori server
  (hilang saat server restart); perlu penyimpanan permanen sebelum production.
- `requireAuth` dipasang di level prefix (`/api/purchase-requests`, `/api/purchasing`, `/api/inventory`, `/api/assets`, notifications).
- Izin dicek per endpoint dengan `requirePermission(PERM....)`.
- Effective permissions are computed on every request, so changes apply without signing in again:
  base permissions for every active user (`purchase_request:view`, `create`, `edit`; see `BASE_PERMISSIONS`),
  plus `access.role_permission` for the user's role, plus or minus `access.user_permission` (`allow` / `deny`).
  - Superadmin always has `*`, and a deny does not reduce it.
  - Rows with a `scope` are skipped, because scopes are not supported yet. A `deny` applies with or without a scope.
- Admin Warehouse is the request admin: it has `purchase_request:approve` (migration 009).
  Other inventory permissions are still Superadmin only.
- Izin `inventory:switch_menu` membuka halaman pilih bagian (`/menu`) dan tombol Ganti bagian.
  Saat ini baru dicek di web (`web/src/sections.ts`); belum ada di `PERM` API karena belum ada
  endpoint yang memakainya.

## 7. Database

Tabel yang saat ini dipakai API:

| Skema | Tabel | Dipakai oleh |
|---|---|---|
| `hr` | `users`, `employee` | auth, form PO (hanya dibaca) |
| `access` | `role_permission`, `user_permission` | auth (read only; shared with rental) |
| `inventory` | `purchase_order`, `purchase_order_detail`, `purchase_order_other_fee` | purchasing |
| `inventory` | `purchase_request`, `purchase_request_detail` | purchase-request |
| `inventory` | `vendor`, `warehouse`, `sku` | purchasing (dibaca untuk form dan daftar); purchase-request reads `sku` |
| `inventory` | `notification` | common |

Skema `hr` dan `access` dipakai bersama sistem lain; dari inventory hanya dibaca.
Detail kolom dan relasi: `docs/dokumentasi/erd.md`.

## 8. Struktur web (`web/src/`)

```
main.tsx, App.tsx         titik masuk dan daftar halaman (route)
api.ts                    helper fetch; menambahkan /api di depan setiap path
auth.tsx                  status login
menu.ts                   daftar menu dan izinnya
sections.ts               daftar bagian (purchasing, inventory), izin switch menu, bagian aktif per sesi
layouts/
  PurchasingLayout.tsx    kerangka halaman /purchasing/* (sidebar terang)
  InventoryLayout.tsx     kerangka halaman /inventory/* dan /maintenance (icon rail gelap)
  shared.tsx              komponen bersama kedua layout (tombol Ganti bagian, ikon, grup menu)
NotificationBell.tsx      lonceng notifikasi
assets/                   gambar (latar halaman pilih bagian)
pages/
  PilihBagianPage.tsx     halaman /menu
  purchase-request/       (connected to /api/purchase-requests)
  purchase-order/
  vendor/
```

Setiap section punya layout sendiri sehingga tampilannya bisa berbeda total. Sidebar hanya
menampilkan menu section yang sedang dibuka. Bagian milik suatu alamat ditentukan oleh awalan path
di `sections.ts` (`/maintenance` dimasukkan ke inventory).

Alur masuk:
- User dengan izin `inventory:switch_menu`: setelah login diarahkan ke `/menu` untuk memilih bagian.
  Pilihan disimpan selama sesi browser (sessionStorage) dan dihapus saat login/logout, jadi setiap
  login memilih lagi. Pindah bagian lewat tombol Ganti bagian di header.
- User lain: langsung ke menu pertama yang boleh dibuka, tanpa halaman pilih bagian.

Alamat halaman (yang terlihat di address bar) juga dipisah per section, mengikuti prefix endpoint.
Sumber daftar alamat: `web/src/menu.ts` dan `web/src/App.tsx`.

| Section | Alamat halaman |
|---|---|
| purchase-request | `/purchase-request` (own requests), `/purchase-request-list` (request admin), `/purchase-request/report` (empty, hidden from the menu) |
| purchasing | `/purchasing/purchase-order`, `/purchasing/purchase-order/new`, `/purchasing/purchase-order/:po_id` |
| purchasing | `/purchasing/vendor` |
| inventory | `/inventory/goods-received`, `/inventory/goods-received/notes`, `/inventory/goods-received/report` |
| inventory | `/inventory/stock` |
| inventory (layout) | `/maintenance` (alamat belum dipindah ke `/inventory/...`) |
| umum | `/login`, `/menu` (pilih bagian) |

Catatan: alamat halaman berbeda dengan alamat endpoint. Halaman `/purchasing/purchase-order` memanggil
endpoint `/api/purchasing/purchase-orders`.

## Riwayat perubahan

| Tanggal | Perubahan |
|---|---|
| 2026-12-09 | Dokumen dibuat. Memuat struktur setelah pemisahan endpoint per section (`/api/purchasing`, `/api/inventory`) dan penyusunan ulang `api/src` ke `core/` dan `modules/`. |
| 2026-12-09 | Alamat halaman web dipisah per section: `/purchasing/...` (purchase-request, purchase-order, vendor) dan `/inventory/...` (goods-received, stock). `/maintenance` belum dipindah karena section-nya belum ditentukan. Alamat lama tidak lagi berlaku (diarahkan ke beranda). |
| 2026-12-23 | Aturan batas antar modul API ditegakkan otomatis dengan `dependency-cruiser` (`npm run lint:modules` di `api/`). Lihat bagian 5 poin 4. |
| 2026-12-09 | Halaman pilih bagian `/menu` dan tombol Ganti bagian (izin `inventory:switch_menu`). `Layout.tsx` dipecah menjadi `layouts/PurchasingLayout.tsx` dan `layouts/InventoryLayout.tsx`; layout Inventory memakai gaya icon rail gelap. `/maintenance` ikut layout Inventory. |
| 2026-12-26 | Purchase Request moved out of Purchasing into its own section: module `modules/purchase-request/`, prefix `/api/purchase-requests`, pages `/purchase-request` and `/purchase-request-list`. |
| 2026-12-26 | Permissions are now read from `access.role_permission` and `access.user_permission`, on top of base permissions for every active user. |
