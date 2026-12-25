import { describe, expect, it } from 'vitest';
import { partById } from '../../lib/fitting/components';
import { faults } from '../../lib/fitting/hardpoints';
import { blackShip, blackShipHulls, blackShipSize, type BlackShipHull } from '../black-ship-fleet';
import { survey } from '../new-species/survey';
import { blackShipShip, builtHulls, hulls } from './hulls';

// Hulls of the size table that nobody has built yet. The list only gets shorter.
const waiting: string[] = blackShipHulls.filter((hull) => !hulls[hull]);
// These have nothing one can fit, or stand empty because nobody knows what they hold.
const bare: BlackShipHull[] = ['tbs-waste-container', 'tbs-life-pod', 'tbs-ur-diviner'];

describe('the built ships of The Black Ship', () => {
  it.each(builtHulls)('%s passes the survey', async (hull) => {
    const { spec, load } = hulls[hull]!;
    const mesh = (await load()).geometry();
    const { problems, triangles } = survey(blackShip[hull], mesh, spec);
    expect(problems).toEqual([]);
    expect(triangles).toBeLessThanOrEqual(80_000);
    const { frame, standard } = blackShipShip(hull)!;
    expect(frame.length).toBe(blackShip[hull].metres);
    for (const row of spec.mounts) if (row.part) expect(partById(row.part)?.id, `${hull} ${row.id}`).toBe(row.part);
    expect(faults(frame, standard, partById)).toEqual([]);
    if (!bare.includes(hull)) expect(Object.keys(standard.fit).length).toBeGreaterThan(0);
  });

  // A plate or a mast more on a ship can push her box out. Then her line in trim.ts needs a new figure.
  it.each(builtHulls)('%s is as long, wide and high as the table says, within one percent', async (hull) => {
    const mesh = (await hulls[hull]!.load()).geometry();
    mesh.computeBoundingBox();
    const { min, max } = mesh.boundingBox!,
      { metres, beam, height, deep = metres } = blackShipSize(hull),
      k = metres / 400;
    for (const [side, built, table] of [
      ['length', (max.x - min.x) * k, deep],
      ['beam', (max.y - min.y) * k, beam],
      ['height', (max.z - min.z) * k, height],
    ] as const)
      expect(Math.abs(built / table - 1), `${side}: ${built.toFixed(1)} m built, ${table} m in the table`).toBeLessThan(
        0.01,
      );
  });

  it('knows which hulls are still to come', () => {
    if (waiting.length) console.info(waiting.length + ' hulls to build: ' + waiting.join(', '));
    expect(waiting.length + builtHulls.length).toBe(blackShipHulls.length);
  });

  it('gives every hull its own outline', () => {
    const shapes = builtHulls.map((hull) => ({ hull, row: hulls[hull]!.spec.outline.flat() }));
    for (const [i, a] of shapes.entries())
      for (const b of shapes.slice(i + 1)) {
        const apart = Math.max(...a.row.map((v, k) => Math.abs(v - b.row[k])));
        expect(apart, `${a.hull} and ${b.hull}`).toBeGreaterThan(8);
      }
  });
});
