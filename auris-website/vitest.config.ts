import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, './src'),
      '@/components/liquid-glass': resolve(import.meta.dirname, './src/components/liquid-glass'),
    },
  },
  test: {
    environment: 'jsdom',
    exclude: ['node_modules/**', 'dist/**', '**/._*', 'tests/e2e/**'],
  },
});
