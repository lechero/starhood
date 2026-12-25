import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge, type Bay } from '../docking';
import type { ShipModel } from '../model';
import { at, both, fillet, HullBuilder, spot, tube, U, type P2, type P3 } from '../parts';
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
  type Form,
  fleck,
  fluke,
  fur,
  gills,
  girdle,
  glaze,
  hall,
  hatch,
  hearth,
  hide,
  iron,
  jets,
  lamps,
  launch,
  maw,
  pad,
  pane,
  pewter,
  pipe,
  ports,
  seat,
  shade,
  tank,
  trace,
  trunk,
  turret,
  under,
  warm,
  windows,
  works,
} from '../kit-ruhar';

// The Ruhar assault carrier, 700 m. The shape is ours: a broad flat whale with
// its mouth open. The bow is one great hangar behind a sliding visor, a deck
// opens in each side, and twelve round troop modules stand along the back.
const metres = 700,
  metre = 1000 / metres,
  // Hull units to the metre.
  unit = 400 / metres;

const hull: Form = {
  knots: [
    [96, 178, 66, -58, 0, -2, 2.9, 3.4],
    [260, 200, 77, -62, 0, -2, 2.9, 3.4],
    [620, 196, 74, -60, 0, -2, 2.9, 3.4],
    [800, 172, 60, -50, 0, -2, 2.9, 3.3],
    [922, 144, 42, -36, 0, -1, 2.7, 3],
  ],
};
// The jaw is the deck that a dropship crosses on its way out.
const jaw: Form = {
  knots: [
    [0, 160, -33, -58, 0, -42, 4, 3],
    [130, 180, -33, -60, 0, -42, 4, 3],
  ],
  nose: 120,
  blunt: 2.3,
};
// The visor, when it is down over the mouth.
const visor: Form = {
  knots: [
    [2, 154, 58, -40, 0, -34, 2.9, 3],
    [34, 162, 60, -40, 0, -34, 2.9, 3],
    [39, 163, 60, -40, 0, -34, 2.9, 3],
    [68, 170, 63, -41, 0, -34, 2.9, 3],
    [73, 171, 63, -41, 0, -34, 2.9, 3],
    [108, 180, 67, -42, 0, -34, 2.9, 3],
    [124, 181, 67.6, -42, 0, -34, 2.9, 3],
  ],
  nose: 100,
  blunt: 2.2,
};
// Five decks of glass over the flight control room.
const deck: Form = {
  knots: [
    [204, 30, 98, 66, 0, 80],
    [266, 37, 112, 70, 0, 84],
    [342, 27, 102, 70, 0, 83],
  ],
  nose: 60,
  tail: 80,
};
const bay = { from: 396, to: 624, z: 2, high: 58, wall: 90 };
// The bow hangar: its mouth, then the hall behind it, 214 m wide and 53 m high.
const mouth = { s: 96, half: 150, top: 42, low: -31, depth: 284 };
const bow = { half: 153, floor: -33, roof: 43 };

// ---- The landing pads. Everything here is in metres until it is drawn. A row
// of five stands across the mouth, the Whale in the middle, and four more craft
// stand behind them. The rear row flies out over the front one.
type Spot = { id: string; name: string; into: number; off: number; room: [half: number, long: number, high: number]; rear?: boolean };
const line: Spot[] = [
  { id: 'whale', name: 'Whale pad', into: 60, off: 0, room: [34.5, 51, 32] },
  { id: 'dodo', name: 'Dodo pad', into: 42, off: 52.5, room: [17.4, 33, 19] },
  { id: 'vulture', name: 'Vulture pad', into: 26, off: 84.5, room: [13.8, 17, 12] },
  { id: 'rear-dodo', name: 'Rear Dodo pad', into: 109, off: 52.5, room: [17.4, 33, 19], rear: true },
  { id: 'rear-vulture', name: 'Rear Vulture pad', into: 61, off: 84.5, room: [13.8, 17, 12], rear: true },
];
const hands = (off: number) => (off ? [1, -1] : [0]);
const side = (k: number) => (k > 0 ? ', port' : k < 0 ? ', starboard' : '');
const tag = (k: number) => (k > 0 ? '-port' : k < 0 ? '-starboard' : '');
const bowPads = line.flatMap(({ id, name, into, off, room: [half, long, height], rear }) =>
  hands(off).map((k): Bay => {
    const x = at(mouth.s + into * metre),
      y = k * off * unit,
      z = bow.floor * U,
      hover = (rear ? 21 : 5) * unit;
    return {
      id: id + tag(k),
      name: name + side(k),
      kind: 'pad',
      at: [x, y, z],
      out: [0, 0, 1],
      ahead: [1, 0, 0],
      room: { fore: long, aft: long, half, clear: 0, height },
      lane: [
        [290, y * 0.7, z + 18],
        [174, y * 0.98, z + Math.max(hover, 14 * unit)],
        [x, y, z + hover],
      ],
    };
  }),
);
// Three Dodos to a side, with their noses to the opening.
const flank = { floor: bay.z - bay.high / 2, y: 150, s: [444, 510, 576] };
const sidePads = [1, -1].flatMap((k) =>
  flank.s.map((s, i): Bay => {
    const z = flank.floor * U;
    return {
      id: `side${tag(k)}-${i + 1}`,
      name: `Side deck${side(k)}, pad ${i + 1}`,
      kind: 'pad',
      at: [at(s), k * flank.y * U, z],
      out: [0, 0, 1],
      ahead: [0, k, 0],
      room: { fore: 33, aft: 33, half: 17.4, clear: 0, height: 19 },
      lane: [
        [at(s), k * 230, z + 16],
        [at(s), k * 118, z + 7 * unit],
        [at(s), k * flank.y * U, z + 3 * unit],
      ],
    };
  }),
);

// A troop house: a round block four decks high with a domed roof, on a base that
// can be cut loose. Size is its radius.
function house(b: HullBuilder, s: number, y: number, z: number, size: number, i: number) {
  const n = 22;
  const loop = (r: number, h: number) =>
    Array.from({ length: n }, (_, j): Vec3 => {
      const a = ((j + 0.5) * 2 * Math.PI) / n;
      return spot([s - r * size * Math.cos(a), y + r * size * Math.sin(a), z + h * metre]);
    });
  // Radius, height in metres, paint. Each deck is a row of windows and a ledge.
  const wall = i % 2 ? hide : belly;
  const profile: [number, number, number][] = [
    [1.14, -4, shade(back, 0.8)],
    [1.13, 1, back],
    [1.08, 2, dark],
    [0.99, 2.4, wall],
  ];
  for (let d = 0; d < 3; d++) profile.push([1, 3.2 + d * 3.7, -1], [1.01, 4.9 + d * 3.7, wall]);
  profile.push([0.985, 14.6, fur], [0.98, 15.1, wall], [0.93, 17, wall], [0.84, 18.8, back], [0.68, 20.4, dark], [0.65, 20.6, back], [0.38, 22, back], [0.01, 22.5, back]);
  const lit = (j: number, c: number) => (j * 7 + c * 5 + i * 3) % 11;
  b.shell(
    profile.map(([r, h]) => loop(r, h)),
    (j, c) => (profile[j][2] >= 0 ? profile[j][2] : c % 6 === 3 ? iron : lit(j, c) < 3 ? pane : lit(j, c) < 5 ? shade(hearth, 0.85) : hearth),
    { glow: (j, c) => (profile[j][2] >= 0 ? 0 : c % 6 === 3 ? 0 : lit(j, c) < 3 ? 0.4 : 1.2) },
  );
  // Seams over the roof, a hatch on the top, and the cocks of the cut-off ring.
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4 + 0.1,
      p = (r: number, h: number, w: number) => spot([s - r * size * Math.cos(a) - w * Math.sin(a), y + r * size * Math.sin(a) - w * Math.cos(a), z + h * metre]);
    b.quad(p(0.93, 17.2, -0.4), p(0.93, 17.2, 0.4), p(0.68, 20.6, 0.4), p(0.68, 20.6, -0.4), shade(back, 0.5));
    if (j % 2) lamps(b, [[s - 1.1 * size * Math.cos(a), y + 1.1 * size * Math.sin(a), z + 1.8 * metre]], 3, { tint: fur, glow: 0.2 });
  }
  dome(b, { s, y, z: z + 21.8 * metre, normal: [0, 1] }, 6, i === 2 ? hearth : pewter, { tall: 0.5, n: 10, glow: i === 2 ? 1 : 0 });
}

function build(open: boolean) {
  const b = new HullBuilder();
  const guns: Vec3[] = [];
  const gap = { lo: -14, hi: 15.5 };
  trunk(b, hull, under, {
    n: 44,
    step: 60,
    open: true,
    gaps: [
      { from: bay.from, to: bay.to, lo: gap.lo, hi: gap.hi },
      { from: bay.from, to: bay.to, lo: 180 - gap.hi, hi: 180 - gap.lo },
    ],
  });

  // ---- The mouth: a rolled lip, the lit hangar, and the jaw in front of it.
  if (open) {
    maw(b, hull, mouth.s, { ...mouth, n: 56 });
    const place = (d: number, u: number, v: number): P3 => [mouth.s + d, u, (bow.floor + bow.roof) / 2 + v];
    hall(b, place, 2 * bow.half, bow.roof - bow.floor, mouth.depth, metre, { round: 8, bays: 8, bright: 0.32, crane: 0.8 });
    for (const { into, off, room } of line)
      for (const k of hands(off)) pad(b, [mouth.s + into * metre, k * off * metre, bow.floor], room[0] * 0.8 * metre, metre);
    // Stores along the far wall, clear of every pad.
    both((k) => {
      for (let i = 0; i < 6; i++)
        tank(b, { p: spot([350 + (i % 2) * 10, k * (24 + i * 19), bow.floor]), out: [0, 0, 1], fore: [0, 1, 0], round: [1, 0, 0] }, 11, 8, i % 3 ? 5 : 8, i % 3 === 1 ? shade(fur, 0.8) : i % 3 ? pewter : hide, { mirror: false });
    });
  }
  trunk(b, jaw, under, { n: 36, step: 40 });
  cowl(b, jaw, 4, 126, -172, -8, belly, { one: true, lift: 4, n: 13, round: 40, step: 26, joints: [0.5], strakes: [0.2, 0.5, 0.8], line: 0.8 });
  cowl(b, jaw, 6, 100, 14, 166, 0x65727b, { one: true, plain: true, lift: 1.4, soft: 2, n: 8, round: 40, step: 24, joints: [0.45, 0.75], strakes: [0.25, 0.75], line: 0.6 });
  // Guide lights that lead across the jaw, and chevrons between them.
  both((k) => {
    lamps(b, Array.from({ length: 9 }, (_, i): P3 => [24 + i * 8.6, k * (98 + i * 5), -31]), 2.4);
    for (let i = 0; i < 3; i++) b.quad(spot([26 + i * 20, 0, -31]), spot([31 + i * 20, 0, -31]), spot([45 + i * 20, k * 40, -31]), spot([40 + i * 20, k * 40, -31]), fur, 0.35);
    for (let i = 0; i < 6; i++) b.quad(...(([[0, 74], [7, 74], [7, 76], [0, 76]] as const).map(([d, y]) => spot([22 + i * 12 + d, k * y, -30.9])) as [Vec3, Vec3, Vec3, Vec3]), hearth, 0.7);
  });

  // The visor. Up, it lies in three bands over the brow. Down, it is the bow.
  const band = { one: true, soft: 8, n: 14, round: 14, step: 24, strakes: [0.14, 0.32, 0.68, 0.86], line: 0.8 };
  if (open)
    for (const [from, to, lift] of [
      [100, 142, 15],
      [126, 168, 10.5],
      [152, 196, 6],
    ])
      cowl(b, hull, from, to, 17, 163, lift > 12 ? hide : lift > 8 ? back : hide, { ...band, lift });
  else {
    // Three bands with a groove between them, in one smooth curve.
    trunk(b, visor, (s) => (s < 34 ? back : s < 39 ? dark : s < 68 ? hide : s < 73 ? dark : hide), { n: 60, step: 7, open: true, lift: 5 });
    for (const a of [-1.4, 5, 11]) windows(b, visor, 14, 100, a, metre, { lift: 5.1, seed: 40 + a });
    for (const s of [36.5, 70.5]) ports(b, visor, s - 4, s + 4, 40, 1, { size: 1.6, lift: 5.2, skip: 0, tint: fur });
    cowl(b, hull, 112, 196, 17, 163, hide, { ...band, lift: 6, soft: 7 });
  }

  // ---- The back: a glazed bridge, then two rows of six troop houses.
  const over = (y: number) => abeam(hull, y, true);
  const deep = { lift: 5, soft: 5, step: 56, line: 0.9 };
  works(b, hull, 200, 356, over(50), over(40), { lanes: 1, pitch: 26, tall: 5, seed: 91, lamps: 0.1 });
  cowl(b, hull, 206, 346, over(112), over(54), back, { ...deep, lift: 9, n: 6, round: 26, joints: [0.33, 0.66], strakes: [0.5] });
  for (const s of [226, 296]) hatch(b, hull, s, s + 30, over(96)(s), over(70)(s), 0.8, shade(back, 0.5), { lift: 9.2, round: 6 });
  glaze(b, deck, { panes: 10, lanes: 6, lo: 0, sill: 4.4, seed: 19, metre, floor: 86, set: 2.2, crown: 2, bay: 3, high: 4.2 });
  works(b, hull, 356, 872, over(108), over(93), { lanes: 1, pitch: 66, tall: 5, seed: 92, lamps: 0.07 });
  works(b, hull, 356, 872, over(27), over(15), { lanes: 1, pitch: 72, tall: 5, seed: 97, lamps: 0.07 });
  cowl(b, hull, 362, 872, over(12), over(-12), hide, { ...deep, one: true, lift: 8, n: 4, round: 10, joints: [0.17, 0.335, 0.5, 0.665, 0.83] });
  cowl(b, hull, 380, 860, over(2.4), over(-2.4), fur, { one: true, lift: 8.8, soft: 0.8, n: 1, round: 2, step: 60 });
  for (let i = 0; i < 6; i++) {
    const s = 398 + i * 84,
      p = seat(hull, s, over(60)(s)),
      size = i < 5 ? 32 : 29;
    both((k) => {
      house(b, s, k * p.y, p.z - 1, size, i);
      // A round gangway from the spine, and pipes from house to house.
      tube(b, [[s, k * 8, p.z + 7], [s, k * (62 - size), p.z + 4]], 4.4, belly, { n: 8 });
      if (i < 5) for (const x of [-9, 0, 9]) tube(b, [[s + size, k * (60 + x), p.z + 3], [s + 84 - size, k * (60 + x), p.z + 1.5]], x ? 1.6 : 2.6, x ? pewter : fur, { n: 5 });
    });
  }

  // ---- The flanks.
  const flankside = { ...deep, n: 6, round: 30 };
  cowl(b, hull, 204, 386, 15, 58, hide, { ...flankside, joints: [0.33, 0.66], strakes: [0.5] });
  cowl(b, hull, 118, 386, -52, -6, belly, { ...flankside, round: 34, joints: [0.25, 0.5, 0.75], strakes: [0.5] });
  fleck(b, hull, 224, 376, 30, 7, belly, { lift: 5.3 });
  cowl(b, hull, 392, 630, 19.5, 50, hide, { ...deep, lift: 7, n: 6, round: 16, joints: [0.25, 0.5, 0.75], strakes: [0.5] });
  cowl(b, hull, 392, 630, -52, -18.5, belly, { ...deep, lift: 7, n: 6, round: 16, joints: [0.25, 0.5, 0.75] });
  cowl(b, hull, 638, 904, 14, 58, hide, { ...flankside, joints: [0.24, 0.5, 0.74], strakes: [0.5] });
  cowl(b, hull, 638, 904, -52, -6, hide, { ...flankside, joints: [0.24, 0.5, 0.74], strakes: [0.5] });
  // Shells for the quarters, over a strip of works low on the side.
  cowl(b, hull, 116, 386, 1, 12.5, hide, { ...deep, plain: true, lift: 4, n: 3, round: 12, joints: [0.33, 0.66] });
  cowl(b, hull, 638, 904, 1, 11.5, back, { ...deep, plain: true, lift: 4, n: 3, round: 12, joints: [0.33, 0.66] });
  works(b, hull, 110, 388, -5.6, 0.4, { lanes: 1, pitch: 34, tall: 4, seed: 93 });
  works(b, hull, 634, 910, -5.6, 0.4, { lanes: 1, pitch: 34, tall: 4, seed: 94 });
  cowl(b, hull, 392, 630, over(142), over(114), back, { ...deep, plain: true, lift: 6, n: 4, round: 16, joints: [0.33, 0.66] });
  cowl(b, hull, 638, 872, 60, over(110), back, { ...deep, plain: true, lift: 5, n: 4, round: 14, joints: [0.33, 0.66] });
  // Cabins: a row of windows to a deck.
  const rows: [number, number, number, number][] = [
    [130, 378, 2.6, 4.1], [130, 378, 5.2, 4.1], [130, 378, 7.8, 4.1], [130, 378, 10.4, 4.1],
    [216, 376, 18, 5.1], [216, 376, 21, 5.1],
    [650, 894, 3, 4.1], [650, 894, 5.8, 4.1], [650, 894, 8.6, 4.1],
    [652, 800, 19, 5.1], [652, 800, 22.4, 5.1], [652, 790, 25.8, 5.1],
    [406, 616, 23, 7.1], [406, 616, 26, 7.1],
  ];
  rows.forEach(([from, to, a, lift], i) => windows(b, hull, from, to, a, metre, { lift, seed: 50 + i, group: 5 + (i % 4), pitch: 3.8 }));
  for (const s of [250, 330, 700, 850]) hatch(b, hull, s, s + 9, -20, -15.6, 0.7, shade(belly, 0.4), { lift: 5.2, round: 2 });
  pipe(b, hull, 640, 904, 12.8, 1.5, fur, { lift: 4, steps: 10 });
  gills(b, hull, 806, 16, 5, 26, 46, { lift: 5.1, lip: 3 });

  // A deck in each side, with an apron to land on.
  both((k) => {
    const mid = (bay.from + bay.to) / 2,
      long = bay.to - bay.from - 4;
    const place = (d: number, u: number, v: number): P3 => [mid + u, k * (194 - d), bay.z + v];
    hall(b, place, long, bay.high, 194 - bay.wall, metre, { round: 10, bays: 4, rows: 2, crane: 0, bright: 0.36, seed: 17 });
    for (const s of flank.s) pad(b, [s, k * flank.y, flank.floor], 13 * metre, metre, [0, k]);
    // The lip stands outside the opening, so that the deck runs out flat.
    const round = (w: number, h: number, r: number) => fillet([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r, 4);
    const lip = round(long + 7, bay.high + 7, 13).map(([u, v]) => place(1, u, v));
    tube(b, [...lip, lip[0]], 3.8, hide, { n: 6 });
    // The apron, one smooth plate with a lit edge.
    const plate = (grow: number, z: number) =>
      (fillet([[bay.from + 5 - grow, 158], [bay.to - 5 + grow, 158], [bay.to - 5 + grow, 227 + grow], [bay.from + 5 - grow, 227 + grow]], 40, 5) as P2[]).map(([s, y]) => spot([s, k * y, z]));
    const top = flank.floor - 0.6;
    b.shell([plate(-22, top - 13), plate(-8, top - 10), plate(-1, top - 6.5), plate(0, top - 3), plate(-0.6, top - 1), plate(-2, top), plate(-7, top)], (j) => (j < 3 ? back : j < 4 ? hearth : pewter), { glow: (j) => (j === 3 ? 0.9 : 0) });
    b.shell([plate(-7, top), plate(-7.4, top)], iron);
    const inner = plate(-7, top);
    b.patch([[...inner, inner[0]], [...inner, inner[0]].map(() => spot([mid, k * 192, top]))], 0x55616a, 0.1);
    for (const s of flank.s) {
      lamps(b, [-20, 20].flatMap((x) => [0, 1, 2, 3].map((i): P3 => [s + x, k * (200 + i * 6), top])), 1.8);
      b.quad(spot([s - 1, k * 198, top + 0.2]), spot([s + 1, k * 198, top + 0.2]), spot([s + 1, k * 218, top + 0.2]), spot([s - 1, k * 218, top + 0.2]), fur, 0.5);
    }
    // Knees hold the apron from below.
    for (const s of [bay.from + 34, mid, bay.to - 34]) tube(b, [[s, k * 166, -56], [s, k * 196, -50], [s, k * 214, -37]], [4.6, 3.8, 2.6], shade(back, 0.8), { n: 8 });
  });

  // ---- Light guns only: other ships protect her.
  for (const [s, a] of [
    [214, 12],
    [232, -30],
  ])
    for (const p of [seat(hull, s, a, 6), across(seat(hull, s, a, 6))]) guns.push(...turret(b, p, 9, { n: 12 }));
  for (const [s, a] of [
    [650, 40],
    [880, 40],
  ])
    for (const p of [seat(hull, s, a, 5), across(seat(hull, s, a, 5))]) turret(b, p, 9, { aim: s > 700 ? -1 : 1, n: 10 });
  for (const [s, a] of [
    [370, -30],
    [888, -26],
  ])
    jets(b, seat(hull, s, a, 5), 4);

  // ---- The stern: four wide drives in one smooth rim, and a whale's flukes.
  const rim: Form = { knots: [[902, 146, 44, -38, 0, -1, 2.7, 3], [930, 140, 39, -34, 0, -1, 2.7, 3]] };
  girdle(b, rim, 904, 929, 2.8, back, { soft: 7, n: 44 });
  for (const y of [-105, -35, 35, 105]) drive(b, 968, y, 2, 26, { shroud: 84, depth: 32, squash: 0.92, paint: Math.abs(y) > 50 ? hide : back, n: 22, from: 1.06 });
  for (const y of [70, 0]) both((k) => (y || k > 0) && tube(b, [[918, k * y, 14], [936, k * y, 14]], [7, 5], iron, { n: 10 }));
  fluke(
    b,
    [
      [720, 172, -6],
      [830, 206, -2],
      [960, 262, 8],
    ],
    [
      [930, 138, -4],
      [936, 192, -1],
      [1000, 254, 8],
    ],
    [30, 20, 7],
    hide,
    { edge: belly, tail: back, steps: 5, tip: 0.26, root: 0.4, joints: [0.5], lamp: 0.8 },
  );
  fluke(
    b,
    [
      [800, 128, 44],
      [872, 142, 84],
      [944, 154, 116],
    ],
    [
      [906, 124, 36],
      [928, 140, 80],
      [976, 153, 113],
    ],
    [18, 12, 5],
    hide,
    { edge: belly, tail: back, steps: 4, tip: 0.26, root: 0.3, joints: [0.5], lamp: 0.78 },
  );

  // ---- The belly: long shells, a keel trench and the collar.
  const below = (y: number) => abeam(hull, y);
  cowl(b, hull, 140, 480, below(128), below(14), belly, { ...deep, n: 5, round: 40, joints: [0.2, 0.4, 0.6, 0.8], strakes: [0.5] });
  cowl(b, hull, 490, 760, below(128), below(14), hide, { ...deep, plain: true, n: 5, round: 40, joints: [0.25, 0.5, 0.75] });
  cowl(b, hull, 520, 730, below(104), below(40), belly, { ...deep, plain: true, lift: 8, n: 5, round: 20, joints: [0.33, 0.66] });
  cowl(b, hull, 770, 904, below(110), below(14), back, { ...deep, plain: true, n: 6, round: 30, joints: [0.5], strakes: [0.5] });
  // Doors for stores, each with a stripe down the middle.
  for (const s of [200, 300]) {
    hatch(b, hull, s, s + 70, below(106)(s + 35), below(44)(s + 35), 1, shade(belly, 0.45), { lift: 5.2, round: 9 });
    trace(b, hull, [[s + 6, below(75)(s + 6)], [s + 64, below(75)(s + 64)]], 1.6, fur, { lift: 5.25 });
  }
  works(b, hull, 140, 420, below(11), below(1), { lanes: 1, pitch: 44, tall: 4, seed: 96 });
  works(b, hull, 590, 900, below(11), below(1), { lanes: 1, pitch: 44, tall: 4, seed: 98 });
  const low = cut(hull, 500).low;
  dock(b, { s: 500, y: 0, z: low, normal: [0, -1] }, gauge(metres), { form: hull, keel: 12, long: 96, wide: 48 });
  lamps(b, [380, 392, 404, 596, 608, 620].flatMap((s) => [6, -6].map((y): P3 => [s, y, low - 1.4])), 2.4, { up: -1 });
  dome(b, seat(hull, 184, 90, 7), 8, pewter, { ring: dark, tall: 0.9, n: 18 });
  return launch(b, guns);
}

// Everything she can carry on her pads at one time.
const craft: Record<string, string> = {
  whale: 'whale',
  ...Object.fromEntries(['dodo', 'rear-dodo'].flatMap((id) => [1, -1].map((k) => [id + tag(k), 'dodo']))),
  ...Object.fromEntries(['vulture', 'rear-vulture'].flatMap((id) => [1, -1].map((k) => [id + tag(k), 'vulture']))),
  ...Object.fromEntries(sidePads.map((p) => [p.id, 'dodo'])),
};

export const model: ShipModel = {
  geometry: () => build(true),
  skin: { seams: 0.55, plates: [6, 2.7], gloss: 1.6, sheen: 0x9cc8ec },
  glow: warm,
  drives: [
    [14, 0.8, 25, -187],
    [42, 0.8, 25, -187],
  ],
  close: [
    { label: 'Bow hangar', pose: [160, 0, 2, 1.15, 1.32, 250] },
    { label: 'Troop modules', pose: [0, -14, 34, 0.7, 0.85, 220] },
  ],
  guns: { name: 'Light masers', bolt: 'pulse', color: bolt },
  bays: [...bowPads, ...sidePads],
  states: [
    { id: 'open', label: 'Bow open' },
    { id: 'full', label: 'Dropships aboard', docked: craft, shot: { label: 'Bow hangar', pose: [150, 0, 2, 1.15, 1.3, 230] } },
    { id: 'shut', label: 'Bow shut', geometry: () => build(false), bays: sidePads },
  ],
};
