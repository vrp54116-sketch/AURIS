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
        replacement: resolve(import.meta.dirname, '../../packages/ui/src/components/liquid-glass'),
      },
      {
        find: '@',
        replacement: resolve(import.meta.dirname, './src'),
      },
    ],
  },
  build: {
    sourcemap: true,
  },
  clearScreen: false,
});
