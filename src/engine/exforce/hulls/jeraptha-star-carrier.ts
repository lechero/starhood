import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, at, barrel, bell, finish, hoop, tube, turned, U, type P3 } from '../parts';
import { antennas, band, cavity, domeTurret, hide, husk, jade, jaws, joint, mint, outlines, shellPlate, shield, spark, trims, wingCases } from '../kit-jeraptha';
import { block, body, dice, glints, knob, lay, lerp, over, patchOf, run, works, wrap } from '../kit-eco';
import { bayAt, heelOf, limb, saddle, type Limb, type Paints } from '../kit-saddle';
import { clampFor } from '../clamps';
import type { Bay } from '../docking';

// The Jeraptha star carrier, five kilometres of her. Star carriers take the
// ships of lesser powers between the stars. Nobody has drawn one, so the design
// is ours: a millipede. Behind a domed head come nine equal segments, each with
// a curved plate on its back and three legs, and every leg ends in a docking
// saddle. That makes the 27 places the books give the Deal Me In. The legs of
// one side reach up and down by turns, as when a millipede walks, so that two
// rows of great ships ride on each side, and a row of small ones under the keel.
//
// The rows set her length. Every second leg of a side is a place for a ship of
// the line, and the longest of them that the Jeraptha have is 760 metres. With
// room for her tugs and her drives that is a berth of 820, and there are five in
// a row, between a head and an engine block. 1,000 is 5,000 metres.

const plateOf = 0x1c5266,
  crest = 0x276b80,
  gill = 0x12303c,
  gold = trims.gold,
  pale = 0x8b97a4,
  lamp = 0xffdca6;

const metres = 5000,
  count = 9,
  first = 96,
  pitch = 82,
  legAt = 0.5;
const start = (i: number) => first + i * pitch,
  middle = (i: number) => start(i) + pitch * legAt;
// The body under the plates: half width, top, bottom.
const core = body([[80, 36, 32, -38, -5], [842, 36, 32, -38, -5]], 2.7, 2.9);

// ---- The bays. Angles are from straight up, and the leans fill the circle:
// 60 + 30 is 90, 118 - 28 is 90, 118 + 28 is 146 and 180 - 34 is 146.
const turn = Math.PI / 180,
  floor = 375;
const rows = {
  high: { angle: 60 * turn, room: { fore: 438, aft: 376, floor, lean: 30 * turn, reach: 60 } },
  low: { angle: 118 * turn, room: { fore: 438, aft: 376, floor, lean: 28 * turn, reach: 60 } },
  under: { angle: 180 * turn, room: { fore: 202, aft: 202, floor, lean: 33 * turn, reach: 60 } },
};
type Row = keyof typeof rows;
type Place = { bay: Bay; row: Row; side: number; i: number };
const place = (row: Row, side: number, i: number, id: string, name: string): Place => ({
  bay: bayAt(id, name, metres, middle(i), side * rows[row].angle, rows[row].room),
  row,
  side,
  i,
});
const nth = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'];
const places: Place[] = [
  ...[1, -1].flatMap((side) =>
    Array.from({ length: count }, (_, i) =>
      place(i % 2 ? 'low' : 'high', side, i, `bay-${i + 1 + (side > 0 ? 0 : count)}`, `${nth[i]} segment, ${side > 0 ? 'port' : 'starboard'}`),
    ),
  ),
  ...Array.from({ length: count }, (_, i) => place('under', 1, i, `bay-${i + 1 + 2 * count}`, `${nth[i]} segment, keel`)),
];

// The legs. Odd segments lift theirs over the back, even ones let theirs down,
// and all of them have a pair of short ones to the saddle under the keel.
const paints: Paints = { shell: plateOf, crest, paint: husk, metal: pale, dark: cavity, trim: gold, lit: mint, lamp };
const limbs: Record<Row, Omit<Limb, 'heel'>> = {
  high: { ...paints, r: 4.3, hip: [34, -7], knee: [66, 1], rake: 6 },
  low: { ...paints, r: 4.3, hip: [33, -14], knee: [64, -10], rake: 6 },
  under: { ...paints, r: 3.2, hip: [22, -30], knee: [17, -50], rake: 4 },
};

function segment(b: HullBuilder, i: number) {
  const s = start(i),
    end = s + pitch;
  // The plate on the back. Its rear edge rides over the front of the next one.
  const back = shield(b, {
    from: s - 5, to: end + 5, half: 51, height: 48, z: -11, thick: 2.6, stations: 8, power: 2.35, tilt: 0.075, paint: plateOf, trim: gold, under: hide, margin: 0.032,
    outline: [[0, 0.8, 0.88, 0.14], [0.12, 0.88, 0.96, 0.08], [0.45, 0.97, 1, 0], [0.84, 1.07, 1, -0.12], [0.95, 1.08, 0.99, -0.17], [1, 1.05, 0.96, -0.17]],
  });
  const skin = (sx: number, u: number): P3 => back.point(1, back.t(sx), u),
    raised = (h: number) => (sx: number, u: number): P3 => back.point(1, back.t(sx), u, h);
  // A crest down the middle in three overlapping plates, with a trench on each
  // side of it, and armour over the shoulders.
  for (const [t0, t1] of [[0.08, 0.36], [0.38, 0.66], [0.68, 0.94]]) shellPlate(b, back, 1, [t0, t1], [-0.12, 0.12], crest, { lift: 1.5, rim: gold, steps: [2, 4] });
  for (const side of [-1, 1]) {
    shellPlate(b, back, 1, [0.08, 0.94], [side * 0.145, side * 0.18], cavity, { lift: 0.25, rim: gill, steps: [5, 1] });
    for (const [t0, t1] of [[0.1, 0.3], [0.32, 0.52]]) shellPlate(b, back, 1, [t0, t1], [side * 0.21, side * 0.5], crest, { lift: 0.9, rim: gill, steps: [2, 4] });
    shellPlate(b, back, 1, [0.1, 0.52], [side * 0.525, side * 0.57], gill, { lift: 0.5, rim: pale, steps: [3, 1] });
    // The gills: hot slits that shed the heat of the segment.
    shellPlate(b, back, 1, [0.56, 0.92], [side * 0.21, side * 0.45], gill, { lift: 0.45, rim: pale, steps: [3, 3] });
    for (let k = 0; k < 9; k++) shellPlate(b, back, 1, [0.585 + k * 0.036, 0.6 + k * 0.036], [side * 0.23, side * 0.43], jade, { lift: 0.7, rim: gill, glow: 0.95, steps: [1, 3] });
    // Decks of windows. A deck is four metres, so they are fine lines of light.
    for (const [k, u] of [0.6, 0.618, 0.654, 0.672, 0.708, 0.726, 0.762, 0.78, 0.834, 0.852, 0.888].entries())
      glints(b, skin, [s + 3, end - 7], side * u, 42 + (k % 3) * 5, [0.66, 0.38], k === 10 ? spark : lamp, { seed: i * 11 + k + side, dark: 0.34 + 0.12 * (k % 2) });
    // Hatches and vents in the trench between the galleries.
    for (let k = 0; k < 7; k++) block(b, skin, lerp(s + 8, end - 12, k / 6), side * (0.69 + 0.002 * (k % 2)), [k % 3 ? 2.4 : 4.6, 1.4, 0.7], k % 3 ? gill : pale, { taper: 0.75 });
    // Gun blisters, the point defence between them and a sensor mast.
    for (const t of [0.34, 0.6]) domeTurret(b, back.point(1, t, side * 0.595), 2.5, { normal: [side * 0.86, 0.5], paint: husk, trim: gold, reach: 1.9 });
    for (const t of [0.16, 0.47, 0.75, 0.88]) knob(b, back.point(1, t, side * 0.592), 1, pale, 0, 6);
    const mast = back.point(1, 0.8, side * 0.05, 1);
    tube(b, [mast, [mast[0] + 1.4, mast[1], mast[2] + 5]], [0.4, 0.14], pale, { n: 4 });
    knob(b, [mast[0] + 1.4, mast[1], mast[2] + 5], 0.42, side > 0 ? 0xff5a3a : mint, 2, 5);
  }
  // Boat bays in the crest: three wells with the light on, and shutters.
  for (const [k, t] of [0.22, 0.52, 0.81].entries()) {
    const at0 = lerp(s - 5, end + 5, t);
    block(b, raised(1.5), at0, 0, [7.4, 5.2, 0.7], gill, { taper: 0.94 });
    block(b, raised(2.05), at0, 0, [6, 3.8, 0.2], k === i % 3 ? lamp : cavity, { glow: k === i % 3 ? 1.1 : 0, taper: 1 });
    if (k === i % 3) for (const d of [-1, 1]) block(b, raised(2.25), at0 + d * 1.6, 0, [0.4, 3.8, 0.3], husk);
  }
  // Her place in the line, in pips, as on a die.
  const spots = [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1], [0, -1], [0, 1], [-1, 0], [1, 0]];
  const shown = (i + 1) % 2 ? spots.slice(0, i + 1) : spots.slice(1, i + 2);
  for (const side of [-1, 1]) for (const [a, c] of shown) block(b, raised(0.9), s + 32 + a * 4.4, side * (0.355 + c * 0.05), [2.6, 2.6, 0.45], gold, { glow: 0.6, taper: 0.8 });

  // The joint ahead of the plate: a lit ring round the bare body.
  wrap(b, (sx, u) => over(core, sx, u, 1), [s - 5.2, s - 3.8], 44, (_, u) => (Math.floor((u + 4) * 9) % 3 ? jade : cavity), { ends: false, glow: (_, u) => (Math.floor((u + 4) * 9) % 3 ? 1.1 : 0) });
  for (const d of [-6.4, -2.6]) wrap(b, (sx, u) => over(core, sx, u, 0.7), [s + d, s + d + 0.7], 30, pale, { ends: false });
  for (const side of [-1, 1]) {
    // The flank under the skirt: pipes and plant, hangar doors, a cargo lock.
    works(b, core, [s + 2, end - 6], [side * 1.7, side * 2.34], 34, 2.5, [husk, joint, hide, pale, gill], i * 5 + side + 3);
    for (const u of [1.6, 1.66, 2.3, 2.4]) tube(b, [over(core, s - 6, side * u, 0.8), over(core, s + pitch / 2, side * u, 0.8), over(core, end - 5, side * u, 0.8)], u > 2 ? 0.75 : 0.55, u === 1.6 || u === 2.4 ? joint : pale, { n: 5 });
    for (const d of [10, 22, 60, 72]) {
      if (Math.abs(d - 41) < 12) continue;
      lay(b, core, patchOf(s + d - 4.4, s + d + 4.4, side * 1.88, side * 2.1, 0.8), hide, { lift: 1.9, thick: 2.2, n: 2, m: 2, rim: gold });
      const open = (d + i * 7) % 3 !== 0;
      lay(b, core, patchOf(s + d - 3.4, s + d + 3.4, side * 1.92, side * 2.06), open ? lamp : gill, { lift: 2.05, thick: 0.3, n: 1, m: 2, glow: open ? 1.2 : 0 });
      if (open) for (const e of [-1.7, 0, 1.7]) lay(b, core, patchOf(s + d + e - 0.12, s + d + e + 0.12, side * 1.92, side * 2.06), husk, { lift: 2.3, thick: 0.4, n: 1, m: 2 });
    }
    // Belly plates in two rows, with lanes of windows between them.
    for (let k = 0; k < 3; k++) lay(b, core, patchOf(s + 1 + k * 24.6, s + 23.8 + k * 24.6, side * 2.5, side * 2.98, 3), k % 2 ? 0x323a45 : hide, { lift: 1.7, thick: 2.6, n: 2, m: 4, rim: joint });
    for (const u of [2.44, 2.47]) glints(b, core, [s, end - 8], side * u, 36, [0.66, 0.38], lamp, { seed: i + 40 + side, lift: 0.8 });
  }
  works(b, core, [s + 4, end - 8], [3.02, 3.26], 12, 2.4, [husk, joint, pale, gill], i * 3 + 70);
}

// A leg and the saddle it carries.
function berthOf(b: HullBuilder, { bay, row, side, i }: Place) {
  const heel = heelOf(metres, rows[row].angle, floor),
    s = middle(i);
  if (row === 'under') for (const d of [-1, 1]) limb(b, s, d, { ...limbs.under, heel: [2.4, heel[1]] });
  else limb(b, s, side, { ...limbs[row], heel });
  const small = row === 'under';
  saddle(b, bay, metres, { ...paints, long: small ? 84 : 142, wide: small ? 23 : 29, pips: i + 1, flip: side < 0, seed: i + 3 });
  // Service lines hang from the body to both halves of the saddle.
  if (small) return;
  const { angle } = rows[row];
  for (const d of [-1, 1]) {
    const foot: P3 = [s + d * 17, side * 68.2 * Math.sin(angle), 68.2 * Math.cos(angle)],
      root = over(core, s + d * 25, side * (row === 'high' ? 1.62 : 2.0), 0);
    tube(b, [root, [lerp(root[0], foot[0], 0.5), side * (row === 'high' ? 59 : 60), row === 'high' ? 2 : -13], foot], [1.1, 0.95, 0.7], joint, { n: 6 });
  }
}

const skullKnots = [
  [13, 24, 10, -24, -8],
  [24, 42, 28, -38, -8],
  [48, 58, 48, -48, -8],
  [90, 58, 50, -48, -8],
  [108, 42, 38, -42, -4],
];
function head(b: HullBuilder): Vec3[] {
  const skull = body(skullKnots, 2.3, 2.6);
  wrap(b, skull, run(skullKnots, 14), 30, (_, u) => (Math.abs(u) > 2.2 ? hide : husk), { cap: hide });
  // The dome of the head, and a collar plate behind it.
  const dome = shield(b, {
    from: 9, to: 88, half: 73, height: 77, z: -14, thick: 4, stations: 14, power: 2.15, paint: plateOf, trim: gold, under: hide, margin: 0.045,
    outline: [[0, 0.3, 0.3, 0.17], [0.05, 0.5, 0.5, 0.14], [0.15, 0.72, 0.73, 0.09], [0.36, 0.93, 0.93, 0.03], [0.66, 1, 1, 0], [0.9, 0.99, 0.99, 0], [1, 0.94, 0.95, 0]],
  });
  shield(b, { from: 83, to: 110, half: 60, height: 58, z: -12, thick: 3, stations: 4, power: 2.3, paint: gill, trim: gold, under: hide, margin: 0.05 });
  const skin = (s: number, u: number): P3 => dome.point(1, dome.t(s), u);
  for (const [t0, t1] of [[0.24, 0.46], [0.48, 0.7], [0.72, 0.95]]) shellPlate(b, dome, 1, [t0, t1], [-0.13, 0.13], crest, { lift: 1.8, rim: gold, steps: [3, 4] });
  for (const side of [-1, 1]) shellPlate(b, dome, 1, [0.26, 0.95], [side * 0.15, side * 0.19], cavity, { lift: 0.3, rim: gill, steps: [6, 1] });
  for (const side of [-1, 1]) {
    shellPlate(b, dome, 1, [0.32, 0.62], [side * 0.22, side * 0.48], crest, { lift: 1.4, rim: gill, steps: [4, 4] });
    shellPlate(b, dome, 1, [0.68, 0.93], [side * 0.22, side * 0.48], crest, { lift: 1.4, rim: gill, steps: [3, 4] });
    for (const [k, u] of [0.53, 0.548, 0.584, 0.602, 0.638, 0.656, 0.692, 0.71, 0.79, 0.808, 0.844, 0.862, 0.898].entries()) glints(b, skin, [k > 7 ? 40 : 33 - k, 84], side * u, 40 + (k % 3) * 6, [0.7, 0.4], k === 12 ? spark : lamp, { seed: 70 + k + side, dark: 0.3 + 0.1 * (k % 2) });
    // Hatches, blisters and small masts between the galleries, so that the eye
    // has something of a known size to go by.
    for (let k = 0; k < 9; k++) block(b, skin, lerp(36, 82, k / 8), side * 0.75, [k % 3 ? 2 : 4, 1.3, 0.7], k % 3 ? gill : pale, { taper: 0.75 });
    for (const t of [0.42, 0.6, 0.78]) domeTurret(b, dome.point(1, t, side * 0.515), 2.8, { normal: [side * 0.8, 0.6], paint: husk, trim: gold, reach: 1.9 });
    for (const [t, u] of [[0.36, 0.3], [0.5, 0.4], [0.72, 0.28], [0.84, 0.4]]) block(b, (sx, a) => dome.point(1, dome.t(sx), a, 1.4), lerp(9, 88, t), side * u, [4.2, 3, 0.6], gill, { taper: 0.85 });
    // The eyes: the bridge looks out of one, the pilots of the fleet out of the
    // other. Every facet is a deck of glass.
    const eye = body([[21, 7, 8, -8], [26, 17, 18, -18], [38, 23, 24, -24], [51, 18, 19, -19], [56, 8, 9, -9]].map((k) => [...k, 0]), 2);
    const place = (s: number, u: number): P3 => {
      const p = eye(s, u);
      return [p[0], p[1] + side * 49, p[2] * 0.84 - 16];
    };
    const lit = (s: number, u: number) => (Math.floor(s / 2.6) + Math.floor((u + 7) * 3.2)) % 3 === 0;
    wrap(b, place, run([[21, 0], [26, 0], [38, 0], [51, 0], [56, 0]], 3), 24, (s, u) => (lit(s, u) ? lamp : 0x1b3f4c), { glow: (s, u) => (lit(s, u) ? 1.35 : 0.12), cap: gill });
    hoop(b, 38, side * 49, -16, 23.6, 1.7, gold, { axis: 'z', steps: 22, n: 5, glow: 0.2 });
  }
  // A long lit gallery across the brow, and the great eye of the pilots' lidar
  // under the lip of the dome.
  lay(b, skin, (t, v) => [lerp(15.5, 19, t), lerp(-0.72, 0.72, v)], lamp, { lift: 0.6, thick: 1, n: 1, m: 26, tone: (_, v) => (Math.floor(v * 26) % 4 === 3 ? gill : lamp), glow: 1.1, rim: gill });
  band(b, 0, -9, [[18, 17], [8.5, 15.5], [7, 14], [8, 12.4], [11, 11.6]], pale, { n: 22 });
  b.patch([[11, 11.8], [6.6, 9.6], [4.4, 5.4], [3.6, 0.05]].map(([s, r]) => Array.from({ length: 19 }, (_, i): Vec3 => [at(s), r * Math.cos((i * Math.PI) / 9) * U, (r * Math.sin((i * Math.PI) / 9) - 9) * U])), 0x1b8f62, 0.6);
  hoop(b, 9.6, 0, -9, 7.6, 0.6, mint, { steps: 18, n: 4, glow: 1.4 });

  // The jaws, and the railguns between them.
  jaws(b, [[64, 42, -44], [34, 50, -53], [11, 36, -54], [1.2, 14, -50]], { r: [12, 12.5, 8.6, 1.6], paint: plateOf, trim: gold, flat: 0.72, teeth: [[0.52, 4], [0.72, 3]], steps: 6, n: 10 });
  const bores: Vec3[] = [];
  for (const side of [-1, 1]) {
    turned(b, side * 11, -47, [[70, 5], [66, 7.4], [36, 7.4], [32, 5.6]], hide, { n: 10 });
    hoop(b, 40, side * 11, -47, 7.6, 0.9, gold, { steps: 14, n: 4, glow: 0.2 });
    bores.push(barrel(b, 40, side * 11, -47, 3.7, 34, pale, { n: 10 }));
    turned(b, side * 27, -40, [[60, 4], [56, 5.4], [38, 5.4], [35, 4]], hide, { n: 8 });
    bores.push(barrel(b, 40, side * 27, -40, 2.3, 22, pale, { n: 8, lit: spark }));
  }
  works(b, skull, [34, 84], [2.5, 3.78], 22, 5, [husk, joint, hide, pale], 17);
  // Whips swept back over the ships on her back.
  antennas(b, [[20, 20, 34], [6, 40, 62], [36, 54, 100], [160, 54, 126], [420, 48, 134], [740, 38, 128]], { r: 2, paint: pale, trim: gold, joints: 15, steps: 6 });
  return bores;
}

// The engine block: the jump coils round a narrow waist, then a mass of plant
// under two short wing cases that stand open for the heat to get out.
const blockKnots = [
  [874, 46, 42, -46, -2],
  [886, 74, 62, -68, -2],
  [908, 88, 72, -80, -2],
  [958, 90, 72, -82, -2],
  [978, 82, 66, -75, -2],
];
const bells: [number, number, number, number][] = [
  [1000, 0, -4, 34],
  [994, 50, 27, 18.5],
  [994, 57, -28, 18.5],
  [992, 0, -58, 16],
  [990, 28, -50, 9],
  [990, 29, 44, 9],
];
function engine(b: HullBuilder) {
  for (const [k, s] of [856, 862, 868, 874].entries()) {
    hoop(b, s, 0, -3, 54 + k * 2.4, 2, k % 2 ? pale : hide, { steps: 32, n: 5 });
    if (k < 3) hoop(b, s + 3, 0, -3, 51 + k * 2.4, 1.3, jade, { steps: 32, n: 4, glow: 1.3 });
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    tube(b, [[846, 35 * Math.cos(a), 33 * Math.sin(a) - 3], [858, 49 * Math.cos(a), 48 * Math.sin(a) - 3], [884, 64 * Math.cos(a), 60 * Math.sin(a) - 3]], [3.4, 2.8, 2.4], joint, { n: 6 });
    for (const s of [856, 862, 868, 874]) tube(b, [[s, 35 * Math.cos(a + 0.2), 33 * Math.sin(a + 0.2) - 3], [s, 54 * Math.cos(a + 0.2), 54 * Math.sin(a + 0.2) - 3]], 0.9, i % 2 ? pale : hide, { n: 4 });
  }
  const mass = body(blockKnots, 3.1, 3);
  wrap(b, mass, run(blockKnots, 12), 36, (_, u) => (Math.abs(u) > 2 ? hide : husk), { cap: cavity });
  // Fuel domes sunk in the flanks, with armour between them.
  for (const side of [-1, 1]) {
    for (const s of [905, 932, 958]) {
      const p = over(mass, s, side * 1.72, -3);
      const ringed = (r: number, out: number): P3[] => Array.from({ length: 13 }, (_, i) => [p[0] + r * Math.cos((i * Math.PI) / 6), p[1] + side * out, p[2] + r * Math.sin((i * Math.PI) / 6)]);
      const spotAll = (r: P3[]) => r.map(([x, y, z]): Vec3 => [at(x), y * U, z * U]);
      b.patch([ringed(12.4, 0), ringed(12.4, 4.6), ringed(10.4, 5.2), ringed(10, 2.4)].map(spotAll), pale);
      b.patch([ringed(10, 2.4), ringed(8.6, 6), ringed(5, 8.6), ringed(0.1, 9.6)].map(spotAll), 0x1b8f62, 0.55);
      for (const a of [0, 1.05, 2.1]) tube(b, [-1, 0, 1].map((k): P3 => [p[0] + 10 * k * Math.cos(a), p[1] + side * (k ? 3 : 10.2), p[2] + 10 * k * Math.sin(a)]), 0.8, gill, { n: 4 });
    }
    for (let k = 0; k < 3; k++) lay(b, mass, patchOf(890 + k * 28, 916 + k * 28, side * 1.98, side * 2.5, 6), k % 2 ? crest : plateOf, { lift: 3.4, thick: 5, n: 2, m: 5, rim: gold });
    works(b, mass, [888, 972], [side * 2.52, side * 3.1], 34, 4, [husk, joint, hide, pale], 23 + side);
    for (const [k, u] of [2.08, 2.105, 2.2, 2.225, 2.32, 2.345].entries()) glints(b, (s, a) => over(mass, s, a, 3.5), [893, 969], side * u, 52, [0.7, 0.4], lamp, { seed: 90 + k + side, dark: 0.34 });
    domeTurret(b, over(mass, 932, side * 3.0, 2), 6, { normal: [side * 0.12, -0.99], paint: plateOf, trim: gold, reach: 1.7 });
  }
  // Radiator veins on the back, seen between the open cases.
  for (let i = -4; i <= 4; i++) {
    const line = Array.from({ length: 6 }, (_, j): P3 => {
      const t = j / 5;
      return over(mass, lerp(884, 976, t), i * lerp(0.05, 0.13, t), 2);
    });
    tube(b, line, i % 2 ? 1.5 : 1.1, i % 2 ? hide : jade, { n: 5, glow: i % 2 ? 0 : 1.3 });
  }
  const cases = wingCases(b, {
    from: 876, to: 990, half: 97, height: 92, z: -8, open: 0.13, lift: 0.1, roll: 0.05, gap: 1, power: 2.4, thick: 4, stations: 12, outline: outlines.square, paint: plateOf, trim: gold, under: hide, margin: 0.05, seam: 0.05,
  });
  for (const side of [-1, 1]) {
    const skin = (s: number, a: number) => cases.point(side, cases.t(s), a);
    // Armour in a brick pattern, with a hatch or a pair of vents on each plate.
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 3; i++) {
        const t0 = 0.12 + j * 0.2 + (i % 2) * 0.04,
          u0 = 0.14 + i * 0.112;
        if (t0 > 0.75) continue;
        shellPlate(b, cases, side, [t0, t0 + 0.185], [u0, u0 + 0.1], (i + j) % 3 ? crest : 0x22606f, { lift: 1.2 + 0.4 * ((i + j) % 2), rim: gill, steps: [2, 2] });
        const s = lerp(876, 990, t0 + 0.09);
        for (const d of (i + j) % 2 ? [0] : [-2.6, 2.6]) block(b, (x, a) => cases.point(side, cases.t(x), a, 1.6), s + d, u0 + 0.05, [(i + j) % 2 ? 4.4 : 2, 3.4, 0.6], gill, { taper: 0.85 });
      }
    // The great radiator, a dark field of ribs with the heat between them.
    shellPlate(b, cases, side, [0.12, 0.9], [0.5, 0.64], gill, { lift: 0.9, rim: pale, steps: [4, 2] });
    for (let k = 0; k < 15; k++) shellPlate(b, cases, side, [0.14 + k * 0.05, 0.16 + k * 0.05], [0.515, 0.625], k % 5 === 4 ? pale : 0x1c8f66, { lift: 1.2, rim: gill, glow: k % 5 === 4 ? 0 : 0.5, steps: [1, 2] });
    for (const [k, u] of [0.7, 0.714, 0.742, 0.756, 0.784, 0.798, 0.826, 0.84, 0.872].entries()) glints(b, skin, [884, 976], u, 58 + (k % 3) * 6, [0.7, 0.4], k === 8 ? spark : lamp, { seed: 120 + k + side, dark: 0.36 });
    for (const t of [0.24, 0.5, 0.76]) domeTurret(b, cases.point(side, t, 0.672), 3.4, { normal: [side * 0.92, 0.4], paint: husk, trim: gold, reach: 1.9 });
  }
  // The stern: one great drive with its court about it, on a wall of plant.
  const roll = dice(12);
  for (let i = 0; i < 260; i++) {
    const y = 78 * roll(),
      z = lerp(-70, 60, roll()),
      size = 2 + 5 * roll();
    if ((Math.abs(y) / 78) ** 3 + (Math.abs(z + 5) / 66) ** 3 > 0.92) continue;
    if (bells.some(([, by, bz, r]) => Math.hypot(y - by, z - bz) < r * 1.3 + size * 0.7)) continue;
    const lit = i % 6 === 0;
    for (const side of [-1, 1]) b.box(at(978.6), side * y * U, z * U, (lit ? 0.8 : 1.6 + 2 * (size / 7)) * U, (lit ? 0.9 : size) * U, (lit ? 0.5 : size * 0.6) * U, lit ? lamp : [husk, hide, joint, gill][i % 4], lit ? 1.6 : 0);
  }
  for (const [s, y, z, r] of bells)
    for (const side of y ? [-1, 1] : [1]) {
      band(b, side * y, z, [[970, r * 1.3], [980, r * 1.24], [s - r * 0.5, r * 1.1], [s - r * 0.44, r * 0.98]], hide, { n: r > 20 ? 24 : 14 });
      bell(b, s, side * y, z, r, r * 1.3, pale, jade, mint, { n: r > 20 ? 24 : 12 });
      hoop(b, s - r * 0.3, side * y, z, r * 1.03, r * 0.06, gold, { steps: r > 20 ? 26 : 14, n: 4, glow: 0.2 });
    }
}

function geometry() {
  const b = new HullBuilder();
  const bores = head(b);
  wrap(b, core, [88, 884], 36, (_, u) => (Math.abs(u) > 2.4 ? hide : 0x2b333c), { ends: false });
  for (let i = 0; i < count; i++) segment(b, i);
  for (const p of places) berthOf(b, p);
  engine(b);
  return finish(b, bores);
}

// Who rides today: a fast battleship and three battlecruisers with their screen,
// and the ships of a Ruhar squadron that has paid for the trip.
const manifest: Record<string, string[]> = {
  port: ['jeraptha-fast-battleship', 'jeraptha-battlecruiser', 'jeraptha-heavy-cruiser', 'ruhar-heavy-cruiser', 'ruhar-battleship', 'jeraptha-light-cruiser', 'jeraptha-battlecruiser', 'jeraptha-heavy-cruiser', 'ruhar-battlecruiser'],
  starboard: ['jeraptha-battlecruiser', 'ruhar-heavy-cruiser', 'jeraptha-fast-battleship', 'jeraptha-heavy-cruiser', 'jeraptha-transport', 'jeraptha-battlecruiser', 'ruhar-battlecruiser', 'jeraptha-light-cruiser', 'jeraptha-heavy-cruiser'],
  keel: ['jeraptha-frigate', 'ruhar-destroyer', 'jeraptha-destroyer', 'ruhar-frigate', 'jeraptha-frigate', 'jeraptha-destroyer', 'ruhar-frigate', 'ruhar-destroyer', 'jeraptha-frigate'],
};
const docked = Object.fromEntries(Object.values(manifest).flat().map((ship, i) => [`bay-${i + 1}`, ship]));

export const model: ShipModel = {
  geometry,
  skin: { seams: 1.1, plates: [3.5, 1.6], gloss: 1.5, sheen: 0x35c8e8, film: 0.4 },
  glow: jade,
  drives: bells.map(([s, y, z, r]) => [y * U, z * U, r * 1.3, at(s)]),
  close: [
    { label: 'Docking saddles', pose: [at(300), 24, 2, 2.35, 1.15, 95] },
    { label: 'Drive block', pose: [at(955), 0, 0, -1.05, 1.1, 170] },
  ],
  guns: { name: 'Railguns and masers', bolt: 'rail', color: 0xffc860 },
  bays: places.map((p) => p.bay),
  clamp: clampFor(metres, { reach: 60, stages: 3, mast: [13, 9.4], paint: husk, metal: pale, dark: cavity, lit: mint, lamp }),
  states: [{ id: 'docked', label: 'Ships docked', docked }],
};
