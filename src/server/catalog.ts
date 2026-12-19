// Catalog reads. The only module the pages and API routes go through to
// reach the database.
import 'server-only';

import { and, asc, count, desc, eq, gt, inArray, max, or, sql, sum, type SQL } from 'drizzle-orm';

import { EARTH_RADIUS_KM } from '../lib/astro/constants';
import { absMagFromTemp, starPositionPc } from '../lib/astro/stars';
import type { StarField, StarSystem } from '../lib/astro/types';
import {
  PAGE_SIZE,
  STAR_FIELD_SIZE,
  isPlanetFilter,
  isSystemSort,
  type CatalogStatus,
  type SystemPage,
  type SystemSort,
  type SystemSummary,
} from '../lib/catalog-types';
import { getDb } from './db/client';
import { bodies, systems } from './db/schema';
import { SOURCES, refreshStaleSources, sourceStatus } from './ingest/sync';
import { mapMass } from './stellar-mass';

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
  planets?: unknown;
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
    const contains = (column: typeof systems.name | typeof systems.alias) =>
      sql`${column} like ${`%${escaped}%`} escape '\\'`;
    const startsWith = (column: typeof systems.name | typeof systems.alias) =>
      sql`coalesce(${column} like ${`${escaped}%`} escape '\\', 0)`;
    conditions.push(or(contains(systems.name), contains(systems.alias))!);
    // Names that start with the search come before names that merely contain it.
    order.unshift(sql`max(${startsWith(systems.name)}, ${startsWith(systems.alias)}) desc`);
  }
  const filter = isPlanetFilter(input.planets) ? input.planets : 'all';
  if (filter !== 'all') conditions.push(gt(systems.planetCount, filter === 'multi' ? 1 : 0));
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, totals] = await Promise.all([
    db
      .select({
        id: systems.id,
        name: systems.name,
        alias: systems.alias,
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
    // The name people know it by, where another catalogue supplied one; its bodies keep their own.
    name: row.alias ?? row.name,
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

/** Every system that can be placed on a map, positioned relative to Sol. */
interface SkyTable {
  key: string;
  ids: string[];
  names: string[];
  /** x, y, z in parsecs, J2000 ecliptic axes. */
  xyz: Float64Array;
  colors: string[];
  absMags: (number | null)[];
  planets: number[];
  stars: number[];
  masses: StarField['masses'];
  index: Map<string, number>;
}

let skyTable: SkyTable | undefined;

/** The whole catalog as points, rebuilt only when the catalog has changed. */
async function loadSkyTable(): Promise<SkyTable> {
  const db = await getDb();
  const [version] = await db
    .select({ rows: count(), aliases: count(systems.alias), changed: max(systems.updatedAt) })
    .from(systems);
  const key = `${version?.rows}:${version?.aliases}:${version?.changed?.getTime()}`;
  if (skyTable?.key === key) return skyTable;

  const rows = await db
    .select({
      id: systems.id,
      name: systems.name,
      alias: systems.alias,
      raDeg: systems.raDeg,
      decDeg: systems.decDeg,
      distancePc: systems.distancePc,
      starColor: systems.starColor,
      starTempK: systems.starTempK,
      absMag: systems.absMag,
      source: systems.source,
      primary: bodies.data,
      planetCount: systems.planetCount,
      starCount: systems.starCount,
    })
    .from(systems)
    .leftJoin(bodies, and(eq(bodies.systemId, systems.id), eq(bodies.position, 0)));
  const placed = rows.filter(
    (r) => r.id === 'sol' || (r.raDeg != null && r.decDeg != null && r.distancePc != null && r.distancePc > 0),
  );
  const xyz = new Float64Array(placed.length * 3);
  placed.forEach((r, k) => {
    if (r.id === 'sol') return;
    xyz.set(starPositionPc(r.raDeg!, r.decDeg!, r.distancePc!), k * 3);
  });
  skyTable = {
    key,
    ids: placed.map((r) => r.id),
    names: placed.map((r) => r.alias ?? r.name),
    xyz,
    colors: placed.map((r) => r.starColor),
    // Measured where the star's size is known; otherwise what a dwarf of its temperature would be.
    absMags: placed.map(
      (r) => r.absMag ?? (r.starTempK ? Math.round(absMagFromTemp(r.starTempK) * 100) / 100 : null),
    ),
    planets: placed.map((r) => r.planetCount),
    stars: placed.map((r) => r.starCount),
    masses: placed.map(mapMass),
    index: new Map(placed.map((r, k) => [r.id, k])),
  };
  return skyTable;
}

/**
 * The nearest systems to one system, with where each lies from it. Sol is
 * always among them, however far away, so every map can show the way home.
 * Null when the system is unknown or has no measured position.
 */
export async function loadStarField(id: unknown, limit: unknown = STAR_FIELD_SIZE): Promise<StarField | null> {
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,96}$/.test(id)) return null;
  // The viewer may be the first thing to ask anything of the catalog; this returns at once.
  await refreshStaleSources(await getDb());
  const table = await loadSkyTable();
  const focus = table.index.get(id);
  if (focus === undefined) return null;
  const size = clampInt(limit, 1, 4000, STAR_FIELD_SIZE);

  const { xyz } = table;
  const fx = xyz[focus * 3];
  const fy = xyz[focus * 3 + 1];
  const fz = xyz[focus * 3 + 2];
  const total = table.ids.length;
  const d2 = new Float64Array(total);
  for (let k = 0; k < total; k++) {
    d2[k] = (xyz[k * 3] - fx) ** 2 + (xyz[k * 3 + 1] - fy) ** 2 + (xyz[k * 3 + 2] - fz) ** 2;
  }
  const order = Array.from({ length: total }, (_, k) => k)
    .filter((k) => k !== focus)
    .sort((a, b) => d2[a] - d2[b]);
  const picked = order.slice(0, size);
  const sol = table.index.get('sol');
  if (sol !== undefined && sol !== focus && !picked.includes(sol)) picked.push(sol);

  const round = (v: number) => Math.round(v * 1e5) / 1e5;
  const positions: number[] = [];
  for (const k of picked) positions.push(round(xyz[k * 3] - fx), round(xyz[k * 3 + 1] - fy), round(xyz[k * 3 + 2] - fz));
  return {
    focus: id,
    focusMass: table.masses[focus],
    ids: picked.map((k) => table.ids[k]),
    names: picked.map((k) => table.names[k]),
    positions,
    colors: picked.map((k) => table.colors[k]),
    absMags: picked.map((k) => table.absMags[k]),
    planets: picked.map((k) => table.planets[k]),
    stars: picked.map((k) => table.stars[k]),
    masses: picked.map((k) => table.masses[k]),
    catalogued: total,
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
