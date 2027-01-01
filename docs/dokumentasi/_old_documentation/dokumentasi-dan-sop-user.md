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

See [purchase-request/purchase-request.md](purchase-request/purchase-request.md).

## Purchase Order

See [purchasing/purchase-order.md](purchasing/purchase-order.md).
