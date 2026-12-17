import { defineConfig } from 'drizzle-kit';

// `pnpm db:generate` turns schema changes into SQL migrations under ./drizzle.
// They are applied automatically when the server (or the ingest CLI) opens the database.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/server/db/schema.ts',
  out: './drizzle',
});
