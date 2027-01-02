# Purchase Order

> Salinan bahasa Indonesia dari [purchase-order.md](purchase-order.md). Jika isinya berbeda, versi bahasa Inggris yang berlaku.
> Nama menu, tombol, dan status ditulis seperti yang tampil di aplikasi.

Dokumen hidup. Menjelaskan apa yang bisa dilakukan fitur Purchase Order (PO) saat ini, berdasarkan kode per 2026-12-26.
Rencana yang belum dikerjakan ditulis terpisah di "Belum dibuat".

## 1. Gambaran umum

PO mencatat pesanan ke vendor: dari siapa, barang apa saja, berapa harganya, dan biaya tambahannya.
Fitur ini termasuk section **Purchasing** dan terpisah dari Purchase Request, yang punya section sendiri.

| Apa | Di mana |
|---|---|
| Halaman | `/purchasing/purchase-order`, `/purchasing/purchase-order/new`, `/purchasing/purchase-order/:po_id` |
| Endpoint | `/api/purchasing/purchase-orders` |
| Kode API | `api/src/modules/purchasing/purchaseOrders.ts` |
| Kode web | `web/src/pages/purchase-order/` |
| Tabel | `inventory.purchase_order`, `purchase_order_detail`, `purchase_order_other_fee` |

## 2. Use case

| Use case | Izin |
|---|---|
| Melihat daftar PO dan detail sebuah PO | `purchase_order:view` |
| Membuat PO | `purchase_order:create` |

Saat ini hanya Superadmin yang punya izin. Kunci `purchase_order:edit`, `purchase_order:void`, dan
`purchase_order:correct_price` sudah ada, tetapi belum dipakai endpoint mana pun.

## 3. Panduan user

### Mencari PO
1. Buka **Purchasing**, lalu **Purchase Order List**. Tanggal pesanan terbaru ada di paling atas.
2. Saring berdasarkan tipe (All, Goods, Service, Asset), atau cari dengan nomor PO, vendor, pemohon, gudang tujuan, atau remarks.
3. Klik sebuah PO untuk membuka detailnya.

### Membuat PO
1. Klik **+ New PO**. Tombol ini hanya muncul jika Anda punya izin membuat PO.
2. Isi **PO Information**. Date dan Vendor wajib diisi.
   - Requested By, Destination Warehouse, Ship To, dan Remarks opsional.
   - Nilai awal: Purchase Type adalah Goods, Payment Method adalah Bank Transfer, Currency adalah USD, Exchange Rate adalah 1.
     Ubah mata uang dan kursnya jika pesanan tidak memakai USD.
3. Isi **Order Items**. Pilih SKU untuk setiap barang, lalu isi Qty dan Unit Price.
   - Item Name terisi dari SKU dan bisa diubah untuk PO ini. Satuan selalu mengikuti SKU.
   - Tax hanya catatan teks, misalnya "VAT 11%". Nilainya tidak ditambahkan ke total.
4. Tambahkan **Other Fees** jika perlu, misalnya ongkos kirim. Centang "Included in COGS" jika biaya itu termasuk harga pokok barang.
5. Periksa Grand Total, lalu klik **Create Purchase Order**. Nomor PO dibuat otomatis dan halaman detail terbuka.

Periksa semuanya sebelum menyimpan: PO belum bisa diedit atau dibatalkan (void) di aplikasi.
Barang tanpa SKU dan biaya tanpa kategori tidak ikut tersimpan, tanpa peringatan.

## 4. Frontend

| File | Fungsi |
|---|---|
| `PurchaseOrderLayout.tsx` | Header halaman dan tab Purchase Order List / Vendor |
| `PurchaseOrderListPage.tsx` | Tabel di desktop, kartu di handphone; pencarian dan filter berjalan di browser |
| `PurchaseOrderNewPage.tsx` | Form buat PO; bar aksi tetap di bawah layar pada handphone |
| `PurchaseOrderDetailPage.tsx` | Detail, hanya bisa dibaca |
| `SkuPicker.tsx` | Pencarian SKU berdasarkan ID atau nama, menampilkan maksimal 30 hasil |
| `types.ts`, `format.ts` | Tipe, daftar pilihan, format uang dan tanggal |

Items Subtotal adalah jumlah dari qty x harga satuan. Grand Total adalah Items Subtotal ditambah Other Fees.

## 5. Endpoint

Semua path diawali `/api/purchasing` dan butuh login.

| Metode | Path | Izin | Hasil |
|---|---|---|---|
| GET | `/purchase-orders` | `purchase_order:view` | Semua PO dengan vendor, pemohon, tujuan, dan `total` |
| GET | `/purchase-orders/form-options` | `purchase_order:create` | Vendor, pegawai, gudang, dan SKU yang aktif |
| GET | `/purchase-orders/:po_id` | `purchase_order:view` | Header, `lines`, dan `other_fees`; 404 jika tidak ditemukan |
| POST | `/purchase-orders` | `purchase_order:create` | 201 dengan PO baru; 400 jika body tidak valid |

### Body POST

| Field | Aturan |
|---|---|
| `vendor_id` | Wajib |
| `lines` | Wajib, minimal satu |
| `lines[].sku_id` | Wajib |
| `lines[].qty` | Lebih besar dari 0 |
| `lines[].unit_price` | 0 atau lebih |
| `lines[].item_name`, `tax_type`, `remarks`, `item_date`, `category`, `list_price` | Opsional |
| `other_fees[]` | Opsional; `category` wajib, `nominal` 0 atau lebih (nilai awal 0), `inc_cogs` nilai awal false |
| `order_date` | Opsional; nilai awal waktu sekarang |
| `currency` | 3 huruf, nilai awal `USD` |
| `ex_rate` | Lebih besar dari 0, nilai awal 1 |
| `purchase_type` | `Goods`, `Service`, atau `Asset` |
| `payment_method` | `Cash`, `Bank Transfer`, `Credit Term`, atau `Company Card` |
| `employee_id`, `destination`, `ship_to`, `remarks` | Opsional |
| `company`, `header_info`, `note_ppn`, `payment_terms`, `note_warranty`, `note_installation` | Opsional; diterima API tetapi tidak ada di form |

```json
{
  "vendor_id": "<vendor_id>",
  "order_date": "2026-12-26",
  "currency": "IDR",
  "ex_rate": 1,
  "purchase_type": "Goods",
  "payment_method": "Bank Transfer",
  "lines": [{ "sku_id": "<sku_id>", "qty": 2, "unit_price": 150000 }],
  "other_fees": [{ "category": "Shipping", "nominal": 25000, "inc_cogs": true }]
}
```

Header, barang, dan biaya disimpan dalam satu transaksi, jadi jika gagal tidak ada yang tersimpan.

## 6. Database

```mermaid
erDiagram
    vendor ||--o{ purchase_order : vendor_id
    employee |o--o{ purchase_order : employee_id
    warehouse |o--o{ purchase_order : destination
    purchase_order ||--o{ purchase_order_detail : po_id
    purchase_order ||--o{ purchase_order_other_fee : po_id
    sku ||--o{ purchase_order_detail : sku_id
```

- `employee` ada di skema `hr` dan hanya dibaca. Tabel lainnya ada di skema `inventory`.
- ID berasal dari sequence: `PO-000001`, `POD-000001`, `FEE-000001`. Nomornya bisa melompat karena penyimpanan yang gagal tetap memakai satu nomor.
- Tabel PO berasal dari sistem sebelumnya. Detail kolom dan perbedaannya dengan rancangan ada di
  [erd.md](../../erd.md).

## 7. Keterbatasan saat ini

1. **PR ID di daftar bukan data asli.** Halaman menyusunnya dari nomor PO (`PO-000014` tampil sebagai `PR-000014`).
   Hubungan antara PO dan PR tidak tersimpan, jadi jangan pakai kolom ini untuk melacak request.
2. **Status selalu "Unreceived".** API tidak mengirim status, jadi tulisan ini tidak menunjukkan apakah barang sudah datang.
3. **Total di daftar tidak termasuk Other Fees**, jadi bisa lebih kecil dari Grand Total di halaman detail.
4. **Pajak tidak pernah dihitung**, baik di daftar, form, maupun halaman detail.
5. **Owner kosong untuk PO yang dibuat di aplikasi**, karena form tidak punya isian perusahaan.
6. **Vendor, SKU, pegawai, atau gudang yang tidak dikenal menghasilkan error 500**, bukan pesan 400 yang jelas. Form menghindarinya
   dengan hanya menawarkan data yang sudah ada.

## 8. Belum dibuat

- Mengedit dan membatalkan (void) PO.
- Membuat PO dari barang Purchase Request yang diteruskan (tahap 2 rencana Purchase Request). Ini menambahkan hubungan PO-PR yang sebenarnya.
- Menerima barang berdasarkan PO, dan status penerimaan yang sebenarnya (tahap 3).

## Riwayat perubahan

| Tanggal | Perubahan |
|---|---|
| 2026-12-26 | Dokumen dibuat. |
| 2027-01-01 | Salinan bahasa Indonesia dibuat. |
