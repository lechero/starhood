import { describe, expect, it } from 'vitest';
import { newSpecies, newSpeciesHulls } from '../new-species-fleet';
import { builtHulls, hulls, newSpeciesShip } from './hulls';
import { survey } from './survey';

// Hulls of the size ladder that nobody has built yet. The list only gets shorter.
const waiting: string[] = newSpeciesHulls.filter((hull) => !hulls[hull]);
// A bus on a carrier's deck and a buoy have nothing to fit.
const bare = ['tns-bus', 'tns-disruptor-buoy'];

describe('the built ships of The New Species', () => {
  it.each(builtHulls)('%s passes the survey', async (hull) => {
    const { spec, load } = hulls[hull]!;
    const mesh = (await load()).geometry();
    const { problems, triangles } = survey(newSpecies[hull], mesh, spec);
    expect(problems).toEqual([]);
    expect(triangles).toBeLessThanOrEqual(80_000);
    const { frame, standard } = newSpeciesShip(hull)!;
    expect(frame.length).toBe(newSpecies[hull].metres);
    if (!bare.includes(hull)) expect(Object.keys(standard.fit).length).toBeGreaterThan(0);
  });

  it('knows which hulls are still to come', () => {
    console.info(waiting.length + ' hulls to build: ' + waiting.join(', '));
    expect(waiting.length + builtHulls.length).toBe(newSpeciesHulls.length);
  });

  it('gives every hull its own outline', () => {
    const shapes = builtHulls.map((hull) => ({ hull, row: hulls[hull]!.spec.outline.flat() }));
    for (const [i, a] of shapes.entries())
      for (const b of shapes.slice(i + 1)) {
        // The scout frigate is the frigate's hull in another role.
        if (a.hull === 'tns-valor' && b.hull === 'tns-armstrong') continue;
        const apart = Math.max(...a.row.map((v, k) => Math.abs(v - b.row[k])));
        expect(apart, `${a.hull} and ${b.hull}`).toBeGreaterThan(8);
      }
  });
});
