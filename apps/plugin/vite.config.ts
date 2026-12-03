import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  if (mode === 'main') {
    return {
      build: {
        target: 'es2020',
        outDir: 'dist',
        emptyOutDir: false,
        lib: {
          entry: resolve(import.meta.dirname, 'src/main/index.ts'),
          name: 'DesignDecisionLogPlugin',
          formats: ['iife'],
          fileName: () => 'code.js',
        },
      },
    };
  }

  return {
    plugins: [react(), viteSingleFile()],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        input: resolve(import.meta.dirname, 'ui.html'),
      },
    },
  };
});
