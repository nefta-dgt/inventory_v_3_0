# Inventory v3.0

## Aturan project
1. Dilarang mengubah apa pun tanpa izin pemilik project.
2. Katakan yang sebenarnya. Jika ragu, katakan ragu; jangan melebih-lebihkan informasi.
3. Project inventory terpisah dengan project rental (untuk saat ini).
4. hak akses dan izin peran sama dengan aturan dalam project rental.
5. Project ini dibagi menjadi beberapa modul. Setiap modul terdiri dari satu atau beberapa fitur.
6. Tahap pengembangan setiap modul:
   1. Diskusi: pemilik project yang memulai; Claude hanya menjawab. Tidak ada file yang diubah.
      - Diskusi modul minimal memuat: latar belakang, rumusan masalah, tujuan, batasan masalah, fitur, dan struktur ERD (tabel, kolom penting, dan relasi).
      - Diskusi setiap fitur minimal memuat: tujuan atau gambaran besar, hak akses, dan batasan masalah.
      - Jika belum lengkap, termasuk jika struktur ERD belum dibahas, Claude mengingatkan pemilik project untuk melengkapinya sebelum lanjut ke Design.
   2. Design: tulis hasil diskusi di `<module_name>_design.md`. Dokumen ini menjadi dasar saat build, dan minimal memuat:
      - Gambaran umum modul: latar belakang, rumusan masalah, dan tujuan
      - Batasan masalah
      - Struktur ERD modul: tabel, kolom penting, dan relasi, termasuk relasi ke modul lain
      - Fitur di dalam modul. Setiap fitur minimal memuat:
         - Gambaran besar fitur
         - Flowchart user
         - Hak akses
         - Batasan masalah
   3. Design disetujui, buat rencana backend berdasarkan design di `<module_name>_architecture.md`.
   4. Architecture disetujui, buat rencana kerja di `<module_name>_plan.md`: apa yang harus dikerjakan, yang sudah, dan yang belum. Perbarui setiap ada progres.
   5. Plan disetujui, buat frontend saja sesuai design dan architecture.
   6. Frontend disetujui, eksekusi backend sesuai architecture.
   7. Tulis dokumentasi akhir di `<module_name>_documentation.md`.
   8. Push ke GitHub, hanya atas perintah pemilik project.
7. Folder `docs/dokumentasi/` berisi ERD keseluruhan dan satu folder per modul. Setiap folder modul berisi 4 file:
   ```
   docs/dokumentasi/
     erd.md
     <module_name>/
       <module_name>_design.md
       <module_name>_architecture.md
       <module_name>_plan.md
       <module_name>_documentation.md
   ```
   - `erd.md` memuat semua tabel dan relasi lintas modul. Jika struktur ERD sebuah modul disetujui atau berubah, perbarui juga `erd.md`.
   - Dokumen lama ada di `docs/dokumentasi/_old_documentation/`, hanya sebagai arsip.
8. Jika ada perubahan besar dari design atau architecture, konfirmasi dulu. Jika disetujui, perbarui juga dokumennya.
9. Bahasa: semua teks di dalam project memakai bahasa Inggris (label, judul, menu, tombol, pesan error, notifikasi, endpoint, nama variabel, dan komentar kode baru). Bahasa Indonesia hanya untuk percakapan di Claude dan salinan dokumentasi `.id.md`.
   - Nilai yang tersimpan di database (mis. kondisi aset `Baik`, `Hilang`) dan nama kolom lama tidak diubah tanpa izin; terjemahkan tampilannya saja.
  
## Catatan teknis

- Repo ini terpisah dari proyek rental. Jangan menyentuh atau mencampur kode rental.
- Struktur: `api/` (Express 5, TypeScript) dan `web/` (React + Vite). Jalankan keduanya dengan `npm run dev`.
- Port: API 3100, web 5174. Rental memakai 5173 dan 3200.