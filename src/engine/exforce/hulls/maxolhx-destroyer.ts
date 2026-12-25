import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge } from '../docking';
import type { ShipModel } from '../model';
import { at, both, finish, HullBuilder, slab, tube, U } from '../parts';
import * as m from '../kit-maxolhx';

// The Herva class, the lightest cat of the family, drawn as she is about to
// jump: head low, back arched, haunches bunched under three large drives. One
// long railgun lies under the whole forward half and reaches past her nose.
const metres = 380,
  metre = 1000 / metres;
const hull: m.Body = {
  knots: [
    [22, 4, -23, -31, -28, 2.2, 2],
    [34, 11, -17, -37, -28, 2.3, 2],
    [80, 23, -8, -42, -25, 2.3, 2],
    [140, 29, 1, -42, -20, 2.3, 2],
    [200, 23, 9, -36, -13, 2.4, 2],
    [265, 32, 23, -32, -5, 2.4, 2],
    [345, 43, 40, -27, 4, 2.4, 2],
    [440, 42, 54, -17, 15, 2.6, 2],
    [540, 37, 61, -7, 24, 2.9, 2],
    [640, 36, 58, -7, 22, 2.8, 2],
    [750, 42, 46, -19, 12, 2.5, 2.2],
    [850, 42, 33, -30, 2, 2.5, 2.3],
    [920, 34, 22, -29, -2, 2.4, 2.3],
    [956, 24, 14, -24, -3, 2.3, 2.2],
  ],
};
// The gun deck under the belly, from the throat to the breech.
const cradle: m.Body = {
  knots: [
    [150, 4, -34, -52, -44, 2, 2],
    [185, 10, -28, -60, -45, 2.4, 2.4],
    [330, 15, -14, -62, -42, 2.6, 2.6],
    [500, 16, 0, -52, -30, 2.6, 2.6],
    [610, 10, 0, -34, -18, 2.4, 2.4],
    [660, 3, -4, -20, -12, 2, 2],
  ],
};
const gun = { z: -53, size: 7 };
// Three drives in a triangle, each in a tail of its own.
const drive = { r: 20.5, spots: [[0, 27], [28.5, -20], [-28.5, -20]] as const };
const collar = { s: 568, z: 61.6 };

function tail(b: HullBuilder, y: number, z: number) {
  const { r } = drive;
  const body: m.Body = {
    y,
    z,
    knots: [
      [800, 7, 7, -7, 0, 2, 2, -y * 0.5],
      [838, r * 0.86, r * 0.86, -r * 0.86, 0, 2.1, 2.1, -y * 0.2],
      [890, r * 1.16, r * 1.16, -r * 1.16, 0, 2.2, 2.2, 0],
      [938, r * 1.18, r * 1.18, -r * 1.18, 0, 2.2, 2.2, 0],
      [968, r * 1.05, r * 1.05, -r * 1.05, 0, 2, 2, 0],
    ],
  };
  m.core(b, body, m.under, { step: 20, n: 24 });
  const cut = { along: 2, across: 5, m: metre, fit: 0.4 };
  m.armour(b, body, { s: [832, 896], v: [-0.45, 0.45], nose: 0.3, lift: [0.8, 2.6], paint: m.mane, cols: 14 }, { ...cut, seed: 31 });
  m.armour(b, body, { s: [832, 896], v: [0.55, 1.45], nose: 0.3, lift: [0.8, 2.6], paint: m.coat, cols: 14 }, { ...cut, seed: 32 });
  // A slim waist of pipes shows between the shell and the feathers.
  for (let i = 0; i < 12; i++) {
    const v = (i + 0.5) / 6;
    m.stud(b, body, 904, v, [9, 3.2, 1.4], i % 3 ? m.mane : m.steel);
  }
  m.feathers(b, [908, 984], y, z, [r * 1.2, r * 1.16], 9, { turn: z > 0 ? 0.25 : 0.75, swell: 0.05, thick: 1.5 });
  m.burner(b, 1000, y, z, r, 30, { claws: 6, n: 22 });
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  const cut = { along: 3, across: 8, m: metre };
  m.core(b, hull, m.under, { step: 22, n: 28, shrink: 0.985 });
  m.visage(b, hull, [22, 200], { eye: [0.3, 0.8], open: 0.08, slant: 0.05, whiskers: 3, cut: { ...cut, along: 4, across: 6, fit: 0.3, seed: 2 } });
  // The arched back, each shell rising over the next. Room is left on the
  // crown for the raised hackles, and at the top of the arch for the collar.
  const back = (s: [number, number], v: number, rake: [number, number], paint: number, seed: number, more: Partial<m.Hide> = {}) =>
    m.armour(b, hull, { s, v: [v, 2 - v], rake, lift: [1.2, 4.2], paint, ...more }, { ...cut, seed, clear: 0.16 });
  back([214, 330], 0.66, [18, 24], m.coat, 4);
  back([336, 440], 0.62, [26, 26], m.mane, 5);
  back([444, 506], 0.64, [28, 0], m.coat, 6);
  m.armour(b, hull, { s: [510, 630], v: [0.64, 0.775], lift: [2, 3.4], paint: m.coat }, { ...cut, across: 2, seed: 9 });
  back([634, 692], 0.64, [0, 28], m.mane, 10);
  back([698, 800], 0.64, [30, 30], m.mane, 7);
  back([806, 934], 0.62, [32, 0], m.coat, 8, { lift: [1.2, 3.4], tail: 0.35, trim: m.pale });
  m.hackles(b, hull, [262, 494], 7, { high: 12, wide: 0.055 });
  m.hackles(b, hull, [640, 860], 7, { high: 9, wide: 0.05 });
  m.dock(b, collar.s, collar.z, gauge(metres), { wide: 1.55, long: 2.85, drop: 0.6, sag: 0.3 });
  const belly = { ...cut, across: 6, along: 4 };
  m.armour(b, hull, { s: [212, 420], v: [0.06, 0.36], rake: [10, 0], lift: [1, 3], paint: m.mane }, { ...belly, across: 4, seed: 11 });
  m.armour(b, hull, { s: [430, 640], v: [0.06, 0.34], lift: [1, 3] }, { ...belly, across: 4, seed: 12 });
  m.armour(b, hull, { s: [650, 762], v: [-0.38, 0.38], rake: [24, 20], lift: [1, 3.4], paint: m.mane }, { ...belly, seed: 13 });
  m.armour(b, hull, { s: [768, 900], v: [-0.36, 0.36], rake: [20, 0], tail: 0.4, lift: [1, 3.4] }, { ...belly, seed: 14 });
  // Radiators on the belly between the haunches.
  m.vents(b, hull, [690, 748], [0.08, 0.24], 9, { lift: 2.6 });
  m.sentries(b, hull, [672, 786], 0, 4.2, { lift: 3 });

  // The long gun in its cradle.
  m.core(b, cradle, m.under, { step: 30, n: 20 });
  m.armour(b, cradle, { s: [172, 262], v: [0.24, 0.74], nose: 0.6, lift: [1, 2.6], paint: m.mane }, { ...cut, along: 2, across: 5, seed: 20 });
  m.armour(b, cradle, { s: [266, 356], v: [0.24, 0.74], lift: [1, 2.8], paint: m.coat }, { ...cut, along: 2, across: 5, seed: 21 });
  m.armour(b, cradle, { s: [466, 566], v: [0.2, 0.74], tail: 0.5, lift: [1, 3], paint: m.coat }, { ...cut, along: 2, across: 5, seed: 22 });
  // The coils of the gun stand open amidships, in a frame on each side.
  for (let i = 0; i < 9; i++) m.hide(b, cradle, { s: [362 + i * 11, 368.5 + i * 11], v: [0.16, 0.7], lift: [2.4, 3.2], paint: i % 2 ? m.mane : 0x596477, rows: 1, cols: 6 });
  for (const v of [0.24, 0.5]) m.vein(b, cradle, [356, 470], [v, v], 1.5, m.steel, { lift: 3.4 });
  m.ports(b, cradle, [364, 460], 0.38, 8, 3.4, { lift: 1.2, paint: m.red, glow: 1.5, tall: 2 });
  muzzles.push(m.railgun(b, 232, 0, gun.z, gun.size, 232, { breech: 40, braces: 13 }));
  // Two yokes hold the rails off the chin, and coolant runs to the first one.
  for (const s of [70, 128]) {
    slab(b, s, s + 14, 0, 11, gun.z - 9, -34, m.mane, { round: 2 });
    slab(b, s + 3, s + 11, 0, 15, gun.z - 6, gun.z + 6, m.coat, { round: 1.6 });
  }
  both((side) => tube(b, [[232, side * 6, gun.z + 7], [180, side * 6.4, gun.z + 8], [138, side * 6, gun.z + 6], [84, side * 6, gun.z + 6]], 1.1, m.steel, { n: 5 }));

  // Flanks: gill doors for ship-killers in a dark trench, as long as a missile
  // and as wide as one, and the working parts of the ship fore and aft of them.
  m.doors(b, hull, [470, 554], [0.41, 0.59], 3, { slant: 20, lift: 0.6 });
  m.guts(b, hull, [205, 462], [0.42, 0.6], 30, { size: 8, high: 2.2 });
  m.guts(b, hull, [566, 690], [0.4, 0.6], 18, { size: 8, high: 2.2, seed: 6 });
  m.vein(b, hull, [430, 700], [0.62, 0.62], 1.1, m.steel);
  m.vein(b, hull, [430, 700], [0.385, 0.385], 0.9, 0x596477);
  m.ports(b, hull, [572, 660], 0.5, 14, 1.3 * metre, { lift: 1, skip: 5 });
  both((side) => {
    const only = side as 1 | -1;
    const limb = { m: metre, along: 2, across: 7, fit: 0.36 };
    m.brawn(b, [112, 220], side * 23, -25, 14, 14, { peak: 0.45, lift: 1.8, scales: 2, cut: { ...limb, across: 5, along: 1, seed: 40 } });
    m.fin(b, [150, 220, side * 13, 5], [226, 262, side * 32, 28], [6, 1.6], metre, { lamp: false });
    // The shoulder blade stands above the spine and carries a maser.
    const blade = m.brawn(b, [232, 452], side * 19, 26, 15, 25, { peak: 0.45, lift: 2.6, cut: { ...limb, across: 6, seed: 44 } });
    const [bs, by, bz] = m.on(blade, 330, side > 0 ? 0.94 : 1.06, 1.6);
    muzzles.push(m.eyeball(b, bs, by, bz, 5.4, [side * 0.18, 1]));
    const shoulder = m.brawn(b, [214, 456], side * 38, -2, 26, 25, { peak: 0.42, lift: 3, cut: { ...limb, seed: 50 } });
    const [, y, z] = m.on(shoulder, 316, side > 0 ? 0.55 : 1.45, -4);
    muzzles.push(...m.drum(b, 316, y, z, 21, [side, 0.24], { guns: 1, reach: 2.7, bore: 0.2 }));
    const haunch = m.brawn(b, [606, 950], side * 48, -2, 36, 38, { peak: 0.42, lift: 3.6, paint: m.mane, second: m.coat, v: [-0.3, 1.1], cut: { ...limb, along: 3, across: 9, seed: 60 } });
    m.slit(b, haunch, [706, 776], [0.56, 0.62], { only, slant: 0.03, lift: 3.4 });
    m.sentries(b, haunch, [848], side > 0 ? 0.74 : 1.26, 4.2, { lift: 2.6 });
    // A short blade laid back on each haunch.
    m.fin(b, [792, 926, side * 54, 27], [900, 958, side * 76, 52], [7, 1.6], metre);
    m.fin(b, [820, 918, side * 60, -28], [900, 944, side * 75, -46], [5, 1.4], metre, { paint: m.mane });
  });
  for (const [y, z] of drive.spots) tail(b, y, z);
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.55, plates: [10, 4], gloss: 1.6, sheen: 0x86a8e0 },
  glow: 0x7db4ff,
  drives: [m.halo(1000, 0, 27, drive.r), m.halo(1000, 28.5, -20, drive.r)],
  close: [
    { label: 'Long railgun', pose: [at(150), 0, -34 * U, 0.75, 1.35, 150] },
    { label: 'Missile doors', pose: [at(520), 40 * U, 20 * U, 2.6, 1.15, 130] },
  ],
  guns: { name: 'Railguns', bolt: 'rail', color: 0xa8d0ff },
};
