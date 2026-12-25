import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { whyState } from '../dist/index.js';

export default defineConfig(({ mode }) => ({
  cacheDir: mode === 'test' ? '../node_modules/.vite-test' : '../node_modules/.vite',
  base: './',
  // The published playground deliberately instruments its own fixtures.
  // The library's build and preview exclusions stay in force everywhere else.
  plugins: [
    mode === 'playground' ? { ...whyState(), apply: 'build' as const } : whyState(),
    react(),
  ],
  server: { fs: { allow: [fileURLToPath(new URL('../', import.meta.url))] } },
}));
