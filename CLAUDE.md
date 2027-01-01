# Inventory v3.0

## Aturan project
1. Dilarang mengubah apa pun tanpa izin pemilik project.
2. Katakan yang sebenarnya. Jika ragu, katakan ragu; jangan melebih-lebihkan informasi.
3. Project inventory terpisah dengan project rental (untuk saat ini).
4. hak akses dan izin peran sama dengan aturan dalam project rental.
5. Secara garis besar, acuan sistem ini adalah `docs/dokumentasi/system-design.md` dan `docs/dokumentasi/system-architecture.md`. Jika dalam diskusi ada perubahan besar, tanya dulu dan konfirmasi bahwa akan ada perubahan, jika disetujui, maka ubah juga dokumentasinya.
6. Tahap pengembangan setiap fitur:
   1. Diskusi: tidak ada file yang diubah.
   2. Rekomendasi mockup
   3. Mockup sudah dipilih, build frontend.
   4. Frontend sudah selesai, planing backend.
   5. planing sudah oke,baru eksekusi plan backend
   6. Update dokumentasi feature (usecase, sop user, erd, design frontend, backend, endpoint)
   7. Push ke GitHub
7. Rekomendasi mockup simpan di folder docs/mockup
8. Saat perintah push ke github, maka update dulu dokumentasi (docs/dokumentasi/)
9. Bahasa: semua teks di dalam project memakai bahasa Inggris (label, judul, menu, tombol, pesan error, notifikasi, endpoint, nama variabel, dan komentar kode baru). Bahasa Indonesia hanya untuk percakapan di Claude.
   - Nilai yang tersimpan di database (mis. kondisi aset `Baik`, `Hilang`) dan nama kolom lama tidak diubah tanpa izin; terjemahkan tampilannya saja.
  
## Catatan teknis

- Repo ini terpisah dari proyek rental. Jangan menyentuh atau mencampur kode rental.
- Struktur: `api/` (Express 5, TypeScript) dan `web/` (React + Vite). Jalankan keduanya dengan `npm run dev`.
- Port: API 3100, web 5174. Rental memakai 5173 dan 3200.