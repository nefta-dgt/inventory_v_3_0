# Dokumentasi dan SOP user

Berisi cara memakai fitur yang sudah jadi. Diperbarui setiap kali ada push.

## Purchase Request: List PR (`/purchase-request`)

Catatan: halaman ini masih memakai data contoh dan belum tersambung ke API. Perubahan hilang saat halaman dimuat ulang.

### Header
- Di bawah judul tertulis jumlah permintaan berstatus Pending yang menunggu persetujuan.
- Tombol "+ Buat Request" ada di kanan atas (di handphone berupa tombol mengambang di kanan bawah).

### Mencari dan memfilter
1. Klik ikon kaca pembesar di sebelah tombol "+ Buat Request". Popover filter terbuka.
2. Isi satu atau beberapa kolom: Kata kunci (bebas: nomor, PIC, SKU, nama barang, keterangan), PR-id, PIC, SKU, Dari tanggal, Sampai.
3. Klik "Terapkan". "Reset" mengosongkan isi popover. Klik di luar popover atau tekan Esc untuk menutup tanpa menerapkan.
4. Filter yang aktif tampil sebagai tag di bawah chip status, dan ikon menampilkan angka jumlah filter aktif. Klik ✕ pada tag untuk menghapus satu filter.

### Filter status
Chip Semua, Pending, Approved, Declined, dan Cancelled (dengan titik warna dan jumlah) menyaring daftar menurut status. Chip status dan filter di popover berlaku bersamaan.
