import { defineConfig } from 'vite';

// base relativa: il gioco funziona sia su GitHub Pages (sottocartella /videogioco/)
// sia aprendo la cartella dist da qualunque server.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
  },
});
