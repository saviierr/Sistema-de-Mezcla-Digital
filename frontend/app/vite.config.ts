import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Rutas relativas para publicar en GitLab Pages bajo cualquier subruta.
  base: './',
  plugins: [react()],
  server: { port: 5173, open: false },
  worker: { format: 'es' },
});
