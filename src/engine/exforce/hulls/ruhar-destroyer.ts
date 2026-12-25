import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge, type Bay } from '../docking';
import { at, both, fillet, HullBuilder, maser, type P2, type P3, spot, tube, U } from '../parts';
import {
  abeam,
  across,
  back,
  belly,
  bolt,
  cowl,
  cut,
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
  iron,
  jets,
  lamps,
  launch,
  leaf,
  pad,
  pane,
  pewter,
  pipe,
  rib,
  seat,
  shade,
  skinAt,
  trace,
  trunk,
  under,
  warm,
  windows,
  works,
} from '../kit-ruhar';

// The Ruhar destroyer, 240 m. The shape is ours: a closed mussel. Two deep
// shells meet along the side, and the seam between them holds the masers. The
// tail blades stand upright. The belly opens, and a deck comes down out of it
// with one Dodo on it.
const metres = 240,
  metre = 1000 / metres;

// The shells follow this form. The body lies deeper, so the seam is a canyon.
const shape: number[][] = [
  [0, 78, 40, -36, 0, 0, 2.3, 2.3],
  [130, 98, 60, -50, 0, 0, 2.3, 2.4],
  [380, 124, 74, -62, 0, 0, 2.3, 2.5],
  [560, 121, 71, -61, 0, 0, 2.3, 2.5],
  [740, 98, 56, -50, 0, 0, 2.3, 2.5],
  [880, 60, 43, -39, 0, 0, 2.3, 2.3],
];
const outer: Form = { knots: shape, nose: 170, blunt: 2.1 };
const inner: Form = {
  knots: shape.map(([s, half, top, low, ...rest]) => [s ? s : 14, half - 13, top - 9, low + 9, ...rest]),
  nose: 160,
  blunt: 2.1,
};
const deck: Form = {
  knots: [
    [204, 32, 92, 52, 0, 70],
    [300, 39, 105, 56, 0, 76],
    [430, 38, 104, 56, 0, 76],
    [590, 20, 84, 48, 0, 66],
  ],
  nose: 90,
  tail: 200,
};

// ---- The hangar. It takes the middle of the belly between two marks, up to an
// angle on each side, and its floor is a lift.
const door = { from: 456, to: 736, side: 26, roof: 20 };
const lift = { s: 596, z: -143, half: 87 };
const dodoPad: Bay = {
  id: 'lift',
  name: 'Belly lift',
  kind: 'pad',
  at: [at(lift.s), 0, lift.z * U],
  out: [0, 0, 1],
  ahead: [1, 0, 0],
  room: { fore: 33, aft: 33, half: 17.4, clear: 0, height: 17 },
  lane: [
    [310, 0, lift.z * U - 26],
    [70, 0, lift.z * U - 3],
    [at(lift.s), 0, lift.z * U + 1],
  ],
};

function hangar(b: HullBuilder) {
  const { from, to, side, roof } = door;
  const beam = (s: number) => skinAt(inner, s, -side)[1] / U;
  const run = (n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  // Once round the opening: along the port side, over the stern end and back.
  const plan: P2[] = [
    ...run(7).map((s): P2 => [s, beam(s)]),
    ...[0.6, 0.2, -0.2, -0.6].map((k): P2 => [to, k * beam(to)]),
    ...run(7).reverse().map((s): P2 => [s, -beam(s)]),
    ...[-0.6, -0.2, 0.2, 0.6].map((k): P2 => [from, k * beam(from)]),
  ];
  const rim = plan.map(([s, y]) => skinAt(inner, s, abeam(inner, Math.sign(y) * Math.min(Math.abs(y), cut(inner, s).half))(s)));
  const ring = (z: number, k = 1) => plan.map(([s, y]) => spot([lift.s + (s - lift.s) * k, y * k, z]));
  const bright = 0.36;
  b.shell([rim, ring(-14), ring(-11.6), ring(6), ring(8), ring(roof)], (j) => (j === 1 || j === 3 ? iron : j ? 0x808c95 : 0x8b979f), { glow: bright });
  b.shell([ring(roof), ring(roof, 0.5), ring(roof, 0.01)], 0x46515a, { glow: bright });
  both((k) => {
    // Frames up both walls, two rows of windows, doors, and lamps in the roof.
    for (let i = 0; i < 7; i++) {
      const s = from + 16 + i * 41.4,
        y = k * (beam(s) - 1.4);
      b.box(at(s), y * U, 2 * U, 1.1, 1.1, 14, pewter, 0.2);
      if (i === 6) continue;
      const wall = (a: number, c: number, z: number, h: number, paint: number, glow: number) => {
        const p = (x: number, v: number): Vec3 => spot([x, k * (beam(x) - 0.7), v]);
        b.quad(p(a, z), p(c, z), p(c, z + h), p(a, z + h), paint, glow);
      };
      for (const [z, m] of [[-7, 3], [-0.5, 3], [11.5, 4]])
        for (let j = 0; j < m; j++) wall(s + 6 + (j * 31) / m, s + 6 + (j * 31) / m + 6.5, z, 4.4, (i * 3 + j + m) % 5 ? hearth : pane, 1.2);
    }
    for (const y of [26, 58]) b.box(at(lift.s), k * y * U, (roof - 1) * U, 92, 1.4, 0.8, hearth, 1.7);
    b.box(at(lift.s), k * 42 * U, (roof - 2.4) * U, 104, 1.8, 1.8, iron, 0.2);
  });
  // The lift: a round-cornered deck on four posts, with a lit edge.
  const plate = (grow: number, z: number) =>
    (fillet([[from + 1 - grow, -lift.half - grow], [to - 1 + grow, -lift.half - grow], [to - 1 + grow, lift.half + grow], [from + 1 - grow, lift.half + grow]], 26, 5) as P2[]).map(([s, y]) => spot([s, y, z]));
  const { z } = lift;
  b.shell([plate(-16, z - 9), plate(-3, z - 7.4), plate(0, z - 5), plate(0, z - 2.6), plate(-0.6, z - 0.8), plate(-1.8, z), plate(-6, z)], (j) => (j < 2 ? back : j === 2 ? hearth : j < 5 ? hide : fur), { glow: (j) => (j === 2 ? 1.1 : j === 5 ? 0.3 : 0) });
  b.shell([plate(-6, z), plate(-40, z), plate(-86.9, z)], 0x5c6871, { glow: 0.14 });
  b.shell([plate(-16, z - 9), plate(-50, z - 9.4), plate(-86.9, z - 9.4)], shade(back, 0.7));
  pad(b, [lift.s, 0, z], 60, metre);
  lamps(b, [0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((k): P3 => [from + 12 + i * 11, k * (26 - i * 3), z])), 2.6);
  both((k) => {
    for (const s of [from + 7, to - 7]) {
      tube(b, [[s, k * 77.4, z - 2], [s, k * 77.4, -96]], 2.7, pewter, { n: 8 });
      tube(b, [[s, k * 77.4, -96], [s, k * 77.4, -52]], 2.2, 0xa9b4bc, { n: 8 });
      tube(b, [[s, k * 77.4, -52], [s, k * 77.4, roof - 1]], 3, iron, { n: 8 });
      tube(b, [[s, k * 77.4, -97.4], [s, k * 77.4, -94.6]], 3.3, fur, { n: 8 });
    }
    for (const y of [22, 60]) b.box(at(lift.s), k * y * U, (z - 10.4) * U, 104, 2.4, 1.6, iron);
  });
}

type Livery = { top: number; crest: number; low: number; patch: number; line: number };
const fleet: Livery = { top: hide, crest: back, low: belly, patch: belly, line: fur };
// The Tostella: old paint gone dull and brown, with plates off other ships.
const worn: Livery = { top: 0x77766c, crest: 0x59564c, low: 0x9a9384, patch: 0xa9633c, line: 0x8a7a5c };

function build(paint: Livery, open: boolean, old = false) {
  const b = new HullBuilder();
  const { from, to, side } = door;
  trunk(b, inner, under, { n: 36, step: 40, gaps: open ? [{ from, to, lo: -90, hi: -side }, { from, to, lo: 180 + side, hi: 270 }] : [] });

  // ---- The upper shell: a hood over the bow, then one great piece a side. It
  // has grown like the shell of a mussel, ring over ring, each a little shorter.
  const deep = { sink: 14, step: 34, line: 1.1 };
  cowl(b, outer, 4, 176, 7, 173, paint.top, { ...deep, lift: 3, n: 16, round: 40, soft: 7, one: true, step: 22, split: [0.3, 0.7], paints: [paint.top, paint.crest, paint.top], joints: [0.42] });
  cowl(b, outer, 4, 176, -173, -7, paint.low, { ...deep, lift: 3, n: 14, round: 40, soft: 7, one: true, step: 24, joints: [0.5], strakes: [0.2, 0.8] });
  cowl(b, outer, 184, 868, 6.5, 77, paint.top, { ...deep, lift: 3, n: 9, round: 44, soft: 7, split: [0.62], paints: [paint.top, paint.crest], joints: [0.72, 0.86] });
  cowl(b, outer, 198, 690, 16, 73, paint.top, { lift: 6.6, soft: 6, n: 8, round: 84, step: 34, split: [0.62], paints: [paint.top, paint.crest] });
  cowl(b, outer, 210, 580, 20, 69, paint.top, { lift: 10.2, soft: 6, n: 7, round: 74, step: 34, split: [0.62], paints: [paint.top, paint.crest], joints: [0.5], line: 1.1 });
  cowl(b, outer, 222, 450, 25, 63, paint.top, { lift: 13.8, soft: 6, n: 5, round: 60, step: 34, split: [0.62], paints: [paint.top, paint.crest] });
  // Pale growth lines: fine paint that runs with the edge of each ring.
  for (const [s, lo, hi, width, tint, up] of [
    [530, 25, 65, 2.6, paint.patch, 10.4],
    [650, 20, 69, 1.8, paint.line, 6.8],
    [806, 14, 68, 2.4, paint.patch, 3.2],
  ])
    trace(b, outer, Array.from({ length: 13 }, (_, j): [number, number] => [s - 46 * (j / 6 - 1) ** 4, lo + ((hi - lo) * j) / 12]), width, tint, { lift: up });
  cowl(b, outer, 60, 160, (s) => 22 + (s - 60) * 0.03, (s) => 29 + (s - 60) * 0.06, paint.patch, { lift: 5, soft: 3, n: 2, round: 99, step: 24, plain: true });

  // ---- The lower shell, paler and plainer, with the doors of the hangar in it.
  cowl(b, outer, 184, 446, -80, -6.5, paint.low, { ...deep, lift: 3, n: 8, round: 30, soft: 7, joints: [0.36], strakes: [0.62] });
  cowl(b, outer, 196, 330, -62, -17, paint.low, { lift: 6, soft: 5, n: 5, round: 50, step: 30, plain: true });
  cowl(b, outer, 746, 868, -86, -6.5, paint.low, { ...deep, lift: 3, n: 6, round: 30, soft: 6, joints: [0.5] });
  cowl(b, outer, from, to, -side + 1.5, -6.5, paint.low, { ...deep, lift: 3, n: 4, round: 12, soft: 6, joints: [0.25, 0.5, 0.75] });
  // A stores hatch each side of the keel, and the crew's door at the shoulder.
  hatch(b, outer, 214, 262, -50, -26, 1.6, shade(paint.low, 0.45), { lift: 6.3, round: 8 });
  hatch(b, outer, 640, 654, 13.4, 24, 1.3, shade(paint.top, 0.4), { lift: 6.9, round: 4 });

  // ---- The seam: works, lamps, and two pipes that run the whole way.
  works(b, inner, 36, 880, -10, 10, { lanes: 2, pitch: 25, tall: 8, seed: 21, lamps: 0.1 });
  pipe(b, inner, 60, 860, -7, 2, pewter, { lift: 8, steps: 14 });
  pipe(b, inner, 120, 860, 7, 1.6, paint.line, { lift: 8, steps: 14 });
  // Cabins look out over the seam and along the lower shell.
  windows(b, outer, 206, 452, 12.6, metre, { lift: 3.2, seed: 2, group: 7 });
  windows(b, outer, 470, 850, 12.6, metre, { lift: 3.2, seed: 3, group: 5 });
  windows(b, outer, 200, 440, -12.4, metre, { lift: 3.2, seed: 4, group: 6 });
  windows(b, outer, 466, 728, -12.6, metre, { lift: 3.2, seed: 5, group: 5 });
  for (const [i, a] of [12, 16.5].entries()) windows(b, outer, 84 + i * 10, 164, a, metre, { lift: 3.2, seed: 8 + i, group: 5 });
  // Eyes in the front of the seam.
  for (const [s, r] of [
    [30, 5],
    [46, 3.8],
    [60, 3],
  ])
    eye(b, frame(inner, s, 0), r);

  // ---- The trench down the back, on both sides of the glass and behind it.
  works(b, inner, 590, 880, 82, 90, { lanes: 1, pitch: 23, tall: 8, seed: 5, lamps: 0.08 });
  works(b, inner, 600, 880, 73, 81, { lanes: 1, pitch: 26, tall: 7, seed: 6, lamps: 0.05 });
  for (const s of [640, 706, 772, 838]) rib(b, outer, () => s, 73, 107, 2.6, iron, { one: true, lift: -2, steps: 6 });
  glaze(b, deck, { panes: 13, lanes: 6, lo: 1, sill: 4, seed: 11, paint: paint.crest, metre, floor: 77, high: 3.05 });
  gills(b, outer, 700, 17, 5, 22, 46, { lift: 3.2, lip: 3.4, paint: paint.crest });

  // ---- Three masers a side in ball mounts, each clear of the one ahead.
  const guns: Vec3[] = [];
  both((k) => {
    for (const [s, out] of [
      [178, 3],
      [268, 5],
      [376, 9],
    ]) {
      const p = seat(inner, s, 0, out);
      rib(b, outer, () => s + 17, -9, 9, 3, paint.crest, { lift: -7, steps: 4, one: true });
      guns.push(maser(b, s, k * p.y, p.z, 9, [k, 0], paint.top, iron, warm));
    }
  });
  jets(b, seat(outer, 116, -30, 3), 5.4, { paint: paint.low });
  jets(b, seat(outer, 820, -24, 3), 5.4, { paint: paint.low });

  // ---- The stern: both shells close in one smooth rim round two drives.
  const rim: Form = { knots: [[862, 63, 44, -40, 0, 0, 2.4, 2.5], [900, 57, 36, -34, 0, 0, 2.6, 2.7]] };
  girdle(b, rim, 872, 899, 2.6, paint.crest, { soft: 9, n: 44 });
  trunk(b, { knots: [[880, 54, 34, -32, 0, 0, 2.6, 2.7], [897, 50, 29, -27, 0, 0, 2.6, 2.7]] }, under, { n: 32 });
  both((k) => drive(b, 944, k * 30, 0, 26, { shroud: 84, depth: 30, paint: paint.crest, ring: paint.line, n: 28 }));
  const upright = (lead: P3[], trail: P3[], thick: number[], lamp?: number) =>
    fluke(b, lead, trail, thick, paint.top, { edge: paint.low, tail: paint.crest, steps: 5, root: 0.3, joints: [0.46, 0.68], lamp });
  upright(
    [
      [712, 62, 34],
      [806, 75, 78],
      [900, 88, 128],
      [968, 97, 168],
    ],
    [
      [900, 56, 20],
      [902, 72, 70],
      [946, 87, 122],
      [1000, 97, 164],
    ],
    [28, 20, 13, 6],
    0.86,
  );
  upright(
    [
      [770, 60, -28],
      [856, 69, -62],
      [930, 78, -96],
    ],
    [
      [896, 54, -16],
      [910, 66, -58],
      [960, 77, -92],
    ],
    [22, 15, 6],
  );

  // ---- The hangar: shut and flush, or gone with the lights on.
  if (open) {
    hangar(b);
    leaf(b, outer, from + 6, to - 6, -side - 1, -88, 106, paint.low, { thick: 6 });
  } else {
    cowl(b, outer, from + 2, to - 2, -88.6, -side - 1, paint.low, { ...deep, lift: 3, n: 6, round: 14, soft: 4, joints: [0.33, 0.66], strakes: [0.5] });
    trace(b, outer, [[from + 20, -40], [to - 20, -40]], 2, paint.line, { lift: 3.3 });
    trace(b, outer, [[from + 26, -84], [to - 26, -84]], 1.4, paint.line, { lift: 3.3 });
    // Lamps along the hinge show the pilots where the doors are.
    for (let s = from + 14; s < to - 8; s += 23) lamps(b, [-1, 1].map((k): P3 => [s, (k * skinAt(outer, s, -side)[1]) / U, skinAt(outer, s, -side)[2] / U - 0.6]), 2.4, { up: -1 });
  }
  dock(b, seat(outer, 392, -90), gauge(metres), { form: outer, keel: 9, long: 150, aft: 66, wide: 78, paint: paint.low });
  dome(b, seat(outer, 60, 90, 2), 9, pewter, { ring: dark, tall: 0.8 });
  for (const p of [seat(outer, 130, 64, 3), across(seat(outer, 130, 64, 3))]) dome(b, p, 5, paint.crest, { tall: 0.6, n: 10 });

  if (old) {
    // Plates off other ships, riveted on, and one bay left bare.
    for (const [s0, s1, lo, hi, tint, up] of [
      [300, 392, 36, 52, 0x55707f, 16],
      [470, 540, 24, 42, 0xa9633c, 12.4],
      [712, 772, 34, 58, 0x9c9a8d, 5.2],
      [110, 170, 40, 54, 0x3f4a50, 5.4],
    ])
      cowl(b, outer, s0, s1, lo, hi, tint, { lift: up, soft: 2, n: 3, round: 6, one: s0 === 470 || s0 === 110, joints: [0.5] });
    works(b, outer, 588, 656, 26, 56, { lanes: 3, pitch: 18, tall: 11, seed: 31, one: true, lamps: 0.12 });
  }
  return launch(b, guns);
}

export const model: ShipModel = {
  geometry: () => build(fleet, false),
  skin: { seams: 0.55, plates: [10, 4.6], gloss: 1.7, sheen: 0x9cc8ec },
  glow: warm,
  drives: [[12, 0, 26, -178]],
  close: [
    { label: 'Maser seam', pose: [88, 34, 4, 2.45, 1.2, 150] },
    { label: 'Glazed deck', pose: [40, 0, 34, 0.7, 0.95, 190] },
  ],
  guns: { name: 'Seam masers', bolt: 'pulse', color: bolt },
  states: [
    { id: 'fleet', label: 'Fleet paint' },
    {
      id: 'hangar',
      label: 'Hangar open',
      geometry: () => build(fleet, true),
      bays: [dodoPad],
      docked: { lift: 'dodo' },
      shot: { label: 'Hangar', pose: [-30, 0, -34, 0.75, 1.75, 270] },
    },
    { id: 'tostella', label: 'The Tostella', geometry: () => build(worn, false, true) },
  ],
};
