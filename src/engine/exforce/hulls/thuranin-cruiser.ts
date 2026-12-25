import type { Vec3 } from '../../../lib/astro/kepler';
import type { Halo, ShipModel } from '../model';
import { HullBuilder, U, ball, both, ease, finish, spot, tube, type P2, type P3 } from '../parts';
import { bead, block, bottle, cylinder, drum, garland, head, mark, number, paints, seat, spun, strut, turnTo, turnedFace } from '../kit-thuranin';
import { belt, casing, dock, fitting, gimbal, machinery, over, radiator, railgun, sentry, terrace, trenched, warDrive } from '../kit-thuranin-war';

// The Thuranin cruiser: the sealed head and two drums of a star carrier in
// front of a short thick barrel. Three clamps hold the barrel, and the guns
// grow out of the clamps. No windows, no name, one long number.
const { pale, bone, slate, steel, frame, under, pit, sage, rust, red, lamp, cold } = paints;
const tau = 2 * Math.PI,
  up = Math.PI / 2;
const metres = 480,
  // Units in one metre.
  m = 1000 / metres;

// The barrel swells in the middle, as barrels do. Stations and radii.
const stave = [
  [298, 52],
  [304, 66],
  [322, 79],
  [380, 87],
  [480, 90],
  [600, 89],
  [716, 83],
  [786, 73],
  [808, 66],
];
const girth = (s: number) => ease(stave, s)[1];
// Trenches with the works in them run along both flanks and the keel.
const flank = { half: 13, deep: 16 },
  keel = { half: 17, deep: 13 };
// The deck along the back passes between the jaws of the clamps.
const deck = 98,
  port = 477;

// A clamp: two jaws of six knuckles from a hinge under the keel to a claw
// beside the deck. They are broad and thick at the hinge and slim at the tip.
const mouth = 0.5;
function clamp(b: HullBuilder, s: number, w: number, tall: number) {
  const r = girth(s) - 3;
  const wide = (t: number) => w * (1.08 - 0.34 * t * t),
    high = (t: number) => tall * (1.12 - 0.42 * t * t);
  const from = 0.17 - up,
    to = up - mouth,
    knuckles = 6;
  both((side) => {
    const p = (q: number, h: number, a: number) => spot([s + q, side * (r + h) * Math.cos(a), (r + h) * Math.sin(a)]);
    const row = (t: number, k = 1): Vec3[] => {
      const [a, half, h] = [from + (to - from) * t, (wide(t) / 2) * k, high(t) * k];
      return [p(-half, -3, a), p(-half, h * 0.6, a), p(-half + 6, h, a), p(half - 6, h, a), p(half, h * 0.6, a), p(half, -3, a)];
    };
    const span = (t0: number, t1: number, n: number, paint: number[], k = 1) => {
      const rows = Array.from({ length: n + 1 }, (_, i) => row(t0 + ((t1 - t0) * i) / n, k));
      for (let f = 0; f < 5; f++) b.patch(rows.map((l) => [l[f], l[f + 1]]), paint[f]);
      for (const e of [rows[0], rows[n]]) {
        b.quad(e[0], e[1], e[4], e[5], steel);
        b.quad(e[1], e[2], e[3], e[4], steel);
      }
    };
    // The sinew that shows in the joints.
    span(0, 1, 14, [under, under, frame, under, under], 0.86);
    for (let i = 0; i < knuckles; i++) {
      const [t0, t1] = [(i + 0.045) / knuckles, (i + 0.955) / knuckles],
        tone = [slate, slate, steel, slate, steel, slate][i];
      span(t0, t1, 3, [steel, frame, tone, frame, steel]);
      // A plate on the crown of the knuckle, bolts, and a lamp on each edge.
      const over_ = (t: number, q: number, lift: number) => p(q, high(t) + lift, from + (to - from) * t);
      const [u0, u1, u2] = [t0 + 0.018, (t0 + t1) / 2, t1 - 0.018],
        q = wide(u1) / 2 - 12;
      for (const [v0, v1] of [[u0, u1], [u1, u2]]) b.quad(over_(v0, -q, 1.6), over_(v0, q, 1.6), over_(v1, q, 1.6), over_(v1, -q, 1.6), i === 3 ? bone : [bone, pale][i % 2]);
      for (const [x, y] of [[-q, -q], [q, q]]) for (const [v0, v1] of [[u0, u1], [u1, u2]]) b.quad(over_(v0, x, 1.6), over_(v1, y, 1.6), over_(v1, y * 1.05, -0.4), over_(v0, x * 1.05, -0.4), frame);
      for (const v of [u0, u2]) b.quad(over_(v, -q, 1.6), over_(v, q, 1.6), over_(v, q, -0.4), over_(v, -q, -0.4), frame);
      for (const e of [-1, 1]) {
        const x = e * (wide(u1) / 2 - 3.1),
          h = -high(u1) * 0.2 + 0.5,
          d = 0.9 / r;
        const a = from + (to - from) * u1;
        for (const f of [-0.07, 0.07]) b.quad(p(x - 0.9, high(u1) + h, a + f - d), p(x + 0.9, high(u1) + h, a + f - d), p(x + 0.9, high(u1) + h, a + f + d), p(x - 0.9, high(u1) + h, a + f + d), i % 2 ? lamp : cold, 1.7);
      }
    }
    // The claw: a block that grips the edge of the deck, with a pin for the ram.
    const [y, z] = [side * (r + tall * 0.5) * Math.cos(to), (r + tall * 0.5) * Math.sin(to)];
    casing(b, [[s - w * 0.42, y, z + 2, 6, 9, 3], [s - w * 0.32, y, z + 3, 9, 12, 4], [s + w * 0.32, y, z + 3, 9, 12, 4], [s + w * 0.42, y, z + 2, 6, 9, 3]], (f) => (f === 4 ? pale : bone), slate);
    casing(b, [[s - w * 0.24, y - side * 1.5, z + 15, 4, 2, 1], [s + w * 0.24, y - side * 1.5, z + 15, 4, 2, 1]], steel);
    strut(b, [s - w * 0.46, y, z + 5], [s + w * 0.46, y, z + 5], 3.2, frame, 10);
    // Rams reach over the deck to the other claw.
    for (const q of [-0.2, 0.2]) {
      strut(b, [s + w * q, y - side * 6, z + 10.5], [s + w * q, side * 13, z + 10.5], 2.7, slate, 10);
      strut(b, [s + w * q, side * 14, z + 10.5], [s + w * q, 0, z + 10.5], 1.7, pale, 8);
      spun(b, [[s + w * q - 4, 1.5], [s + w * q - 4, 3.7], [s + w * q + 4, 3.7], [s + w * q + 4, 1.5]], steel, { n: 10, y: side * 14, z: z + 10.5 });
    }
  });
  // The hinge: a pin as long as the clamp is wide, in three thick lugs.
  const z = -(r + tall * 0.66);
  strut(b, [s - w * 0.66, 0, z], [s + w * 0.66, 0, z], 6.4, steel, 14);
  for (const q of [-0.48, 0, 0.48]) casing(b, [[s + w * q - 6, 0, z + 4, 15, 13, 7], [s + w * q + 6, 0, z + 4, 15, 13, 7]], q ? slate : bone, frame);
  for (const e of [-1, 1]) {
    spun(b, [[s + e * w * 0.66, 6.4], [s + e * w * 0.68, 7.6], [s + e * w * 0.72, 7.2], [s + e * w * 0.72, 3.4, pit], [s + e * w * 0.69, 0]], bone, { n: 14, z });
  }
}

// The deck: a long flat ridge with sloping sides. The apron of the docking
// place lies in the middle of it.
function ridge(b: HullBuilder) {
  const rows: [number, number, number, number, number][] = [
    [312, 12, 86, 20, 70],
    [332, 27, deck - 3, 36, 74],
    [344, 30, deck, 40, 74],
    [418, 31, deck, 43, 74],
    [426, 38, deck, 50, 72],
    [528, 38, deck, 50, 72],
    [536, 31, deck, 43, 74],
    [744, 29, deck, 40, 72],
    [760, 26, deck - 3, 36, 66],
    [796, 10, 80, 18, 60],
  ];
  const loop = ([s, w, z, foot, low]: number[]) => ([[-foot, low], [-w, z - 5], [-w + 4, z], [w - 4, z], [w, z - 5], [foot, low]] as P2[]).map(([y, h]) => spot([s, y, h]));
  for (let j = 1; j < rows.length; j++) {
    const [p, q] = [loop(rows[j - 1]), loop(rows[j])];
    for (let i = 0; i < 5; i++) b.quad(p[i], p[i + 1], q[i + 1], q[i], i === 2 ? slate : i % 4 ? bone : j % 2 ? slate : steel);
  }
  // Vents and lamps in the sloping sides, where no clamp is in the way.
  both((side) => {
    for (const [s0, s1] of [[338, 366], [434, 522], [592, 678], [748, 762]])
      for (let s = s0, i = 0; s < s1; s += 4.6, i++) {
        const wall = (t: number, q: number, lift: number) => {
          const row = ease(rows, s + q);
          return spot([s + q, side * (row[3] + (row[1] - row[3]) * t + lift * 0.9), row[4] + (row[2] - 5 - row[4]) * t + lift * 0.45]);
        };
        if (i % 5 === 4) b.quad(wall(0.7, 1, 0.5), wall(0.7, 2.6, 0.5), wall(0.77, 2.6, 0.5), wall(0.77, 1, 0.5), lamp, 1.7);
        else b.quad(wall(0.42, 0, 0.5), wall(0.42, 2, 0.5), wall(0.8, 2, 0.5), wall(0.8, 0, 0.5), pit);
      }
  });

  // Plates on the deck, with a gangway between them.
  for (const [s0, s1, n] of [[372, 422, 3], [534, 586, 3], [688, 742, 3]])
    both((side) => {
      for (let i = 0; i < n; i++) {
        const [p, q] = [s0 + ((s1 - s0) * i) / n, s0 + ((s1 - s0) * (i + 1)) / n];
        block(b, p + 0.7, q - 0.7, side * 14, 22, deck - 1, deck + 0.9, [bone, slate, pale][(i + (s0 > 600 ? 1 : 0)) % 3], { bevel: 0.6 });
        if (i !== 1) block(b, (p + q) / 2 - 4, (p + q) / 2 + 4, side * 15, 7, deck, deck + 1.8, steel, { bevel: 0.5 });
        b.quad(spot([p + 2, side * 1.2, deck + 0.2]), spot([p + 4, side * 1.2, deck + 0.2]), spot([p + 4, side * 2, deck + 0.2]), spot([p + 2, side * 2, deck + 0.2]), lamp, 1.6);
      }
    });

  dock(b, port, deck + 0.6, metres, { long: 3.02, wide: 2.05, figure: '40' });

  // Two rows of missile doors between the second clamp and the third.
  const lid = (s: number, y: number, z: number, l: number, w: number) => [spot([s - l, y - w, z]), spot([s + l, y - w, z]), spot([s + l, y + w, z]), spot([s - l, y + w, z])];
  block(b, 590, 682, 0, 48, deck - 1, deck + 2.4, bone, { bevel: 1.4, top: slate });
  for (let i = 0; i < 7; i++)
    both((side) => {
      const [s, y] = [598 + i * 12.6, side * 10.4];
      terrace(b, [lid(s, y, deck + 2.3, 5.2, 7.6), lid(s, y, deck + 3.3, 5, 7.4), lid(s, y, deck + 3.7, 4.2, 6.6)], [frame, slate], i % 5 === 3 ? bone : pale);
      b.quad(...(lid(s + 2.6, y, deck + 3.85, 0.5, 4.4) as [Vec3, Vec3, Vec3, Vec3]), frame);
      b.quad(...(lid(s, y + side * 9.6, deck + 2.6, 0.8, 0.8) as [Vec3, Vec3, Vec3, Vec3]), i % 3 ? lamp : red, 1.7);
    });
  // The eyes of the ship stand low on the front of the deck.
  casing(b, [[334, 0, deck - 1, 14, 4, 2], [342, 0, deck + 1, 18, 6, 3], [358, 0, deck + 1, 18, 6, 3], [366, 0, deck, 12, 4, 2]], (f) => (f === 4 ? pale : bone), slate);
  for (const y of [-10, 0, 10]) b.quad(spot([336.6, y - 3, deck - 1.4]), spot([336.6, y + 3, deck - 1.4]), spot([339.6, y + 3, deck + 2.4]), spot([339.6, y - 3, deck + 2.4]), 0x1b2f3d);
  ball(b, 352, 0, deck + 8, 5, pale, { n: 14 });
  both((side) => {
    ball(b, 351, side * 12, deck + 7, 2.6, bone, { n: 10 });
    strut(b, [361, side * 9, deck + 6], [364, side * 10, deck + 14], 0.6, steel, 5, 0.2);
  });
  casing(b, [[748, 0, deck + 1, 12, 3, 1], [768, 0, deck - 4, 9, 4, 1]], slate);
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  head(b, { k: 1.78, plain: true, figures: '40183' });

  // The neck: two drums on a shaft, in a cage of struts.
  spun(b, [[174, 30], [306, 30]], under, { n: 24 });
  drum(b, 184, 224, 62, { core: 30, plates: 10, n: 40, lamps: 40 });
  drum(b, 238, 284, 73, { core: 34, plates: 12, n: 44, lamps: 48 });
  for (const [s0, s1, r] of [[172, 190, 42], [218, 244, 45], [278, 306, 48]])
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12,
        c = a + (j % 2 ? 1 : -1) * 0.42;
      strut(b, [s0, r * Math.cos(a), r * Math.sin(a)], [s1, r * Math.cos(c), r * Math.sin(c)], 1.9, j % 2 ? slate : bone, 5);
    }
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * tau) / 8;
    strut(b, [172, 35 * Math.cos(a), 35 * Math.sin(a)], [306, 35 * Math.cos(a), 35 * Math.sin(a)], j % 2 ? 2.6 : 1.7, [sage, steel, rust, steel][j % 4], 6);
  }

  // The barrel under its armour, with the three trenches.
  spun(b, stave.slice(0, 3).map(([s, r]) => [s, r - 3]), frame, { n: 44 });
  trenched(b, stave.map(([s, r]) => [s, r - 3]), 318, 806, [{ a: 0, ...flank }, { a: Math.PI, ...flank }, { a: -up, ...keel }, { a: up, half: 30, deep: 4 }], { n: 44, step: 40 });
  const bays: P2[] = [[322, 374], [422, 475], [478, 531], [581, 633], [636, 689], [739, 794]];
  const hide = turnedFace(stave.map(([s, r]) => [s, r - 3]));
  bays.forEach((bay, i) => {
    const e = (flank.half + 2) / girth(bay[0]),
      f = (keel.half + 2) / girth(bay[0]);
    // The deck covers more of the back amidships.
    const top = i === 0 || i === 5 ? 1.1 : 0.98;
    for (const [a0, a1] of [[e, top], [Math.PI - top, Math.PI - e]] as P2[]) belt(b, hide, bay, [a0, a1], 2, [pale, pale, bone], { m, lift: 4, gap: 2.4, na: 3, turn: i, fit: i === 1 || i === 2 ? [] : [undefined, 'hatch', undefined, 'lamps', 'cover', undefined, 'studs'] });
    for (const [a0, a1] of [[-up + f, -e], [Math.PI + e, 1.5 * Math.PI - f]] as P2[]) belt(b, hide, bay, [a0, a1], 3, [bone, slate, bone, pale], { m, lift: 4, gap: 2.4, na: 3, turn: i, fit: ['vent', undefined, 'studs', 'rungs', undefined, 'hatch', undefined, 'eye'] });
  });
  // The front edge of the armour is a sloping lip in eight parts.
  belt(b, turnedFace(stave.slice(0, 4).map(([s, r]) => [s, r - 1])), [303, 321], [0, tau], 16, [slate, bone, slate], { m, lift: 1.6, gap: 2, na: 3 });
  both((side) => {
    for (const [s0, s1, turn] of [[324, 372, 0], [426, 528, 1], [584, 686, 2], [742, 800, 1]])
      turnTo(b, side > 0 ? 0 : Math.PI, (b) => machinery(b, s0, s1, girth((s0 + s1) / 2) - 3 - flank.deep, girth((s0 + s1) / 2) - 1, flank.half, m, turn));
    // The number of the ship, above the trench.
    for (const s of [448, 505]) fitting(b, over(hide, 4), s, side > 0 ? 0.8 : Math.PI - 0.8, m, s < 480 ? 'cover' : 'hatch');
    number(b, over(hide, 4), 432, side > 0 ? 0.3 : Math.PI - 0.3, '4018392', 11, under, 0.4);
  });
  for (const [s0, s1, turn] of [[326, 370, 2], [430, 524, 3], [588, 682, 0], [744, 800, 1]]) turnTo(b, -up, (b) => machinery(b, s0, s1, girth((s0 + s1) / 2) - 3 - keel.deep, girth((s0 + s1) / 2) - 2, keel.half, m, turn));

  clamp(b, 398, 50, 22);
  clamp(b, 556, 54, 26);
  clamp(b, 714, 50, 22);
  ridge(b);

  both((side) => {
    // Two heavy masers look out of the shoulders of the first clamp.
    muzzles.push(...seat(b, (b) => [gimbal(b, 398, girth(398) + 15, 13)], { roll: -side * 0.86 }));
    // A long twin railgun on each side, from the middle clamp.
    const y = side * 122;
    casing(b, [[528, side * 104, 0, 10, 17, 4], [538, side * 108, 0, 14, 24, 6], [576, side * 108, 0, 14, 24, 6], [592, side * 102, 0, 8, 16, 4]], slate);
    casing(b, [[498, y, 0, 11, 21, 5], [508, y, 0, 17, 27, 8], [600, y, 0, 17, 27, 8], [626, y - side * 5, 0, 9, 17, 5]], (f, j) => (j === 0 ? slate : f === 2 ? pale : f === 4 || f === 6 ? bone : j === 2 ? slate : bone), slate);
    // Its cheek: a raised plate, slots for the heat, a hatch and a lamp.
    const cheek = (s0: number, s1: number, z0: number, z1: number, lift: number, paint: number, glow = 0) => b.quad(...([[s0, z0], [s1, z0], [s1, z1], [s0, z1]].map(([s, z]) => spot([s, y + side * (17 + lift), z])) as [Vec3, Vec3, Vec3, Vec3]), paint, glow);
    cheek(514, 560, -16, 16, 0.5, slate);
    for (let i = 0; i < 6; i++) cheek(518 + i * 6.8, 521 + i * 6.8, -13, 13, 0.8, pit);
    cheek(566, 576, -6, 6, 0.5, slate);
    cheek(567.6, 574.4, -4.4, 4.4, 0.9, bone);
    for (const z of [-9, 0, 9]) cheek(584, 586, z - 1, z + 1, 0.6, z ? lamp : red, 1.7);
    for (const z of [-1, 1]) {
      muzzles.push(railgun(b, 262, 502, y, z * 10.4, 9, { coils: 8 }));
      // Capacitors lie behind the breech.
      for (const q of [-7, 7]) bottle(b, 604, 648, y - side * 4 + q, z * 8, 6, z > 0 ? sage : bone, { n: 10, bands: 2 });
    }
    // Yokes hold the barrels, and an arm from the first clamp holds the yoke.
    for (const s of [314, 392, 456]) {
      for (const z of [-21, 21]) casing(b, [[s, y, z, 13, 2.4, 1], [s + 9, y, z, 13, 2.4, 1]], bone);
      for (const e of [-1, 1]) casing(b, [[s, y + e * 11.4, 0, 2, 19, 0], [s + 9, y + e * 11.4, 0, 2, 19, 0]], e * side > 0 ? slate : steel);
    }
    casing(b, [[386, side * 107, 0, 7, 11, 3], [410, side * 107, 0, 7, 11, 3]], steel);
    tube(b, [[590, side * 112, 14], [610, side * 104, 24], [632, side * 90, 22], [650, side * 78, 12]] as P3[], 2.6, rust, { n: 6 });
  });
  // Point defence on the last clamp.
  for (const a of [up + 0.72, up - 0.72, -up + 0.8, -up - 0.8]) seat(b, (b) => sentry(b, 714, girth(714) + 14, 8), { roll: a - up });

  // The stern: the last hoop of the barrel, a dark well full of bottles, and
  // two round drives held by a yoke above and below.
  spun(b, [[798, 60], [800, 73], [808, 74], [814, 70], [816, 62, frame], [806, 56, pit], [806, 30]], bone, { n: 44 });
  garland(b, cylinder(73.4), 804, 36, 1.8, 1.8, lamp, { skip: 4, h: 0.6 });
  spun(b, [[800, 40], [846, 36], [862, 30, frame], [880, 24], [884, 10, pit], [880, 0]], under, { n: 24 });
  for (const s of [818, 830, 842]) spun(b, [[s, 36], [s, 42], [s + 4, 42], [s + 4, 36]], s === 830 ? steel : slate, { n: 24 });
  const drives: Halo[] = [];
  both((side) => {
    const d = warDrive(b, 836, 1000, side * 48, 0, 44, { n: 36, m, petals: 12 });
    if (side > 0) drives.push(d);
    // The shoulder of the drive goes into the well.
    spun(b, [[806, 26], [826, 32], [838, 40]], steel, { n: 24, y: side * 46 });
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      strut(b, [806, side * 46 + 38 * Math.cos(a), 38 * Math.sin(a)], [840, side * 48 + 38 * Math.cos(a), 38 * Math.sin(a)], 2, i % 2 ? bone : sage, 6);
    }
    for (const z of [-1, 1]) {
      bottle(b, 808, 876, side * 13, z * 49, 10.5, z > 0 ? bone : sage, { n: 14, bands: 3 });
      bottle(b, 806, 846, side * 34, z * 50, 8, z > 0 ? sage : bone, { n: 12, bands: 2 });
      tube(b, [[800, side * 52, z * 44], [832, side * 60, z * 46], [866, side * 58, z * 43], [894, side * 52, z * 41]] as P3[], 2, rust, { n: 6 });
    }
  });
  for (const z of [-1, 1]) {
    // Yokes tie the two drives together, and carry a radiator on edge.
    casing(b, [[886, 0, z * 36, 30, 5, 2], [892, 0, z * 38, 36, 7, 3], [906, 0, z * 38, 36, 7, 3], [912, 0, z * 36, 30, 5, 2]], (f) => (f % 4 === 0 ? slate : steel));
    radiator(b, [[812, 0, z * 60], [840, 0, z * 88], [946, 0, z * 82], [962, 0, z * 46]], 1.8, 9, 0.55);
    radiator(b, [[884, 0, z * 44], [884, 0, z * 46], [960, 0, z * 46], [960, 0, z * 30]], 1.6, 1, 0.1);
    strut(b, [838, 0, z * 88], [948, 0, z * 82], 2.4, bone, 6);
    bead(b, 948, 0, z * 82, 3, red, 1.4);
  }

  // Aerials and a listening dome under the chin of the hull.
  casing(b, [[322, 0, -82, 12, 5, 3], [330, 0, -86, 16, 7, 4], [352, 0, -88, 16, 7, 4], [362, 0, -86, 10, 5, 3]], (f) => (f === 0 ? slate : bone), slate);
  ball(b, 344, 0, -95, 6, pale, { n: 14 });
  for (const y of [-9, 0, 9]) strut(b, [330, y, -91], [318, y * 1.6, -118 + Math.abs(y)], 1, slate, 5, 0.3);
  for (const s of [452, 610]) turnTo(b, -up, (b) => block(b, s, s + 30, 0, 30, girth(s) - 4, girth(s) + 2, slate, { bevel: 1.6 }));
  // Steering jets round both ends of the barrel.
  for (const s of [336, 770]) for (const a of [0.62, Math.PI - 0.62, -0.62, Math.PI + 0.62]) fitting(b, over(hide, 4), s, a, m, 'jets');
  for (const a of [0.24, Math.PI - 0.24, -0.24, Math.PI + 0.24]) mark(b, over(hide, 4), 748, a, 3, 3, red, 1.6, 0.4);
  return { mesh: finish(b, muzzles), drives };
}

export const model: ShipModel = {
  geometry: () => geometry().mesh,
  skin: { seams: 1, plates: [8, 4], gloss: 0.9, sheen: 0x5f8f98 },
  glow: red,
  drives: [[48 * U, 0, 44 * 1.5 * U, -200]],
  close: [
    { label: 'Railguns', pose: [62, 30, 6, 2.45, 1.15, 200] },
    { label: 'Drives', pose: [-160, 0, 0, -0.85, 1.1, 190] },
  ],
  guns: { name: 'Twin railguns and masers', bolt: 'rail', color: 0xff8a5a },
};
