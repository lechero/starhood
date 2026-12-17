import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';

import { sol } from '../../data/sol';
import * as schema from './schema';
import { upsertSystems } from './store';

export type Db = ReturnType<typeof drizzle<typeof schema>>;

/**
 * libSQL: a local SQLite file by default, or a hosted database (Turso) when
 * DATABASE_URL points at one. Nothing here depends on Vite, so the ingest CLI
 * imports this module directly.
 */
const url = process.env.DATABASE_URL ?? 'file:./data/starhood.db';

async function open(): Promise<Db> {
  if (url.startsWith('file:')) mkdirSync(dirname(url.slice('file:'.length)), { recursive: true });
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: './drizzle' });
  // The curated systems ship with the app; the hash check makes this a no-op once seeded.
  await upsertSystems(db, [sol]);
  return db;
}

// One connection per process, surviving dev-server module reloads.
const holder = globalThis as typeof globalThis & { __starhoodDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  return (holder.__starhoodDb ??= open().catch((error) => {
    holder.__starhoodDb = undefined;
    throw error;
  }));
}
