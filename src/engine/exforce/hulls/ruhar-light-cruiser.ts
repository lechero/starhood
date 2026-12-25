import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { HullBuilder, type P3, U } from '../parts';
import {
  abeam,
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
  type Form,
  fluke,
  frame,
  fur,
  gills,
  girdle,
  glaze,
  hatch,
  hearth,
  hide,
  jets,
  lamps,
  launch,
  pewter,
  pipe,
  seat,
  shade,
  skinAt,
  trace,
  trunk,
  turret,
  under,
  warm,
  windows,
  works,
} from '../kit-ruhar';

// The Ruhar light cruiser, 340 m. The shape is ours: a tortoise built for
// speed. A domed back of round scutes stands over a flat belly, and the guns
// sit in round covers along the seams, evenly spaced.
const metres = 340,
  metre = 1000 / metres;

const shell: Form = {
  knots: [
    [96, 104, 62, -36, 0, -18, 2, 6],
    [220, 128, 92, -36, 0, -18, 2, 6],
    [440, 146, 116, -36, 0, -18, 2, 6],
    [640, 138, 106, -36, 0, -18, 2, 6],
    [800, 114, 76, -34, 0, -17, 2, 6],
    [896, 96, 50, -32, 0, -16, 2, 6],
  ],
  nose: 150,
  tail: 60,
  blunt: 2.2,
};
const head: Form = {
  knots: [
    [0, 58, 20, -30, 0, -9, 2.2, 2.8],
    [150, 74, 34, -34, 0, -10, 2.2, 2.8],
    [270, 80, 40, -35, 0, -10, 2.2, 2.8],
  ],
  nose: 110,
};
const stern: Form = {
  knots: [
    [780, 104, 34, -31, 0, -4, 3, 4],
    [910, 96, 30, -29, 0, -2, 3, 4],
    [926, 88, 24, -24, 0, -2, 3, 4],
  ],
};
const deck: Form = {
  knots: [
    [196, 31, 114, 70, 0, 86],
    [290, 39, 138, 80, 0, 106],
    [446, 32, 142, 90, 0, 116],
  ],
  nose: 70,
  tail: 100,
};

function geometry() {
  const b = new HullBuilder();
  trunk(b, shell, under, { n: 36, step: 50 });
  trunk(b, head, under, { n: 28, step: 60 });
  trunk(b, stern, under, { n: 30, step: 80 });
  const seam = 1.1;

  // ---- The head looks out from under the shell: a hood, a jaw and a lit slit.
  cowl(b, head, 4, 176, 12, 168, hide, { one: true, lift: 5, n: 14, step: 20, round: 34, split: [0.32, 0.68], paints: [hide, back, hide], joints: [0.45, 0.8], line: seam });
  cowl(b, head, 6, 190, -168, -12, belly, { one: true, lift: 5, n: 12, step: 24, round: 30, joints: [0.4, 0.75], strakes: [0.25, 0.75], line: seam });
  works(b, head, 40, 250, -10, 10, { lanes: 1, pitch: 24, tall: 4, seed: 8 });
  for (const [k, a] of [15.5, 20.5].entries()) windows(b, head, 48 + k * 14, 168, a, metre, { lift: 5.1, seed: 8 + k, group: 6 });
  cowl(b, head, 60, 150, (s) => 33 + (s - 60) * 0.05, (s) => 40 + (s - 60) * 0.1, belly, { lift: 6.6, n: 2, soft: 3, round: 99, step: 20, plain: true });
  for (const [s, r] of [
    [12, 3.6],
    [22, 2.8],
    [31, 2.2],
  ])
    eye(b, frame(head, s, 0), r);

  // ---- Scutes: one row down the spine, one on each side of it, and a rim of
  // small ones round the edge. The first two interlock, as on a real shell, and
  // each has grown in rings, with the oldest and smallest ring on top.
  const scute = { lift: 6, soft: 6, step: 44 },
    pitch = 130,
    wave = (s: number) => 4.5 * Math.cos((2 * Math.PI * (s - 193)) / pitch);
  for (let i = 0; i < 5; i++) {
    const from = 132 + i * pitch,
      high = (s: number) => 63 + wave(s);
    cowl(b, shell, from, from + 122, 30, high, hide, { ...scute, n: 5, round: 26 });
    if (i === 4) {
      hatch(b, shell, from + 10, from + 112, 33.5, 58, 1.2, shade(hide, 0.6), { lift: 6.2, round: 20 });
      continue;
    }
    cowl(b, shell, from + 11, from + 111, 33.6, (s) => high(s) - 3.2, hide, { ...scute, lift: 9, soft: 5, n: 4, round: 24, step: 60 });
    cowl(b, shell, from + 24, from + 98, 37.4, (s) => high(s) - 7, shade(hide, 1.08), { ...scute, lift: 11.6, soft: 5, n: 3, round: 22, step: 60 });
    // A pale growth line on the lowest ring, and a small hatch on the top one.
    if (i) trace(b, shell, [[from + 26, 31.9], [from + 96, 31.9]], 1.8, belly, { lift: 6.2 });
    if (i) hatch(b, shell, from + 52, from + 70, 45, 52, 0.9, shade(hide, 0.5), { lift: 11.8, round: 3 });
  }
  for (const s of [458, 588, 718]) {
    const lo = (x: number) => 67.5 + wave(x),
      hi = (x: number) => 112.5 - wave(x);
    cowl(b, shell, s, s + 122, lo, hi, back, { ...scute, one: true, n: 6, round: 26 });
    cowl(b, shell, s + 11, s + 111, (x) => lo(x) + 3.4, (x) => hi(x) - 3.4, back, { ...scute, lift: 9, soft: 5, one: true, n: 5, round: 24, step: 60 });
    cowl(b, shell, s + 24, s + 98, (x) => lo(x) + 7.6, (x) => hi(x) - 7.6, shade(back, 1.14), { ...scute, lift: 11.6, soft: 5, one: true, n: 4, round: 22, step: 60 });
  }
  works(b, shell, 214, 446, abeam(shell, 60, true), abeam(shell, 45, true), { lanes: 1, pitch: 30, tall: 6, seed: 23, lamps: 0.12 });
  cowl(b, shell, 112, 204, 66, 114, back, { ...scute, one: true, n: 7, round: 26, joints: [0.5], line: seam });
  for (let i = 0; i < 9; i++) {
    const s = 132 + i * 82;
    cowl(b, shell, s, s + 74, 2, 19, i % 3 === 1 ? belly : hide, { ...scute, n: 3, round: 16 });
    // Behind each of these is a mess deck or a row of cabins.
    for (const a of i % 3 === 1 ? [9.5] : [7.4, 12.2]) windows(b, shell, s + 12, s + 62, a, metre, { lift: 6.2, seed: 60 + i * 3 + a, group: 0, pitch: 3.6 });
  }
  // The back of the shell closes in a skirt of five smaller scutes.
  for (const [lo, hi, tint] of [
    [24, 48, hide],
    [51, 76, back],
  ])
    cowl(b, shell, 846, 888, lo, hi, tint, { ...scute, lift: 5, n: 4, round: 13, step: 14 });
  cowl(b, shell, 846, 888, 79, 101, hide, { ...scute, lift: 5, one: true, n: 4, round: 13, step: 14 });

  // ---- Lamps, pipes and works in the seams.
  works(b, shell, 150, 850, 20.5, 28.5, { lanes: 1, pitch: 27, tall: 5, seed: 14 });
  pipe(b, shell, 160, 850, 28.4, 1.6, fur, { lift: 4, steps: 16 });
  works(b, shell, 456, 846, 63.6, 67.4, { lanes: 1, pitch: 30, tall: 4, seed: 15 });
  windows(b, shell, 150, 860, -1.6, metre, { lift: 0.6, seed: 31, group: 9 });

  // Three decks of glass over the shoulders.
  glaze(b, deck, { panes: 12, lanes: 6, lo: 0, sill: 4.4, seed: 5, metre, floor: 106, high: 3.4, crown: 2 });

  // ---- Eight guns at even steps round the shell. The four ahead of the widest
  // point fire past the bow.
  const guns: Vec3[] = [];
  for (const s of [258, 388, 518, 648]) {
    const place = seat(shell, s, 24.5, 5);
    for (const p of [place, across(place)]) {
      const bores = turret(b, p, 15, { paint: hide, tall: 0.8, n: 18 });
      if (s < 400) guns.push(...bores);
    }
  }

  // ---- The flat belly: long plates, the collar on a low keel in the middle, and
  // a hangar door on each side of the keel behind it.
  const at = (y: number) => abeam(shell, y);
  const flat = { lift: 4, step: 80, line: seam };
  cowl(b, shell, 180, 830, at(136), at(112), belly, { ...flat, n: 2, round: 20, joints: [0.2, 0.4, 0.6, 0.8] });
  cowl(b, shell, 200, 440, at(106), at(10), belly, { ...flat, n: 5, round: 30, joints: [0.33, 0.66], strakes: [0.5] });
  cowl(b, shell, 226, 414, at(86), at(30), hide, { ...flat, lift: 7, n: 3, round: 26, plain: true });
  for (const s of [250, 330]) hatch(b, shell, s, s + 60, at(74)(s + 30), at(42)(s + 30), 1.2, shade(hide, 0.5), { lift: 7.2, round: 7 });
  cowl(b, shell, 448, 552, at(106), at(62), belly, { ...flat, n: 3, round: 20, plain: true });
  jets(b, seat(shell, 500, at(84)(500), 4), 6, { paint: hide });
  jets(b, seat(head, 150, -24, 5), 5, { paint: belly });
  // Each door is 80 m long and 31 m wide: room enough for a Dodo.
  cowl(b, shell, 560, 806, at(108), at(9), hide, { ...flat, n: 5, round: 18 });
  cowl(b, shell, 570, 796, at(104), at(13), belly, { ...flat, lift: 6.4, soft: 2.4, n: 4, round: 14, joints: [0.25, 0.5, 0.75], strakes: [0.5] });
  for (const y of [100, 18]) trace(b, shell, [[586, at(y)(586)], [780, at(y)(780)]], 1.8, fur, { lift: 6.6 });
  for (const s of [631, 683, 735]) trace(b, shell, [[s + 7, at(42)(s)], [s - 7, at(58)(s)], [s + 7, at(74)(s)]], 1.6, shade(belly, 0.6), { lift: 6.6 });
  const low = skinAt(shell, 683, -90)[2] / U;
  lamps(b, Array.from({ length: 12 }, (_, i) => [1, -1].map((k): P3 => [574 + i * 20, k * 109.6, low - 0.4])).flat(), 2.2, { up: -1 });
  works(b, shell, 206, 420, at(8), at(0.6), { lanes: 1, pitch: 30, tall: 4, seed: 18 });
  works(b, shell, 566, 836, at(8), at(0.6), { lanes: 1, pitch: 30, tall: 4, seed: 17 });
  dock(b, seat(shell, 500, -90), gauge(metres), { form: shell, keel: 9, long: 96, wide: 56, paint: hide });

  // ---- Three drives in a row in one smooth rim, and the split blades that rise
  // on both sides.
  cowl(b, stern, 812, 896, -70, -8, hide, { lift: 4, n: 4, round: 20, joints: [0.5], line: seam });
  girdle(b, stern, 900, 924, 3, back, { soft: 7, n: 40 });
  for (const y of [-60, 0, 60]) drive(b, 966, y, 0, 24, { shroud: 62, depth: 28, paint: y ? hide : back, n: 28 });
  gills(b, shell, 684, 16, 4, 42, 56, { lift: 6.2, lip: 3 });
  const blade = (lead: P3[], trail: P3[], thick: number[], paint: number, lamp?: number) =>
    fluke(b, lead, trail, thick, paint, { edge: belly, tail: back, steps: 5, lamp, joints: [0.5], root: 0.32 });
  blade(
    [
      [724, 92, 30],
      [806, 120, 82],
      [880, 146, 134],
      [936, 162, 172],
    ],
    [
      [836, 86, 24],
      [862, 118, 78],
      [908, 145, 131],
      [958, 162, 170],
    ],
    [24, 17, 11, 5],
    hide,
    0.84,
  );
  blade(
    [
      [856, 88, 20],
      [882, 124, 72],
      [928, 154, 122],
      [976, 172, 154],
    ],
    [
      [928, 86, 16],
      [934, 122, 68],
      [962, 153, 119],
      [1000, 172, 152],
    ],
    [18, 13, 9, 4],
    hide,
    0.84,
  );
  dome(b, seat(shell, 158, 90, 6), 8, pewter, { ring: dark, tall: 0.9 });
  dome(b, seat(shell, 779, 90, 11), 9, hearth, { ring: hide, glow: 0.9, tall: 0.5 });
  return launch(b, guns);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.55, plates: [8.5, 3.8], gloss: 1.7, sheen: 0x9cc8ec },
  glow: warm,
  drives: [
    [0, 0, 24, -187],
    [24, 0, 24, -187],
  ],
  close: [
    { label: 'Scutes', pose: [48, -20, 30, 0.75, 0.95, 190] },
    { label: 'Split tail', pose: [-150, 0, 16, -2.35, 1.1, 230] },
  ],
  guns: { name: 'Shell turrets', bolt: 'pulse', color: bolt },
};
