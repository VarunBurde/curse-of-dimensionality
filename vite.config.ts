import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the same build works locally and at github.io/<repo>/
  base: './',
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
