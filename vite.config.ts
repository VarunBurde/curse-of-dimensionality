import { defineConfig, type Plugin } from 'vite';

/** The page names what Unfold is made of, so that all of it is fetched at once: otherwise each file is only found inside the one before. */
const unfoldAtOnce = (): Plugin => ({
  name: 'unfold-at-once',
  transformIndexHtml: {
    order: 'post',
    handler(_, { bundle }) {
      if (!bundle) return;
      const files = new Set<string>(),
        add = (file: string): void => {
          const chunk = bundle[file];
          if (files.has(file) || chunk?.type !== 'chunk' || chunk.isEntry) return;
          files.add(file);
          chunk.imports.forEach(add);
        };
      for (const c of Object.values(bundle)) if (c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/unfold/Unfold.ts')) add(c.fileName);
      if (!files.size) throw new Error('Unfold has no file of its own: has src/entry.ts changed?');
      return [...files].map((file) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${file}` }, injectTo: 'head' as const }));
    },
  },
});

export default defineConfig({
  // Relative paths, so the same build works locally and at github.io/<repo>/
  base: './',
  plugins: [unfoldAtOnce()],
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
