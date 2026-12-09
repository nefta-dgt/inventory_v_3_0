# Plan frontend

## Navigasi: sidebar grup + top bar global

Status: **frontend dieksekusi 2026-12-02** (typecheck lulus; belum dicek di browser, belum di-commit). Mockup acuan: `docs/mockup/mockup-sidebar-grup.html`.

Menggantikan rencana "top bar berisi menu" sebelumnya. Alasan: modul akan terus bertambah (Goods Allocation, Goods Usage, laporan, master data); top bar horizontal cepat penuh, sedangkan sidebar bisa tumbuh ke bawah dan di layar kecil cukup satu tombol ☰.

### Struktur
**Top bar (global, tanpa menu navigasi):** kiri: breadcrumb ("Grup / Sub menu"); kanan: notifikasi (`NotificationBell`) lalu judul web (logo + "Inventory v3.0" + nama perusahaan) paling kanan. Tombol ☰ hanya muncul di layar kecil (membuka laci).

**Di dalam sidebar:** tombol ciutkan/lebarkan menu (desktop) di bagian atas; identitas user (avatar, nama, role) dan tombol Keluar di bagian bawah. Saat sidebar diciutkan, user hanya tampil sebagai avatar; hover avatar memunculkan nama, role, dan Keluar.

**Sidebar (grup yang bisa dilipat):**

| Grup | Sub menu | Route | Izin (menu tampil) |
|---|---|---|---|
| Purchase Request | List PR | `/purchasing/purchase-request` | `purchase_request:view` |
| | Report PR | `/purchasing/purchase-request/report` | `purchase_request:view` |
| Purchase Order | Purchase Order List | `/purchasing/purchase-order` | `purchase_order:view` |
| | Vendor | `/purchasing/vendor` | `master_data:view` |
| Goods Received | Goods Received Notes | `/inventory/goods-received/notes` | `goods_received:view` |
| | Goods Received | `/inventory/goods-received` | `goods_received:view` |
| | GRC Report | `/inventory/goods-received/report` | `goods_received:view` |
| Inventory (tunggal) | - | `/inventory/stock` | `stock:view` |
| Maintenance (tunggal) | - | `/maintenance` | `expenses_maintenance:view` |

Label memakai ejaan persis dari pemilik project ("GRC Report"). Perbedaan "Goods Received Notes" dengan "Goods Received" belum dijelaskan; bahas sebelum mengisi halamannya.

### Perilaku
- Klik judul grup: buka/tutup. Grup yang berisi halaman aktif otomatis terbuka dan berwarna biru; item aktif diberi latar biru.
- Grup tanpa sub menu yang boleh dilihat (semua izin tidak ada) disembunyikan; grup dengan satu sub menu tetap tampil sebagai grup.
- Klik grup yang tertutup tidak berpindah halaman; pindah halaman hanya lewat sub menu.
- ☰ di desktop: sidebar dilipat jadi mode ikon (lebar 64px). Hover ikon grup menampilkan flyout sub menu. Keadaan lipat disimpan di `localStorage` (opsional, dengan try/catch).
- ☰ di layar kecil (< 768px): sidebar menjadi laci dari kiri dengan latar gelap; menutup saat item dipilih atau latar diklik.
- Breadcrumb "Grup / Sub menu" ada di top bar, di sebelah logo (disembunyikan di layar kecil); tidak ada kolom pencarian.
- Izin di frontend hanya untuk menampilkan/menyembunyikan menu; pengaman sebenarnya ada di API.
- Halaman baru (Report PR, Goods Received Notes, Goods Received, GRC Report) berisi "Coming soon" (`ComingSoonPage`); tampilan diarahkan pemilik project nanti.

### Tidak berubah
- Tidak ada endpoint API baru dan tidak ada kunci izin baru (memakai yang ada di `api/src/permissions.ts`), jadi `inventory-3-0-api-endpoint-rules.md` tidak diubah.
- Halaman isi PR, PO, dan Vendor tidak diubah.

### Langkah eksekusi (frontend)
1. Buang perubahan top bar yang belum di-commit (`Layout.tsx`, `menu.ts`, `App.tsx`), kecuali `ComingSoonPage.tsx` yang dipakai ulang. Hati-hati: perubahan ini belum pernah di-commit, jadi dibuang dengan menimpa file, bukan revert commit.
2. `web/src/menu.ts`: satu struktur `menu` bergrup sesuai tabel di atas; hapus `purchaseOrderTabs` dan `PurchaseOrderLayout` jika tab PO tidak dipakai lagi (konfirmasi ke pemilik project dulu, karena file itu dibuat `XiaoPi`).
3. `web/src/Layout.tsx`: top bar global; sidebar grup bisa dilipat; mode ikon; laci di layar kecil; breadcrumb.
4. `web/src/App.tsx`: route baru dengan `ComingSoonPage`; `/purchase-request` tetap berdiri sendiri.
5. Cek di browser (grup aktif, izin, mode ikon, layar kecil) dan typecheck `npx tsc -b --noEmit`.

### Belum diputuskan
- Nasib `PurchaseOrderLayout` (tab PO/Vendor di dalam halaman): untuk sementara **dipertahankan** (tidak dihapus karena dibuat `XiaoPi`), sehingga PO/Vendor punya navigasi ganda (sidebar + tab). Putuskan setelah dikonfirmasi.
- Isi dan desain empat halaman "Coming soon".
- Badge jumlah tugas di menu, serta grup Master Data/Vendor terpisah (tidak ada di mockup).
- Apakah ada perubahan pada `system-design.md` / `system-architecture.md` (navigasi); periksa sebelum push.

## Header halaman Purchase Request (List PR)

Mockup: `docs/mockup/mockup-pr-header.html` (usulan B). Masalah: baris judul tampak kosong dan kartu pencarian terpisah memakan tinggi layar.

### Struktur
- Satu baris toolbar: kiri judul "Purchase Request" dengan subjudul "N permintaan menunggu persetujuan" (N = jumlah PR berstatus Pending), lalu ikon kaca pembesar, lalu tombol "+ Buat Request" di kanan.
- Pencarian berupa ikon saja (`docs/mockup/mockup-pr-search-popover.html`). Klik ikon membuka popover kecil berisi: Kata kunci bebas (nomor, PIC, SKU, nama barang), PR-id, PIC, SKU, dan rentang tanggal; tombol Reset dan Terapkan. Tutup dengan klik di luar atau Esc.
- Filter yang diterapkan tampil sebagai tag di bawah chip status (tiap tag bisa dihapus) dan ikon menampilkan badge jumlah filter aktif.
- Filter berjalan di sisi tampilan atas data PR yang sudah dimuat; tidak ada endpoint baru.
- Di bawahnya chip filter status (Semua, Pending, Approved, Declined, Cancelled) dengan jumlah dan titik warna status (kuning, hijau, merah, abu-abu).
- Kartu pencarian terpisah dihapus; daftar PR naik sekitar 90px.
- Layar kecil: tombol "+ Buat Request" tetap tombol mengambang yang sudah ada; ikon pencarian tetap di baris judul.

### Tidak berubah
- Isi daftar dan detail PR, serta tombol Batalkan/Ubah/Approve.
- Tidak ada endpoint atau kunci izin baru.

### Langkah eksekusi (frontend)
1. Ubah `web/src/pages/purchase-request/RequestList.tsx` sesuai struktur di atas.
2. Cek di browser (lebar desktop dan layar kecil) dan typecheck `npx tsc -b --noEmit`.
