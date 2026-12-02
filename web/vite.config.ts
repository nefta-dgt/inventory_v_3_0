import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 5173 dipakai rental. strictPort: gagal jelas, tidak pindah diam-diam.
    port: 5174,
    strictPort: true,
    // 0.0.0.0 supaya bisa diakses dari HP di jaringan lokal yang sama (mis. http://<ip-pc>:5174)
    host: '0.0.0.0',
    // Panggilan /api diteruskan ke API inventory saat pengembangan
    proxy: { '/api': 'http://localhost:3100' },
  },
})
