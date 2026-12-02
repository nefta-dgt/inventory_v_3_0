# Inventory v3.0

## Aturan project
1. Dilarang mengubah apa pun tanpa izin pemilik project.
2. Katakan yang sebenarnya. Jika ragu, katakan ragu; jangan melebih-lebihkan informasi.
3. Project inventory terpisah dengan project rental (untuk saat ini).
4. hak akses dan izin peran sama dengan aturan dalam project rental.
5. Secara garis besar, acuan sistem ini adalah `docs/dokumentasi/system-design.md` dan `docs/dokumentasi/system-architecture.md`. Jika dalam diskusi ada perubahan besar, tanya dulu dan konfirmasi bahwa akan ada perubahan, jika disetujui, maka ubah juga dokumentasinya.
6. Tahap pengembangan setiap fitur:
   1. Diskusi: tidak ada file yang diubah.
   2. Planning: update dokumen plan (`docs/plan`) hanya jika diperintahkan.
   3. Eksekusi: hanya jika diperintahkan, frontend dulu lalu backend. Eksekusi tidak dimulai sebelum plan tertulis.
   4. Push ke GitHub: jika diperintahkan, buat/update dokumentasi (`docs/dokumentasi`) dulu, baru push.
7. Rekomendasi mockup simpan di folder docs/mockup
8. Hasil diskusi ditulis ke dokumen planning (`docs/plan`) hanya jika diperintahkan. Jika diskusi sudah matang tetapi plan belum tertulis, ingatkan pemilik project. Dokumen planning:
   - `plan-sop-user.md`
   - `plan-frontend.md`
   - `plan-api-backend-logic.md`
9. Saat perintah push ke github, maka update dulu dokumentasi (docs/dokumentasi/)
  - `dokumentasi-dan-sop-user.md` -> berisi dokumentasi bagaimana user menggunakan fitur-fitur yang sudah jadi
  - `dokumentasi-api-backend-logic.md`
  - `erd.md` -> mencatat perubahan ERD inventory (tabel "Riwayat perubahan")
  
## Catatan teknis

- Repo ini terpisah dari proyek rental. Jangan menyentuh atau mencampur kode rental.
- Struktur: `api/` (Express 5, TypeScript) dan `web/` (React + Vite). Jalankan keduanya dengan `npm run dev`.
- Port: API 3100, web 5174. Rental memakai 5173 dan 3200.

## Dokumen yang wajib selalu diperbarui
`docs/plan/inventory-3-0-api-endpoint-rules.md` adalah peraturan endpoint API. Setiap kali menambah, mengubah, atau
menghapus endpoint, atau mengubah aturan (autentikasi, izin, format respons, kode status):
1. Perbarui bagian yang terkait di dokumen itu (termasuk tabel "Daftar endpoint saat ini").
2. Tambah satu baris di "Riwayat perubahan" dengan tanggal dan ringkasan.
3. Jika ada kunci izin baru, tambahkan di `api/src/permissions.ts`.
