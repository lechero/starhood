import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { at, barrel, both, hoop, HullBuilder, slab, U } from '../parts';
import {
  across,
  back,
  belly,
  bolt,
  cowl,
  dark,
  dock,
  dome,
  drive,
  eye,
  fleck,
  type Form,
  fluke,
  frame,
  fur,
  gills,
  girdle,
  glaze,
  hatch,
  hide,
  iron,
  jets,
  launch,
  pewter,
  pipe,
  seat,
  shade,
  silo,
  snout,
  trace,
  trunk,
  turret,
  under,
  warm,
  windows,
  works,
} from '../kit-ruhar';

// The Ruhar heavy cruiser, 440 m. The shape is ours: three round hulls side by
// side like a clover leaf, with open space between them. The middle one leads
// and carries the dome and the railguns. The outer two hold missiles and drives.
const metres = 440,
  metre = 1000 / metres;

const middle: Form = {
  knots: [
    [0, 84, 44, -48, 0, -4, 2.2, 2.3],
    [150, 116, 58, -58, 0, -4, 2.2, 2.4],
    [250, 120, 60, -60, 0, -4, 2.2, 2.4],
    [430, 70, 50, -48, 0, -2, 2.2, 2.3],
    [640, 46, 38, -36, 0, 0, 2.1, 2.2],
    [880, 40, 30, -28, 0, 0, 2, 2],
  ],
  nose: 150,
  blunt: 2.1,
};
// The port leaf. The starboard one is its mirror image.
const leafY = 176;
const leaves: Form = {
  knots: [
    [386, 90, 46, -46, leafY, 0, 2.2, 2.2],
    [560, 104, 56, -56, leafY, 0, 2.2, 2.2],
    [660, 102, 55, -55, leafY, 0, 2.2, 2.2],
    [800, 74, 48, -48, leafY, 0, 2.1, 2.1],
    [900, 58, 44, -44, leafY, 0, 2, 2],
  ],
  nose: 180,
  blunt: 2.1,
};
// The dome: five decks round a well of light, on a round foot of its own.
const glass: Form = {
  knots: [
    [146, 60, 116, 48, 0, 60],
    [240, 66, 126, 48, 0, 62],
    [336, 60, 112, 48, 0, 60],
  ],
  nose: 92,
  tail: 92,
};
const foot: Form = { knots: [[134, 70, 64, 30, 0, 50], [240, 77, 67, 30, 0, 50], [348, 70, 62, 30, 0, 50]], nose: 104, tail: 104 };
// The railguns hang under the chin, each with its breech in a round fairing.
const breech = (y: number): Form => ({
  knots: [
    [214, 13, -48, -84, y, -68],
    [286, 17, -40, -88, y, -68],
    [388, 11, -40, -76, y, -60],
  ],
  nose: 40,
  tail: 90,
});

function geometry() {
  const b = new HullBuilder();
  const guns: Vec3[] = [];
  const seam = 1;
  trunk(b, middle, under, { n: 32, step: 50 });
  // Curved arms hold the leaves, with open space between: a deep one ahead and
  // a slim one behind, each in the shape of a wing.
  const arm = { edge: belly, tail: back, steps: 3, tip: 0.02, root: 0.4, swell: 0.25 };
  fluke(
    b,
    [
      [380, 74, -4],
      [420, 92, 12],
      [488, 112, 14],
      [560, 168, 0],
    ],
    [
      [508, 48, -4],
      [522, 76, 12],
      [578, 100, 14],
      [660, 168, 0],
    ],
    [58, 36, 32, 30],
    hide,
    { ...arm, joints: [0.3] },
  );
  fluke(
    b,
    [
      [716, 36, -2],
      [736, 66, 12],
      [752, 98, 12],
      [756, 140, 0],
    ],
    [
      [810, 30, -2],
      [816, 64, 12],
      [834, 98, 12],
      [850, 140, 0],
    ],
    [46, 28, 28, 30],
    hide,
    { ...arm, joints: [0.45] },
  );

  // ---- The middle hull: a round head, a dome in a ring, and a slim tail.
  const deep = { lift: 6, step: 44, soft: 6, line: seam };
  cowl(b, middle, 5, 134, 8, 172, hide, { ...deep, one: true, n: 15, step: 24, round: 40, split: [0.3, 0.7], paints: [hide, back, hide], joints: [0.45] });
  cowl(b, middle, 8, 250, -172, -8, belly, { ...deep, one: true, n: 12, round: 40, step: 30, joints: [0.3, 0.6], strakes: [0.25, 0.75] });
  cowl(b, middle, 142, 356, 8, 46, hide, { ...deep, n: 6, round: 34, joints: [0.3, 0.7], strakes: [0.5] });
  cowl(b, middle, 260, 372, -80, -9, belly, { ...deep, n: 6, round: 28, joints: [0.5], strakes: [0.5] });
  cowl(b, middle, 366, 640, 34, 82, hide, { ...deep, n: 6, round: 36, split: [0.45], paints: [hide, back], joints: [0.36, 0.72] });
  cowl(b, middle, 650, 852, 12, 80, back, { ...deep, lift: 5, n: 6, round: 24, joints: [0.5] });
  cowl(b, middle, 564, 852, -80, -12, hide, { ...deep, lift: 5, n: 5, round: 26, joints: [0.33, 0.66] });
  fleck(b, middle, 34, 128, (s) => 21 + (s - 34) * 0.1, 6, belly, { lift: 6.3 });
  works(b, middle, 40, 360, -8, 8, { lanes: 1, pitch: 40, tall: 6, seed: 33 });
  works(b, middle, 376, 860, 83, 90, { lanes: 1, pitch: 58, tall: 6, seed: 34, lamps: 0.1 });
  works(b, middle, 590, 850, -90, -83, { lanes: 1, pitch: 40, tall: 5, seed: 35 });
  pipe(b, middle, 250, 850, 6, 1.6, fur, { lift: 5, steps: 14 });
  // Mess decks over the smile, cabins along the flank.
  for (const [i, a] of [12, 15.6].entries()) windows(b, middle, 40 + i * 14, 116 + i * 6, a, metre, { lift: 6.1, seed: 21 + i });
  for (const [i, a] of [13, 17.6, 22.2].entries()) windows(b, middle, 226 + i * 6, 342 - i * 6, a, metre, { lift: 6.1, seed: 31 + i, group: 5 + i });
  for (const [i, a] of [-13, -17.6].entries()) windows(b, middle, 66 + i * 8, 206, a, metre, { lift: 6.1, seed: 36 + i });
  for (const [s, r] of [
    [18, 4],
    [28, 3.2],
    [37, 2.6],
  ])
    eye(b, frame(middle, s, 0), r);

  // The dome, on a collar of its own, with a sensor at the top.
  trunk(b, foot, back, { n: 28, step: 30 });
  trace(b, foot, Array.from({ length: 11 }, (_, i): [number, number] => [150 + i * 18, 34]), 1.6, fur, { lift: 0.3 });
  works(b, middle, 158, 346, 50, 60, { lanes: 1, pitch: 34, tall: 6, seed: 36, lamps: 0.12 });
  glaze(b, glass, { panes: 9, lanes: 8, lo: 8, sill: 4.4, seed: 8, paint: pewter, metre, floor: 71, high: 4.3, set: 3.2, crown: 2, bay: 4 });
  dome(b, seat(glass, 240, 90, -1.5), 12, back, { ring: pewter, tall: 0.5 });
  gills(b, middle, 392, 17, 5, 40, 58, { lift: 6.2, lip: 3.4 });

  // Two railguns in cradles under the chin.
  both((k) => {
    for (const s of [112, 170]) slab(b, s, s + 20, k * 30, 22, -80, -50, back, { round: 9, bevel: 5 });
    guns.push(barrel(b, 322, k * 30, -72, 7.4, 306, pewter, { n: 14, bore: dark }));
    for (let i = 0; i < 7; i++) hoop(b, 34 + i * 27, k * 30, -72, i % 4 ? 7.4 : 8.2, i % 4 ? 1.4 : 2.2, i ? (i % 4 ? iron : back) : fur, { steps: 10, n: 4 });
    // The rails stand along both sides of the barrel.
    for (const w of [-1, 1]) b.box(at(126), (k * 30 + w * 8.6) * U, -72 * U, 78, 0.9, 1.6, iron);
    const form = breech(k * 30);
    trunk(b, form, hide, { n: 18, step: 40 });
    trace(b, form, Array.from({ length: 9 }, (_, i): [number, number] => [262, -90 + i * 45]), 1.6, fur, { lift: 0.3, one: true });
    trace(b, form, Array.from({ length: 9 }, (_, i): [number, number] => [318, -90 + i * 45]), 1, shade(hide, 0.45), { lift: 0.3, one: true });
  });

  // ---- The outer hulls. Everything on a leaf is given for its port side and
  // mirrored with it.
  for (const m of [1, -1]) {
    const one: Form = m > 0 ? leaves : { ...leaves, knots: leaves.knots.map(([s, w, t, l, y, ...r]) => [s, w, t, l, -y, ...r]) };
    const a = (from: number, to: number): [number, number] => (m > 0 ? [from, to] : [180 - to, 180 - from]);
    const shell = (s0: number, s1: number, lo: number, hi: number, paint: number, o: object = {}) =>
      cowl(b, one, s0, s1, ...a(lo, hi), paint, { ...deep, one: true, ...o });
    trunk(b, one, under, { n: 28, step: 60 });
    // A round cap closes the front, with a lens at its tip and a band at its rim.
    shell(389, 494, -89, 269, hide, { n: 24, round: 6, step: 14, split: [0.36, 0.64], paints: [hide, back, hide], joints: [0.62] });
    snout(b, one, 394, 383);
    girdle(b, one, 500, 518, 5.4, belly, { n: 32, soft: 4, line: 3 });
    shell(524, 878, 11, 60, hide, { n: 5, round: 32, joints: [0.25, 0.5, 0.75], strakes: [0.34] });
    shell(524, 878, 120, 169, hide, { n: 5, round: 32, joints: [0.25, 0.5, 0.75], strakes: [0.66] });
    shell(524, 878, -84, -11, belly, { n: 6, round: 34, joints: [0.33, 0.66], strakes: [0.5] });
    shell(524, 878, -169, -96, belly, { n: 6, round: 34, joints: [0.33, 0.66], strakes: [0.5] });
    works(b, one, 526, 890, ...a(-8.6, 8.6), { one: true, lanes: 1, pitch: 40, tall: 6, seed: 41 });
    works(b, one, 526, 890, ...a(-94, -86), { one: true, lanes: 1, pitch: 44, tall: 5, seed: 45 });
    // The crews of the outer hulls live along the outside.
    for (const [i, x] of [14.4, 18.2, 22].entries()) windows(b, one, 548, 700 - i * 18, m > 0 ? x : 180 - x, metre, { one: true, lift: 6.1, seed: 47 + i, group: 6 + i });
    for (const s of [560, 680, 770]) hatch(b, one, s, s + 54, ...a(-58, -36), 1.1, shade(belly, 0.45), { one: true, lift: 6.2, round: 8 });
    // Missiles: a smooth deck down the back, with two rows of five silos in it.
    shell(526, 886, 63.6, 116.4, back, { n: 5, round: 18, lift: 2.6, soft: 3, joints: [0.18, 0.36, 0.53, 0.7, 0.87] });
    works(b, one, 540, 870, ...a(86.6, 93.4), { one: true, lanes: 1, pitch: 46, tall: 7, seed: 43 });
    for (let i = 0; i < 5; i++)
      for (const x of [74.5, 105.5]) {
        const place = seat(one, 556 + i * 63, x, 2.4);
        silo(b, place, 14.6, 4.2, { paint: hide, tint: i % 2 ? 0x8a9aa6 : 0xa7b5bf });
      }
    drive(b, 964, m * leafY, 0, 48, { shroud: 92, depth: 50, paint: hide, n: 32 });
    if (m > 0) gills(b, one, 790, 16, 4, 24, 46, { lift: 6.2, lip: 3.4 });
    // Blade on the outer side.
    const outward = (list: [number, number, number][]) => list.map(([s, y, z]): [number, number, number] => [s, m * y, z]);
    fluke(
      b,
      outward([
        [660, 270, 0],
        [760, 286, -10],
        [872, 302, -26],
      ]),
      outward([
        [850, 236, 0],
        [872, 270, -10],
        [920, 298, -26],
      ]),
      [24, 16, 7],
      back,
      { edge: belly, steps: 5, tip: 0.3, mirror: false, joints: [0.6] },
    );
  }
  jets(b, seat(leaves, 442, -24, 6), 6, { paint: hide });
  jets(b, seat(middle, 96, -34, 6), 6, { paint: belly });

  // Flush turrets on the head and on the brow of each leaf.
  for (const place of [seat(middle, 192, 27, 5), seat(leaves, 462, 90, 5)])
    for (const p of [place, across(place)]) guns.push(...turret(b, p, 14));

  // ---- The tail: one drive in a fork of two blades.
  drive(b, 930, 0, 0, 32, { shroud: 84, depth: 34, paint: back, n: 28 });
  fluke(
    b,
    [
      [760, 30, 16],
      [860, 44, 60],
      [950, 60, 98],
    ],
    [
      [892, 26, 14],
      [920, 42, 56],
      [1000, 60, 96],
    ],
    [22, 14, 6],
    hide,
    { edge: belly, tail: back, steps: 5, lamp: 0.84, joints: [0.5] },
  );
  // The collar hangs on a keel as deep as the outer hulls.
  dock(b, seat(middle, 468, -90), gauge(metres), { form: middle, keel: 23, long: 92, aft: 118, wide: 52, paint: belly });
  dome(b, seat(middle, 80, 90, 6), 9, pewter, { ring: dark, tall: 0.9 });
  return launch(b, guns);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.55, plates: [7.6, 3.4], gloss: 1.7, sheen: 0x9cc8ec },
  glow: warm,
  drives: [
    [0, 0, 32, -173],
    [66.4, 0, 46, -187],
  ],
  close: [
    { label: 'Dome', pose: [104, 0, 26, 0.75, 1.0, 180] },
    { label: 'Missile leaf', pose: [-40, -66, 14, 0.55, 0.85, 210] },
  ],
  guns: { name: 'Railguns and masers', bolt: 'rail', color: bolt },
};
