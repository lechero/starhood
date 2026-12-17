/**
 * Pull every source into the database: `pnpm ingest`, or `pnpm ingest <source id>`.
 * The server does this on its own when a source goes stale; this is for the
 * first fill, for cron, and for seeing what an ingest did.
 */
import { getDb } from '../src/server/db/client';
import { SOURCES, syncSource } from '../src/server/ingest/sync';

const only = process.argv[2];
const sources = only ? SOURCES.filter((s) => s.id === only) : SOURCES;
if (sources.length === 0) {
  console.error(`Unknown source "${only}". Known: ${SOURCES.map((s) => s.id).join(', ')}`);
  process.exit(1);
}

const db = await getDb();
let failed = false;
for (const source of sources) {
  const started = Date.now();
  process.stdout.write(`${source.name} … `);
  const result = await syncSource(db, source);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (result.status === 'ok') {
    console.log(`${result.rows} rows, ${result.systems} systems, ${result.changed} written (${seconds}s)`);
  } else {
    failed = true;
    console.log(`failed after ${seconds}s: ${result.error}`);
  }
}
process.exit(failed ? 1 : 0);
