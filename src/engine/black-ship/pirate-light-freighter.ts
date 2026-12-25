import type { Vec3 } from '../../lib/astro/kepler';
import { rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { yard } from '../new-species/craft-kit';
import {
  bent, box, burner, cage, CROWN, eye, festoon, KEEL, level, mast, paint, panes, plated, plumbing, PORT, scatter, scrawl, seat, slab, spot, STARBOARD, tank, warned, type Row,
} from './pirate-kit'; // prettier-ignore

// The pirate light freighter, 260 m, in metres: a cathedral that flies. A
// narrow bow, a long nave under buttresses, and near the stern one tall tower
// with its mast. The freight hangs under her.
const trunk: Row[] = [
  [1, 0, 4, -1, -9, 1.4, 2.4],
  [18, 0, 9, 3, -12, 2.6, 3.6],
  [60, 0, 15.5, 6, -15.5, 3.6, 4.6],
  [120, 0, 23, 8, -17, 4.6, 5.6],
  [180, 0, 34, 8.6, -17, 6, 6.4],
  [222, 0, 38, 8.6, -17, 6.4, 6.8],
  [238, 0, 35, 6.6, -15, 5.6, 5.4],
];
const nave: Row[] = [
  [68, 0, 3, 10, 5, 1, 1.4],
  [82, 0, 7.6, 14.6, 5, 2, 3],
  [140, 0, 10.6, 17, 6, 2.4, 3.4],
  [206, 0, 13, 18.6, 7, 2.6, 3.6],
  [228, 0, 12.4, 17.6, 7, 2.6, 3.4],
];
const dark = [paint.oil, paint.tar, paint.oil, paint.ash, paint.rust, paint.ember] as const;

export function geometry() {
  const y = yard(260),
    { x, pen } = y,
    hull = box(y, trunk),
    aisle = box(y, nave, 0.2);
  plated(y, hull, { seed: 'light freighter', size: [15, 9], thick: 0.75, tints: dark });
  plated(y, aisle, { seed: 'light freighter nave', size: [11, 7], thick: 0.6, tints: dark, holes: 0.08 });

  // ── The buttresses: one rib in a dozen is missing here too ──
  const gone = [3, 16];
  for (const [j, side] of sides.entries())
    for (const [i, s] of spread(11, 92, 226).entries()) {
      if (gone.includes(i + j * 11)) continue;
      const foot = hull.on(s, CROWN, side > 0 ? 0.03 : 0.97)(0, 0, 0),
        head = aisle.on(Math.min(s, 226), CROWN, side > 0 ? 0.02 : 0.98)(0, 0, 0),
        v = foot[1],
        tall = 7 + s * 0.022;
      // The pier stands on the edge of the hull with a spire on it, and an arch goes over to the nave.
      rod(pen, [x(s), v, foot[2] - 3], [x(s), v, foot[2] + tall], 1.15, paint.tar, { n: 6 });
      rod(pen, [x(s), v, foot[2] + tall], [x(s), v, foot[2] + tall + 1], 1.6, paint.ember, { n: 6 });
      rod(pen, [x(s), v, foot[2] + tall + 1], [x(s), v, foot[2] + tall + 5], 0.4, paint.bare, { n: 5 });
      const reach = head[1] - v;
      const arch: Vec3[] = [[0, 0], [0.3, 0.5], [0.62, 0.82], [1, 1]].map(([a, b]) => [x(s), v + reach * a, foot[2] + tall * 0.55 + (head[2] - foot[2] - tall * 0.55) * b]); // prettier-ignore
      bent(y, arch, 0.75, paint.ash);
    }

  // ── The tower ──
  const storeys: Row[][] = [
    [[178, 0, 7.4, 27, 16, 1.6, 2], [184, 0, 9.6, 30, 16, 1.8, 2], [212, 0, 9.6, 30, 16, 1.8, 2], [217, 0, 7.4, 26, 16, 1.6, 2]], // prettier-ignore
    [[187, 0, 7, 38.5, 28, 1.2, 1.6], [209, 0, 7, 38.5, 28, 1.2, 1.6]], // prettier-ignore
    [[191, 0, 4.8, 44.5, 37, 1, 1.4], [205, 0, 4.8, 44.5, 37, 1, 1.4]], // prettier-ignore
  ];
  const tower = storeys.map((rows) => box(y, rows, 0.1));
  for (const [i, form] of tower.entries()) {
    plated(y, form, { seed: `light freighter tower ${i}`, size: [7, 5.4], thick: 0.5, tints: dark, holes: 0.06 });
    // A spire on each corner of each storey.
    const [first, last] = [form.rows[i ? 0 : 1], form.rows.at(i ? -1 : -2)!];
    for (const [s, , half, crown] of [first, last])
      for (const side of sides) {
        rod(pen, [x(s), side * half, crown - 7], [x(s), side * half, crown + 1.4], 0.9, paint.tar, { n: 6 });
        rod(pen, [x(s), side * half, crown + 1.4], [x(s), side * half, crown + 4.6], 0.3, paint.bare, { n: 5 });
      }
    for (const side of [PORT, STARBOARD]) panes(y, form, side, [first[0] + 1, last[0] - 1], [0.3, 0.7], { seed: `tower ${i} ${side}`, pitch: 3, size: [0.9, 2.1], lit: 0.3, lift: 0.6 }); // prettier-ignore
  }
  // The round window over the nave, with its bars.
  const rose = spot(tower[1].ends[0], 0.5, 0.45);
  eye(y, rose, 2.9, paint.window, 0.9);
  for (const a of spread(4, 0, 135)) {
    const [c, d] = [Math.cos((a * Math.PI) / 180) * 2.8, Math.sin((a * Math.PI) / 180) * 2.8];
    rod(pen, rose(-c, -d, 2.4), rose(c, d, 2.4), 0.2, paint.oil, { n: 4 });
  }
  mast(y, [x(198), 0, 44], [x(200), 0, 57], 0.7, { bars: 5, lamp: paint.alarm, seed: 'light freighter' });
  mast(y, [x(206), 5, 38], [x(214), 9, 50], 0.35, { bars: 3, seed: 'light freighter two' });
  mast(y, [x(12), -5, 1.6], [x(2), -7, 11], 0.3, { bars: 3, seed: 'light freighter bow' });

  // ── The engines: three large ones and three small ones over them ──
  const fire = 0xffdf9a;
  for (const [v, r, cowl] of [[-21, 7.4, paint.rust], [0, 7.8, paint.tar], [21, 7.4, paint.ash]]) burner(y, [226, 260], [v, -6], r, { fire, cowl, n: 24 }); // prettier-ignore
  for (const [v, r, cowl] of [[-11, 2.5, paint.tar], [0.4, 2.2, paint.sand], [10.6, 2.5, paint.ember]]) burner(y, [230, 252], [v, 6.6], r, { fire, cowl, n: 14 }); // prettier-ignore

  // ── Guns, tanks and pipes ──
  for (const [s, v, z, way] of guns) {
    const p = level(y, s, v, z);
    seat(y, p, 2.7, 1.6);
    cage(y, p, 4.6, 3.6, way);
  }
  seat(y, level(y, 57, 0, 5.8), 6.4, 1);
  seat(y, level(y, 204, 0, -17, -1), 6.4, 1.2);
  tank(y, [150, 184], [39.4, -4], 4.4, paint.sand);
  tank(y, [190, 214], [40.4, -4], 3.4, paint.ember);
  tank(y, [168, 212], [-40, -4.4], 4, paint.moss);
  for (const [s, v] of [
    [154, 34],
    [180, 38],
    [196, 38],
    [172, -36],
    [208, -38],
  ])
    // prettier-ignore
    bent(y, [[x(s), v * 1.05, 0], [x(s), v, 5], [x(s), v * 0.86, 6]], 0.5, paint.bare);
  plumbing(y, hull, { seed: 'light pipes', count: 12, span: [20, 228], on: [PORT, 1, 3, STARBOARD, 5, 7], r: 0.6, lift: 0.9 }); // prettier-ignore
  plumbing(y, aisle, { seed: 'nave pipes', count: 5, span: [84, 176], on: [PORT, 1, 3, STARBOARD], r: 0.4, lift: 0.7 });

  // Twelve kinds of small parts, over everything that has room for one.
  const word = (s: number, side: number) => (side === PORT && Math.abs(s - 92) < 20) || (side === STARBOARD && Math.abs(s - 150) < 21); // prettier-ignore
  const clear = (s: number, side: number, v: number) => !word(s, side) && (side !== CROWN || (s > 96 && Math.abs(v - 0.5) > 0.3)) && !(side === KEEL && Math.abs(v - 0.5) < 0.42 && s < 218); // prettier-ignore
  scatter(y, hull, { seed: 'light junk', count: 190, span: [6, 236], size: [0.9, 2.6], on: [PORT, 1, CROWN, 3, STARBOARD, 5, KEEL, 7], tints: dark, lift: 0.8, clear }); // prettier-ignore
  scatter(y, aisle, { seed: 'nave junk', count: 48, span: [74, 226], size: [0.7, 1.7], on: [PORT, 1, CROWN, 3, STARBOARD], tints: dark, lift: 0.6 }); // prettier-ignore

  // ── Light, and a few words ──
  for (const side of [PORT, STARBOARD]) {
    panes(y, aisle, side, [88, 176], [0.6], {
      seed: `nave ${side}`,
      pitch: 5.4,
      size: [1.3, 3.4],
      lit: 0.4,
      lift: 0.7,
    });
    panes(y, hull, side, [30, 220], [0.35, 0.7], { seed: `light hull ${side}`, pitch: 3.6, size: [1.1, 0.8], lit: 0.12, lift: 0.95 }); // prettier-ignore
  }
  festoon(y, [x(80), 3, 15], [x(180), 7, 29], 0.6, 9, { sag: 0.06 });
  festoon(y, [x(12), -5, 5], [x(82), -7, 13], 0.5, 6, { sag: 0.05 });
  warned(y, hull.on(9, CROWN, 0.5), 7, 2, 1.2);
  scrawl(y, 'SNORB', hull.on(92, PORT, 0.5), 7, { way: -1, lift: 1.1 });
  scrawl(y, 'FLOMP', hull.on(150, STARBOARD, 0.5), 7.4, { lift: 1.1 });
  // The ram at the bow.
  slab(y, level(y, 0, 0, -6), [0, 3], [-4.8, 4.8], [0, 2.4], paint.steel);
  slab(y, level(y, 0.6, 0, -8), [0, 3], [-3.6, 3.6], [0, 1.4], paint.rust);
  return y.done();
}
/** Where the chain guns stand: station, y, height of the skin, and which way they look. */
const guns = [
  [36, 0, 4.2, 1],
  [76, 11.4, 6.5, 1],
  [87, -13, 7, 1],
  [222, 0, 17.8, -1],
];
