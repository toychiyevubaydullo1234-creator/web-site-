import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Portlarni o'zgartirish: CLIENT_PORT=3200 API_PORT=4500 npm run dev
const CLIENT_PORT = Number(process.env.CLIENT_PORT) || 3100;
const API_PORT = Number(process.env.API_PORT) || 4500;

export default defineConfig({
  plugins: [react()],
  server: {
    port: CLIENT_PORT,
    strictPort: false,
    proxy: { '/api': `http://localhost:${API_PORT}` },
  },
});
