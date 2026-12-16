import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      {
        find: '@/components/liquid-glass',
        replacement: resolve(import.meta.dirname, './src/components/liquid-glass'),
      },
      {
        find: '@',
        replacement: resolve(import.meta.dirname, './src'),
      },
    ],
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three-vendor';
          if (id.includes('node_modules/gsap/')) return 'gsap-vendor';
          if (id.includes('node_modules/@ui-sdk/') || id.includes('src/components/liquid-glass/')) {
            return 'liquid-glass-ui';
          }
          return undefined;
        },
      },
    },
  },
  clearScreen: false,
});
