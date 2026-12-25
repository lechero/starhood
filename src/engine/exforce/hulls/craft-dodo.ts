import type { ShipModel } from '../model';
import { at, both, HullBuilder, spot, tube, U, type P3 } from '../parts';
import {
  across,
  back,
  belly,
  bolt,
  cowl,
  dark,
  drive,
  eye,
  type Form,
  type Gap,
  fluke,
  frame,
  fur,
  glaze,
  hangar,
  hatch,
  hearth,
  hide,
  intake,
  iron,
  launch,
  leg,
  pewter,
  pipe,
  rib,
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

// The Lotentix, which everyone calls the Dodo: 64 m, the size of a Boeing 777.
// The shape is ours: a fat friendly bird that should not be able to fly. Stub
// wings with a drive in each root, two more at the tail, and a ramp below it.

const body: Form = {
  knots: [
    [0, 88, 46, -68, 0, -14, 2.2, 2.4],
    [110, 104, 78, -82, 0, -10, 2.2, 2.6],
    [320, 124, 106, -90, 0, -2, 2.2, 2.7],
    [540, 120, 112, -88, 0, 4, 2.2, 2.7],
    [690, 102, 108, -70, 0, 14, 2.2, 2.7],
    [820, 74, 98, -14, 0, 42, 2.1, 2.4],
    [940, 40, 84, 38, 0, 60, 2, 2],
  ],
  nose: 130,
  tail: 60,
  blunt: 2.7,
};
const metre = 1000 / 64;
// The window band runs round the face from one cheek to the other. It starts on
// a line of the skin, which has 34 of them, so that no crack shows at its corner.
const lines = 34;
const band = { from: 26, to: 92, lo: -90 + (360 * 9.5) / lines };
const ground = -136;

// The cockpit behind the window band: a deck, a wall of instruments in front, a
// lit bulkhead behind, and two seats of true size.
function cockpit(b: HullBuilder) {
  const arch = (s: number, k = 0.985) =>
    Array.from({ length: 11 }, (_, i) => {
      const [x, y, z] = skinAt(body, s, band.lo + ((180 - 2 * band.lo) * i) / 10);
      return spot([(200 - x) / U, (y / U) * k, (z / U) * k]);
    });
  const floor = -8,
    leather = 0x8a6a4a;
  const flat = (s: number) => arch(s).map(([x, y]) => spot([(200 - x) / U, y / U, floor]));
  b.patch([band.from + 1, 50, 72, band.to - 1].map(flat), 0x5b666f, 0.25);
  b.patch([flat(band.from + 1.5), arch(band.from + 1.5)], dark, 0.1);
  b.patch([arch(band.to - 1.5), flat(band.to - 1.5)], 0xa58d70, 0.55);
  // The door to the hold, and a strip of light over it.
  const wall = (y: number, z0: number, z1: number, w: number, paint: number, glow: number, s = band.to - 3) =>
    b.quad(spot([s, y - w, z0]), spot([s, y + w, z0]), spot([s, y + w, z1]), spot([s, y - w, z1]), paint, glow);
  wall(0, floor, floor + 2.2 * metre, 0.7 * metre, 0x33404a, 0.2);
  wall(0, floor + 2.5 * metre, floor + 2.7 * metre, 2.4 * metre, hearth, 1.5);
  both((k) => {
    wall(k * 2.6 * metre, floor + metre, floor + 2 * metre, 0.8 * metre, 0xa7cbd8, 0.8);
    // Seat, back and a console with a lit screen.
    const y = k * 1.7 * metre;
    b.box(at(68), y * U, (floor + 8) * U, 12 * U, 12 * U, 5 * U, leather, 0.3);
    b.box(at(75), y * U, (floor + 18) * U, 3 * U, 12 * U, 20 * U, leather, 0.3);
    b.box(at(47), y * U, (floor + 6) * U, 10 * U, 30 * U, 12 * U, iron);
    b.quad(spot([49, y - 12, floor + 12.4]), spot([49, y + 12, floor + 12.4]), spot([43, y + 12, floor + 17]), spot([43, y - 12, floor + 17]), 0x9fd2e0, 1.2);
  });
}

function build(down: boolean) {
  const b = new HullBuilder();
  // The hold opens where the belly sweeps up to the tail.
  const mouth = { from: 712, to: 884 };
  const gaps: Gap[] = [
    { from: band.from, to: band.to, lo: band.lo, hi: 180 - band.lo },
    ...(down
      ? [
          { from: mouth.from, to: mouth.to, lo: -90, hi: -48 },
          { from: mouth.from, to: mouth.to, lo: 228, hi: 270 },
        ]
      : []),
  ];
  trunk(b, body, (s, a) => {
    const up = a > 90 ? 180 - a : a;
    return up < -14 ? belly : up > 52 && s > 60 ? back : hide;
  }, { n: lines, step: 80, gaps, cap: back });

  // The face: the window band, and a landing lamp under each cheek.
  cockpit(b);
  glaze(b, body, { from: band.from, to: band.to, panes: 3, lanes: 9, lo: band.lo, sill: 2.6, seed: 4, metre, bare: true, crown: 3, rod: 1.8 });
  eye(b, frame(body, 26, -9), 8, { tint: hearth, glow: 1.4, rim: pewter });

  // Long shells over the shoulders, the flanks and the belly.
  const shell = { lift: 5, soft: 6, step: 110, line: 1.4 };
  cowl(b, body, 118, 322, 58, 122, back, { ...shell, one: true, n: 6, round: 34, joints: [0.68], strakes: [0.2, 0.8] });
  cowl(b, body, 334, 698, 50, 82, back, { ...shell, n: 3, round: 28, joints: [0.33, 0.66] });
  cowl(b, body, 118, 344, 4, 44, hide, { ...shell, n: 3, round: 34 });
  cowl(b, body, 110, 700, -64, -21, belly, { ...shell, n: 3, round: 34, joints: [0.3, 0.7], strakes: [0.5] });
  pipe(b, body, 176, 312, 37, 1.6, fur, { lift: 5, steps: 5, n: 5 });
  works(b, body, 340, 900, 84, 90, { lanes: 1, pitch: 64, tall: 7, seed: 3, lamps: 0.12 });
  // The frame that the tail and the ramp hang on.
  rib(b, body, () => mouth.from, -47, 90, 3, back, { lift: 0.6, steps: 12, n: 5 });
  // A door for the crew behind the cheek, then a row of cabin windows.
  hatch(b, body, 142, 164, 12, 31, 1.1, shade(hide, 0.5), { lift: 5.2, round: 6 });
  const glass = { long: 0.62, tall: 0.86, pitch: 1.35, group: 0, frame: true };
  windows(b, body, 180, 326, 21, metre, { ...glass, lift: 5.1, seed: 8 });
  windows(b, body, 606, 700, 21, metre, { ...glass, lift: 1, seed: 9 });
  // Doors of the landing legs, and the joint between the two halves of the keel.
  hatch(b, body, 190, 246, 262, 278, 1.1, shade(belly, 0.5), { lift: 0.3, round: 6, one: true });
  hatch(b, body, 524, 596, -52, -34, 1.1, shade(belly, 0.5), { lift: 5.2, round: 7 });
  trace(b, body, [[256, 270], [700, 270]], 1.1, shade(belly, 0.5), { lift: 0.2, one: true, step: 60 });
  for (const s of [404, 640]) trace(b, body, [[s, -89], [s, -68]], 1.1, shade(belly, 0.5), { lift: 0.2 });

  // Thick stub wings. A drive fills each root, with its mouth in front.
  fluke(
    b,
    [
      [420, 104, 0],
      [450, 190, 4],
      [540, 256, 12],
    ],
    [
      [700, 94, 0],
      [672, 186, 4],
      [636, 252, 12],
    ],
    [62, 46, 20],
    hide,
    { edge: belly, tail: back, steps: 2, tip: 0.3, root: 0.2, joints: [0.52] },
  );
  both((k) => {
    intake(b, 366, k * 148, 0, 78, 72, 210, { paint: hide, tail: 0.96, n: 16, vanes: 4, rake: 8 });
    drive(b, 716, k * 148, 0, 29, { shroud: 170, depth: 36, paint: back, n: 16, seams: 4 });
    drive(b, 934, k * 64, 70, 18, { shroud: 130, depth: 24, paint: hide, n: 14, plain: true });
    // A lamp set in the wing tip.
    b.box(at(588), k * 254 * 0.4, 12 * 0.4, 9, 2, 1.4, hearth, 1.8);
  });
  // The split tail, low and wide so that she fits a destroyer's bay.
  fluke(
    b,
    [
      [776, 58, 80],
      [866, 104, 120],
      [952, 150, 148],
    ],
    [
      [930, 50, 72],
      [946, 100, 114],
      [1000, 146, 144],
    ],
    [26, 18, 8],
    hide,
    { edge: belly, tail: back, steps: 2, tip: 0.3, root: 0.24, swell: 0.4, joints: [] },
  );

  // Point defence: one dome on the back and one a side of the chin.
  const guns = [seat(body, 196, 90, 4)].flatMap((p) => turret(b, p, 13, { n: 12, reach: 1.9 }));
  const chin = seat(body, 170, -44, 1);
  for (const p of [chin, across(chin)]) guns.push(...turret(b, p, 9, { n: 8, barrels: 1 }));

  if (down) {
    // The hold, lit, with its mouth cut along the slope of the tail.
    const floor = -50,
      high = 88,
      wide = 124,
      lean = 1.55;
    // The hold narrows with the tail, so that no wall shows outside.
    const hold = (d: number, u: number, v: number): P3 => {
      const s = 742 + (v + high / 2) * lean * (1 - d / 430) - d;
      return [s, u * (1 - 0.0026 * Math.max(0, s - 742)), floor + high / 2 + v];
    };
    hangar(b, hold, wide, high, 430, { ribs: 7, lamps: 7, round: 5, bright: 0.45 });
    // A sill all round closes the gap between the skin and the walls of the hold.
    const share = [0, 0.25, 0.5, 0.75],
      wrap = 84;
    const skin = [
      ...share.map((k) => skinAt(body, mouth.from, 228 + wrap * k)),
      ...share.map((k) => skinAt(body, mouth.from + (mouth.to - mouth.from) * k, 312)),
      ...share.map((k) => skinAt(body, mouth.to, 312 - wrap * k)),
      ...share.map((k) => skinAt(body, mouth.to - (mouth.to - mouth.from) * k, 228)),
    ];
    const wall = [
      ...share.map((k) => [k - 0.5, -0.5]),
      ...share.map((k) => [0.5, k - 0.5]),
      ...share.map((k) => [0.5 - k, 0.5]),
      ...share.map((k) => [-0.5, 0.5 - k]),
    ].map(([u, v]) => spot(hold(3, u * wide, v * high)));
    b.shell([skin, wall], pewter, { glow: 0.12 });
    // Folding benches along both walls, with a net of straps above them.
    both((k) => {
      for (let i = 0; i < 5; i++) {
        const s = 694 - i * 44;
        b.box(at(s), k * 50 * U, (floor + 9) * U, 36 * U, 9 * U, 2.4 * U, fur, 0.25);
        b.box(at(s), k * 57 * U, (floor + 20) * U, 36 * U, 2 * U, 16 * U, under, 0.2);
        b.box(at(s), k * 58 * U, (floor + 46) * U, 30 * U, 1.6 * U, 14 * U, i % 2 ? 0x9aa6ae : back, 0.3);
      }
    });
    // The ramp: a thick plate with ribs, from the floor of the hold down.
    const plate = (u: number, w: number, a: number, c: number, lift: number, paint: number, glow = 0) => {
      const p = (t: number, y: number, h: number): P3 => [742 + 176 * t, y, floor + (ground - floor) * t + h];
      const top = [p(a, u - w, lift), p(a, u + w, lift), p(c, u + w, lift), p(c, u - w, lift)].map(spot),
        low = [p(a, u - w, lift - 6), p(a, u + w, lift - 6), p(c, u + w, lift - 6), p(c, u - w, lift - 6)].map(spot);
      b.quad(top[0], top[1], top[2], top[3], paint, glow);
      b.quad(low[0], low[1], low[2], low[3], iron);
      for (let i = 0; i < 4; i++) b.quad(top[i], top[(i + 1) % 4], low[(i + 1) % 4], low[i], iron);
    };
    plate(0, 58, 0, 1, 5, pewter);
    for (let i = 0; i < 6; i++) plate(0, 46, 0.08 + i * 0.15, 0.11 + i * 0.15, 6.4, under);
    for (const k of [-1, 1]) plate(k * 53, 2.4, 0.02, 0.98, 6.6, fur, 0.5);
    // Two jacks hold the ramp. Each runs from a frame of the hold to its edge.
    both((k) => {
      const foot: P3 = [742 + 176 * 0.5, k * 50, floor + (ground - floor) * 0.5 + 6];
      tube(b, [[768, k * 50, 18], foot], [3.4, 2], pewter, { n: 6 });
    });
    // Freight on the deck of the hold, tied down in two rows.
    for (const [s, y, w, h, tint] of [
      [450, -30, 44, 30, back],
      [398, -30, 44, 38, fur],
      [438, 30, 40, 40, shade(back, 0.8)],
    ])
      b.box(at(s), y * U, (floor + h / 2 + 0.5) * U, 42 * U, w * U, h * U, tint, 0.2);
    for (const [s, y, z] of [
      [214, 0, -80],
      [560, 84, -70],
      [560, -84, -70],
    ])
      leg(b, [s, y, z], ground, 11);
  } else {
    // Shut, the ramp is one smooth plate in the belly with a line down each edge.
    cowl(b, body, 716, 892, 226, 314, belly, { lift: 3, soft: 3.4, n: 6, round: 20, step: 44, one: true, joints: [0.5], line: 1.4 });
    trace(b, body, [[742, -56], [866, -58]], 2.2, fur, { lift: 3.3, step: 40 });
  }
  return launch(b, guns);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.6, plates: [22, 11], gloss: 1.6, sheen: 0x9cc8ec },
  glow: warm,
  drives: [
    [59.2, 0, 27, -87],
    [25.6, 28, 18, -174],
  ],
  close: [
    { label: 'Window band', pose: [150, 0, 4, 0.95, 1.15, 200] },
    { label: 'Tail drives', pose: [-110, 0, 20, -2.2, 1.1, 250] },
  ],
  guns: { name: 'Point defence', bolt: 'pulse', color: bolt },
  states: [
    { id: 'flight', label: 'In flight' },
    {
      id: 'ramp',
      label: 'Ramp down',
      geometry: () => build(true),
      dark: true,
      people: [
        [at(842), 9, (-50 - 86 * ((842 - 742) / 176) + 6.4) * 0.4],
        [at(962), -14, ground * 0.4],
        [at(948), 30, ground * 0.4],
      ],
      shot: { label: 'Ramp', pose: [-112, 0, -16, -1.95, 1.5, 170] },
    },
  ],
};
