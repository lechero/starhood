// Catalog reads. The only module the pages and API routes go through to
// reach the database.
import 'server-only';

import { and, asc, count, desc, eq, gt, inArray, sql, sum, type SQL } from 'drizzle-orm';

import { EARTH_RADIUS_KM } from '../lib/astro/constants';
import type { StarSystem } from '../lib/astro/types';
import {
  PAGE_SIZE,
  isSystemSort,
  type CatalogStatus,
  type SystemPage,
  type SystemSort,
  type SystemSummary,
} from '../lib/catalog-types';
import { getDb } from './db/client';
import { bodies, systems } from './db/schema';
import { SOURCES, refreshStaleSources, sourceStatus } from './ingest/sync';

const nullsLast = (column: SQL | typeof systems.distancePc | typeof systems.discoveryYear) => sql`${column} is null`;
const byName = sql`${systems.name} collate nocase`;

const ORDER: Record<SystemSort, SQL[]> = {
  distance: [nullsLast(systems.distancePc), asc(systems.distancePc), byName],
  planets: [desc(systems.planetCount), nullsLast(systems.distancePc), asc(systems.distancePc)],
  recent: [nullsLast(systems.discoveryYear), desc(systems.discoveryYear), byName],
  name: [byName],
};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : fallback;
}

export interface ListInput {
  q?: unknown;
  sort?: unknown;
  multi?: unknown;
  offset?: unknown;
  limit?: unknown;
}

/** One page of the catalog. Every input is untrusted: these arrive from the URL. */
export async function listSystems(input: ListInput): Promise<SystemPage> {
  const db = await getDb();
  const q = typeof input.q === 'string' ? input.q.trim().slice(0, 80) : '';
  const sort = isSystemSort(input.sort) ? input.sort : 'distance';
  const limit = clampInt(input.limit, 1, 100, PAGE_SIZE);
  const offset = clampInt(input.offset, 0, 1_000_000, 0);

  const conditions: SQL[] = [];
  const order = [...ORDER[sort]];
  if (q) {
    const escaped = q.replace(/[\\%_]/g, (c) => `\\${c}`);
    conditions.push(sql`${systems.name} like ${`%${escaped}%`} escape '\\'`);
    // Names that start with the search come before names that merely contain it.
    order.unshift(sql`${systems.name} like ${`${escaped}%`} escape '\\' desc`);
  }
  if (input.multi === true) conditions.push(gt(systems.planetCount, 1));
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, totals] = await Promise.all([
    db
      .select({
        id: systems.id,
        name: systems.name,
        distancePc: systems.distancePc,
        starCount: systems.starCount,
        planetCount: systems.planetCount,
        moonCount: systems.moonCount,
        spectralType: systems.spectralType,
        starTempK: systems.starTempK,
        starColor: systems.starColor,
        discoveryYear: systems.discoveryYear,
        source: systems.source,
      })
      .from(systems)
      .where(where)
      .orderBy(...order)
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(systems).where(where),
  ]);
  const total = totals[0]?.total ?? 0;

  // The planets of just this page, for the orbit strip in each row.
  const planets = new Map<string, SystemSummary['planets']>();
  if (rows.length) {
    const planetRows = await db
      .select({ systemId: bodies.systemId, a: bodies.semiMajorAxisAu, radiusKm: bodies.radiusKm })
      .from(bodies)
      .where(
        and(
          inArray(
            bodies.systemId,
            rows.map((r) => r.id),
          ),
          eq(bodies.kind, 'planet'),
        ),
      )
      .orderBy(asc(bodies.systemId), asc(bodies.position));
    for (const p of planetRows) {
      if (p.a == null) continue;
      const list = planets.get(p.systemId) ?? [];
      list.push({ a: p.a, r: Math.round((p.radiusKm / EARTH_RADIUS_KM) * 100) / 100 });
      planets.set(p.systemId, list);
    }
  }

  return {
    items: rows.map((r) => ({ ...r, planets: planets.get(r.id) ?? [] })),
    total,
    nextOffset: offset + rows.length < total ? offset + rows.length : null,
  };
}

/** A whole system, in the shape the viewer renders. Null when there is no such system. */
export async function loadSystem(id: unknown): Promise<StarSystem | null> {
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,96}$/.test(id)) return null;
  const db = await getDb();
  const [row] = await db.select().from(systems).where(eq(systems.id, id)).limit(1);
  if (!row) return null;
  const rows = await db
    .select({ data: bodies.data })
    .from(bodies)
    .where(eq(bodies.systemId, id))
    .orderBy(asc(bodies.position));
  return {
    id: row.id,
    name: row.name,
    bodies: rows.map((r) => r.data),
    regions: row.regions,
    raDeg: row.raDeg ?? undefined,
    decDeg: row.decDeg ?? undefined,
    distancePc: row.distancePc ?? undefined,
    starCount: row.starCount,
    source: row.sourceInfo,
    note: row.note ?? undefined,
  };
}

/** Catalog totals and where each source stands. Also what notices a stale source and refreshes it. */
export async function catalogStatus(): Promise<CatalogStatus> {
  const db = await getDb();
  await refreshStaleSources(db);
  const [totals, sources] = await Promise.all([
    db.select({ systems: count(), planets: sum(systems.planetCount), moons: sum(systems.moonCount) }).from(systems),
    Promise.all(SOURCES.map((source) => sourceStatus(db, source))),
  ]);
  return {
    systems: totals[0]?.systems ?? 0,
    planets: Number(totals[0]?.planets ?? 0),
    moons: Number(totals[0]?.moons ?? 0),
    syncing: sources.some((s) => s.state === 'syncing'),
    sources,
  };
}
