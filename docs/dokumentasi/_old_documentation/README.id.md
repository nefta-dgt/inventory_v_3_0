# Dokumentasi Inventory v3.0

> Diarsipkan pada 2027-01-01. Dokumen baru mengikuti aturan 6 dan 7 di `CLAUDE.md`, bukan pola di dokumen ini.

> Salinan bahasa Indonesia dari [README.md](README.md). Jika isinya berbeda, versi bahasa Inggris yang berlaku.

Satu folder per modul, satu file per fitur. Setiap file fitur memuat use case, panduan user, frontend, endpoint, dan database.
Salinan bahasa Indonesia ada di samping file aslinya, dengan akhiran `.id.md`.

## Fitur

| Modul | Fitur | Panduan user |
|---|---|---|
| Purchase Request | [Purchase Request](purchase-request/purchase-request.id.md) | [Buka](purchase-request/purchase-request.id.md#3-panduan-user) |
| Purchasing | [Purchase Order](purchasing/purchase-order.id.md) | [Buka](purchasing/purchase-order.id.md#3-panduan-user) |

Belum punya file sendiri: menu dan akses, notifikasi, Vendor, SKU, SKU Assets, Initial Stock, dan Stock Opname aset.
Panduan memilih bagian masih ada di [dokumentasi-dan-sop-user.md](dokumentasi-dan-sop-user.md).

## Lintas modul

| Dokumen | Isi |
|---|---|
| [system-architecture.md](system-architecture.md) | Stack, struktur kode, aturan antar modul, izin |
| [erd.md](../erd.md) | Semua tabel dan relasi |
| [Aturan endpoint API](../../plan/inventory-3-0-api-endpoint-rules.md) | Aturan yang berlaku untuk semua endpoint |

## Menambah fitur

1. Buat `<modul>/<fitur>.md`. Pakai nama folder modul dari `api/src/modules/`.
2. Pakai bab yang sama dengan file yang sudah ada: Overview, Use cases, User guide, Frontend, Endpoints, Database,
   Known limitations, Not built yet, dan Change history.
3. Simpan detail kolom di `erd.md`, lalu tautkan ke sana.
4. Tambahkan fitur ke tabel di atas.
5. Buat atau perbarui salinan bahasa Indonesianya, `<fitur>.id.md`, bersamaan dengan file aslinya.
