# Dokumentasi dan SOP user

Berisi cara memakai fitur yang sudah jadi. Diperbarui setiap kali ada push.

## Purchase Request: List PR (`/purchasing/purchase-request`)

Catatan: halaman ini masih memakai data contoh dan belum tersambung ke API. Perubahan hilang saat halaman dimuat ulang.

### Peran
- Requester hanya melihat request buatannya sendiri.
- Admin requester (pemegang izin `purchase_request:approve`) melihat semua request.
- Penyaringan ini baru di tampilan; pengaman di API menyusul saat backend dibuat.

### Header
- Requester: di bawah judul tertulis jumlah request miliknya yang masih Pending.
- Admin requester: di bawah judul tertulis jumlah permintaan Pending yang menunggu persetujuan.
- Tombol "+ Buat Request" ada di kanan atas (di handphone berupa tombol mengambang di kanan bawah).

### Mencari dan memfilter
1. Klik ikon kaca pembesar di sebelah tombol "+ Buat Request". Popover filter terbuka.
2. Isi satu atau beberapa kolom: Kata kunci (bebas: nomor, PIC, gudang, tujuan pengadaan, SKU, nama barang, keterangan, object), PR-id, PIC, SKU, Pembuat (khusus admin requester), Dari tanggal, Sampai.
3. Klik "Terapkan". "Reset" mengosongkan isi popover. Klik di luar popover atau tekan Esc untuk menutup tanpa menerapkan.
4. Filter yang aktif tampil sebagai tag di bawah chip status, dan ikon menampilkan angka jumlah filter aktif. Klik ✕ pada tag untuk menghapus satu filter.

### Filter status
Chip Semua, Pending, Approved, Declined, dan Cancelled (dengan titik warna dan jumlah) menyaring daftar menurut status. Chip status dan filter di popover berlaku bersamaan.

### Membuat dan mengubah request
- Isian header: Tanggal, PIC, Gudang Tujuan, Tujuan Pengadaan (opsional), dan Catatan.
- Setiap baris barang: SKU, Nama Barang *, Satuan *, Qty *, Object (pilih satu atau lebih), dan Keterangan (opsional).
- Hanya pembuat request yang bisa mengubah, dan hanya selama status Pending.

### Detail request
- Menampilkan pembuat, Tujuan Pengadaan, PIC, Tanggal Request, Gudang Tujuan, Catatan, dan tabel barang (termasuk kolom Object).
- Kotak status menulis "Menunggu keputusan admin requester." selama Pending. Setelah diputuskan, kotak itu menampilkan hasil, siapa yang memutuskan, tanggal, dan alasan bila ada.
- Tombol menurut peran:
  - Pembuat, saat Pending: Batalkan dan Ubah.
  - Admin requester, saat Pending: Tolak dan Approve.
  - Admin requester, saat Approved: Batalkan.
- Tolak dan Batalkan meminta alasan. Data tidak dihapus; statusnya menjadi Declined atau Cancelled.
