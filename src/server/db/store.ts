import { createHash } from 'node:crypto';

import { and, eq, gt, inArray, isNotNull } from 'drizzle-orm';

import { periodDays } from '../../lib/astro/kepler';
import { absMagFromRadiusTemp, type SkyPoint } from '../../lib/astro/stars';
import type { StarSystem } from '../../lib/astro/types';
import type { Db } from './client';
import { bodies, systems } from './schema';

const SYSTEMS_PER_TRANSACTION = 150;
const ROWS_PER_INSERT = 400;

/** Part of every content hash. Bump it when a derived column changes, so every row is rewritten once. */
const HASH_VERSION = 2;

const hashOf = (system: StarSystem) =>
  createHash('sha256').update(`${HASH_VERSION}:${JSON.stringify(system)}`).digest('hex').slice(0, 32);

export const planetCountOf = (system: StarSystem) => system.bodies.filter((b) => b.kind === 'planet').length;

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let k = 0; k < items.length; k += size) out.push(items.slice(k, k + size));
  return out;
}

/**
 * Write systems and their bodies. Returns how many systems were written.
 *
 * - A system whose content hash is unchanged is left alone, so re-running an
 *   ingest over the same data costs one read.
 * - A system another source already describes is replaced only by a fuller
 *   description (more planets): an exoplanet catalogue's entry for a star
 *   wins over a star catalogue's, whichever arrives first.
 */
export async function upsertSystems(db: Db, incoming: StarSystem[]): Promise<number> {
  if (incoming.length === 0) return 0;

  const known = new Map<string, { hash: string; source: string; planetCount: number; alias: string | null }>();
  for (const ids of chunks(
    incoming.map((s) => s.id),
    500,
  )) {
    const rows = await db
      .select({
        id: systems.id,
        hash: systems.hash,
        source: systems.source,
        planetCount: systems.planetCount,
        alias: systems.alias,
      })
      .from(systems)
      .where(inArray(systems.id, ids));
    for (const row of rows) known.set(row.id, row);
  }

  const changed = incoming
    .map((system) => ({ system, hash: hashOf(system) }))
    .filter(({ system, hash }) => {
      const existing = known.get(system.id);
      if (!existing) return true;
      if (existing.source !== system.source.id) return planetCountOf(system) > existing.planetCount;
      return existing.hash !== hash;
    });

  const now = new Date();
  for (const batch of chunks(changed, SYSTEMS_PER_TRANSACTION)) {
    await db.transaction(async (tx) => {
      const ids = batch.map(({ system }) => system.id);
      await tx.delete(bodies).where(inArray(bodies.systemId, ids));
      await tx.delete(systems).where(inArray(systems.id, ids));

      await tx.insert(systems).values(
        batch.map(({ system, hash }) => {
          const primary = system.bodies.find((b) => b.parentId === null) ?? system.bodies[0];
          const years = system.bodies.map((b) => b.discovery?.year).filter((y): y is number => y != null);
          const absMag =
            primary?.kind === 'star' && primary.tempK ? absMagFromRadiusTemp(primary.radiusKm, primary.tempK) : null;
          return {
            id: system.id,
            name: system.name,
            // Learned from another catalogue; a rewrite of this row must not forget it.
            alias: known.get(system.id)?.alias ?? null,
            source: system.source.id,
            sourceInfo: system.source,
            raDeg: system.raDeg ?? null,
            decDeg: system.decDeg ?? null,
            distancePc: system.distancePc ?? null,
            starCount: system.starCount ?? system.bodies.filter((b) => b.kind === 'star').length,
            planetCount: planetCountOf(system),
            moonCount: system.bodies.filter((b) => b.kind === 'moon').length,
            spectralType: primary?.spectralType ?? null,
            starTempK: primary?.tempK ?? null,
            starColor: primary?.color ?? '#ffffff',
            absMag: absMag !== null && Number.isFinite(absMag) ? Math.round(absMag * 100) / 100 : null,
            discoveryYear: years.length ? Math.min(...years) : null,
            regions: system.regions,
            note: system.note ?? null,
            hash,
            updatedAt: now,
          };
        }),
      );

      const rows = batch.flatMap(({ system }) =>
        system.bodies.map((body, position) => ({
          id: `${system.id}/${body.id}`,
          systemId: system.id,
          slug: body.id,
          parentSlug: body.parentId,
          kind: body.kind,
          name: body.name,
          position,
          radiusKm: body.radiusKm,
          massKg: body.massKg ?? null,
          semiMajorAxisAu: body.orbit?.a ?? null,
          periodDays: body.orbit ? periodDays(body.orbit) : null,
          eccentricity: body.orbit?.e ?? null,
          data: body,
        })),
      );
      for (const part of chunks(rows, ROWS_PER_INSERT)) await tx.insert(bodies).values(part);
    });
  }
  return changed.length;
}

export interface StoredPoint extends SkyPoint {
  name: string;
  source: string;
  planetCount: number;
}

/** Every stored system that has a place on the sky (Sol, at distance zero, has none). */
export async function listSkyPoints(db: Db): Promise<StoredPoint[]> {
  const rows = await db
    .select({
      id: systems.id,
      name: systems.name,
      source: systems.source,
      raDeg: systems.raDeg,
      decDeg: systems.decDeg,
      distancePc: systems.distancePc,
      planetCount: systems.planetCount,
    })
    .from(systems)
    .where(and(isNotNull(systems.raDeg), isNotNull(systems.decDeg), gt(systems.distancePc, 0)));
  return rows as StoredPoint[];
}

export async function deleteSystems(db: Db, ids: string[]): Promise<void> {
  for (const part of chunks(ids, 400)) {
    await db.transaction(async (tx) => {
      await tx.delete(bodies).where(inArray(bodies.systemId, part));
      await tx.delete(systems).where(inArray(systems.id, part));
    });
  }
}

/**
 * Remove a source's systems that it no longer lists: a retracted planet, a
 * renamed star. Returns how many went. Does nothing if that would remove more
 * than a tenth of what the source has stored, which looks like a truncated
 * download rather than a real change.
 */
export async function pruneSource(db: Db, source: string, keep: ReadonlySet<string>): Promise<number> {
  const stored = await db.select({ id: systems.id }).from(systems).where(eq(systems.source, source));
  const gone = stored.map((row) => row.id).filter((id) => !keep.has(id));
  if (gone.length === 0 || gone.length > stored.length * 0.1) return 0;
  await deleteSystems(db, gone);
  return gone.length;
}

/** Record better-known names for systems, by id. */
export async function setAliases(db: Db, aliases: Map<string, string>): Promise<void> {
  if (aliases.size === 0) return;
  await db.transaction(async (tx) => {
    for (const [id, alias] of aliases) await tx.update(systems).set({ alias }).where(eq(systems.id, id));
  });
}
