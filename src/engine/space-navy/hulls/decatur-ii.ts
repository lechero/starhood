import { bay, cells, collar, flat, mounted, sides, thrusters, type Ctx } from '../kit';
import type { Collar, SpaceHull } from '../types';
import { boat, closeIn, drone, gun, gunCircle } from './decatur-ii-arms';
import { belly, deck, flanks } from './decatur-ii-deck';
import { alcove, eye, hulls, shoulder } from './decatur-ii-hull';
import { indoors } from './decatur-ii-parts';
import { drives, hangar, landing, landingDeck, radiators } from './decatur-ii-stern';
import { lowerTower, tower } from './decatur-ii-tower';

// The missile destroyer, Flight II. A destroyer down to where the water was. There she
// has a dark waist, and under it hangs a second and smaller ship, upside down, with a
// tower, a gun and missiles of its own. See docs/navy/decatur-ii.md.

/** Where the arms of a harbor take her: on armored shoulders across her waist. */
const shoulders = [
  { s: 103, y: 18.2, z: -1.3, w: 11, h: 11, r: 3 },
  { s: 160, y: 14.4, z: -1.3, w: 8.6, h: 8.8, r: 2.3 },
];
const collars: Collar[] = shoulders.flatMap(({ s, y, z }) => [
  { s, y, z, out: 'port' as const },
  { s, y: -y, z, out: 'starboard' as const },
]);

function build(c: Ctx, number: string) {
  const { above, below } = hulls(c);
  eye(c);
  drives(c);
  landingDeck(c, number);
  const { roof, s: aftCells } = hangar(c);
  radiators(c);

  mounted(c, above.deck(126), tower);
  mounted(c, below.keel(120), lowerTower);

  // A gun and 64 cells on her back, and as much below.
  mounted(c, above.deck(199), gun);
  mounted(c, above.deck(199), (b) => gunCircle(b, 5.3));
  mounted(c, below.keel(175), gun);
  cells(c, above.deck(176), 8.8, 16, 4, 8);
  cells(c, flat(aftCells, 0, roof, 'up'), 8.8, 16, 4, 8);
  cells(c, below.keel(158.5), 8.8, 16, 4, 8);
  cells(c, below.keel(80), 8.8, 16, 4, 8);
  // Four close-in guns: no side of her is without one.
  mounted(c, flat(151.5, 0, 15, 'up'), closeIn, 1.1);
  mounted(c, flat(52.8, 0, roof, 'up'), (b) => closeIn(b, -1), 1.1);
  mounted(c, below.keel(145.6), closeIn, 1);
  mounted(c, below.keel(93), (b) => closeIn(b, -1), 1.1);

  mounted(c, flat(25, 0, landing, 'up'), drone, 0.86);
  if (c.fine) mounted(c, flat(54.5, 4.5, landing + 0.25, 'up'), indoors(drone), 0.86);

  for (const side of sides) {
    const middle = (alcove[0] + alcove[1]) / 2,
      [lo, hi] = [above.frame(middle)[2], above.frame(middle)[3]];
    bay(c, above.on(2, side, middle), alcove[1] - alcove[0], Math.hypot(hi[0] - lo[0], hi[1] - lo[1]), 5);
    mounted(c, flat(middle, side * 12.4, 3.7, 'up'), indoors(boat), 0.95);
    for (const at of shoulders) {
      shoulder(c, side, at);
      collar(c, flat(at.s, side * at.y, at.z, side > 0 ? 'port' : 'starboard'), at.r);
    }
    thrusters(c, above.on(2, side, 190, 0.45), 2.6);
    thrusters(c, below.on(1, side, 181, 0.5), 2.6);
  }
  deck(c, above);
  flanks(c, above, below, number);
  belly(c, below, number);
}

export const decaturII: SpaceHull = { build, collars };
