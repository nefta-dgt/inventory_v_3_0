# Dokumentasi dan SOP user

Berisi cara memakai fitur yang sudah jadi. Diperbarui setiap kali ada push.

## Pilih bagian (`/menu`) dan Ganti bagian

Hanya untuk user dengan izin `inventory:switch_menu` (Superadmin otomatis punya).

1. Setelah login, halaman pilih bagian terbuka dengan kartu Purchasing dan Inventory.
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

## Purchase Request: List PR (`/purchasing/purchase-request`)

Data tersimpan di database. Untuk saat ini semua request berstatus **Received**; belum ada Approve, Tolak, atau Batalkan.

### Peran
- Requester hanya melihat request buatannya sendiri.
- Pemegang izin `purchase_request:approve` melihat semua request.

### Membuat request
1. Klik "+ Buat Request".
2. Isi **Tanggal** (wajib). Purchase Purpose dan Catatan boleh kosong.
3. Isi daftar barang: Nama Barang, Satuan, Qty, **Request By**, dan **Department** (Inventory, Machining, Maintenance, Other) wajib per barang; SKU dan Keterangan boleh kosong. Memilih SKU mengisi nama dan satuan otomatis.
4. Klik "Simpan Request". Nomor PR (`PR-000001`) dibuat otomatis.

### Mengubah request
Hanya pembuat request yang melihat tombol "Ubah". Barang yang dihapus disembunyikan, tidak dihapus dari database. Belum ada pembatalan request; salah input diperbaiki lewat Ubah.

### Mencari
Klik ikon kaca pembesar, isi filter (kata kunci, PR-id, Request By, SKU, Pembuat, tanggal), lalu "Terapkan".
