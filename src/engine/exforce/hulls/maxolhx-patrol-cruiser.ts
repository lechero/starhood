import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge, type Bay } from '../docking';
import type { ShipModel } from '../model';
import { at, both, finish, HullBuilder, slab, tube, turned, U } from '../parts';
import * as m from '../kit-maxolhx';

// The Vortan, a lone hunter. A lowered head, one drum on each shoulder, a thin
// waist and two drives deep in a smooth tail. She sets the style for her family.
const metres = 460,
  metre = 1000 / metres;
const hull: m.Body = {
  knots: [
    [0, 3, -10, -16, -13, 2.2, 2],
    [8, 9, -5, -21, -13, 2.3, 2],
    [45, 20, 5, -26, -11, 2.3, 2],
    [105, 28, 12, -29, -9, 2.3, 2],
    [172, 22, 15, -26, -7, 2.4, 2],
    [225, 35, 23, -30, -5, 2.4, 2],
    [300, 47, 30, -34, -2, 2.4, 1.9],
    [390, 46, 31, -35, -1, 2.5, 2],
    [470, 36, 28, -30, 0, 2.7, 2.6],
    [560, 31, 26, -28, 0, 2.8, 3.2],
    [680, 31, 24, -27, 0, 2.7, 3.2],
    [740, 34, 24, -26, 0, 2.5, 2.6],
    [850, 44, 26, -26, 0, 2.6, 2.4],
    [940, 43, 24, -24, 0, 2.8, 2.7],
    [990, 38, 20, -20, 0, 2.9, 2.8],
  ],
};
const drive = { y: 19.5, z: 0, r: 16.5 };
const collar = { s: 548, z: 27.4 };

// The hangar for two Panthers, one behind the other in the belly of the waist.
// Its deck is overhead: a Panther comes up from below and lands on it with her
// back to the stars, and gravity in the hangar points the way she needs it.
const hold = { s: [496, 726] as [number, number], deck: -6, half: 21 };
const pads = [554, 668];
const bays: Bay[] = pads.map((s, i) => ({
  kind: 'pad',
  id: `pad-${i + 1}`,
  name: i ? 'Aft pad' : 'Forward pad',
  at: [at(s), 0, hold.deck * U],
  out: [0, 0, -1],
  ahead: [1, 0, 0],
  room: { fore: 25.5, aft: 25.5, half: 9, clear: 0, height: 60 },
  lane: [[at(s) - 90, 0, -150], [at(s), 0, -80]],
}));

function hangar(b: HullBuilder, open: boolean) {
  const [s0, s1] = hold.s,
    cut = { m: metre, along: 2, across: 3, fit: 0.3 };
  if (!open) {
    // Four leaves meet on the keel line. A pale edge runs round all of them.
    m.hide(b, hull, { s: [s0 - 2, s1 + 2], v: [-0.29, 0.29], lift: 0.9, paint: m.void_, edge: m.pale });
    for (const [a, c, seed] of [[s0 + 1, (s0 + s1) / 2 - 1.4, 21], [(s0 + s1) / 2 + 1.4, s1 - 1, 22]])
      m.armour(b, hull, { s: [a, c], v: [0.012, 0.28], lift: 2.2, paint: m.mane }, { ...cut, along: 3, seed });
    for (const s of [518, 584, 638, 704]) m.hide(b, hull, { s: [s - 2.5, s + 2.5], v: [0.03, 0.27], lift: 3, paint: m.steel, rows: 1 });
    m.ports(b, hull, [s0 + 6, s1 - 6], 0.315, 26, 2, { lift: 3.4, skip: 4, paint: m.red, tall: 1 });
    return;
  }
  // The deck overhead, with a pale runway and the marks of the two pads on it.
  const lit = 0x8fa4bd,
    z = hold.deck,
    low = -26;
  slab(b, s0, s1, 0, hold.half * 2, z, z + 1.4, 0x59667a, { round: 0.3 });
  for (const s of pads) {
    for (const [k, w] of [[-51, 1.2], [51, 1.2]]) b.box(at(s + k), 0, (z - 0.1) * U, w * U, 34 * U, 0.3 * U, lit, 0.4);
    both((side) => {
      b.box(at(s), side * 17 * U, (z - 0.1) * U, 103 * U, 0.8 * U, 0.3 * U, m.red, 1.2);
      // Rails that take the belly of a Panther.
      slab(b, s - 30, s + 26, side * 5, 2.2, z - 0.9, z + 0.4, m.steel, { round: 0.3 });
      for (const k of [-20, 0, 18]) slab(b, s + k - 2, s + k + 2, side * 8.4, 3, z - 1.6, z + 0.4, 0x596477, { round: 0.3 });
    });
  }
  both((side) => {
    // Walls between frames, with lamps high up and a gallery of windows.
    slab(b, s0, s1, side * (hold.half + 0.9), 1.6, low + 2, z + 1, 0x465163, { round: 0.3 });
    for (let i = 0; i <= 8; i++) {
      const s = s0 + 2 + (i * (s1 - s0 - 4)) / 8;
      slab(b, s - 1, s + 1, side * (hold.half - 0.1), 1, low + 2, z, m.steel, { round: 0.2 });
      if (i < 8) for (const k of [7, 14.4, 21.8]) b.box(at(s + k), side * (hold.half - 0.05) * U, (z - 4.4) * U, 4.4 * U, 0.3 * U, 1 * U, m.frost, i % 3 === 1 ? 0.5 : 1.3);
    }
    slab(b, s0, s1, side * (hold.half - 0.3), 1.2, low + 5, low + 6, m.steel, { round: 0.2 });
    // The lip of the opening and its marker lamps.
    m.armour(b, hull, { s: [s0 - 2, s1 + 2], v: [0.28, 0.42], lift: 2.4, paint: m.coat, only: side as 1 | -1, edge: m.pale }, { ...cut, along: 5, across: 1, seed: 24 });
    slab(b, s0 - 4, s1 + 4, side * (hold.half + 2.4), 4.4, low, low + 3.6, m.steel, { round: 0.8 });
    // The doors stand open, two leaves to a side, folded out on their arms.
    for (const [a, c] of [[s0 + 2, (s0 + s1) / 2 - 2], [(s0 + s1) / 2 + 2, s1 - 2]]) {
      const leaf = (y: number, z0: number, y1: number, z1: number, paint: number) => slabbed(b, a, c, side * y, z0, side * y1, z1, 1.3, paint);
      leaf(hold.half + 4.6, low + 0.6, hold.half + 13, low - 16, m.mane);
      for (const s of [a + 14, (a + c) / 2, c - 14]) {
        tube(b, [[s, side * (hold.half + 2), low + 3], [s, side * (hold.half + 8), low - 9]], 0.9, m.steel, { n: 5 });
        slabbed(b, s - 2, s + 2, side * (hold.half + 3.6), low - 0.2, side * (hold.half + 12), low - 16.2, 0.9, m.steel);
      }
    }
  });
  for (const s of [s0 - 1, s1 + 1]) slab(b, s - 1.4, s + 1.4, 0, hold.half * 2 + 4, low + 1, z + 2, 0x59667a, { round: 0.4 });
}
// A flat leaf between two edges that run along the ship, so many thousandths thick.
function slabbed(b: HullBuilder, s0: number, s1: number, y0: number, z0: number, y1: number, z1: number, thick: number, paint: number) {
  const d = Math.hypot(y1 - y0, z1 - z0),
    [ny, nz] = [(-(z1 - z0) / d) * thick * 0.5, ((y1 - y0) / d) * thick * 0.5];
  const loop = (s: number): Vec3[] => ([[y0 + ny, z0 + nz], [y1 + ny, z1 + nz], [y1 - ny, z1 - nz], [y0 - ny, z0 - nz]]).map(([y, z]) => [at(s), y * U, z * U]);
  b.loft([loop(s0), loop(s1)], paint, m.steel);
}

// The tail: two drives deep under a hood. The blue shows from behind, and at
// the sides only through a slot.
function tail(b: HullBuilder) {
  const lining = { s: [930, 986] as [number, number], lift: -1.4, paint: m.under, flush: true, rows: 3 };
  m.hide(b, hull, { ...lining, v: [0.56, 1.44] });
  m.hide(b, hull, { ...lining, v: [-0.44, 0.44] });
  both((side) => {
    m.burner(b, 1000, side * drive.y, drive.z, drive.r, 40, { claws: 7, n: 24 });
    turned(b, side * drive.y, drive.z, [[930, drive.r * 0.8], [948, drive.r * 1.14], [962, drive.r * 1.14]], m.mane, { n: 20 });
    // Coolant lines from the hull to the bell.
    for (const a of [0.5, 1.1, 2.0, 2.6]) for (const up of [1, -1]) {
      const [c, d] = [Math.cos(a) * side, Math.sin(a) * up];
      tube(b, [[932, side * drive.y + c * 12, d * 12], [952, side * drive.y + c * 19, d * 19], [972, side * drive.y + c * 17.6, d * 17.6]], 0.9, m.steel, { n: 5 });
    }
  });
  // A sensor boom between the drives listens to what is behind her.
  slab(b, 934, 980, 0, 5, -13, 13, m.mane, { round: 1.6 });
  turned(b, 0, 0, [[976, 3], [984, 2.6], [985, 1.6], [997, 1.1], [998, 0.5]], m.steel, { n: 8 });
  for (const z of [9, -9]) b.box(at(981), 0, z * U, 1 * U, 2 * U, 2 * U, m.red, 1.5);
}

function geometry(open = false) {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  const cut = { m: metre, along: 3, across: 8 },
    inner = { step: 22, n: 28, shrink: 0.985 };
  if (open) {
    m.core(b, hull, m.under, { ...inner, to: hold.s[0] });
    m.deck(b, hull, hold.s, hold.deck + 1, true, m.under);
    m.core(b, hull, m.under, { ...inner, from: hold.s[1], to: 934 });
  } else m.core(b, hull, m.under, { ...inner, to: 934 });
  m.visage(b, hull, [0, 172], { whiskers: 3, eye: [0.36, 0.84], open: 0.07, cut: { ...cut, along: 4, across: 6, fit: 0.3, seed: 2 } });
  // Back shells from the nape to the tail, then the belly.
  const back = (s: [number, number], v: number, rake: [number, number], paint: number, seed: number, more: Partial<m.Hide> = {}) =>
    m.armour(b, hull, { s, v: [v, 2 - v], rake, lift: [1.2, 3.6], paint, ...more }, { ...cut, seed, clear: 0.14 });
  back([188, 292], 0.68, [18, 20], m.coat, 4);
  back([296, 398], 0.7, [22, 26], m.mane, 5);
  back([402, 494], 0.64, [28, 0], m.coat, 6);
  m.armour(b, hull, { s: [498, 598], v: [0.62, 0.77], lift: [1.6, 2.8], paint: m.mane }, { ...cut, across: 2, seed: 9 });
  back([602, 700], 0.62, [0, 24], m.coat, 7);
  back([704, 806], 0.62, [26, 30], m.mane, 8);
  back([810, 902], 0.6, [32, 24], m.coat, 10);
  back([906, 987], 0.58, [24, 0], m.mane, 11, { lift: [1, 2.4], trim: m.pale });
  const belly = (s: [number, number], v: number, rake: [number, number], paint: number, seed: number, more: Partial<m.Hide> = {}) =>
    m.armour(b, hull, { s, v: [-v, v], rake, lift: [1, 3], paint, ...more }, { ...cut, across: 7, seed });
  belly([170, 330], 0.4, [14, 18], m.coat, 12);
  belly([336, 488], 0.38, [18, 0], m.mane, 13);
  belly([734, 806], 0.4, [0, 18], m.coat, 14);
  belly([810, 902], 0.42, [18, 14], m.mane, 15);
  belly([906, 987], 0.42, [14, 0], m.coat, 16, { lift: [1, 2.4] });
  if (!open) m.armour(b, hull, { s: [hold.s[0], hold.s[1]], v: [0.325, 0.42], lift: 1.6, paint: m.coat }, { ...cut, along: 5, across: 1, seed: 17 });
  hangar(b, open);
  tail(b);
  m.dock(b, collar.s, collar.z, gauge(metres), { wide: 1.6, long: 2.7, drop: 0.7, sag: 0.3 });

  // The flank gap runs from the shoulder to the drives. Long tanks lie in it at
  // the waist, for she hunts far from any star carrier.
  m.guts(b, hull, [470, 900], [0.44, 0.6], 54, { size: 8, high: 2.2 });
  m.vein(b, hull, [450, 940], [0.455, 0.455], 1.2, m.steel);
  m.vein(b, hull, [450, 940], [0.585, 0.585], 0.9, 0x596477);
  m.ports(b, hull, [750, 880], 0.52, 18, 1.3 * metre, { lift: 1, skip: 5 });
  both((side) => {
    const only = side as 1 | -1;
    const limb = { m: metre, along: 2, across: 7, fit: 0.36 };
    for (const s of [500, 612]) {
      const [, y, z] = m.on(hull, s + 50, side > 0 ? 0.525 : 1.475, 1.4);
      turned(b, y, z, [[s, 0.6], [s + 2, 2.6], [s + 7, 4.4], [s + 14, 5], [s + 88, 5], [s + 95, 4.4], [s + 100, 2.6], [s + 102, 0.8]], m.coat, { n: 14 });
      for (const k of [18, 50, 82]) m.sleeve(b, y, z, [[s + k - 2, 4.9], [s + k - 2, 5.7], [s + k + 2, 5.7], [s + k + 2, 4.9]], m.steel, { n: 14 });
      tube(b, [[s + 101, y, z], [s + 106, y - side * 1.5, z], [s + 111, y - side * 4, z]], 1.3, m.steel, { n: 5 });
    }
    // Jowls behind the eyes give the head its width.
    m.brawn(b, [96, 190], side * 21, -14, 13, 13, { peak: 0.45, lift: 1.6, scales: 2, cut: { ...limb, along: 1, across: 5, seed: 40 } });
    m.fin(b, [130, 196, side * 13, 12], [198, 228, side * 28, 32], [5, 1.4], metre, { lamp: false });
    // The shoulder blades stand above the spine, and each carries a maser.
    const blade = m.brawn(b, [212, 476], side * 19, 14, 16, 25, { peak: 0.42, lift: 2.6, cut: { ...limb, across: 6, seed: 44 } });
    const [bs, by, bz] = m.on(blade, 316, side > 0 ? 0.93 : 1.07, 1.4);
    muzzles.push(m.eyeball(b, bs, by, bz, 4.8, [side * 0.2, 1]));
    const shoulder = m.brawn(b, [200, 492], side * 42, -3, 32, 28, { peak: 0.44, lift: 3, cut: { ...limb, along: 3, across: 8, seed: 50 } });
    const [, y, z] = m.on(shoulder, 334, side > 0 ? 0.52 : 1.48, -5);
    muzzles.push(...m.drum(b, 334, y, z, 28, [side, 0.14], { reach: 2.3, n: 28 }));
    m.slit(b, shoulder, [400, 440], [0.5, 0.55], { only, lift: 2.8, slant: -0.02 });
    // Haunches, with a low blade laid back on each.
    const haunch = m.brawn(b, [690, 960], side * 30, 0, 22, 21, { peak: 0.5, lift: 2.6, paint: m.mane, second: m.coat, v: [0.12, 0.95], cut: { ...limb, across: 6, seed: 60 } });
    m.sentries(b, haunch, [780], side > 0 ? 0.76 : 1.24, 3.6, { lift: 2 });
    m.fin(b, [838, 940, side * 48, 6], [922, 966, side * 67, 17], [5, 1.3], metre);
  });
  m.sentries(b, hull, [452], 0, 3.6, { lift: 3 });
  m.sentries(b, hull, [776], 0, 3.6, { lift: 2.6 });
  m.hackles(b, hull, [400, 496], 4, { high: 7, wide: 0.06 });
  m.hackles(b, hull, [606, 800], 8, { high: 7, wide: 0.055 });
  m.vents(b, hull, [716, 772], [0.72, 0.83], 8, { lift: 3 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry: () => geometry(),
  skin: { seams: 0.55, plates: [9, 3.4], gloss: 1.6, sheen: 0x86a8e0 },
  glow: 0x7db4ff,
  drives: [m.halo(1000, drive.y, drive.z, drive.r)],
  close: [
    { label: 'Weapon drum', pose: [68, 28, 0, 2.5, 1.1, 130] },
    { label: 'Head', pose: [150, 0, 0, 0.9, 1.15, 130] },
  ],
  states: [
    { id: 'patrol', label: 'On patrol' },
    {
      id: 'hangar',
      label: 'Hangar open',
      geometry: () => geometry(true),
      bays,
      docked: { 'pad-2': 'panther' },
      cargo: [{ ship: 'panther', at: [at(452), -34 * U, -96 * U], yaw: -0.12, roll: Math.PI - 0.3 }],
      shot: { label: 'Hangar', pose: [at(585), 0, -12, 2.75, 2.45, 200] },
    },
  ],
  guns: { name: 'Particle cannons', bolt: 'plasma', color: 0x9cc8ff },
};
