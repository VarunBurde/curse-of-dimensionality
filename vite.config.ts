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
    // (stylesheets are read as empty otherwise: titleFont.test.ts needs this one)
    css: { include: /src\/style\.css/ },
    include: ['tests/**/*.test.ts'],
    // Whole climbs are simulated frame by frame; CI machines need more than the default 5 s
    testTimeout: 30_000,
  },
});
