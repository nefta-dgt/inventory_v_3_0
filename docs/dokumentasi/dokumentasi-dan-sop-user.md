# Dokumentasi dan SOP user

Berisi cara memakai fitur yang sudah jadi. Diperbarui setiap kali ada push.

## Pilih bagian (`/menu`) dan Ganti bagian

Hanya untuk user dengan izin `inventory:switch_menu` (Superadmin otomatis punya).

1. Setelah login, halaman pilih bagian terbuka dengan kartu Purchase Request, Purchasing, Inventory, dan Assets.
   Kartu hanya muncul untuk bagian yang punya menu yang boleh Anda buka.
2. Klik kartu untuk masuk. Sidebar hanya berisi menu bagian itu.
3. Untuk pindah, klik tombol Ganti bagian di header, lalu pilih bagian lain atau
   "Kembali ke halaman pilih bagian".
4. Memuat ulang halaman tidak mengembalikan Anda ke halaman pilih bagian. Setelah logout dan login
   lagi, halaman pilih bagian muncul lagi.

User tanpa izin ini langsung masuk ke menu pertama yang boleh dibuka dan tidak melihat tombol Ganti bagian.

### Tampilan per bagian
- Purchasing: sidebar terang di kiri, seperti sebelumnya.
- Inventory: tampilan gelap dengan rail ikon di kiri (Terima, Stok, Maint.). Klik Terima untuk membuka
  pilihan Goods Received Notes, Goods Received, dan GRC Report. Arahkan kursor ke lingkaran inisial di
  bawah rail untuk melihat akun dan tombol Keluar.

## Purchase Request

| Who | Can do |
|---|---|
| Every active user | Create requests; view and edit their own |
| Admin Warehouse (the request admin) | Also view all requests, and forward or reject items |
| Superadmin | Everything |

Status is kept per item, because one request can cover several departments.

| Status | Meaning |
|---|---|
| Submitted | Waiting for the request admin |
| Forwarded | Sent to Purchasing |
| Rejected | Not approved; the reason is shown on the item |

Ordered, Received, and Handed Over are already shown as steps, but nothing sets them yet.

### My Requests (`/purchase-request`)
Shows only the requests you created. **Active** still has unfinished items; **Completed** means every item is finished.

**Create a request**
1. Click **+ New Request**.
2. Fill in the date (required), Purchase Purpose, and Remarks.
3. Add the items. Item name, unit, qty, Request By, and Department are required. SKU and remarks are optional; choosing a SKU fills in the name and unit.
4. Save. The PR number (`PR-000001`) is generated automatically.

**Edit a request**: open it and click **Edit**. This is only possible while every item is still Submitted.
There is no cancel button yet; ask the request admin to reject the item.

### Purchase Request List (`/purchase-request-list`)
For the request admin (permission `purchase_request:approve`). Shows requests from everyone.

1. Open a request in the **To Review** tab.
2. For each item, click **Forward to Purchasing**, or **Reject** and enter a reason.
3. The decision is saved immediately and cannot be undone in the app.

If a message says the item has already been processed, someone else decided it first. Reload the page.
Purchasing does not have a page for forwarded items yet; use the **With Purchasing** tab to see them.

### Search
Click the magnifying glass, fill in the filters, then apply.

## Purchase Order

See [purchasing/purchase-order.md](purchasing/purchase-order.md).
