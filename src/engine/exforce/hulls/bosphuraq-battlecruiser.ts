import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import {
  HullBuilder,
  bell,
  blade,
  both,
  ease,
  fillet,
  finish,
  lights,
  mirror,
  pillar,
  ring,
  slab,
  spot,
  sweep,
  tube,
  turned,
  type P2,
  type P3,
  type Rib,
} from '../parts';
import { gauge } from '../docking';
import {
  amber,
  bark,
  bird,
  bladed,
  bronze,
  brown,
  candle,
  copper,
  coverts,
  dock,
  fittings,
  gallery,
  hollow,
  horn,
  panel,
  pointed,
  quill,
  railgun,
  rounded,
  sand,
  skinned,
  slanted,
  sting,
  tan,
  umber,
  verdigris,
  visor,
  whiteheat,
} from '../kit-bosphuraq';

// The Bosphuraq battlecruiser: the same bird about to strike. Her wings are
// half open, with railguns along their leading edges and ship-killers slung
// below. The beak is parted over a heavy maser, and five drives burn between
// two tail fins, above a fan of tail feathers. She lands on her breast,
// so the wings, the missiles and the fins all stand away from the clamp.
const m = 1000 / 680;
const body = [
  [126, 17, 20, -20, 1],
  [150, 24, 28, -27, 2],
  [196, 31, 37, -34, 3],
  [244, 30, 39, -36, 3],
  [312, 27, 38, -36, 1],
  [390, 38, 45, -42, 0],
  [480, 56, 53, -52, 0],
  [600, 64, 55, -56, 0],
  [720, 63, 51, -50, 0],
  [830, 65, 44, -40, 1],
  [920, 74, 37, -30, 2],
  [950, 72, 34, -27, 3],
];
const hide = skinned(body, bird);

// The two halves of the beak, with the bore of the maser between them.
const upper = [
  [0, 0.8, -8, -13],
  [6, 2.6, -2, -14.5],
  [20, 6, 6, -14],
  [50, 11, 15, -11],
  [95, 17, 23, -8],
  [150, 25, 33, -6],
  [182, 28, 37, -6],
];
const lower = [
  [32, 1, -36, -41],
  [40, 4, -35, -46],
  [66, 10, -35, -52],
  [110, 16, -33, -55],
  [170, 21, -26, -53],
  [250, 18, -24, -47],
  [300, 8, -26, -38],
];
const bill = ([, half, top, bottom]: number[]): P2[] =>
  fillet(
    mirror([
      [half * 0.55, bottom],
      [half, bottom + (top - bottom) * 0.3],
      [half * 0.72, bottom + (top - bottom) * 0.72],
      [half * 0.16, top],
    ]),
    3,
    2,
  );
const jaw = ([, half, top, bottom]: number[]): P2[] =>
  fillet(
    mirror([
      [half * 0.24, bottom],
      [half * 0.8, bottom + (top - bottom) * 0.36],
      [half, top - (top - bottom) * 0.2],
      [half * 0.7, top],
    ]),
    3,
    2,
  );
const cere = skinned(upper, bill, 2),
  chin = skinned(lower, jaw, 2);

// The breastbone, much shallower than the cruiser's: it holds the hangar.
const breast = [
  [392, 4, -32, -42],
  [430, 14, -34, -62],
  [500, 24, -38, -84],
  [590, 28, -38, -92],
  [690, 25, -36, -86],
  [760, 14, -34, -62],
  [796, 4, -32, -42],
];
const rib = ([, half, top, bottom]: number[]): P2[] =>
  fillet(
    mirror([
      [half * 0.4, bottom],
      [half * 0.92, bottom + (top - bottom) * 0.3],
      [half * 1.1, top],
    ]),
    5,
    2,
  );
const chest = skinned(breast, rib, 2);

// The arm of the wing, from the shoulder out to the wrist: distance out from
// the keel line, leading edge, trailing edge, height and thickness.
const arm = [
  [40, 446, 676, 10, 30],
  [80, 424, 640, 27, 27],
  [130, 402, 596, 46, 24],
  [172, 392, 560, 57, 21],
  [200, 402, 540, 60, 18],
];
const wrist: P3 = [446, 186, 58];

// One wing. Fold 0 is half open, as she fights, and 1 is laid along the hull,
// as she docks.
function wing(b: HullBuilder, side: number, fold: number, muzzles: Vec3[]) {
  const mix = (open: number, shut: number) => open + (shut - open) * fold;
  const ribs = Array.from({ length: 11 }, (_, i): Rib => {
    const [y, lead, trail, z, thick] = ease(arm, 40 + i * 16);
    return { lead: spot([lead, side * y, z]), trail: spot([trail, side * y, z - 3]), thick: thick * 0.4 };
  });
  blade(b, ribs, [0, 0, 1], umber, tan, 0.13);
  // Under the arm: ribs, rails for the missiles and the hatches of the magazines.
  const under = bladed(ribs, [0, 0, 1]);
  for (let i = 0; i < 9; i++) panel(b, under, [0.7 + i, 0.86 + i], [0.16, 0.9], -1, copper, { lift: 1.4, rim: bark, step: 1, cols: 4 });
  for (let i = 0; i < 9; i++) {
    panel(b, under, [0.95 + i, 1.6 + i], [0.16, 0.34], -1, i % 3 ? brown : bronze, { lift: 0.9, rim: bark, step: 1, cols: 2 });
    panel(b, under, [0.95 + i, 1.6 + i], [0.72, 0.9], -1, i % 2 ? brown : copper, { lift: 0.9, rim: bark, step: 1, cols: 2 });
    if (i % 2) panel(b, under, [1.1 + i, 1.45 + i], [0.38, 0.5], -1, bark, { lift: 1.1, rim: copper, step: 1, cols: 1 });
  }
  // Armour over the arm in overlapping chordwise plates.
  for (let i = 0; i < 5; i++) {
    const cuts = [0, 0.5, 1].map((f): Rib => {
      const [y, lead, trail, z, thick] = ease(arm, 58 + (i + f * 0.92) * 27.5);
      const long = trail - lead;
      return { lead: spot([lead + long * 0.17, side * y, z + 1.6]), trail: spot([lead + long * (0.74 - 0.03 * i), side * y, z + 0.6]), thick: thick * 0.44 };
    });
    blade(b, cuts, [0, 0, 1], i % 2 ? brown : bronze);
  }

  // The hand sweeps back from the wrist. Along is the distance down it.
  const angle = mix(0.6, 0.12),
    [ws, wy, wz] = wrist;
  const hand = (along: number, across: number, up = 0): P3 => [
    ws + along * Math.cos(angle) - across * Math.sin(angle),
    side * (wy + along * Math.sin(angle) + across * Math.cos(angle)),
    wz + up - (along / 400) ** 2 * 34,
  ];
  // The flight feathers, fanned from the hand and stacked from the tip in.
  for (let i = 0; i < 7; i++) {
    const along = 36 + i * 43,
      turn = mix(0.05 + i * 0.12, 0.02 + i * 0.016),
      long = mix(452 - i * 25, 500 - i * 46);
    const [s, y, z] = hand(along, -22 + i * 1.5, -5 + i * 1.6);
    const out = (f: number, rise: number): P3 => [s + long * f * Math.cos(turn), y + side * long * f * Math.sin(turn), z + rise];
    quill(b, [[s, y, z], out(0.34, -1), out(0.7, 3 + i), out(1, 15 + i * 3)], [56 - i, 40 - i * 1.6], 8.5, [-Math.sin(turn), side * Math.cos(turn), -0.12], i % 2 ? brown : bronze, {
      tip: verdigris,
      belly: copper,
      heat: amber,
      barbs: 12,
    });
  }
  // Coverts over their roots.
  for (let i = 0; i < 5; i++) {
    const along = 28 + i * 54,
      turn = mix(0.12 + i * 0.14, 0.04 + i * 0.018),
      long = 184 - i * 16;
    const [s, y, z] = hand(along, -10 + i, 5 + i * 1.4);
    quill(b, [[s, y, z], [s + long * 0.5 * Math.cos(turn), y + side * long * 0.5 * Math.sin(turn), z + 2], [s + long * Math.cos(turn), y + side * long * Math.sin(turn), z]], [58, 46], 7.5, [-Math.sin(turn), side * Math.cos(turn), -0.12], tan, {
      shaft: brown,
      belly: copper,
      barbs: 7,
      barb: brown,
    });
  }
  const spar = Array.from({ length: 8 }, (_, i): Rib => {
    const along = -34 + i * 53,
      w = 27 - i * 2.9;
    return { lead: spot(hand(along, w, 2)), trail: spot(hand(along + 10, -w, 4)), thick: (26 - i * 3.1) * 0.4 };
  });
  blade(b, spar, [0, 0, 1], bronze, tan, 0.2);
  // The wrist: a fairing, and the drum of the hinge standing upright in it.
  turned(b, side * wy, wz + 1, [[ws - 46, 3], [ws - 40, 13], [ws - 24, 22], [ws - 2, 25], [ws + 18, 22], [ws + 32, 12], [ws + 40, 2]], copper, { n: 20, squash: 0.62 });
  const [hx, hy, hz] = spot([ws - 2, side * wy, wz + 1]);
  for (const d of [-1, 1]) {
    b.lathe(hx, hy, hz, [[7.6, 0], [7.6, 5.4], [7, 6]].map(([r, h]) => [r, d * h]), brown, 0, 'z', 24);
    b.lathe(hx, hy, hz, [[7, 6], [5.4, 6], [5.2, 5.6], [3, 5.6], [2.6, 6.4], [0, 6.6]].map(([r, h]) => [r, d * h]), tan, 0, 'z', 24);
    for (let i = 0; i < 10; i++) b.box(hx + 6.2 * Math.cos((i * Math.PI) / 5), hy + 6.2 * Math.sin((i * Math.PI) / 5), hz + d * 6.1, 0.7, 0.7, 0.4, bark);
  }
  // The hand is hollow, and crew live in it: one row of windows along the front.
  for (let i = 0; i < 44; i++) {
    if (i % 9 === 7) continue;
    const along = 24 + i * 5.6,
      j = (along + 34) / 53;
    b.box(...spot(hand(along, (27 - j * 2.9) * 0.62, 2 + 0.9 * (13 - j * 1.55))), 1.1, 0.7, 0.5, i % 5 === 2 ? candle : amber, 1.6);
  }

  // Feathers from the arm, trailing over the flank of the hull.
  for (let i = 0; i < 5; i++) {
    const y = 68 + i * 28,
      [, , trail, z] = ease(arm, y);
    quill(b, [[trail - 46, side * y, z - 2 - i * 0.6], [trail + 70, side * (y + mix(5, 2)), z - 5], [trail + 200 - i * 12, side * (y + mix(12 + i * 2, 3)), z - 6 + i * 2]], [48, 38], 7.5, [0, side, -0.16], i % 2 ? bronze : brown, {
      tip: verdigris,
      belly: copper,
      heat: amber,
      barbs: 8,
    });
  }

  // Railguns along the leading edge.
  for (const [y, reach] of [[96, 104], [130, 112], [164, 118]]) {
    const [, lead, , z] = ease(arm, y);
    muzzles.push(railgun(b, lead + 20, side * y, z + 1, 6, reach));
    turned(b, side * y, z + 1, [[lead + 90, 3], [lead + 70, 10], [lead + 24, 11.5], [lead + 14, 9.5]], brown, { n: 14 });
  }

  // Six ship-killers on pylons under the arm, each fifty metres long.
  for (let i = 0; i < 6; i++) {
    const y = 78 + i * 20,
      [, lead, , z, thick] = ease(arm, y);
    const s = lead + 54 + (i % 2) * 14,
      hang = z - thick * 0.42 - 11;
    b.skin(
      [[26, 40, 1.6], [22, 56, 2.2]].map(([f0, f1, w], j) =>
        ([[f0, 0], [f0 + 5, w], [f1 - 3, w], [f1, 0], [f1 - 3, -w], [f0 + 5, -w]] as const).map(([f, v]) => spot([s + f, side * y + v, j ? z - 3 : hang + 3])),
      ),
      copper,
    );
    turned(b, side * y, hang, [[s, 0.4], [s + 3, 2], [s + 9, 3.8], [s + 16, 4.7], [s + 18, 4.7]], sand, { n: 10 });
    turned(b, side * y, hang, [[s + 18, 4.8], [s + 21, 4.8]], verdigris, { n: 10 });
    turned(b, side * y, hang, [[s + 21, 4.7], [s + 40, 4.7], [s + 40, 5.2], [s + 42, 5.2], [s + 42, 4.7], [s + 66, 4.7], [s + 72, 3.6], [s + 72, 2.8], [s + 69, 2.4]], tan, { n: 10, cap: hollow });
    for (const [c, d] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const vane = (f: number, r: number) => spot([s + f, side * y + c * r * 0.707, hang + d * r * 0.707]);
      b.quad(vane(55, 4), vane(64, 9.4), vane(72, 9.4), vane(70, 4), copper);
      b.quad(vane(26, 4), vane(29, 6.6), vane(33, 6.6), vane(33, 4), copper);
    }
  }
}

function build(fold: number) {
  const b = new HullBuilder(),
    muzzles: Vec3[] = [];

  sweep(b, body, bird, umber, { step: 40, cap: bark });
  sweep(b, upper, bill, horn, { step: 20, cap: bark });
  sweep(b, lower, jaw, horn, { step: 24, cap: bark });
  sweep(b, breast, rib, umber, { step: 40, cap: bark });

  // The parted beak, lit from inside by the maser.
  both((side) => {
    panel(b, cere, [28, 92], [2.2, 3.5], side, bark, { lift: 1.4, rim: hollow, aft: slanted(12) });
    panel(b, cere, [104, 176], [1.62, 3.5], side, brown, { lift: [2.4, 3.2], rim: bark, fore: (v) => 24 * v - 12, cols: 6 });
    panel(b, cere, [8, 134], [0.72, 1.06], side, tan, { lift: 0.7, rim: bark, cols: 1 });
    panel(b, chin, [44, 150], [2.0, 2.4], side, tan, { lift: 0.7, rim: bark, cols: 1 });
    panel(b, chin, [84, 206], [0.5, 1.8], side, brown, { lift: 1.6, rim: bark, fore: slanted(-14), aft: slanted(-14) });
    panel(b, chin, [212, 276], [0.5, 1.8], side, bronze, { lift: 1.6, rim: bark, fore: slanted(-14), aft: slanted(-14) });
    for (let i = 0; i < 4; i++) panel(b, cere, [54 + i * 10, 59.5 + i * 10], [1.3, 1.9], side, amber, { lift: 0.5, glow: 1.3, fore: slanted(5), aft: slanted(5), cols: 1 });
    panel(b, hide, [170, 282], [0.62, 1.5], side, bronze, { lift: 2, rim: bark, fore: slanted(16), aft: pointed(-22) });
    panel(b, hide, [158, 312], [2.62, 3.6], side, bronze, { lift: 3.4, rim: bark, fore: slanted(-14), aft: slanted(-26) });
    panel(b, hide, [146, 272], [2.34, 2.74], side, tan, { lift: [7, 2.6], rim: copper, aft: slanted(-26), cols: 2 });
    panel(b, hide, [178, 246], [3.86, 4.5], side, copper, { lift: 2.4, rim: bark, fore: slanted(8), cols: 1 });
  });
  visor(b, hide, [168, 232], [1.82, 2.22], 18);
  turned(b, 0, -24, [[176, 13], [130, 13], [120, 11], [108, 11], [106, 12.6], [98, 12.6], [96, 10], [82, 9], [80, 10], [74, 10], [74, 7.4], [84, 6.4]], copper, { n: 18, squash: 0.72, cap: bark });
  turned(b, 0, -24, [[84, 6.5], [83.6, 5.6]], amber, { n: 14, squash: 0.72, glow: 1.6 });
  turned(b, 0, -24, [[83.4, 3.8], [83, 2.8]], whiteheat, { n: 12, squash: 0.72, glow: 2.2 });
  for (const [i, long] of [150, 118, 88].entries())
    quill(b, [[232 + i * 24, 0, 36], [232 + i * 24 + long * 0.4, 0, 56 - i], [232 + i * 24 + long, 0, 82 - i * 9]], [14, 6], 5, [0.5, 0, 1], i ? brown : bronze, { tip: tan });

  // Crew decks behind the bridge, and the small things on the head.
  gallery(b, hide, [238, 312], 1.72, 0.08, 3.4);
  gallery(b, hide, [242, 310], 1.88, 0.08, 3.4, { skip: 6 });
  gallery(b, hide, [246, 308], 2.04, 0.08, 3.4, { skip: 9 });
  gallery(b, hide, [250, 304], 2.2, 0.08, 3.4, { skip: 5 });
  fittings(b, hide, [186, 270], [0.75, 1.35], m, 6, 5, 2);
  fittings(b, hide, [192, 290], [2.85, 3.5], m, 9, 9, 3.4);
  both((side) => {
    panel(b, cere, [96, 105], [1.7, 2.1], side, hollow, { lift: 0.6, cols: 1, fore: slanted(-5), aft: slanted(-5) });
    panel(b, cere, [93.5, 96], [1.6, 2.2], side, tan, { lift: 1.4, rim: bark, cols: 1, fore: slanted(-5), aft: slanted(-5) });
  });

  coverts(b, hide, [306, 400], [0.1, 1.5], 3, 40, [bronze, brown], { lift: 3.6 });
  coverts(b, hide, [310, 404], [2.5, 4.3], 4, 40, [brown, bronze], { lift: 4 });
  coverts(b, hide, [404, 900], [2.9, 3.86], 2, 56, [bronze, brown, bronze], { lift: 2.6 });
  coverts(b, hide, [440, 900], [0.3, 1.45], 2, 60, [bronze, brown, bronze], { lift: 2.4 });
  gallery(b, hide, [318, 910], 1.7, 0.06, 3.4);
  gallery(b, hide, [324, 900], 1.57, 0.05, 3.4, { skip: 11 });
  gallery(b, hide, [318, 430], 1.98, 0.07, 3.4, { skip: 9 });
  gallery(b, hide, [318, 424], 2.16, 0.07, 3.4);
  gallery(b, hide, [318, 416], 2.34, 0.07, 3.4, { skip: 6 });
  gallery(b, hide, [690, 900], 2.3, 0.06, 3.4);
  gallery(b, hide, [700, 890], 2.16, 0.06, 3.4, { skip: 5 });
  fittings(b, hide, [700, 890], [1.85, 2.05], m, 8, 3);

  // The breastbone, with a lit hangar mouth on each side.
  both((side) => {
    for (let i = 0; i < 6; i++)
      panel(b, chest, [432 + i * 54, 490 + i * 54], [-0.5, 0.86], side, i % 2 ? brown : bronze, { lift: [0.6, 2.8], rim: bark, aft: slanted(-14), fore: slanted(-14), cols: 4 });
    // The mouth is a box that stands off the hull, so that one looks into it:
    // a lit floor, ribs in the back wall and a hood over the door.
    panel(b, chest, [556, 644], [1.08, 1.66], side, hollow, { lift: 0.8, cols: 1, fore: slanted(-8), aft: slanted(-8) });
    for (let i = 0; i < 8; i++) panel(b, chest, [563 + i * 10, 565 + i * 10], [1.16, 1.6], side, amber, { lift: 1.1, cols: 1, glow: 0.8, fore: slanted(-6), aft: slanted(-6) });
    for (const [s0, s1, u0, u1, paint, lift] of [
      [548, 652, 1.0, 1.08, tan, 8],
      [540, 646, 1.66, 1.76, tan, 10],
      [548, 556, 1.06, 1.68, copper, 8],
      [644, 652, 1.06, 1.68, copper, 8],
    ])
      panel(b, chest, [s0, s1], [u0, u1], side, paint, { lift, rim: s1 - s0 > 20 ? copper : brown, cols: 1, step: 60, fore: slanted(s1 - s0 > 20 ? -1 : -8), aft: slanted(s1 - s0 > 20 ? -1 : -8) });
    for (let i = 0; i < 15; i++) panel(b, chest, [558 + i * 5.8, 561 + i * 5.8], [1.03, 1.05], side, i % 3 ? amber : candle, { lift: 8.3, cols: 1, glow: 1.7, step: 40 });
    wing(b, side, fold, muzzles);
  });
  gallery(b, chest, [446, 536], 1.36, 0.05, 3.4);
  gallery(b, chest, [446, 536], 1.52, 0.05, 3.4, { skip: 5 });
  gallery(b, chest, [662, 746], 1.36, 0.05, 3.4);
  gallery(b, chest, [662, 746], 1.52, 0.05, 3.4, { skip: 5 });
  // The foot, between the breast plates.
  dock(b, 585, -96, gauge(680), { fore: 50, aft: 62, half: 14, root: 10 });

  // The back: a tan spine and the command deck between the fins.
  for (const [s0, s1] of [[400, 446], [454, 500], [508, 554], [562, 608], [616, 662]])
    both((side) => panel(b, hide, [s0, s1], [3.96, 4.5], side, tan, { lift: 3.2, rim: bark, fore: slanted(-6), aft: slanted(-6), cols: 2 }));
  fittings(b, hide, [408, 654], [4.0, 4.3], m, 12, 11, 3.2);
  pillar(b, [{ z: 44, s0: 676, s1: 850, y: 0, w: 40 }, { z: 62, s0: 694, s1: 846, y: 0, w: 34 }, { z: 78, s0: 718, s1: 838, y: 0, w: 25 }, { z: 83, s0: 730, s1: 832, y: 0, w: 18 }], brown, { cap: tan, round: 8 });
  both((side) => {
    lights(b, 696, 840, side * 19.4, 52.4, 44, 1.7, amber, 9);
    lights(b, 704, 838, side * 18.6, 58, 41, 1.7, amber, 7);
    lights(b, 712, 836, side * 16.2, 65.6, 38, 1.7, amber, 6);
    lights(b, 720, 834, side * 14.2, 71.4, 35, 1.7, amber, 9);
  });
  slab(b, 742, 826, 0, 12, 82, 91, copper, { round: 3, bevel: 5 });
  for (const [s, h] of [[768, 26], [786, 38], [804, 22]]) tube(b, [[s, 0, 88], [s + h * 0.4, 0, 90 + h]], [1.6, 0.5], sand, { n: 5 });

  // Two tail fins, canted out, each with two feathers behind it.
  both((side) => {
    const lean = (z: number) => side * (44 + (z - 36) * 0.3);
    const fin = (z: number, lead: number, trail: number, thick: number): Rib => ({ lead: spot([lead, lean(z), z]), trail: spot([trail, lean(z), z]), thick });
    const up: Vec3 = [0, side * 0.958, -0.287];
    const tail = [fin(30, 716, 926, 9), fin(54, 752, 918, 7.4), fin(96, 806, 926, 5.4), fin(140, 860, 948, 3.8), fin(180, 910, 968, 2.2), fin(202, 944, 978, 1)];
    blade(b, tail, up, brown, tan, 0.11);
    // Scales on both faces, the chevrons of her squadron on the outer one.
    const sail = bladed(tail, up);
    for (const face of [-1, 1]) {
      for (let r = 0; r < 7; r++)
        for (const [c, [u0, u1]] of [[0.14, 0.4], [0.42, 0.66], [0.68, 0.93]].entries()) {
          const t = 0.4 + r * 0.56 + (c % 2) * 0.27;
          panel(b, sail, [t, t + 0.53], [u0, u1], face, (r + c) % 3 ? bronze : copper, { lift: [1, 0.4], rim: bark, step: 0.3, cols: 2, aft: rounded(0.1), fore: rounded(0.1) });
        }
      for (const t of [3.6, 4.1]) panel(b, sail, [t, t + 0.05], [0.3, 0.44], face, amber, { lift: 1.6, cols: 1, step: 1, glow: 1.6 });
    }
    for (let i = 0; i < 3; i++) panel(b, sail, [1.7 + i * 0.2, 1.8 + i * 0.2], [0.44, 0.64], side, sand, { lift: 1.8, rim: sand, step: 1, cols: 2, fore: pointed(0.14), aft: pointed(0.14) });
    for (const [i, top] of [160, 124].entries())
      quill(b, [[874 + i * 22, lean(36), 36], [904 + i * 20, lean(70), 70 - i * 4], [946 + i * 14, lean(52 + top * 0.5), 46 + top * 0.5], [992, lean(top), top]], [44, 30], 8 - i, [-1, side * 0.18, 0.6], i ? brown : copper, { tip: verdigris, barbs: 7, twice: true });
    sting(b, [288, side * 15, 36], 4.4, [side * 0.5, 0.86]);
    sting(b, [560, side * 27, 52], 5, [side * 0.4, 0.9]);
    sting(b, [868, side * 26, 40], 4.6, [side * 0.4, 0.9]);
    sting(b, [474, side * 20, -70], 4.6, [side * 0.8, -0.6]);
    sting(b, [724, side * 20, -68], 4.6, [side * 0.8, -0.6]);
  });

  // The tail fan under the drives.
  for (const i of [3, 2, 1, 0])
    for (const side of i ? [-1, 1] : [1]) {
      const turn = i * 0.17,
        long = 218 - i * 9;
      const out = (f: number, z: number): P3 => [782 + long * f * Math.cos(turn), side * (i * 15 + long * f * Math.sin(turn)), z - i * 1.5];
      quill(b, [out(0, -34), out(0.4, -36), out(0.75, -37), out(1, -33)], [48, 40], 7, [-Math.sin(turn), side * Math.cos(turn), -0.06 * i], i % 2 ? brown : bronze, { tip: verdigris, belly: copper, barbs: 8 });
    }

  // Frames and two fuel mains over the drive section.
  for (const s of [872, 892, 912]) {
    const hoop = (off: number, grow: number) => ring(s + off, bird(ease(body, s).map((v, k) => (k ? v * grow : v))));
    b.skin([hoop(-3.4, 1.01), hoop(-2.2, 1.05), hoop(2.2, 1.05), hoop(3.4, 1.01)], copper);
  }
  both((side) => tube(b, [[846, side * 9, 44], [880, side * 9, 43], [944, side * 9, 36]], 3.4, tan, { n: 7 }));

  // Five drives in an arc between the fins.
  for (const [y, z, r] of [[0, 9, 19], [-33, 7, 15.5], [33, 7, 15.5], [-60, 3, 11.5], [60, 3, 11.5]]) {
    turned(b, y, z, [[904, r * 0.7], [922, r * 0.95], [940, r * 1.03], [943, r * 1.03], [945, r * 0.96], [951, r * 0.96]], copper, { n: 16 });
    bell(b, 972 - Math.abs(y) * 0.12, y, z, r, 26, brown, amber, whiteheat, { n: 14 });
  }
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry: () => build(0),
  skin: { seams: 0.9, plates: [7, 3], gloss: 1.15, sheen: 0xc08a4a },
  glow: 0xffa53a,
  drives: [
    [0, 3.6, 24, -190],
    [13.2, 2.8, 20, -188],
    [24, 1.2, 15, -187],
  ],
  close: [
    { label: 'Beak', pose: [128, 0, -4, 0.8, 1.2, 140] },
    { label: 'Ship-killers', pose: [0, 50, 8, 2.35, 1.95, 170] },
  ],
  guns: { name: 'Wing railguns', bolt: 'rail', color: 0xffb04a },
  states: [
    { id: 'open', label: 'Wings half open' },
    { id: 'folded', label: 'Wings folded', geometry: () => build(1) },
  ],
};
