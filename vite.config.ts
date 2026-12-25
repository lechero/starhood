import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { fileRoutes } from 'filesystem-routing/vite';
import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
  // Turnkey streaming SSR: no index.html and no entry files. The plugin
  // generates the entries around src/App.tsx, wrapped in src/Document.tsx.
  // `vite build` emits client assets to dist/client and the request handler
  // to dist/server, plus the Node server (dist/server/node.js) `pnpm start` runs.
  plugins: [
    solid({
      start: {
        middleware: './src/middleware.ts',
        nodeServer: true,
      },
      ssr: true,
      // Dev-only: reactivity diagnostics at /__solid/diagnostics (see AGENTS.md).
      diagnostics: true,
      serverFunctions: { serverSetup: './src/server-config.ts' },
      // Also compile the `?pick=` route modules the fileRoutes plugin emits.
      extensions: ['.jsx', '.tsx'],
    }),
    // `httpMethods` scans route modules for GET/POST exports (API routes).
    fileRoutes({ httpMethods: true, types: true }),
    tailwindcss(),
  ],
  resolve: {
    alias: { '~': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 3000,
  },
  test: {
    globals: false,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Many flight tests run the real course solver: 1 to 2 s each on an idle
    // machine, four to five times that when the suite shares it with other
    // work (a second test run, a deploy). The 5 s default failed those runs
    // on time alone; a test that truly hangs still fails, after 20 s.
    testTimeout: 20_000,
  },
  // The figure carver loads one species at a time, so its worker is split too.
  worker: { format: 'es' },
  build: {
    target: 'esnext',
    assetsInlineLimit: 0,
  },
});
