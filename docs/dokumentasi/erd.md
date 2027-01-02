# ERD Inventory v3.0

Sumber: `docs/plan/00-ERD-REVISI-9.1.md` (ERD Revisi 9, final sebelum migrasi). Ini rancangan; per 2026-11-28 belum ditemukan skema tabelnya di `api/`.

Keterangan **Staging** diambil dari database `company_staging`, skema `inventory`, per 2026-11-28 (nama tabel dan kolom saja; tipe data, constraint, dan foreign key belum dibandingkan). Padanan "mirip" adalah tafsiran dari nama dan kolom. Keterangan **Live** diambil dari hasil query `information_schema.columns` untuk skema `inventory` di database `company`, yang dijalankan pemilik project di server per 2026-11-28 (nama tabel dan kolom saja).

Kolom **Staging** dan **Live** di tiap tabel hanya membandingkan nama kolom. Jika tabelnya belum ada, semua kolomnya ditulis "Belum ada". "Beda nama" adalah tafsiran padanan.

Di skema `inventory`, nama tabel dan kolom staging sama dengan live, kecuali empat tabel yang hanya ada di live dan tidak ada di ERD ini: `tool`, `tool_handover_admin`, `tool_item`, `tool_return`.

## Riwayat perubahan

| Tanggal | Tabel | Perubahan | Alasan |
|---|---|---|---|
| 2026-11-28 | Semua | Salinan awal dari ERD Revisi 9.1, tanpa perubahan | Dokumen dibuat |
| 2026-11-28 | Semua | Menambah keterangan keberadaan tiap tabel di staging dan live; struktur ERD tidak berubah | Keputusan: tabel lama dipakai ulang, disesuaikan sesuai plan |
| 2026-11-28 | Semua | Mengisi keterangan live; mencatat empat tabel `tool*` yang hanya ada di live | Hasil pengecekan database live |
| 2026-11-28 | Semua | Menambah status staging dan live per kolom, serta daftar kolom yang hanya ada di database; struktur ERD tidak berubah | Permintaan pemilik project |
| 2026-12-20 | purchase_request, purchase_request_detail | Menambah pr_no, warehouse_id, purpose, sku_id, objects; pr_id memakai UUID | Disesuaikan dengan form PR; disetujui pemilik project |
| 2026-12-20 | purchase_request, purchase_request_detail | Struktur header diubah (request_by, requested_department, purchase_purpose, remarks, pr_no, status selalu received); origin, pic, decided_by, decided_at, warehouse_id, fulfilment_status dihapus; tabel dibuat di staging | Permintaan pemilik project |
| 2026-12-20 | purchase_request, purchase_request_detail | request_by dan requested_department dipindah dari header ke detail (sudah diterapkan di staging lewat migrasi 007) | Permintaan pemilik project |
| 2026-12-26 | purchase_request, purchase_request_detail | Dropped the generated header `status`; added `decision`, `decided_by`, `decided_at`, `reject_reason` per item (applied to staging, migration 008) | Purchase Request became its own section with per-item status |
| 2027-01-01 | purchase_request, purchase_request_detail, purchase_request_log | New design from the module discussion: columns renamed, one status per item, purchase_by and closing columns added, log table added. Applied to staging with migration 010; the old tables are kept as `*_old` | Approved by the project owner; see `purchase-request/purchase-request_design.id.md` |
| 2027-01-01 | access.user_role | New table for extra roles per account, read only by inventory. Applied to staging with migration 012 | Approved by the project owner |
| 2027-01-01 | purchase_request, purchase_request_detail, purchase_request_log, access.user_role | Added data types, database rules, and indexes, as found in staging; the structure did not change | Final structure after the backend stage (B9) |
| 2027-01-02 | purchase_order, purchase_order_detail, purchase_order_other_fee, purchase_order_payment, purchase_item_unavailable, purchase_order_log, owner, ship_to, finance.cost_of_accounting | New design from the module discussion: PO items come from PR items, cancelling is per item, payments and a log added, master tables added. purchase_category is replaced by purchase_type, and change_log is no longer needed for PO. Not applied to any database yet | Approved by Veronica Yudisthiana; see `purchase-order/purchase-order_design.id.md` |
| 2027-01-02 | purchase_order, purchase_order_detail, purchase_order_other_fee, purchase_order_payment, purchase_item_unavailable, purchase_order_log, owner, ship_to, finance.cost_of_accounting | Applied to staging with migration 013; the old tables are kept as `*_old`. Added data types, database rules, and indexes, as found in staging; the structure did not change | Final structure after the backend stage (B10) |
| 2027-01-02 | goods_received, goods_received_detail, goods_received_photo | Rancangan baru dari diskusi modul: penerimaan berdasar prd_id (wajib dan tidak dikosongkan), po_id, pod_id, dan warehouse_id dihapus, tabel foto surat jalan ditambahkan. Belum diterapkan ke database mana pun | Disetujui Veronica Yudisthiana; lihat `goods-received/goods-received_design.id.md` |
| 2027-01-02 | goods_received, goods_received_detail, goods_received_photo | Diterapkan di staging lewat migrasi 015; tabel lama disimpan sebagai `*_old`. Tipe data, aturan database, dan indeks ditambahkan sesuai staging; struktur tidak berubah | Struktur akhir setelah tahap backend (B9) |


## Diagram relasi

Disusun dari tabel "Relasi". Kardinalitas ditafsirkan dari keterangan kolom (nullable, unique) dan catatan tabel, jadi perlu dikonfirmasi. Relasi ke tabel user, sku, dan warehouse tidak digambar karena tabelnya belum didefinisikan.

```mermaid
erDiagram
    purchase_request ||--|{ purchase_request_detail : pr_id
    purchase_request ||--o{ purchase_request_log : pr_id
    purchase_request_detail |o--o{ purchase_request_log : prd_id
    vendor ||--o{ purchase_order : vendor_id
    owner ||--o{ purchase_order : owner_id
    ship_to ||--o{ purchase_order : ship_to_id
    purchase_order ||--|{ purchase_order_detail : po_id
    purchase_request_detail ||--o{ purchase_order_detail : prd_id
    purchase_order ||--o{ purchase_order_other_fee : po_id
    purchase_order ||--o{ purchase_order_payment : po_id
    purchase_order ||--o{ purchase_order_log : po_id
    purchase_order_detail |o--o{ purchase_order_log : pod_id
    purchase_request_detail ||--o{ purchase_item_unavailable : prd_id
    cost_of_accounting ||--o{ purchase_order_detail : coa_id
    cost_of_accounting ||--o{ purchase_order_other_fee : coa_id
    vendor |o--o{ goods_received : vendor_id
    goods_received ||--|{ goods_received_detail : gr_id
    goods_received ||--o{ goods_received_photo : gr_id
    purchase_request_detail ||--o{ goods_received_detail : prd_id
    goods_received_detail ||--o{ goods_received_valuation : grd_id
    goods_received_detail ||--o{ inbound : grd_id
    inbound ||--o{ inbound_valuation : ib_id
    goods_received_detail ||--o{ expenses_maintenance : grd_id
    outbound ||--o| goods_usage_maintenance : ob_id
    outbound ||--o{ outbound_valuation : ob_id
```

## Daftar nilai (enum)

- **Requested Department List:** `inventory`, `machining`, `maintenance`, `other`
- **Purchase Type List:** `rental`, `maintenance`, `manufacture`
- **Payment Method List:** `Cash`, `Bank Transfer`, `Credit Term`, `Company Card`
- **Ship To Type List:** `workshop`, `other`
- **Purchase Order Log Action List:** `create`, `edit`, `cancel`, `payment`, `cancel_payment`
- **Purchase Request Item Status List:** `pending`, `accepted`, `rejected`, `cancelled`, `closed`
- **Purchase Request Log Action List:** `create`, `edit`, `cancel`, `accept`, `reject`, `return_to_pending`, `close`

## Purchase Request

The structure below was checked against staging on 2027-01-01, after migrations 010 to 012: columns, data types, constraints, indexes, and foreign keys. Columns are required unless marked nullable. The previous tables are kept in staging as `purchase_request_old` and `purchase_request_detail_old`.

### purchase_request

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | pr_id (uuid) | Ada | Belum ada |
|  | pr_no (varchar 20, unique, from sequence `pr_no_seq`) | Ada | Belum ada |
| FK | requester_id (uuid) | Ada | Belum ada |
|  | created_at (timestamptz) | Ada | Belum ada |
|  | purchase_purpose (text) | Ada | Belum ada |

**Note:** the header has no stored status. Status is kept per item

**Indexes:** requester_id + created_at; created_at

### purchase_request_detail

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | prd_id (uuid) | Ada | Belum ada |
| FK | pr_id (uuid) | Ada | Belum ada |
| FK | sku_id (varchar 20, nullable) | Ada | Belum ada |
|  | item_name (varchar 255) | Ada | Belum ada |
|  | qty (num 14,3) | Ada | Belum ada |
|  | unit (varchar 20) | Ada | Belum ada |
|  | pic (varchar 150) | Ada | Belum ada |
|  | department (varchar 50, enum) | Ada | Belum ada |
|  | object (varchar 255) | Ada | Belum ada |
|  | status (varchar 10, enum, default `pending`) | Ada | Belum ada |
| FK | decided_by (uuid, nullable) | Ada | Belum ada |
|  | decided_at (timestamptz, nullable) | Ada | Belum ada |
|  | purchase_by (varchar 150, nullable) | Ada | Belum ada |
|  | reject_reason (text, nullable) | Ada | Belum ada |
| FK | closed_by (uuid, nullable) | Ada | Belum ada |
|  | closed_at (timestamptz, nullable) | Ada | Belum ada |
|  | close_reason (text, nullable) | Ada | Belum ada |

**Note:** status replaces the separate `decision` and `status` columns of the old tables. purchase_by is required for `accepted`, reject_reason for `rejected`, close_reason for `closed`. decided_at is the forwarded date of an accepted item. On Purchasing, Ordered, Received, and Completed are derived from PO and GR data, not stored

**Rules in the database:** qty is greater than 0; text columns cannot be blank; the decision and closing columns must match the status (`purchase_request_detail_status_complete`)

**Indexes:** pr_id; status

### purchase_request_log

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | log_id (bigint) | Ada | Belum ada |
| FK | pr_id (uuid) | Ada | Belum ada |
| FK | prd_id (uuid, nullable) | Ada | Belum ada |
|  | action (varchar 20, enum) | Ada | Belum ada |
|  | changes (jsonb, old and new values) | Ada | Belum ada |
| FK | user_id (uuid) | Ada | Belum ada |
|  | created_at (timestamptz) | Ada | Belum ada |

**Note:** append-only, saved in the same transaction as the change. prd_id is empty when the change is to the request itself

**Rules in the database:** a trigger refuses update, delete, and truncate

**Indexes:** pr_id + created_at

### access.user_role

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK, FK | user_id (uuid) | Ada | Belum ada |
| PK | role (varchar 100) | Ada | Belum ada |
| FK | granted_by (uuid, nullable) | Ada | Belum ada |
|  | created_at (timestamptz) | Ada | Belum ada |

**Note:** extra roles of an account, on top of the main role in `hr.users.role`. It is in the `access` schema, which is shared with rental, but only inventory reads it. `Superadmin` is refused as an extra role

### change_log (still being considered)

**Staging:** Belum ada (ada `access.audit_log`, bentuknya lain) · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | log_id | Belum ada | Belum ada |
|  | table_name | Belum ada | Belum ada |
|  | record_id | Belum ada | Belum ada |
|  | action | Belum ada | Belum ada |
|  | field | Belum ada | Belum ada |
|  | old_value | Belum ada | Belum ada |
|  | new_value | Belum ada | Belum ada |
| FK | changed_by | Belum ada | Belum ada |
|  | changed_at | Belum ada | Belum ada |
|  | reason | Belum ada | Belum ada |

**Catatan:** action: status_change, edit, cancel, void. Append-only. Purchase Request changes are recorded in `purchase_request_log`, and Purchase Order changes in `purchase_order_log`

## Purchase Order

The structure below was checked against staging on 2027-01-02, after migrations 013 and 014: columns, data types, constraints, indexes, and foreign keys. Columns are required unless marked nullable. The previous tables are kept in staging as `purchase_order_old`, `purchase_order_detail_old`, and `purchase_order_other_fee_old`, because `purchase_order_grd_match`, `v_allocation_value`, and `v_sku_avg_cost` depend on them.

Live (2026-11-28) still has the previous tables with a different structure.

### purchase_order

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | po_id (varchar 20) | Ada | Belum ada |
| FK | vendor_id (varchar 20) | Ada | Belum ada |
| FK | owner_id (uuid) | Ada | Belum ada |
| FK | ship_to_id (uuid) | Ada | Belum ada |
|  | order_date (date) | Ada | Belum ada |
|  | currency (char 3) | Ada | Belum ada |
|  | exchange_rate (num 18,6) | Ada | Belum ada |
|  | purchase_type (varchar 20, enum) | Ada | Belum ada |
|  | payment_method (varchar 20, enum) | Ada | Belum ada |
|  | remarks (text, nullable) | Ada | Belum ada |
| FK | created_by (uuid) | Ada | Belum ada |
|  | created_at (timestamptz) | Ada | Belum ada |

**Note:** PO status, amount due, paid amount, outstanding, and payment status are derived, not stored. A PO is Cancelled when all its items are cancelled, otherwise Awaiting Receipt until the goods are received

**Rules in the database:** exchange_rate is greater than 0, and 1 for IDR; currency is three capital letters; purchase_type and payment_method must be in their lists. po_id comes from sequence `po_id_seq`

**Indexes:** order_date + po_id; vendor_id

### purchase_order_detail

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | pod_id (uuid) | Ada | Belum ada |
| FK | po_id (varchar 20) | Ada | Belum ada |
| FK | prd_id (uuid) | Ada | Belum ada |
| FK | sku_id (varchar 20, nullable) | Ada | Belum ada |
| FK | coa_id (varchar 20) | Ada | Belum ada |
|  | item_name (varchar 255) | Ada | Belum ada |
|  | qty (num 14,3) | Ada | Belum ada |
|  | unit (varchar 20) | Ada | Belum ada |
|  | unit_price (num 18,4) | Ada | Belum ada |
|  | remarks (text, nullable) | Ada | Belum ada |
| FK | cancelled_by (uuid, nullable) | Ada | Belum ada |
|  | cancelled_at (timestamptz, nullable) | Ada | Belum ada |
|  | cancel_reason (text, nullable) | Ada | Belum ada |

**Note:** one active (not cancelled) row per prd_id. Name, qty, and unit are copied from the PR item and can be changed here

**Rules in the database:** qty is greater than 0; unit_price is 0 or more; item_name and unit cannot be blank; the three cancel columns are all filled or all empty; one active row per prd_id (`purchase_order_detail_active_prd_key`)

**Indexes:** po_id; prd_id; prd_id unique while cancelled_at is empty

### purchase_order_other_fee

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | fee_id (uuid) | Ada | Belum ada |
| FK | po_id (varchar 20) | Ada | Belum ada |
| FK | coa_id (varchar 20) | Ada | Belum ada |
|  | amount (num 18,2) | Ada | Belum ada |
|  | inc_cogs (boolean) | Ada | Belum ada |

**Note:** amount can be negative, for a discount. Tax is a fee that is not included in COGS

**Rules in the database:** amount cannot be 0

**Indexes:** po_id

### purchase_order_payment

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | payment_id (uuid) | Ada | Belum ada |
| FK | po_id (varchar 20) | Ada | Belum ada |
|  | cj_id (varchar 50) | Ada | Belum ada |
|  | amount (num 18,2) | Ada | Belum ada |
|  | payment_date (date) | Ada | Belum ada |
|  | remarks (text, nullable) | Ada | Belum ada |
| FK | created_by (uuid) | Ada | Belum ada |
|  | created_at (timestamptz) | Ada | Belum ada |
| FK | cancelled_by (uuid, nullable) | Ada | Belum ada |
|  | cancelled_at (timestamptz, nullable) | Ada | Belum ada |
|  | cancel_reason (text, nullable) | Ada | Belum ada |

**Note:** amount is in the PO currency. outstanding = amount due - sum of payments that are not cancelled

**Rules in the database:** amount is greater than 0; cj_id cannot be blank; the three cancel columns are all filled or all empty

**Indexes:** po_id

### purchase_item_unavailable

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | unavailable_id (uuid) | Ada | Belum ada |
| FK | prd_id (uuid) | Ada | Belum ada |
|  | reason (text) | Ada | Belum ada |
| FK | created_by (uuid) | Ada | Belum ada |
|  | created_at (timestamptz) | Ada | Belum ada |
| FK | cleared_by (uuid, nullable) | Ada | Belum ada |
|  | cleared_at (timestamptz, nullable) | Ada | Belum ada |

**Note:** set by Purchasing when an item cannot be bought. One active (not cleared) row per prd_id

**Rules in the database:** reason cannot be blank; cleared_by and cleared_at are both filled or both empty

**Indexes:** prd_id unique while cleared_at is empty

### purchase_order_log

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | log_id (bigint) | Ada | Belum ada |
| FK | po_id (varchar 20) | Ada | Belum ada |
| FK | pod_id (uuid, nullable) | Ada | Belum ada |
|  | action (varchar 20, enum) | Ada | Belum ada |
|  | changes (jsonb, old and new values) | Ada | Belum ada |
| FK | user_id (uuid) | Ada | Belum ada |
|  | created_at (timestamptz) | Ada | Belum ada |

**Note:** append-only, saved in the same transaction as the change

**Rules in the database:** action must be in its list; a trigger refuses update, delete, and truncate

**Indexes:** po_id + created_at

### owner

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | owner_id (uuid) | Ada | Belum ada |
|  | name (varchar 150) | Ada | Belum ada |
|  | address (text) | Ada | Belum ada |
|  | npwp (varchar 30) | Ada | Belum ada |
|  | phone (varchar 60) | Ada | Belum ada |
|  | is_active (boolean) | Ada | Belum ada |

**Note:** a row that is already used is deactivated, not deleted. The same applies to ship_to, cost_of_accounting, and vendor

**Rules in the database:** text columns cannot be blank

### ship_to

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | ship_to_id (uuid) | Ada | Belum ada |
|  | address_name (varchar 150) | Ada | Belum ada |
|  | type (varchar 20, enum) | Ada | Belum ada |
|  | address (text) | Ada | Belum ada |
|  | is_active (boolean) | Ada | Belum ada |

**Note:** delivery addresses for purchase orders

**Rules in the database:** text columns cannot be blank; type must be in its list

### finance.cost_of_accounting

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | coa_id (varchar 20) | Ada | Belum ada |
|  | category_1 (varchar 150) | Ada | Belum ada |
|  | category_2 (varchar 150) | Ada | Belum ada |
|  | category_3 (varchar 150) | Ada | Belum ada |
|  | name (varchar 150) | Ada | Belum ada |
|  | remarks (text, nullable) | Ada | Belum ada |
|  | is_active (boolean) | Ada | Belum ada |

**Note:** in schema `finance`, which already exists with expenses and sales tables

**Rules in the database:** coa_id is typed by the user; text columns cannot be blank, except remarks

## Goods Received

Struktur tiga tabel pertama di bawah ini dicocokkan dengan staging pada 2027-01-02, setelah migrasi 015 dan 016: kolom, tipe data, constraint, indeks, dan foreign key. Kolom wajib diisi kecuali ditandai nullable. Tabel lama disimpan di staging sebagai `goods_received_old` dan `goods_received_detail_old`, karena `goods_received_allocation`, `maintenance_expenses`, `purchase_order_grd_match`, dan `v_allocation_value` bergantung padanya.

Live (2026-11-28) masih memakai tabel lama dengan struktur berbeda.

### goods_received

**Staging:** Ada · **Live:** Ada, struktur lama

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | gr_id (varchar 20, from sequence `gr_id_seq`) | Ada | Beda nama: `grc_id` |
| FK | vendor_id (varchar 20, nullable) | Ada | Ada |
|  | received_date (date) | Ada | Ada |
|  | delivery_note_no (varchar 100, nullable) | Ada | Belum ada |
|  | remarks (text, nullable) | Ada | Ada |
| FK | created_by (uuid) | Ada | Beda nama: `user_id` |
|  | created_at (timestamptz) | Ada | Ada |
| FK | voided_by (uuid, nullable) | Ada | Belum ada |
|  | voided_at (timestamptz, nullable) | Ada | Belum ada |
|  | void_reason (text, nullable) | Ada | Belum ada |

**Catatan:** satu baris untuk satu kedatangan. PO tidak disimpan di sini, tetapi ditemukan lewat prd_id di detail. Dokumen dibatalkan, tidak diedit atau dihapus

**Aturan di database:** voided_by, voided_at, dan void_reason diisi ketiganya atau kosong ketiganya; kolom teks tidak boleh hanya berisi spasi

**Indeks:** received_date + gr_id; vendor_id

### goods_received_detail

**Staging:** Ada · **Live:** Ada, struktur lama

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | grd_id (uuid) | Ada | Ada |
| FK | gr_id (varchar 20) | Ada | Beda nama: `grc_id` |
| FK | prd_id (uuid) | Ada | Belum ada |
|  | qty (numeric 14,3) | Ada | Beda nama: `received_qty` |
|  | remarks (text, nullable) | Ada | Ada |

**Hanya di tabel lama (`goods_received_detail_old` di staging, `goods_received_detail` di live):** `item_description`, `received_unit`, `warehouse_id`

**Catatan:** satu prd_id hanya sekali per gr_id. Jumlah qty per prd_id dari penerimaan yang tidak dibatalkan tidak melebihi qty purchase_request_detail. Nama dan unit mengikuti purchase_request_detail

**Aturan di database:** gr_id + prd_id unik; qty lebih dari 0; remarks tidak boleh hanya berisi spasi. Batas jumlah terhadap qty PR dijaga API

**Indeks:** prd_id

### goods_received_photo

**Staging:** Ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | photo_id (uuid) | Ada | Belum ada |
| FK | gr_id (varchar 20) | Ada | Belum ada |
|  | file (varchar 100, unique) | Ada | Belum ada |
| FK | created_by (uuid) | Ada | Belum ada |
|  | created_at (timestamptz) | Ada | Belum ada |

**Catatan:** foto surat jalan; satu penerimaan boleh memiliki beberapa foto. Kolom file berisi nama file di `api/uploads/goods-received`

**Indeks:** gr_id

### goods_received_valuation (still being considered)

**Staging:** Belum ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | grv_id | Belum ada | Belum ada |
|  | created_at | Belum ada | Belum ada |
| FK | user_id (approver) | Belum ada | Belum ada |
| FK | grd_id | Belum ada | Belum ada |
|  | received_unit_value | Belum ada | Belum ada |
|  | remarks (nullable) | Belum ada | Belum ada |
|  | reversed_at (still being considered) | Belum ada | Belum ada |
|  | reversed_by (still being considered) | Belum ada | Belum ada |
|  | reversed_reason (still being considered) | Belum ada | Belum ada |

**Catatan:** one row in force per grd (reversed_at empty) admin decides the value; the suggested value is only a default

## Inventory

### inbound

**Staging:** Belum ada (mirip: `goods_received_allocation`) · **Live:** Belum ada (mirip: `goods_received_allocation`)

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | ib_id | Belum ada | Belum ada |
| FK | grd_id | Belum ada | Belum ada |
| FK | warehouse_id | Belum ada | Belum ada |
| FK | sku_id | Belum ada | Belum ada |
|  | qty (num 14,3) | Belum ada | Belum ada |
| FK | user_id | Belum ada | Belum ada |
|  | created_at | Belum ada | Belum ada |
|  | voided_at / by / reason | Belum ada | Belum ada |

**Catatan:** locked while its grd has a grv in force

### outbound

**Staging:** Belum ada (mirip: `goods_usage`, `goods_usage_detail`) · **Live:** Belum ada (mirip: `goods_usage`, `goods_usage_detail`)

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | ob_id | Belum ada | Belum ada |
| FK | sku_id | Belum ada | Belum ada |
| FK | warehouse_id | Belum ada | Belum ada |
| FK | user_id | Belum ada | Belum ada |
|  | created_at | Belum ada | Belum ada |
|  | qty (num 14,3) | Belum ada | Belum ada |
|  | remarks (nullable) | Belum ada | Belum ada |
|  | voided_at / by / reason | Belum ada | Belum ada |

### stock_movement

**Staging:** Ada, struktur berbeda (tanpa `user_id`) · **Live:** Ada, struktur berbeda (tanpa `user_id`)

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | movement_id | Ada | Ada |
|  | movement_type | Ada | Ada |
| FK | sku_id | Ada | Ada |
| FK | warehouse_id | Ada | Ada |
|  | qty_delta | Ada | Ada |
|  | ref_id | Ada | Ada |
|  | movement_date | Ada | Ada |
| FK | user_id | Belum ada | Belum ada |

**Hanya di database (staging dan live):** `created_at`

**Catatan:** append-only; voiding reverses rows here, nothing is deleted

### inbound_valuation

**Staging:** Belum ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | ibv_id | Belum ada | Belum ada |
|  | created_at | Belum ada | Belum ada |
| FK | user_id (approver) | Belum ada | Belum ada |
| FK | ib_id | Belum ada | Belum ada |
|  | sku_unit_value | Belum ada | Belum ada |
|  | remarks (nullable) | Belum ada | Belum ada |
|  | reversed_at | Belum ada | Belum ada |
|  | reversed_by | Belum ada | Belum ada |
|  | reversed_reason | Belum ada | Belum ada |

**Catatan:** created together with its grv one row in force per ib_id

## Maintenance

### expenses_maintenance (still being considered)

**Staging:** Belum ada (mirip: `maintenance_expenses`) · **Live:** Belum ada (mirip: `maintenance_expenses`)

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | exm_id | Belum ada | Belum ada |
| FK | grd_id | Belum ada | Belum ada |
| FK | user_id | Belum ada | Belum ada |
|  | created_at | Belum ada | Belum ada |
|  | qty (num 14,3) | Belum ada | Belum ada |
|  | unit (varchar) | Belum ada | Belum ada |
|  | object (varchar) | Belum ada | Belum ada |
|  | remarks (nullable) | Belum ada | Belum ada |
|  | unit_cost (derived) | Belum ada | Belum ada |
|  | total_cost (derived) | Belum ada | Belum ada |
|  | voided_at / by / reason | Belum ada | Belum ada |

**Catatan:** unit_cost = received_unit_value of the grv in force; total_cost = unit_cost * qty

### goods_usage_maintenance

**Staging:** Belum ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | gsm_id | Belum ada | Belum ada |
| FK | ob_id (unique) | Belum ada | Belum ada |
|  | pic (varchar) | Belum ada | Belum ada |
|  | object (varchar) | Belum ada | Belum ada |
|  | remarks (nullable) | Belum ada | Belum ada |

**Catatan:** created together with its outbound

### outbound_valuation

**Staging:** Belum ada · **Live:** Belum ada

| Key | Kolom | Staging | Live |
|---|---|---|---|
| PK | gsv_id | Belum ada | Belum ada |
|  | created_at | Belum ada | Belum ada |
| FK | user_id | Belum ada | Belum ada |
| FK | ob_id | Belum ada | Belum ada |
|  | value_per_unit (nullable) | Belum ada | Belum ada |

**Catatan:** frozen once written; empty until the goods are valued

### current_value (view)

**Staging:** Belum ada (ada view lain, mis. `v_stock_value`) · **Live:** Belum ada (ada view lain, mis. `v_stock_value`)

| Key | Kolom | Staging | Live |
|---|---|---|---|
|  | sku_id | Belum ada | Belum ada |
|  | warehouse_id | Belum ada | Belum ada |
|  | current_stock | Belum ada | Belum ada |
|  | valued_stock | Belum ada | Belum ada |
|  | unvalued_stock | Belum ada | Belum ada |
|  | avg_cost (sav in force) | Belum ada | Belum ada |
|  | value = valued x avg_cost | Belum ada | Belum ada |
|  | latest_purchase_price | Belum ada | Belum ada |

## Relasi

Disusun dari nama kolom FK, bukan dari garis pada diagram.

| Kolom FK | Tabel tujuan |
|---|---|
| purchase_request.requester_id | hr.users |
| purchase_request_detail.pr_id | purchase_request |
| purchase_request_detail.sku_id | inventory.sku |
| purchase_request_detail.decided_by | hr.users |
| purchase_request_detail.closed_by | hr.users |
| purchase_request_log.pr_id | purchase_request |
| purchase_request_log.prd_id | purchase_request_detail |
| purchase_request_log.user_id | hr.users |
| access.user_role.user_id | hr.users |
| access.user_role.granted_by | hr.users |
| purchase_order.vendor_id | inventory.vendor |
| purchase_order.owner_id | owner |
| purchase_order.ship_to_id | ship_to |
| purchase_order.created_by | hr.users |
| purchase_order_detail.po_id | purchase_order |
| purchase_order_detail.prd_id | purchase_request_detail |
| purchase_order_detail.sku_id | inventory.sku |
| purchase_order_detail.coa_id | finance.cost_of_accounting |
| purchase_order_detail.cancelled_by | hr.users |
| purchase_order_other_fee.po_id | purchase_order |
| purchase_order_other_fee.coa_id | finance.cost_of_accounting |
| purchase_order_payment.po_id | purchase_order |
| purchase_order_payment.created_by | hr.users |
| purchase_order_payment.cancelled_by | hr.users |
| purchase_item_unavailable.prd_id | purchase_request_detail |
| purchase_item_unavailable.created_by | hr.users |
| purchase_item_unavailable.cleared_by | hr.users |
| purchase_order_log.po_id | purchase_order |
| purchase_order_log.pod_id | purchase_order_detail |
| purchase_order_log.user_id | hr.users |
| goods_received.vendor_id | inventory.vendor |
| goods_received.created_by | hr.users |
| goods_received.voided_by | hr.users |
| goods_received_detail.gr_id | goods_received |
| goods_received_detail.prd_id | purchase_request_detail |
| goods_received_photo.gr_id | goods_received |
| goods_received_photo.created_by | hr.users |
| goods_received_valuation.grd_id | goods_received_detail |
| inbound.grd_id | goods_received_detail |
| inbound_valuation.ib_id | inbound |
| expenses_maintenance.grd_id | goods_received_detail |
| goods_usage_maintenance.ob_id | outbound |
| outbound_valuation.ob_id | outbound |

## Keterangan umum

Seeded values: pic "nobody / unknown" on requests; vendor "unknown vendor". Italic statuses are derived. Documents are voided, never deleted.
