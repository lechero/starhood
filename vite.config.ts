import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { fileRoutes } from 'filesystem-routing/vite';
import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
import solid from '@solidjs/vite-plugin';
import { keepPictures } from './scripts/keep-pictures.ts';
import { leaveOut } from './scripts/waiting-universes.ts';
import { settingOf, universes, type Universe } from './src/lib/encyclopedia/universes.ts';

// A universe with `waiting: true` in its row stays out of a production build.
const waiting = (Object.keys(universes) as Universe[]).filter((id) => settingOf(id).waiting);

// Vitest starts the longest file first, and goes by size until it has timed
// them. The battles played out are tiny files that take the longest of all, so
// in a fresh checkout they came last and everything waited for them.
class BattlesFirst extends BaseSequencer {
  async sort(files: TestSpecification[]) {
    const battle = (file: TestSpecification) => Number(file.moduleId.includes('/battle-simulation-'));
    return (await super.sort(files)).sort((a, b) => battle(b) - battle(a));
  }
}

export default defineConfig({
  // Turnkey streaming SSR: no index.html and no entry files. The plugin
  // generates the entries around src/App.tsx, wrapped in src/Document.tsx.
  // `vite build` emits client assets to dist/client and the request handler
  // to dist/server, plus the Node server (dist/server/node.js) `pnpm start` runs.
  plugins: [
    leaveOut(waiting),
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
    // A visitor who comes back does not download the pictures again.
    keepPictures(),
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
    // on time alone, and so did 20 s, now and then. A test that truly hangs
    // still fails, after a minute. What runs before a test has a limit of its own.
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // Leaves room for the type check and the lint beside it (`task check`),
    // and for whatever else the machine is doing.
    maxWorkers: '75%',
    sequence: { sequencer: BattlesFirst },
  },
  // The figure carver loads one species at a time, so its worker is split too.
  // Workers are built on their own, with their own plugins.
  worker: { format: 'es', plugins: () => [leaveOut(waiting)] },
  build: {
    target: 'esnext',
    assetsInlineLimit: 0,
  },
});
