import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // GitHub Pages alt dizinde (kullanici.github.io/repo-adi/) yayınlandığı için göreli yol
  base: './',
});
