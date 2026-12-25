import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge, type Bay } from '../docking';
import type { ShipModel } from '../model';
import { at, both, curve, finish, hoop, HullBuilder, slab, tube, turned, U } from '../parts';
import * as m from '../kit-maxolhx';

// The heavy cruiser: a broad beast with three drums on each shoulder, a parted
// muzzle round two railguns, and three long engines on short pylons. A hangar
// runs through her from side to side behind the shoulders.
const metres = 700,
  metre = 1000 / metres;
const hull: m.Body = {
  knots: [
    [70, 24, 14, -28, -7, 2.6, 2.4],
    [130, 34, 23, -35, -6, 2.6, 2.3],
    [185, 33, 26, -35, -4, 2.6, 2.2],
    [250, 49, 37, -42, -2, 2.6, 2.1],
    [330, 60, 45, -47, -1, 2.7, 2.1],
    [420, 58, 43, -46, -1, 2.7, 2.1],
    [500, 50, 35, -39, 0, 2.6, 2.2],
    [560, 48, 33, -36, 0, 2.6, 2.3],
    [620, 50, 33, -36, 0, 2.6, 2.3],
    [700, 48, 32, -33, 0, 2.5, 2.3],
    [800, 38, 27, -28, 0, 2.4, 2.2],
    [880, 25, 19, -20, 0, 2.3, 2.2],
    [905, 20, 15, -16, 0, 2.2, 2.1],
  ],
};
// The two halves of the muzzle, each flat on the inside.
const upper: m.Body = {
  knots: [
    [10, 11, 8, 1, 2, 2.2, 5],
    [22, 20, 13, -1, 2, 2.4, 6],
    [70, 31, 21, -2, 2, 2.6, 6],
    [130, 37, 26, -2, 2, 2.7, 6],
    [186, 36, 28, -2, 2, 2.7, 6],
  ],
};
const lower: m.Body = {
  knots: [
    [16, 9, -14, -21, -16, 5, 2.2],
    [30, 18, -13, -28, -16, 6, 2.2],
    [80, 29, -13, -36, -16, 6, 2.2],
    [140, 34, -12, -39, -16, 6, 2.2],
    [190, 32, -12, -38, -16, 6, 2.2],
  ],
};
const guns = { y: 9.5, z: -7.4, size: 4.2 };
const engine = { s0: 636, r: 21, top: 65, side: 70, low: -14 };
const collar = { s: 466, z: -42.6 };

// The hangar and its three pads. A Panther fills most of the way across, and
// neighbours point to opposite sides so that two can leave at the same time.
const hold = { s: [524, 608] as [number, number], floor: -14.2, roof: 14.2, half: 42 };
const pads = [538.5, 566, 593.5];
const bays: Bay[] = pads.map((s, i) => {
  const out = i % 2 ? -1 : 1;
  return {
    kind: 'pad',
    id: `pad-${i + 1}`,
    name: ['Forward pad', 'Middle pad', 'Aft pad'][i],
    at: [at(s), 0, hold.floor * U],
    out: [0, 0, 1],
    ahead: [0, out, 0],
    room: { fore: 25.5, aft: 25.5, half: 9, clear: 0, height: 17 },
    lane: [[at(s), out * 110, 4], [at(s), out * 42, 0.5]],
  };
});

function muzzle(b: HullBuilder, bores: Vec3[]) {
  const cut = { m: metre, along: 4, across: 6, fit: 0.24 };
  m.core(b, upper, m.under, { step: 28, n: 24 });
  m.core(b, lower, m.under, { step: 28, n: 24 });
  m.armour(b, upper, { s: [13, 172], v: [0.58, 1.42], rake: [0, 22], nose: 0.3, lift: [1.4, 3.6] }, { ...cut, seed: 2 });
  m.armour(b, upper, { s: [64, 186], v: [0.74, 1.26], rake: [-16, 26], nose: 0.6, lift: [3.4, 6.4], paint: m.mane }, { ...cut, across: 4, seed: 5, clear: 0.24 });
  m.hide(b, upper, { s: [96, 176], v: [0.955, 1.045], nose: 1, tail: 0.4, lift: [6.6, 9.4], rows: 8, cols: 2 });
  m.armour(b, lower, { s: [20, 96], v: [-0.4, 0.4], rake: [0, 14], nose: 0.3, lift: [1.2, 3], paint: m.mane }, { ...cut, along: 2, seed: 8 });
  m.armour(b, lower, { s: [99, 182], v: [-0.41, 0.41], rake: [14, 14], lift: [1.4, 3.6], paint: m.coat }, { ...cut, along: 2, seed: 11 });
  m.vents(b, upper, [124, 162], [0.8, 0.89], 7, { lift: 5.4 });
  m.slit(b, upper, [80, 156], [0.505, 0.575], { slant: 0.05, lid: 4.4, lift: 1 });
  m.whiskers(b, lower, 58, 0.42, 3, 62);
  m.ports(b, lower, [104, 172], 0.36, 14, 1.3 * metre, { lift: 3.8, skip: 5 });
  // The throat glows a dull red behind the guns.
  turned(b, 0, guns.z, [[66, 9], [66.4, 8]], 0xb3160a, { n: 14, squash: 0.5, glow: 0.9 });
  both((side) => {
    bores.push(m.railgun(b, 72, side * guns.y, guns.z, guns.size, 72, { breech: 12, braces: 7, level: true }));
    // Sabre teeth clasp the two halves, each in a socket.
    tube(b, curve([[22, side * 18, 6], [16, side * 21, -4], [19, side * 21.5, -15], [30, side * 20, -26]], 6), [3.4, 3.3, 3.1, 2.5, 1.6, 0.4], m.steel, { n: 7 });
    slab(b, 17, 31, side * 18.6, 6.4, 3, 10, m.mane, { round: 1.8 });
    // Pistons in the corner of the jaw, and the lines that feed the guns.
    for (const [s, y] of [[52, 23.4], [66, 25.8], [82, 27.4]]) {
      tube(b, [[s, side * y, -1], [s + 6, side * (y + 0.4), -8]], 1.7, m.mane, { n: 6 });
      tube(b, [[s + 6, side * (y + 0.4), -8], [s + 11, side * (y + 0.6), -14]], 1, m.steel, { n: 6 });
    }
    for (const z of [-4.4, -7.4, -10.4]) tube(b, [[44, side * 20, z], [70, side * 24, z], [112, side * 31, z]], 0.9, z === -7.4 ? 0x596477 : m.steel, { n: 5 });
  });
}

// The hangar: a lit deck and roof between two frames, open to both sides.
function hangar(b: HullBuilder) {
  const [s0, s1] = hold.s,
    { floor, roof, half } = hold,
    lit = 0x8fa4bd;
  m.deck(b, hull, [s0 - 4, s1 + 4], roof + 0.8, true, m.under, m.mane);
  m.deck(b, hull, [s0 - 4, s1 + 4], floor - 0.8, false, m.under, m.mane);
  slab(b, s0, s1, 0, half * 2, floor - 1.2, floor, 0x59667a, { round: 0.3 });
  slab(b, s0, s1, 0, half * 2, roof, roof + 1.2, 0x465163, { round: 0.3 });
  // End walls with a gallery of windows, doors to the decks and strong frames.
  for (const [wall, turn] of [[s0, 1], [s1, -1]]) {
    slab(b, wall - 0.8, wall + 0.8, 0, half * 2, floor, roof, 0x7d8ca4, { round: 0.3 });
    const s = wall + turn * 0.9;
    for (let i = 0; i <= 6; i++) b.box(at(s + turn * 0.6), (-39 + i * 13) * U, 0, 1.4 * U, 1.6 * U, (roof - floor) * U, m.steel);
    b.box(at(s + turn * 0.7), 0, 4.6 * U, 1.8 * U, half * 2 * U, 0.8 * U, m.steel);
    for (let i = 0; i < 6; i++) {
      const y = -32.5 + i * 13;
      for (const k of [-3.9, -1.3, 1.3, 3.9]) b.box(at(s), (y + k) * U, 8 * U, 0.3 * U, 1.7 * U, 1.5 * U, m.frost, (i + Math.round(k)) % 4 ? 1.1 : 0.4);
      if (i % 2) {
        b.box(at(s), y * U, (floor + 2.4) * U, 0.5 * U, 4 * U, 4.8 * U, m.under);
        b.box(at(s + turn * 0.3), y * U, (floor + 5.4) * U, 0.4 * U, 2 * U, 0.6 * U, m.red, 1.4);
      } else for (const [k, h] of [[-3, 3], [0.4, 2.2], [3.2, 3.6]]) b.box(at(s + turn * 1.4), (y + k) * U, (floor + h / 2) * U, 2.6 * U, 2.4 * U, h * U, k ? 0x596477 : m.mane);
    }
  }
  for (const s of pads) {
    // The marks of a pad, rails for the belly of a Panther, and lamps above.
    for (const k of [-11, 11]) b.box(at(s + k), 0, (floor + 0.1) * U, 0.7 * U, 72 * U, 0.3 * U, lit, 0.4);
    both((side) => {
      b.box(at(s), side * 36 * U, (floor + 0.1) * U, 22 * U, 0.9 * U, 0.3 * U, m.red, 1.2);
      b.box(at(s + side * 3.4), 0, (floor + 0.2) * U, 1 * U, 40 * U, 0.5 * U, m.steel);
    });
  }
  for (const s of [552.2, 579.8]) {
    b.box(at(s), 0, (roof - 0.9) * U, 2.4 * U, half * 1.96 * U, 1.8 * U, m.mane);
    for (let i = 0; i < 6; i++) b.box(at(s), (-32.5 + i * 13) * U, (roof - 1.9) * U, 1.3 * U, 9 * U, 0.4 * U, 0xdcecff, 1.4);
  }
  both((side) => {
    // The mouth: sills, posts, a rolled shutter over it and a row of lamps.
    for (const z of [roof + 2.4, floor - 2.4]) {
      slab(b, s0 - 7, s1 + 7, side * 44, 11, z - 2.6, z + 2.6, m.steel, { round: 1.2 });
      for (let i = 0; i < 9; i++) b.box(at(s0 + 6 + i * 9), side * 49.6 * U, z * U, 2.4 * U, 0.6 * U, 1 * U, i % 4 ? m.frost : m.red, 1.3);
    }
    turned(b, side * 45.5, roof + 7.4, [[s0 - 6, 1.6], [s0 - 5, 3.2], [s1 + 5, 3.2], [s1 + 6, 1.6]], 0x596477, { n: 10 });
    for (const s of [s0 - 4, s1 + 4]) {
      slab(b, s - 4, s + 4, side * 45, 10, floor, roof, m.coat, { round: 1.4 });
      for (const z of [-9, 0, 9]) b.box(at(s), side * 50.2 * U, z * U, 4 * U, 0.6 * U, 3.4 * U, z ? m.mane : m.red, z ? 0 : 1.3);
    }
  });
}

// One long engine: an armoured nacelle, an open coil inside ribs, a second
// nacelle, and petals of armour round the bell.
function nacelle(b: HullBuilder, y: number, z: number, seed: number) {
  const { s0, r } = engine;
  const ring = (s: number, k: number, up = 2): number[] => [s, r * k, r * k, -r * k, 0, up, up];
  const fore: m.Body = { y, z, knots: [ring(s0, 0.05), ring(s0 + 7, 0.28), ring(s0 + 26, 0.6), ring(s0 + 54, 0.86), ring(s0 + 84, 0.95), ring(774, 0.95), ring(779, 0.86)] };
  const aft: m.Body = { y, z, knots: [ring(860, 0.86), ring(866, 0.95), ring(912, 0.96), ring(930, 0.86)] };
  const cut = { m: metre, along: 1, across: 6, fit: 0.17, seed },
    half = { rows: 3, cols: 7 };
  m.core(b, fore, m.mane, { step: 40, n: 18 });
  m.core(b, aft, m.under, { step: 80, n: 12 });
  // Shells in halves, with a gap at the pylon side for the feeds.
  m.armour(b, fore, { ...half, s: [s0 + 40, s0 + 82], v: [0.06, 0.94], rake: [6, 6], lift: [0.7, 1.7], paint: m.mane }, cut);
  m.armour(b, fore, { ...half, s: [s0 + 40, s0 + 82], v: [1.06, 1.94], rake: [6, 6], lift: [0.7, 1.7], paint: m.mane }, { ...cut, seed: seed + 3 });
  m.armour(b, fore, { ...half, rows: 2, s: [s0 + 85, 772], v: [0.06, 0.94], rake: [6, 0], lift: [0.9, 2.1] }, { ...cut, along: 2, fit: 0.24, seed: seed + 6 });
  m.armour(b, fore, { ...half, rows: 2, s: [s0 + 85, 772], v: [1.06, 1.94], rake: [6, 0], lift: [0.9, 2.1] }, { ...cut, along: 2, fit: 0.24, seed: seed + 9 });
  for (const v of [0, 1]) m.vein(b, fore, [s0 + 24, 774], [v, v], 0.8, m.steel, { lift: 1, n: 4 });
  turned(b, y, z, [[s0 + 0.2, r * 0.07], [s0 + 3, r * 0.17], [s0 + 3.4, r * 0.24], [s0 + 6, r * 0.29]], m.steel, { n: 12 });
  // The coil: a lit core inside open ribs, with rails and coolant lines.
  m.sleeve(b, y, z, [[772, r * 0.58], [866, r * 0.58]], m.ion, { n: 12, glow: 1.1 });
  for (let i = 0; i < 8; i++) {
    const s = 784 + i * 10;
    m.sleeve(b, y, z, [[s, r * 0.66], [s + 0.8, r * 0.88], [s + 4.6, r * 0.88], [s + 5.4, r * 0.66]], i % 2 ? m.mane : 0x596477, { n: 12 });
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2,
      [c, d] = [Math.cos(a), Math.sin(a)];
    tube(b, [[768, y + c * r * 0.92, z + d * r * 0.92], [868, y + c * r * 0.92, z + d * r * 0.92]], r * 0.12, m.steel, { n: 6 });
    tube(b, [[764, y + d * r * 1.04, z + c * r * 1.04], [784, y + d * r * 0.9, z + c * r * 0.9], [856, y + d * r * 0.9, z + c * r * 0.9], [874, y + d * r * 1.04, z + c * r * 1.04]], 0.8, 0x8fa4bd, { n: 4 });
  }
  for (const s of [768, 862]) m.sleeve(b, y, z, [[s, r * 0.96], [s, r * 1.1], [s + 6, r * 1.1], [s + 6, r * 0.96]], m.steel, { n: 20 });
  m.armour(b, aft, { ...half, rows: 1, s: [869, 916], v: [0.04, 0.96], lift: [1.2, 1.8], paint: m.mane }, { ...cut, seed: seed + 12 });
  m.armour(b, aft, { ...half, rows: 1, s: [869, 916], v: [1.04, 1.96], lift: [1.2, 1.8], paint: m.mane }, { ...cut, seed: seed + 15 });
  m.feathers(b, [912, 990], y, z, [r * 1.02, r * 1.04], 8, { thick: 1.3, swell: 0.05 });
  m.burner(b, 1000, y, z, r * 0.94, 40, { paint: m.mane, claws: 0, n: 20 });
}

// The strut of an engine: a thick swept vane with seams, and a foot at the hull.
function strut(b: HullBuilder, root: m.Chord, tip: m.Chord, thick: number) {
  const part = (t: number, k: number): m.Chord => [root[0] - (root[1] - root[0]) * 0.05 * k, root[1] + (root[1] - root[0]) * 0.05 * k, root[2] + (tip[2] - root[2]) * t, root[3] + (tip[3] - root[3]) * t];
  m.fin(b, root, tip, [thick * 1.25, thick], metre, { paint: m.mane, lamp: false });
  m.vane(b, part(-0.1, 1), part(0.2, 0.6), [thick * 2.1, thick * 1.7], m.coat);
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  const cut = { m: metre, along: 3, across: 7, fit: 0.22 };
  m.core(b, hull, m.under, { step: 34, n: 26, shrink: 0.985, to: hold.s[0] - 2 });
  m.core(b, hull, m.under, { step: 60, n: 24, shrink: 0.985, from: hold.s[1] + 2 });
  muzzle(b, muzzles);
  hangar(b);
  // Back and belly.
  const back = (s: [number, number], v: number, rake: [number, number], paint: number, seed: number, more: Partial<m.Hide> = {}) =>
    m.armour(b, hull, { s, v: [v, 2 - v], rake, lift: [1.4, 4.2], paint, ...more }, { ...cut, seed, clear: 0.12 });
  const belly = (s: [number, number], v: number, rake: [number, number], paint: number, seed: number, more: Partial<m.Hide> = {}) =>
    m.armour(b, hull, { s, v: [-v, v], rake, lift: [1.4, 4], paint, ...more }, { ...cut, across: 7, seed });
  back([200, 306], 0.72, [20, 24], m.coat, 4);
  back([311, 414], 0.74, [24, 26], m.mane, 5);
  back([419, 512], 0.68, [26, 0], m.coat, 6);
  back([516, 616], 0.66, [0, 0], m.mane, 7, { lift: 2.6, trim: m.pale });
  back([620, 730], 0.62, [0, 28], m.coat, 8);
  back([736, 882], 0.6, [28, 0], m.mane, 10, { lift: [1.2, 3.4] });
  belly([196, 306], 0.32, [14, 20], m.coat, 12);
  belly([311, 430], 0.32, [20, 0], m.mane, 13);
  m.armour(b, hull, { s: [434, 500], v: [0.19, 0.34], lift: [2, 3], paint: m.coat }, { ...cut, along: 2, across: 2, seed: 14 });
  belly([504, 616], 0.34, [0, 0], m.coat, 15, { lift: 2.6, trim: m.pale });
  belly([620, 736], 0.38, [0, 22], m.mane, 16);
  belly([741, 882], 0.38, [22, 0], m.coat, 17, { lift: [1.2, 3.2] });
  m.dock(b, collar.s, collar.z, gauge(metres), { belly: true, wide: 1.6, long: 2.7, drop: 0.7, sag: 0.3 });

  // The gap in the flank from the hangar to the tail is full of machinery.
  m.guts(b, hull, [622, 880], [0.41, 0.57], 28, { size: 8, high: 2.4 });
  m.guts(b, hull, [194, 250], [0.4, 0.66], 8, { size: 7, high: 2.4, seed: 4 });
  for (const [v, r] of [[0.44, 0.9], [0.5, 1.5], [0.56, 0.9]]) m.vein(b, hull, [614, 892], [v, v], r, v === 0.5 ? m.steel : 0x596477);
  m.ports(b, hull, [630, 720], 0.6, 26, 1.3 * metre, { lift: 2.6, skip: 5 });
  m.hackles(b, hull, [330, 512], 7, { high: 9, wide: 0.05 });
  m.cluster(b, hull, 566, 0.82, 12, { lift: 2.6, seed: 8 });
  m.vents(b, hull, [640, 688], [0.72, 0.84], 9, { lift: 3 });
  m.vents(b, hull, [648, 712], [0.13, 0.27], 11, { lift: 3 });
  // Missiles stand in cells on the back, in front of the hangar.
  m.cells(b, hull, [452, 500], [0.72, 0.85], 8, 5, { lift: 4 });
  m.sentries(b, hull, [600, 706], 0.78, 3, { lift: 3.4 });
  m.sentries(b, hull, [340, 800], 0.12, 3, { lift: 3.4 });
  both((side) => {
    const limb = { m: metre, along: 2, across: 7, fit: 0.26 };
    m.fin(b, [150, 214, side * 17, 20], [222, 256, side * 36, 42], [7, 1.8], metre, { lamp: false });
    // The shoulder blades stand above the spine, and each carries a maser.
    const blade = m.brawn(b, [212, 446], side * 25, 24, 19, 27, { peak: 0.44, lift: 3, second: m.mane, scales: 2, cut: { ...limb, along: 3, seed: 40 } });
    const [bs, by, bz] = m.on(blade, 304, side > 0 ? 0.93 : 1.07, 1.6);
    muzzles.push(m.eyeball(b, bs, by, bz, 4.2, [side * 0.2, 1]));
    const shoulder = m.brawn(b, [200, 516], side * 57, -3, 38, 39, { peak: 0.46, lift: 3.6, cut: { ...limb, across: 9, seed: 50 } });
    for (const [i, s] of [286, 350, 414].entries()) {
      const [, y, z] = m.on(shoulder, s, side > 0 ? 0.52 : 1.48, -5);
      const bores = m.drum(b, s, y, z, 24.5, [side, 0.1], { reach: 2.2, turn: i ? 0.42 : 0, n: 20 });
      if (!i) muzzles.push(...bores);
    }
    m.slit(b, shoulder, [450, 490], [0.5, 0.56], { only: side as 1 | -1, lift: 3, slant: -0.02 });
    m.sentries(b, shoulder, [382], side > 0 ? 0.8 : 1.2, 3, { lift: 3 });
  });
  // Three long engines, and the jump drive in the tail between them.
  for (const [i, [y, z]] of [[0, engine.top], [engine.side, engine.low], [-engine.side, engine.low]].entries()) {
    nacelle(b, y, z, 70 + i * 20);
    if (y) {
      strut(b, [672, 770, y * 0.5, z * 0.6], [688, 768, y * 0.76, z * 0.9], 11);
      strut(b, [872, 902, y * 0.24, z * 0.6], [878, 908, y * 0.76, z * 0.9], 7);
    } else {
      strut(b, [672, 770, 0, z * 0.4], [688, 768, 0, z * 0.72], 11);
      strut(b, [872, 902, 0, z * 0.2], [878, 908, 0, z * 0.72], 7);
    }
  }
  for (const [i, s] of [888, 902, 914].entries()) hoop(b, s, 0, 0, 19 - i * 3.4, 1.8, i % 2 ? m.steel : 0x596477, { n: 5, steps: 20 });
  turned(b, 0, 0, [[900, 13], [922, 9], [936, 3]], m.ion, { n: 16, glow: 1.1 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.55, plates: [6.6, 2.8], gloss: 1.6, sheen: 0x86a8e0 },
  glow: 0x7db4ff,
  drives: [m.halo(1000, 0, engine.top, engine.r * 0.94), m.halo(1000, engine.side, engine.low, engine.r * 0.94)],
  bays,
  close: [
    { label: 'Muzzle', pose: [at(70), 0, -4 * U, 0.85, 1.2, 120] },
    { label: 'Hangar', pose: [at(560), 40 * U, 0, 2.75, 1.25, 150] },
  ],
  states: [
    { id: 'patrol', label: 'On patrol' },
    {
      id: 'panthers',
      label: 'Panthers aboard',
      docked: { 'pad-2': 'panther', 'pad-3': 'panther' },
      cargo: [{ ship: 'panther', at: [at(532), 142 * U, 8 * U], yaw: Math.PI / 2 - 0.25, roll: 0.18 }],
      shot: { label: 'Panthers', pose: [at(560), 60 * U, 0, 2.6, 1.15, 170] },
    },
  ],
  guns: { name: 'Railguns', bolt: 'rail', color: 0xa8d0ff },
};
