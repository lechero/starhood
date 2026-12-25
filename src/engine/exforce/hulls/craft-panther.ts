import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { at, both, curve, finish, HullBuilder, slab, tube, turned, U, type P3 } from '../parts';
import * as m from '../kit-maxolhx';

// The Panther, a black cat lying low. A long flat body with its shoulders where
// the wings begin, one red slit across the nose and no window. The two drives
// sit deep in the tail so that little light shows. In space, and in a hangar,
// the wings press flat against her sides. In air she spreads them. She lands on
// four paws with a ramp under the tail.
const hull: m.Body = {
  knots: [
    [3, 24, -17, -31, -25, 2.4, 2.4],
    [15, 38, -8, -39, -26, 2.3, 2.3],
    [60, 60, 11, -49, -24, 2.1, 2.4],
    [130, 76, 27, -55, -21, 2.1, 2.6],
    [205, 76, 35, -57, -18, 2.2, 2.7],
    [280, 96, 48, -61, -14, 2.3, 2.8],
    [370, 120, 62, -63, -10, 2.4, 2.9],
    [480, 124, 66, -63, -8, 2.4, 2.9],
    [600, 104, 57, -61, -6, 2.5, 2.9],
    [700, 98, 51, -57, -4, 2.6, 2.8],
    [810, 110, 54, -50, -3, 2.7, 2.7],
    [900, 106, 48, -42, -2, 2.8, 2.6],
    [962, 94, 38, -33, 0, 2.9, 2.7],
  ],
};
// Darker than the warships: a coat that is meant not to be seen.
const pelt = 0x39404c,
  shade = 0x282d37;
const drive = { y: 50, z: 3, r: 26 };
const floor = -122;
const ramp: [P3, P3] = [[664, 0, -52], [840, 0, floor + 3]];
const bay: [number, number] = [660, 880];
type Pose = { spread?: boolean; landed?: boolean };
// A plain block, for the many small things.
const brick = (b: HullBuilder, s0: number, s1: number, y: number, w: number, z0: number, z1: number, paint: number, glow = 0) =>
  b.box(at((s0 + s1) / 2), y * U, ((z0 + z1) / 2) * U, (s1 - s0) * U, w * U, (z1 - z0) * U, paint, glow);
// The step of the seams. She is small, so a hatch on her is one for hands.
const cut = { m: 4.4, seam: 0.26, fit: 0.3 };

function wing(b: HullBuilder, side: number, spread: boolean) {
  // Spread, the wing droops a little. Folded, it is swept back along her side,
  // and most of it lies inside the glove at the shoulder.
  const root: m.Chord = [372, 636, side * 106, 24];
  const mid: m.Chord = spread ? [462, 676, side * 210, 22] : [520, 742, side * 128, 20];
  const tip: m.Chord = spread ? [600, 724, side * 330, 2] : [700, 860, side * 145, 11];
  m.fin(b, root, mid, spread ? [30, 18] : [26, 17], 9, { paint: pelt, lamp: false, ribs: spread ? 2 : 1 });
  m.fin(b, mid, tip, spread ? [18, 6] : [17, 7], 9, { paint: shade, lamp: false, ribs: spread ? 3 : 1 });
  const along = (a: m.Chord, c: m.Chord, h: number, k: number): P3 => {
    const q = a.map((v, i) => v + (c[i] - v) * h);
    return [q[0] + (q[1] - q[0]) * k, q[2], q[3]];
  };
  if (spread) {
    // The hinge, two flaps on the trailing edge and the rail of the inner one.
    tube(b, [along(mid, mid, 0, 0.06), along(mid, mid, 0, 0.96)], [8, 10], m.steel, { n: 6 });
    for (const h of [0.3, 0.72]) tube(b, [along(root, mid, h, 0.62), along(root, mid, h, 1.03)], [5, 7, 2], shade, { n: 5 });
    for (const h of [0.3, 0.7]) tube(b, [along(mid, tip, h, 0.6), along(mid, tip, h, 1.05)], [4, 5, 2], shade, { n: 5 });
  }
  // A slim pod at the tip, with her mark light.
  const [t0, , ty, tz] = tip;
  tube(b, curve([[t0 - 24, ty, tz], [t0 + 40, ty, tz], [t0 + 150, ty, tz]], 3), [1.5, 7, 7, 2], shade, { n: 7 });
  b.box(at(t0 + 96), ty * U, (tz + 6.4) * U, 9, 2, 1.4, side > 0 ? m.red : m.frost, 1.5);
}

// A leg with a broad pad, like a paw, and the well it came out of.
function paw(b: HullBuilder, s: number, y: number, top: number) {
  const out = Math.sign(y);
  brick(b, s - 46, s + 30, y - out * 6, 40, top - 6, top + 4, m.void_);
  slab(b, s - 46, s + 30, y + out * 17, 4, top - 40, top + 2, pelt, { round: 1.6 });
  tube(b, [[s - 16, y - out * 12, top], [s + 6, y + out * 4, (top + floor) / 2 + 4], [s, y, floor + 14]], [9.5, 7.5, 6], m.steel, { n: 7 });
  tube(b, [[s - 40, y - out * 6, top], [s - 2, y + out * 2, (top + floor) / 2]], 3.4, 0x596477, { n: 5 });
  tube(b, [[s + 2, y + out * 3, (top + floor) / 2 + 2], [s, y, floor + 10]], 4, m.pale, { n: 6 });
  slab(b, s - 30, s + 24, y, 34, floor, floor + 11, shade, { round: 4 });
  for (const w of [-11, 0, 11]) brick(b, s - 42, s - 24, y + w, 7, floor, floor + 7, m.steel);
}

// The hold, open at the bottom: a lit roof, benches along the walls and frames.
function hold(b: HullBuilder) {
  m.hide(b, hull, { s: [bay[0], bay[1]], v: [0.36, 0.64], lift: 0, rows: 5, cols: 3, paint: m.under, flush: true });
  const roof = 22;
  m.deck(b, hull, [bay[0], bay[1]], roof, true, m.under, 0x59667a);
  slab(b, bay[0], bay[1], 0, 180, roof - 2, roof, 0x8794a8, { round: 0.6 });
  for (const s of [712, 768, 824]) slab(b, s - 2.5, s + 2.5, 0, 150, roof - 4, roof - 1.8, m.frost, { round: 0.5, glow: 1.3 });
  for (const s of bay) slab(b, s - 3, s + 3, 0, 184, -44, roof, 0x59667a, { round: 1 });
  both((side) => {
    slab(b, bay[0], bay[1], side * 90, 5, -44, roof, 0x6d7a8f, { round: 1 });
    for (let i = 0; i < 5; i++) brick(b, 684 + i * 40, 690 + i * 40, side * 86, 5, -43, roof, m.steel);
    // Jump seats, folded down, each as wide as a soldier in armour.
    for (let i = 0; i < 6; i++) {
      brick(b, 678 + i * 31, 700 + i * 31, side * 79, 14, -27, -23.5, shade);
      brick(b, 678 + i * 31, 700 + i * 31, side * 85.5, 3, -23, 5, pelt);
    }
  });
}

function geometry({ spread = false, landed = false }: Pose = {}) {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  // The core only shows in the gaps between the shells.
  const inner = { step: 60, n: 20, shrink: 0.955 };
  if (landed) {
    m.core(b, hull, m.under, { ...inner, to: bay[0] });
    m.core(b, hull, m.under, { ...inner, from: bay[1] });
    hold(b);
  } else m.core(b, hull, m.under, inner);
  const shell = { rows: 5, cols: 10, edge: 0x5d6a80 };
  // Brow, back and belly.
  m.armour(b, hull, { ...shell, s: [10, 206], v: [0.57, 1.43], rake: [0, 30], nose: 0.25, lift: [3, 6], rows: 7, paint: pelt }, { ...cut, along: 2, across: 6, fit: 0.2, seed: 3 });
  m.hide(b, hull, { ...shell, cols: 7, s: [84, 236], v: [0.8, 1.2], rake: [-34, 40], nose: 0.7, lift: [6, 12], rows: 7, paint: shade });
  m.hide(b, hull, { ...shell, s: [104, 214], v: [0.965, 1.035], nose: 1, tail: 0.6, lift: [11, 17], rows: 7, cols: 2, paint: pelt });
  m.armour(b, hull, { ...shell, s: [238, 428], v: [0.62, 1.38], rake: [36, 44], lift: [2, 8], paint: pelt }, { ...cut, along: 2, across: 6, seed: 4, clear: 0.2 });
  m.armour(b, hull, { ...shell, s: [438, 640], v: [0.62, 1.38], rake: [44, 44], lift: [2, 8], paint: shade }, { ...cut, along: 2, across: 6, seed: 5, clear: 0.2 });
  m.armour(b, hull, { ...shell, s: [650, 800], v: [0.6, 1.4], rake: [44, 40], lift: [2, 7], paint: pelt }, { ...cut, along: 2, across: 6, seed: 6, clear: 0.2 });
  m.armour(b, hull, { ...shell, s: [810, 954], v: [0.6, 1.4], rake: [40, 0], lift: [2, 6], paint: shade, trim: 0x5d6a80 }, { ...cut, along: 2, across: 6, seed: 7 });
  m.armour(b, hull, { ...shell, cols: 8, s: [12, 330], v: [-0.42, 0.42], rake: [0, 24], nose: 0.25, lift: [2, 5], rows: 7, paint: shade }, { ...cut, along: 3, across: 5, fit: 0.3, seed: 8 });
  m.armour(b, hull, { ...shell, cols: 8, rows: 4, s: [340, 646], v: [-0.42, 0.42], rake: [24, 0], lift: [2, 6], paint: pelt }, { ...cut, along: 3, across: 5, fit: 0.3, seed: 9 });
  // The one eye: a slit round the nose from cheek to cheek.
  brick(b, 0, 4, 0, 53, -27, -23.4, m.red, 1.5);
  m.vein(b, hull, [5, 52], [0.5, 0.5], 1.7, m.red, { glow: 1.5, lift: 0.4, n: 4 });
  m.slit(b, hull, [26, 172], [0.48, 0.545], { lid: 5, slant: 0.06, lift: 1.4, paint: pelt });
  // A chin and an upper lip close the nose round it.
  brick(b, 1, 6, 0, 40, -33, -28.4, shade);
  brick(b, 1, 6, 0, 40, -22, -15.6, pelt);
  // Cheeks with a gill behind each, and the working parts along the chine.
  m.hide(b, hull, { s: [52, 226], v: [0.43, 0.475], aft: [0.44, 0.52], nose: 1, tail: 0.4, lift: [2, 6], rows: 7, cols: 2, paint: pelt });
  m.vents(b, hull, [214, 262], [0.46, 0.6], 4, { lift: 1, paint: shade });
  m.guts(b, hull, [262, 372], [0.45, 0.58], 6, { size: 15, high: 5 });
  m.guts(b, hull, [652, 940], [0.44, 0.57], 11, { size: 15, high: 5, seed: 3 });
  for (const v of [0.47, 0.55]) m.vein(b, hull, [646, 940], [v, v], 2.2, v > 0.5 ? m.steel : 0x596477, { n: 4, lift: 3 });
  m.hackles(b, hull, [426, 740], 5, { high: 13, wide: 0.055, edge: 0x5d6a80 });
  m.vents(b, hull, [764, 840], [0.74, 0.86], 6, { lift: 7, paint: shade });
  both((side) => {
    const only = side as 1 | -1;
    // Ears laid back, with the receivers of the stealth field in them.
    m.fin(b, [158, 256, side * 42, 27], [272, 316, side * 80, spread || landed ? 70 : 62], [12, 3], 9, { paint: pelt, lamp: false, ribs: 1 });
    wing(b, side, spread);
    // Shoulder masses with a maser in each wing root.
    const root: m.Body = {
      y: side * 110,
      z: 18,
      knots: [
        [286, 8, 8, -8, 0, 2.2, 2.2, -side * 20],
        [326, 24, 24, -24, 0, 2.3, 2.2, -side * 6],
        [440, 32, 33, -33, 0, 2.3, 2.2, 0],
        [600, 24, 24, -28, 0, 2.3, 2.2, -side * 8],
        [700, 8, 8, -10, 0, 2.2, 2.2, -side * 20],
      ],
    };
    m.core(b, root, m.under, { step: 60, n: 12, shrink: 0.94 });
    m.armour(b, root, { s: [306, 462], v: [0.08, 1.15], rake: [0, 24], nose: 0.4, lift: [2, 7], only, rows: 6, cols: 8, paint: pelt, edge: 0x5d6a80 }, { ...cut, along: 1, across: 5, seed: 12 });
    m.armour(b, root, { s: [470, 676], v: [0.12, 1.1], rake: [24, 0], tail: 0.6, lift: [1.5, 5], only, rows: 6, cols: 8, paint: shade, edge: 0x5d6a80 }, { ...cut, along: 2, across: 4, seed: 14 });
    muzzles.push(m.cannon(b, 384, side * 124, 14, 7, 140, 0x596477));
    turned(b, side * 124, 14, [[330, 12], [342, 15], [366, 15], [372, 12]], shade, { n: 10 });
    // Tail fins, canted out in air and laid down along the tail in a hangar.
    m.fin(b, [772, 936, side * 72, 42], spread || landed ? [890, 976, side * 114, 122] : [884, 968, side * 128, 62], [13, 4], 9, { paint: pelt, lamp: spread || landed ? m.red : false });
    // The drives sit behind a hooded lip with a toothed edge.
    m.burner(b, 984, side * drive.y, drive.z, drive.r, 28, { claws: 0, n: 14 });
    slab(b, 926, 984, side * drive.y, 76, 31, 42, pelt, { round: 4 });
    slab(b, 930, 982, side * drive.y, 76, -35, -26, shade, { round: 3 });
    slab(b, 930, 978, side * (drive.y + 35), 7, -32, 40, shade, { round: 2.4 });
    for (let i = 0; i < 4; i++) {
      const y = side * (drive.y - 27 + i * 18);
      for (const [z0, z1] of [[33, 39], [-33, -28]]) b.loft([[[980, -8.4], [980, 8.4], [999.8, 0.6], [999.8, -0.6]].map(([s, w]): Vec3 => [at(s), (y + w) * U, z0 * U]), [[980, -8.4], [980, 8.4], [999.8, 0.6], [999.8, -0.6]].map(([s, w]): Vec3 => [at(s), (y + w) * U, z1 * U])], z0 > 0 ? pelt : shade, m.steel);
    }
    // Thrusters in fours at the shoulder and the haunch.
    for (const [s, v] of [[318, 0.66], [902, 0.64]])
      for (let i = 0; i < 4; i++) m.stud(b, hull, s + (i % 2) * 9, (side > 0 ? 0 : 2) + side * (v + (i > 1 ? 0.03 : 0)), [6, 6, 10], m.void_);
    // A door for the crew behind the shoulder, with a handhold on each side.
    m.hide(b, hull, { only, s: [676, 712], v: [0.44, 0.58], lift: 5.5, rows: 1, cols: 3, paint: shade, edge: m.pale });
    m.stud(b, hull, 720, side > 0 ? 0.52 : 1.48, [2.6, 12, 8], m.pale);
    m.stud(b, hull, 694, side > 0 ? 0.6 : 1.4, [7, 3, 8], m.red, 1.4);
    // Point defence on the haunches.
    const [, py, pz] = m.on(hull, 742, side > 0 ? 0.7 : 1.3, 6);
    m.pointDefence(b, 742, py, pz, 7, [side * 0.7, 0.7], m.steel, shade);
  });
  slab(b, 926, 984, 0, 24, -30, 35, shade, { round: 5 });
  slab(b, 980, 990, 0, 13, -18, 24, pelt, { round: 3 });
  // Point defence under the chin, where the belly still rises to the nose.
  m.eyeball(b, 74, 0, m.on(hull, 74, 0, 3)[2], 9.5, [0, -1]);
  if (landed) {
    both((side) => {
      paw(b, 250, side * 54, -51);
      paw(b, 612, side * 80, -53);
      // The doors of the hold hang open on each side of the ramp.
      m.armour(b, hull, { ...shell, s: [bay[0], 954], v: [0.22, 0.42], only: side as 1 | -1, lift: [2, 5], rows: 4, cols: 4, paint: shade }, { ...cut, along: 3, across: 2, seed: 17 });
      slab(b, bay[0] + 6, bay[1] - 4, side * 76, 5, -80, -44, pelt, { round: 1.6 });
      for (const s of [690, 770, 850]) brick(b, s - 5, s + 5, side * 72, 5, -76, -40, m.steel);
    });
    m.hide(b, hull, { ...shell, s: [bay[1] + 4, 954], v: [-0.22, 0.22], lift: [2, 5], rows: 3, cols: 6, paint: shade });
    const plank = (lift: number, w: number, paint: number) => {
      const p = ramp.map(([s, , z]) => [at(s), (z + lift) * U]);
      b.quad([p[0][0], -w * U, p[0][1]], [p[0][0], w * U, p[0][1]], [p[1][0], w * U, p[1][1]], [p[1][0], -w * U, p[1][1]], paint);
    };
    plank(4, 46, 0x59667a);
    plank(-3, 46, shade);
    const slope = (t: number, lift: number) => ramp[0][2] + (ramp[1][2] - ramp[0][2]) * t + lift,
      run = ramp[1][0] - ramp[0][0];
    both((side) => {
      tube(b, [[ramp[0][0], side * 46, ramp[0][2]], [ramp[1][0], side * 46, ramp[1][2]]], 5, m.steel, { n: 6 });
      tube(b, [[806, side * 56, -42], [798, side * 48, slope(0.74, 6)]], [4, 4, 2.6, 2.6], m.steel, { n: 6 });
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.6) / 6.4;
        b.box(at(ramp[0][0] + run * t), side * 40 * U, slope(t, 5.4) * U, 3, 1.2, 0.8, m.red, 1.4);
      }
    });
    // Treads, a boot apart.
    for (let i = 0; i < 13; i++) {
      const t = (i + 0.6) / 13.4;
      b.box(at(ramp[0][0] + run * t), 0, slope(t, 4.6) * U, 0.9, 70 * U, 0.7, m.steel);
    }
    slab(b, ramp[1][0] - 3, ramp[1][0] + 8, 0, 90, floor, floor + 6, m.steel, { round: 2 });
  } else {
    // Shut, the ramp is one more shell, and its seam is hard to find.
    m.armour(b, hull, { ...shell, cols: 8, rows: 5, s: [654, 954], v: [-0.4, 0.4], lift: [2, 5], paint: shade }, { ...cut, along: 3, across: 5, fit: 0.3, seed: 10 });
    // The doors over the paws.
    for (const s of [246, 604]) m.hide(b, hull, { s: [s - 34, s + 34], v: [0.17, 0.33], lift: 6.6, rows: 2, cols: 2, paint: shade, edge: 0x5d6a80 });
  }
  turned(b, 0, 0, [[989, 4], [993, 3]], m.red, { n: 8, glow: 1.4 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry: () => geometry(),
  skin: { seams: 0.35, plates: [26, 11], gloss: 1.7, sheen: 0x7f9fd8 },
  glow: 0x7db4ff,
  drives: [[drive.y * U, drive.z * U, 22, at(990)]],
  close: [
    { label: 'Eye slit', pose: [at(140), 0, 0, 0.8, 1.2, 170] },
    { label: 'Tail', pose: [at(860), 0, 8, -0.9, 1.1, 220] },
  ],
  guns: { name: 'Masers', bolt: 'pulse', color: 0x9cc8ff },
  states: [
    { id: 'folded', label: 'Wings folded' },
    { id: 'flight', label: 'In flight', geometry: () => geometry({ spread: true }) },
    {
      id: 'landed',
      label: 'Ramp down',
      dark: true,
      geometry: () => geometry({ landed: true }),
      people: [
        [at(890), 14, floor * U],
        [at(800), -5, (ramp[0][2] + ((ramp[1][2] - ramp[0][2]) * (800 - ramp[0][0])) / (ramp[1][0] - ramp[0][0]) + 5) * U],
      ],
      shot: { label: 'Ramp', pose: [at(800), 0, -30, -0.95, 1.4, 220] },
    },
  ],
};
