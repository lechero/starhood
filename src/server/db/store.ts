import { createHash } from 'node:crypto';

import { inArray } from 'drizzle-orm';

import type { StarSystem } from '../../lib/astro/types';
import type { Db } from './client';
import { bodies, systems } from './schema';

const SYSTEMS_PER_TRANSACTION = 150;
const ROWS_PER_INSERT = 400;

const hashOf = (system: StarSystem) => createHash('sha256').update(JSON.stringify(system)).digest('hex').slice(0, 32);

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let k = 0; k < items.length; k += size) out.push(items.slice(k, k + size));
  return out;
}

/**
 * Write systems and their bodies. A system whose content hash is unchanged is
 * left alone, so re-running an ingest over the same data costs one read.
 * Returns how many systems were written.
 */
export async function upsertSystems(db: Db, incoming: StarSystem[]): Promise<number> {
  if (incoming.length === 0) return 0;

  const known = new Map<string, string>();
  for (const ids of chunks(incoming.map((s) => s.id), 500)) {
    const rows = await db.select({ id: systems.id, hash: systems.hash }).from(systems).where(inArray(systems.id, ids));
    for (const row of rows) known.set(row.id, row.hash);
  }

  const changed = incoming
    .map((system) => ({ system, hash: hashOf(system) }))
    .filter(({ system, hash }) => known.get(system.id) !== hash);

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
          return {
            id: system.id,
            name: system.name,
            source: system.source.id,
            sourceInfo: system.source,
            raDeg: system.raDeg ?? null,
            decDeg: system.decDeg ?? null,
            distancePc: system.distancePc ?? null,
            starCount: system.starCount ?? system.bodies.filter((b) => b.kind === 'star').length,
            planetCount: system.bodies.filter((b) => b.kind === 'planet').length,
            moonCount: system.bodies.filter((b) => b.kind === 'moon').length,
            spectralType: primary?.spectralType ?? null,
            starTempK: primary?.tempK ?? null,
            starColor: primary?.color ?? '#ffffff',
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
          periodDays: body.orbit ? 360 / body.orbit.n : null,
          eccentricity: body.orbit?.e ?? null,
          data: body,
        })),
      );
      for (const part of chunks(rows, ROWS_PER_INSERT)) await tx.insert(bodies).values(part);
    });
  }
  return changed.length;
}
