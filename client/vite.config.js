import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Portlarni o'zgartirish: CLIENT_PORT=3200 API_PORT=4500 npm run dev
const CLIENT_PORT = Number(process.env.CLIENT_PORT) || 3100;
const API_PORT = Number(process.env.API_PORT) || 4500;

export default defineConfig({
  // Windows'da terminal papkani «c:» deb ochsa, Vite bitta faylni «c:» va «C:» deb ikki marta yig'adi va sahifa ochilmay qoladi.
  // Shuning uchun papkaning haqiqiy yo'li olinadi
  root: realpathSync.native(fileURLToPath(new URL('.', import.meta.url))),
  plugins: [react()],
  server: {
    port: CLIENT_PORT,
    strictPort: false,
    proxy: { '/api': `http://localhost:${API_PORT}` },
  },
});
