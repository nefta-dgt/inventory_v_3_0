# Inventory v3.0

## Aturan project
1. Dilarang mengubah apa pun tanpa izin pemilik project.
2. Katakan yang sebenarnya. Jika ragu, katakan ragu; jangan melebih-lebihkan informasi.
3. Project inventory terpisah dengan project rental (untuk saat ini).
4. hak akses dan izin peran sama dengan aturan dalam project rental.
5. Project ini dibagi menjadi beberapa modul. Setiap modul terdiri dari satu atau beberapa fitur.
6. Tahap pengembangan setiap modul:
   1. Diskusi: pemilik project yang memulai; Claude membantu menjawab. Tidak ada file yang diubah.
      - Minimal memuat bagian 2, 3, dan 4 dari struktur dokumentasi modul (aturan 8), serta struktur ERD (tabel, kolom penting, dan relasi).
      - Setiap fitur di bagian 4 minimal memuat: gambaran besar, hak akses, dan batasan.
      - Jika belum lengkap, termasuk jika struktur ERD belum dibahas, Claude mengingatkan pemilik project untuk melengkapinya sebelum lanjut ke Design.
   2. Design: tulis hasil diskusi di `<module_name>_design.md`. Dokumen ini menjadi dasar saat build, dan minimal memuat:
      - Bagian 2, 3, dan 4
      - Struktur ERD modul, termasuk relasi ke modul lain
      - Flowchart user yang sederhana untuk setiap fitur
   3. Design disetujui, Claude menyusun bagian 1 dan 5-11 di `<module_name>_architecture.md`, lalu meminta persetujuan pemilik project.
   4. Architecture disetujui, buat rencana kerja di `<module_name>_plan.md`: apa yang harus dikerjakan, yang sudah, dan yang belum. Perbarui setiap ada progres.
   5. Plan disetujui, buat frontend saja sesuai design dan architecture.
   6. Frontend disetujui, eksekusi backend sesuai architecture.
   7. Sebelum push, Claude menggabungkan design dan architecture di `<module_name>_documentation.md`, menyesuaikannya dengan hasil akhir, melengkapi bagian 12-15, lalu meminta persetujuan pemilik project.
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
8. Struktur `<module_name>_documentation.md`:
   ```
   System Design Document
   ├── 1. Informasi dokumen: penulis, reviewer, status, versi, tanggal
   ├── 2. Ringkasan: masalah, solusi, dampak (maks. 1 paragraf)
   ├── 3. Latar belakang & tujuan
   │   ├── Tujuan
   │   ├── Di luar cakupan (non-goals)
   │   └── Asumsi & batasan
   ├── 4. Kebutuhan
   │   ├── Fungsional
   │   └── Non-fungsional: performa, ketersediaan, skala
   ├── 5. Arsitektur: diagram, komponen, teknologi
   ├── 6. Alur sistem: alur utama & alur gagal
   ├── 7. Desain data: ERD, skema, indeks, retensi
   ├── 8. Desain API: endpoint, request/response, kode error
   ├── 9. Integrasi eksternal: timeout, retry, fallback
   ├── 10. Keamanan: autentikasi, otorisasi, data sensitif
   ├── 11. Operasional: deployment, monitoring, alert, rollback
   ├── 12. Pengujian
   ├── 13. Keputusan & alternatif
   ├── 14. Risiko & pertanyaan terbuka
   └── 15. Lampiran: panduan user (SOP), glosarium, tautan terkait
   ```
   - Bagian 12 diisi dari hasil uji setelah backend selesai. Bagian 13 dan 14 dikumpulkan sejak diskusi.
   - Bagian yang tidak relevan tetap ditulis sebagai "Not applicable" beserta alasannya, tidak dihapus dan tidak dikarang.
   - Judul dan isi dokumen mengikuti aturan bahasa (aturan 10).
9. Jika ada perubahan besar dari design atau architecture, konfirmasi dulu. Jika disetujui, perbarui juga dokumennya.
10. Bahasa: semua teks di dalam project memakai bahasa Inggris (label, judul, menu, tombol, pesan error, notifikasi, endpoint, nama variabel, dan komentar kode baru). Bahasa Indonesia hanya untuk percakapan di Claude dan salinan dokumentasi `.id.md`.
    - Nilai yang tersimpan di database (mis. kondisi aset `Baik`, `Hilang`) dan nama kolom lama tidak diubah tanpa izin; terjemahkan tampilannya saja.
  
## Catatan teknis

- Repo ini terpisah dari proyek rental. Jangan menyentuh atau mencampur kode rental.
- Struktur: `api/` (Express 5, TypeScript) dan `web/` (React + Vite). Jalankan keduanya dengan `npm run dev`.
- Port: API 3100, web 5174. Rental memakai 5173 dan 3200.