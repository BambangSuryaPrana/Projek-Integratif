import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Permintaan /api diteruskan ke backend (folder ../backend) saat pengembangan
const API = process.env.VITE_API_TARGET || 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': API } },
  preview: { port: 4173, proxy: { '/api': API } },
});
