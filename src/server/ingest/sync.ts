import { and, desc, eq } from 'drizzle-orm';

import { shadowed } from '../../lib/astro/stars';
import type { StarSystem } from '../../lib/astro/types';
import type { Db } from '../db/client';
import { syncRuns } from '../db/schema';
import { deleteSystems, listSkyPoints, planetCountOf, pruneSource, setAliases, upsertSystems } from '../db/store';
import { cns5 } from './cns5';
import { nasaExoplanetArchive } from './nasa-exoplanet-archive';
import type { SourceAdapter } from './source';

/** Every upstream catalogue the app may contact. Adding a source means adding it here. */
export const SOURCES: SourceAdapter[] = [nasaExoplanetArchive, cns5];

const FETCH_TIMEOUT_MS = 120_000;
/** A run still marked `running` after this long is assumed to have died with its process. */
const RUN_TIMEOUT_MS = 10 * 60_000;

const running = new Map<string, Promise<SyncResult>>();

export interface SyncResult {
  source: string;
  status: 'ok' | 'error';
  rows: number;
  systems: number;
  changed: number;
  error?: string;
}

/** A fetcher that can only reach the adapter's declared host, over HTTPS. */
function fetcherFor(adapter: SourceAdapter) {
  return async (url: string): Promise<unknown> => {
    const target = new URL(url);
    if (target.protocol !== 'https:' || target.host !== adapter.host) {
      throw new Error(`${adapter.id} may only fetch from https://${adapter.host}`);
    }
    const response = await fetch(target, {
      headers: { accept: 'application/json', 'user-agent': 'starhood-ingest/0.1' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      redirect: 'error',
    });
    if (!response.ok) throw new Error(`${adapter.host} answered ${response.status}`);
    return response.json();
  };
}

const located = (s: StarSystem): s is StarSystem & { raDeg: number; decDeg: number; distancePc: number } =>
  s.raDeg != null && s.decDeg != null && s.distancePc != null && s.distancePc > 0;

/**
 * Store one source's systems without cataloguing any star twice. A star
 * catalogue and an exoplanet catalogue both list a planet-hosting star, under
 * different names; the entry with planets is the one to keep. So planetless
 * systems that coincide with a stored system that has planets are not
 * written, and stored planetless systems that coincide with an incoming
 * system that has planets are removed.
 */
async function storeReconciled(db: Db, adapter: SourceAdapter, systems: StarSystem[]): Promise<number> {
  const stored = (await listSkyPoints(db)).filter((p) => p.source !== adapter.id);
  const nameOf = new Map<string, string>();
  for (const s of stored) nameOf.set(s.id, s.name);
  for (const s of systems) nameOf.set(s.id, s.name);

  const bare = systems.filter((s) => planetCountOf(s) === 0).filter(located);
  const skip = shadowed(
    bare,
    stored.filter((p) => p.planetCount > 0),
  );
  const kept = systems.filter((s) => !skip.has(s.id));
  const written = await upsertSystems(db, kept);
  await pruneSource(db, adapter.id, new Set(kept.map((s) => s.id)));

  const hosts = systems.filter((s) => planetCountOf(s) > 0).filter(located);
  const stale = shadowed(
    stored.filter((p) => p.planetCount === 0),
    hosts,
  );
  await deleteSystems(db, [...stale.keys()]);

  // The entry that goes may carry the name people know the star by; the one that stays keeps it as an alias.
  const aliases = new Map<string, string>();
  for (const [dropped, kept] of [...skip, ...stale]) {
    const name = nameOf.get(dropped);
    if (name && isCommonName(name) && name.toLowerCase() !== nameOf.get(kept)?.toLowerCase()) aliases.set(kept, name);
  }
  await setAliases(db, aliases);
  return written;
}

/** A proper name rather than a catalogue number. */
const isCommonName = (name: string) => !/^(GJ|HD|HIP|HR|LHS|LP|TOI|TIC|KOI|Gaia|2MASS|WISE)\b/i.test(name);

/** Pull one source and store what changed. Concurrent calls for the same source share one run. */
export function syncSource(db: Db, adapter: SourceAdapter): Promise<SyncResult> {
  const active = running.get(adapter.id);
  if (active) return active;

  const run = (async (): Promise<SyncResult> => {
    const [row] = await db
      .insert(syncRuns)
      .values({ source: adapter.id, startedAt: new Date(), status: 'running' })
      .returning({ id: syncRuns.id });
    try {
      const { rows, systems } = await adapter.load(fetcherFor(adapter));
      const changed = await storeReconciled(db, adapter, systems);
      await db
        .update(syncRuns)
        .set({
          status: 'ok',
          finishedAt: new Date(),
          rowsFetched: rows,
          systemsSeen: systems.length,
          systemsChanged: changed,
        })
        .where(eq(syncRuns.id, row.id));
      return { source: adapter.id, status: 'ok', rows, systems: systems.length, changed };
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : String(cause);
      await db.update(syncRuns).set({ status: 'error', finishedAt: new Date(), error }).where(eq(syncRuns.id, row.id));
      return { source: adapter.id, status: 'error', rows: 0, systems: 0, changed: 0, error };
    }
  })().finally(() => running.delete(adapter.id));

  running.set(adapter.id, run);
  return run;
}

export interface SourceStatus {
  id: string;
  name: string;
  homepage: string;
  state: 'never' | 'syncing' | 'fresh' | 'stale' | 'error';
  lastSyncedAt: number | null;
  error: string | null;
}

export async function sourceStatus(db: Db, adapter: SourceAdapter): Promise<SourceStatus> {
  const [last] = await db
    .select()
    .from(syncRuns)
    .where(eq(syncRuns.source, adapter.id))
    .orderBy(desc(syncRuns.startedAt))
    .limit(1);
  const [lastOk] = await db
    .select({ finishedAt: syncRuns.finishedAt })
    .from(syncRuns)
    .where(and(eq(syncRuns.source, adapter.id), eq(syncRuns.status, 'ok')))
    .orderBy(desc(syncRuns.startedAt))
    .limit(1);

  const lastSyncedAt = lastOk?.finishedAt?.getTime() ?? null;
  const base = { id: adapter.id, name: adapter.name, homepage: adapter.homepage, lastSyncedAt };
  const inFlight =
    running.has(adapter.id) ||
    waiting.has(adapter.id) ||
    (last?.status === 'running' && Date.now() - last.startedAt.getTime() < RUN_TIMEOUT_MS);
  if (inFlight) return { ...base, state: 'syncing', error: null };
  if (last?.status === 'error' && !lastSyncedAt) return { ...base, state: 'error', error: last.error };
  if (!lastSyncedAt) return { ...base, state: 'never', error: null };
  const fresh = Date.now() - lastSyncedAt < adapter.refreshHours * 3_600_000;
  return { ...base, state: fresh ? 'fresh' : 'stale', error: last?.status === 'error' ? last.error : null };
}

/** Earliest time a failed source is tried again, so a dead upstream is not hammered on every page view. */
const RETRY_AFTER_MS = 15 * 60_000;
const lastAttempt = new Map<string, number>();

/**
 * Stale-while-revalidate: called on catalog reads, returns at once, and starts
 * a background sync for any source that has never synced or has gone stale.
 * Set STARHOOD_AUTO_SYNC=0 to turn it off and rely on `pnpm ingest`.
 */
export async function refreshStaleSources(db: Db): Promise<void> {
  if (process.env.STARHOOD_AUTO_SYNC === '0') return;
  const due: SourceAdapter[] = [];
  for (const adapter of SOURCES) {
    const status = await sourceStatus(db, adapter);
    if (status.state === 'fresh' || status.state === 'syncing') continue;
    if (Date.now() - (lastAttempt.get(adapter.id) ?? 0) < RETRY_AFTER_MS) continue;
    lastAttempt.set(adapter.id, Date.now());
    due.push(adapter);
  }
  // Pulled one after another: SQLite takes one writer at a time, and each
  // source is reconciled against what the ones before it stored.
  for (const adapter of due) {
    waiting.add(adapter.id);
    queue = queue.then(() => {
      waiting.delete(adapter.id);
      return syncSource(db, adapter);
    });
  }
}

/** Sources whose background sync is queued behind another. */
const waiting = new Set<string>();
let queue: Promise<unknown> = Promise.resolve();
