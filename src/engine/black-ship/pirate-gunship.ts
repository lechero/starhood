import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { yard } from '../new-species/craft-kit';
import {
  box, burner, cage, CROWN, eye, festoon, KEEL, level, mast, paint, panes, plated, plumbing, PORT, raised, scatter, scrawl, seat, slab, STARBOARD, tank, warned, type Row,
} from './pirate-kit'; // prettier-ignore

// The pirate gunship, 90 m, in metres: a long flat bug under blocks of armor
// that lie in rows like the tiles of a roof. Her guns stand where there was
// room, so her left side does not match her right.
const trunk: Row[] = [
  [0.7, 0, 3.6, 0.4, -4, 1, 1.4],
  [6, 0, 7.2, 2.6, -5.8, 2.2, 2.6],
  [18, 0, 11.4, 5, -7.4, 3.6, 4],
  [40, 0, 13.6, 6.6, -8.2, 4.4, 5],
  [64, 0, 13.8, 6.4, -8.2, 4.4, 5],
  [76, 0, 13, 5, -7.2, 3.6, 4],
];
const olive = [paint.olive, paint.olive, paint.moss, paint.tar, paint.oil, paint.rust] as const;

export function geometry() {
  const y = yard(90),
    { x } = y,
    hull = box(y, trunk);
  const plates = { size: [4.6, 3] as [number, number], thick: 0.34, tints: olive, tiled: 1.7, holes: 0.07 };
  plated(y, hull, { ...plates, seed: 'gunship' });

  // ── What stands out at the sides ──
  // A long gun deck on the port side, a short one far aft on the starboard side, and a tank before it.
  const port = box(y, [
    [27, 13, 1.4, 1, -3, 0.5, 0.8],
    [31, 14.2, 2.8, 2.4, -4.4, 0.8, 1.2],
    [50, 14.2, 2.8, 2.4, -4.4, 0.8, 1.2],
    [55, 13, 1.4, 1, -3.4, 0.5, 0.8],
  ]);
  const starboard = box(y, [
    [52, -13.2, 1.6, 0.6, -3.6, 0.5, 0.8],
    [55, -14, 3, 1.4, -5, 0.8, 1.2],
    [67, -14, 3, 1.4, -5, 0.8, 1.2],
    [71, -13, 1.6, 0.4, -4, 0.5, 0.8],
  ]);
  plated(y, port, { ...plates, seed: 'gunship port', size: [3.4, 2.2], thick: 0.26 });
  plated(y, starboard, { ...plates, seed: 'gunship starboard', size: [3.4, 2.2], thick: 0.26, tints: [paint.rust, paint.ember, paint.tar, paint.olive] }); // prettier-ignore
  tank(y, [28, 48], [-14.2, -1.2], 2.1, paint.sand);
  tank(y, [57, 73], [14.4, -1.8], 1.7, paint.ember);

  // The bridge, off the middle, with a slit to look out of.
  const bridge = box(y, [
    [17, 2.2, 2.4, 5.4, 3.6, 0.6, 0.6],
    [21, 2.2, 3.4, 8.8, 4.4, 0.8, 1],
    [31, 2.2, 3.4, 9.2, 5, 0.8, 1],
    [35, 2.2, 2.4, 7.2, 5.4, 0.6, 0.6],
  ]);
  plated(y, bridge, { ...plates, seed: 'gunship bridge', size: [3, 2], thick: 0.24, tiled: 1, holes: 0 });
  const slope = raised(bridge.on(19, CROWN), 0.3);
  slab(y, slope, [-0.9, 0.9], [-1.9, 1.9], [0, 0.14], paint.oil);
  for (const b of [-1.25, -0.42, 0.42, 1.25]) slab(y, slope, [-0.6, 0.6], [b - 0.32, b + 0.32], [0.14, 0.2], paint.window, 0.8); // prettier-ignore
  for (const [side, span] of [[PORT, [22, 31]], [STARBOARD, [22, 31]]] as [number, [number, number]][]) panes(y, bridge, side, span, [0.55], { seed: `gunship bridge ${side}`, pitch: 1.5, size: [0.7, 0.4], lit: 0.7, lift: 0.36 }); // prettier-ignore

  // ── The engines: four in a row, bought one at a time ──
  for (const [v, r, cowl] of [
    [-9.4, 2.6, paint.rust],
    [-3.3, 3.1, paint.tar],
    [3.2, 3.1, paint.olive],
    [9.2, 2.3, paint.sand],
  ])
    // prettier-ignore
    burner(y, [70, 90], [v, -1.2], r, { fire: paint.engine, cowl });
  // The shelf over them is burnt black.
  const shelf = box(y, [
    [74, 0, 12.4, 4.6, 2.6, 0.6, 0.5],
    [83, 0, 11.4, 3.8, 2.6, 0.6, 0.4],
  ]);
  plated(y, shelf, { ...plates, seed: 'gunship shelf', size: [3.4, 2.6], tints: [paint.soot, paint.oil, paint.tar], holes: 0.12 }); // prettier-ignore

  // ── Guns stand in cages ──
  for (const [s, v, z, high, r] of guns) {
    const p = level(y, s, v, z);
    seat(y, p, 2.5, high);
    if (r) cage(y, p, r, 3.4, s > 60 ? -1 : 1);
  }
  seat(y, level(y, 34, 0, -8.2, -1), 2.5, 1.1);

  // ── What was welded on ──
  plumbing(y, hull, { seed: 'gunship pipes', count: 7, span: [12, 72], on: [1, 3, 5, 7], r: 0.26, lift: 0.5 });
  plumbing(y, hull, { seed: 'gunship keel pipes', count: 3, span: [38, 72], on: [KEEL], r: 0.3, lift: 0.5 });
  const clear = (s: number, side: number, v: number) => side !== CROWN && !(side === KEEL && Math.abs(v - 0.5) < 0.32 && s < 66); // prettier-ignore
  scatter(y, hull, { seed: 'gunship junk', count: 90, span: [6, 74], size: [0.4, 1], on: [1, 3, 5, KEEL, 7], tints: olive, lift: 0.45, clear }); // prettier-ignore
  mast(y, [x(33), 3.2, 8.6], [x(37), 3.4, 12], 0.2, { bars: 4, lamp: paint.alarm, seed: 'gunship' });
  mast(y, [x(30), 0.8, 8.8], [x(34), -1.6, 11.6], 0.14, { bars: 2, seed: 'gunship two' });
  mast(y, [x(8), -4, 1.6], [x(1), -6.4, 5.4], 0.12, { bars: 2, seed: 'gunship bow' });
  festoon(y, [x(34), 3.25, 10.2], [x(73), 8, 6], 0.24, 6);
  for (const [s, v] of [[3, 0.2], [3.6, 0.42], [2.6, 0.66], [4.4, 0.8]]) eye(y, raised(hull.on(s, CROWN, v), 0.4), 0.3, paint.engine); // prettier-ignore

  // A plow at the bow, with warning paint on it.
  slab(y, level(y, 0, 0, -3.4), [0, 1.2], [-4.6, 4.6], [0, 1.1], paint.steel);
  slab(y, level(y, 0.3, 0, -4.2), [0, 1.2], [-3.8, 3.8], [0, 0.9], paint.rust);
  warned(y, hull.on(12, CROWN, 0.5), 5, 1, 0.75);

  // ── Words ──
  scrawl(y, 'GLUMF', hull.on(22.4, PORT, 0.5), 2.1, { way: -1, lift: 0.66 });
  scrawl(y, 'WOBBO', hull.on(46, STARBOARD, 0.5), 2.4, { lift: 0.66 });
  scrawl(y, 'ZUGG', port.on(41, PORT, 0.5), 2.6, { way: -1, lift: 0.5 });
  // Somebody counts something with chalk.
  for (const side of sides)
    for (let i = 0; i < 7; i++) {
      const p: (a: number, b: number) => Vec3 = (a, b) => hull.on(66, side > 0 ? PORT : STARBOARD, 0.5)(a + i * 0.7, b, 0.66); // prettier-ignore
      if (i % 5 < 4) y.m.quad(p(-0.09, -0.8), p(0.09, -0.8), p(0.16, 0.8), p(-0.02, 0.8), paint.chalk);
    }
  return y.done();
}
/** Where the gun seats are: station, y, height of the skin, how high the seat is, and how wide the cage is. */
const guns = [
  [41, -6, 6.7, 1.1, 4.4],
  [54, 5.4, 6.7, 1.1, 4.4],
  [40, 14.2, 2.4, 1.5, 0],
  [62, -14, 1.4, 3, 0],
  [13, -3.4, 4.2, 1.1, 0],
  [66, -4.4, 6.2, 1.1, 0],
  [28, -4.6, 5.7, 1.1, 0],
];
