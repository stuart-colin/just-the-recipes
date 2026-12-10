/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { importRecipeDevPlugin } from './vite.importRecipe';

export default defineConfig({
  plugins: [react(), importRecipeDevPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('@firebase') || id.includes('/firebase/')) return 'firebase';
          if (
            id.includes('/react-dom/') ||
            id.includes('/react-router') ||
            id.includes('/react/') ||
            id.includes('\\react-dom\\') ||
            id.includes('\\react-router') ||
            id.includes('\\react\\')
          ) {
            return 'react-vendor';
          }
          if (id.includes('/zod/') || id.includes('\\zod\\')) return 'zod';
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
