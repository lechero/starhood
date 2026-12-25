import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge } from '../docking';
import type { ShipModel } from '../model';
import { at, ball, both, finish, HullBuilder, slab, tube, turned, U } from '../parts';
import * as m from '../kit-maxolhx';

// The light cruiser: four drums in an X round a deep shoulder, a waist as thin
// as a wasp's, and a wide tail with three drives side by side. A tall ridge of
// sensors runs along the back.
const metres = 520,
  metre = 1000 / metres;
const hull: m.Body = {
  knots: [
    [0, 4, -8, -16, -12, 2.2, 2],
    [9, 11, -2, -22, -12, 2.3, 2],
    [50, 22, 8, -28, -10, 2.3, 2],
    [105, 30, 14, -32, -8, 2.3, 2],
    [165, 24, 17, -29, -6, 2.4, 2],
    [220, 38, 31, -37, -2, 2.4, 2.2],
    [290, 49, 43, -45, 0, 2.5, 2.4],
    [360, 47, 42, -44, 0, 2.5, 2.5],
    [430, 36, 31, -35, 0, 2.4, 2.6],
    [500, 21, 20, -23, 0, 2.2, 2.2],
    [570, 16, 16, -17, 0, 2.1, 2],
    [640, 17, 16, -16, 0, 2.2, 2],
    [710, 28, 19, -19, 0, 2.4, 2.2],
    [790, 58, 25, -25, 0, 2.6, 2.6],
    [870, 73, 27, -27, 0, 2.8, 2.8],
    [945, 71, 25, -25, 0, 2.9, 2.9],
    [990, 64, 21, -21, 0, 3, 3],
  ],
};
const drives = { y: 41.5, r: 17.5 };
const collar = { s: 420, z: -36.4 };

// The hood of the tail stands out past three drives, and hides their light
// from ahead and from the sides.
function tail(b: HullBuilder) {
  const lining = { s: [930, 986] as [number, number], lift: -1.4, paint: m.under, flush: true, rows: 3 };
  m.hide(b, hull, { ...lining, v: [0.56, 1.44] });
  m.hide(b, hull, { ...lining, v: [-0.44, 0.44] });
  for (const y of [0, drives.y, -drives.y]) {
    m.burner(b, 1000, y, 0, drives.r, 40, { claws: 6, n: 20 });
    turned(b, y, 0, [[930, drives.r * 0.8], [948, drives.r * 1.12], [962, drives.r * 1.12]], m.mane, { n: 18 });
  }
  both((side) => {
    // Bulkheads between the drives, with a red lamp on each edge.
    slab(b, 934, 986, side * drives.y * 0.5, 3.4, -18, 18, m.mane, { round: 1.2 });
    for (const z of [12, -12]) b.box(at(987), side * drives.y * 0.5 * U, z * U, 1 * U, 1.8 * U, 3 * U, m.red, 1.5);
    for (const z of [20, -20]) tube(b, [[932, side * 14, z * 0.7], [956, side * 17, z * 0.94], [978, side * 14, z * 0.88]], 1, m.steel, { n: 5 });
  });
}

// The hangar of the Panthers lies in the belly of the tail, one door to each.
function doors(b: HullBuilder) {
  m.hide(b, hull, { s: [796, 900], v: [0.006, 0.136], lift: 1, paint: m.void_, edge: m.pale });
  for (const [a, c, seed] of [[799, 847, 31], [849, 897, 32]])
    m.armour(b, hull, { s: [a, c], v: [0.012, 0.13], lift: 2.6, paint: m.mane }, { m: metre, along: 1, across: 2, fit: 0.2, seed });
  for (const s of [814, 832, 864, 882]) m.hide(b, hull, { s: [s - 1.6, s + 1.6], v: [0.016, 0.126], lift: 3.4, paint: m.steel, rows: 1 });
  m.ports(b, hull, [798, 898], 0.146, 14, 1.8, { lift: 3, skip: 5, paint: m.red, tall: 1.1 });
}

// The sensor ridge: a keel of its own on the back. Blades stand on it like the
// raised fur of a cat, with receivers between them and domes on the low wall.
function ridge(b: HullBuilder) {
  const top = (s: number) => m.on(hull, s, 1)[2];
  const wall: m.Body = {
    knots: [236, 290, 370, 450, 540, 640, 712, 742].map((s, i, all) => {
      const end = i === 0 || i === all.length - 1;
      return [s, end ? 1 : 4.6, top(s) + (end ? 1 : 9.5 - i * 0.5), top(s) - 6, top(s) - 2, 2.6, 2];
    }),
  };
  m.core(b, wall, m.mane, { step: 24, n: 16 });
  for (const [i, s] of [250, 306, 362, 418, 474, 530, 586, 642].entries()) {
    const high = 29 - i * 2.3,
      foot = top(s + 32);
    m.fin(b, [s, s + 66, 0, foot - 2], [s + 50 + i * 0.6, s + 76, 0, foot + high], [7.5, 1.4], metre, { paint: i % 2 ? m.mane : m.coat, lamp: i % 3 ? false : m.red });
    // A receiver leans from the foot of each blade.
    both((side) => {
      if (i < 7) tube(b, [[s + 58, side * 4, foot + 5], [s + 70, side * 6, foot + 9], [s + 84, side * 7, foot + 11 - i * 0.4]], [0.9, 0.7, 0.25], m.steel, { n: 5 });
    });
  }
  m.vein(b, wall, [290, 690], [0.66, 0.66], 0.6, m.red, { glow: 1.2, lift: 0.5, n: 4 });
  m.ports(b, wall, [264, 700], 0.78, 60, 2.2, { lift: 0.6, skip: 4, tall: 1.2 });
  for (const [s, r] of [[404, 4.4], [460, 4.2], [516, 3.8], [572, 3.6]]) ball(b, s, 0, m.on(wall, s, 1, r * 0.5)[2], r, 0x596477, { n: 12 });
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  const cut = { m: metre, along: 3, across: 8 };
  m.core(b, hull, m.under, { step: 20, n: 32, shrink: 0.985, to: 934 });
  m.visage(b, hull, [0, 178], { eye: [0.34, 0.82], open: 0.06, whiskers: 3, cut: { ...cut, along: 4, across: 6, fit: 0.3, seed: 2 } });
  const back = (s: [number, number], v: number, rake: [number, number], paint: number, seed: number, more: Partial<m.Hide> = {}) =>
    m.armour(b, hull, { s, v: [v, 2 - v], rake, lift: [1.4, 4.2], paint, ...more }, { ...cut, seed, clear: 0.1 });
  const belly = (s: [number, number], v: number, rake: [number, number], paint: number, seed: number, more: Partial<m.Hide> = {}) =>
    m.armour(b, hull, { s, v: [-v, v], rake, lift: [1.4, 3.8], paint, ...more }, { ...cut, across: 6, seed });
  back([194, 300], 0.74, [16, 22], m.coat, 4);
  back([304, 392], 0.72, [22, 28], m.mane, 5);
  back([396, 462], 0.7, [28, 24], m.coat, 6);
  belly([190, 282], 0.26, [14, 18], m.coat, 7);
  belly([288, 372], 0.28, [18, 0], m.mane, 8);
  // Room is left on the belly for the collar, near the balance of the ship.
  m.armour(b, hull, { s: [376, 464], v: [0.21, 0.36], lift: [1.6, 2.8], paint: m.coat }, { ...cut, across: 2, seed: 9 });
  m.dock(b, collar.s, collar.z, gauge(metres), { belly: true, wide: 1.6, long: 2.75, drop: 0.7, sag: 0.3 });
  // The wide tail.
  back([700, 806], 0.6, [-30, 40], m.coat, 10);
  back([812, 902], 0.58, [40, 26], m.mane, 11);
  back([906, 987], 0.57, [26, 0], m.coat, 12, { lift: [1, 2.6], trim: m.pale });
  belly([704, 794], 0.4, [-30, 0], m.mane, 13);
  m.armour(b, hull, { s: [797, 900], v: [0.155, 0.42], lift: [1.6, 3], paint: m.coat }, { ...cut, across: 3, seed: 14 });
  belly([904, 987], 0.43, [0, 0], m.mane, 15, { lift: [1, 2.6] });
  doors(b);
  tail(b);
  m.guts(b, hull, [780, 930], [0.44, 0.57], 26, { size: 7, high: 2.2, seed: 3 });
  m.ports(b, hull, [790, 920], 0.5, 22, 1.3 * metre, { lift: 1, skip: 5 });

  // The waist is open machinery in bands: the feeds of the drives run through
  // it under a cage of ribs, and red slits burn between them.
  for (let i = 0; i < 9; i++) {
    const s = 474 + i * 26;
    m.hide(b, hull, { s: [s, s + 15], v: [0.47, 1.53], rake: [8, 8], lift: [1.4, 3.8], paint: i % 2 ? m.coat : m.mane });
    m.hide(b, hull, { s: [s + 3, s + 17], v: [-0.36, 0.36], rake: [-4, -4], lift: [1.2, 3.2], paint: i % 2 ? m.mane : m.coat });
    m.hide(b, hull, { s: [s + 16.5, s + 24], v: [0.52, 1.48], rake: [8, 8], lift: 0.8, paint: i % 3 === 1 ? 0x7d2016 : 0x39424f, rows: 1, glow: i % 3 === 1 ? 0.5 : 0, flush: true });
  }
  for (const s of [484, 536, 588, 640]) m.slit(b, hull, [s, s + 38], [0.385, 0.47], { lid: 2, slant: 0.03, lift: 1.4 });
  for (const v of [0.62, 0.72, 0.36, 0.25]) m.vein(b, hull, [440, 728], [v, v], 1.3, v > 0.7 || v < 0.3 ? 0x596477 : m.steel, { lift: 3 });
  ridge(b);

  both((side) => {
    const only = side as 1 | -1;
    const limb = { m: metre, along: 2, across: 7, fit: 0.36 };
    m.brawn(b, [100, 194], side * 23, -15, 14, 14, { peak: 0.45, lift: 1.8, scales: 2, cut: { ...limb, along: 1, across: 5, seed: 40 } });
    m.fin(b, [134, 204, side * 14, 12], [212, 246, side * 33, 35], [6, 1.5], metre, { lamp: false });
    // One heavy muscle carries an upper and a lower drum, and between them a
    // maser that looks along the neck.
    const shoulder = m.brawn(b, [198, 486], side * 40, 0, 31, 41, { peak: 0.4, lift: 3.4, cut: { ...limb, along: 3, across: 10, seed: 50 } });
    for (const up of [1, -1]) {
      const v = 0.5 + up * 0.2,
        s = up > 0 ? 300 : 340;
      const [, y, z] = m.on(shoulder, s, side > 0 ? v : 2 - v, -3);
      muzzles.push(...m.drum(b, s, y, z, 23, [side, up * 0.72], { reach: 2.4, n: 24 }));
    }
    const [ms, my, mz] = m.on(shoulder, 262, side > 0 ? 0.5 : 1.5, 2);
    muzzles.push(m.eyeball(b, ms, my, mz, 4.6, [side, 0]));
    m.slit(b, shoulder, [396, 446], [0.47, 0.53], { only, lift: 3 });
    m.sentries(b, shoulder, [424], side > 0 ? 0.8 : 1.2, 3.4, { lift: 2.6 });
    // A slim railgun lies on each side of the ridge and reaches over the neck.
    muzzles.push(m.railgun(b, 292, side * 15, 48.5, 2.7, 118, { breech: 36, braces: 8 }));
    slab(b, 288, 330, side * 15, 9, 38, 47, m.coat, { round: 1.6 });
    slab(b, 226, 238, side * 15, 5.4, 31, 46, m.mane, { round: 1.2 });
    // Haunches wrap the corners of the tail, and a low blade stands on each.
    const haunch = m.brawn(b, [722, 966], side * 67, 0, 16, 23, { peak: 0.52, lift: 2.6, paint: m.mane, second: m.coat, v: [0.06, 0.98], cut: { ...limb, across: 6, seed: 60 } });
    m.slit(b, haunch, [806, 856], [0.52, 0.58], { only, lift: 2.8, slant: 0.02 });
    m.fin(b, [826, 940, side * 74, 13], [918, 966, side * 96, 30], [5.5, 1.3], metre);
    m.fin(b, [846, 936, side * 76, -12], [920, 956, side * 92, -25], [4.6, 1.2], metre, { paint: m.mane });
  });
  // Missiles stand in cells on the back of the tail, beside its radiators.
  m.cells(b, hull, [806, 846], [0.7, 0.82], 8, 5, { lift: 3.4 });
  m.vents(b, hull, [918, 966], [0.7, 0.84], 9, { lift: 2 });
  m.vents(b, hull, [232, 268], [0.79, 0.89], 6, { lift: 3.8 });
  m.sentries(b, hull, [866, 890], 0.86, 3.4, { lift: 3.4 });
  m.sentries(b, hull, [740, 916], 0, 3.4, { lift: 3 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.55, plates: [8, 3.2], gloss: 1.6, sheen: 0x86a8e0 },
  glow: 0x7db4ff,
  drives: [m.halo(1000, 0, 0, drives.r), m.halo(1000, drives.y, 0, drives.r)],
  close: [
    { label: 'Weapon drums', pose: [at(310), 50 * U, 4 * U, 2.45, 1.2, 140] },
    { label: 'Waist', pose: [at(560), 0, 4 * U, 2.75, 1.1, 150] },
  ],
  guns: { name: 'Particle cannons', bolt: 'plasma', color: 0x9cc8ff },
};
