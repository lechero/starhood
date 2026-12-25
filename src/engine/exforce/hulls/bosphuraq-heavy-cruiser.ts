import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import {
  HullBuilder,
  lights,
  pillar,
  ring,
  bell,
  blade,
  both,
  ease,
  fillet,
  finish,
  maser,
  mirror,
  slab,
  spot,
  sweep,
  tube,
  turned,
  type P2,
} from '../parts';
import { gauge } from '../docking';
import {
  amber,
  bird,
  bladed,
  brown,
  dock,
  fittings,
  pod,
  visor,
  bark,
  bronze,
  candle,
  copper,
  coverts,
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
  whiteheat,
} from '../kit-bosphuraq';

// The Bosphuraq heavy cruiser: a hunting bird with its wings folded. A hooked
// beak, a deep breast keel full of missiles, flight feathers laid back along
// the stern and one tall tail over three drives. She docks on her foot, under
// the deepest part of the keel, where nothing of her stands in the way.
const m = 1000 / 500;

const body = [
  [96, 15, 20, -14, 4],
  [120, 25, 31, -24, 5],
  [165, 34, 41, -33, 7],
  [215, 35, 45, -37, 6],
  [270, 31, 45, -39, 3],
  [330, 34, 48, -44, 0],
  [420, 52, 57, -57, -2],
  [530, 67, 65, -70, -4],
  [650, 71, 66, -70, -4],
  [770, 65, 60, -60, -2],
  [870, 56, 53, -48, 0],
  [945, 49, 47, -41, 1],
];
const hide = skinned(body, bird);

// The upper half of the beak: it hooks down over the chin.
const beak = [
  [0, 0.8, -39, -44],
  [4, 2.4, -31, -45],
  [12, 5, -19, -42],
  [28, 9, -4, -34],
  [55, 14, 11, -24],
  [90, 19, 23, -17],
  [135, 26, 34, -16],
  [170, 28, 39, -16],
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
const cere = skinned(beak, bill, 2);

// The breast keel: station, half width, top and bottom.
const breast = [
  [318, 3, -36, -46],
  [345, 8, -34, -72],
  [400, 14, -36, -108],
  [470, 19, -40, -146],
  [550, 21, -40, -164],
  [630, 21, -40, -164],
  [710, 19, -40, -146],
  [770, 14, -38, -112],
  [815, 8, -36, -74],
  [845, 3, -34, -52],
];
const rib = ([, half, top, bottom]: number[]): P2[] =>
  fillet(
    mirror([
      [half * 0.24, bottom],
      [half * 0.7, bottom + (top - bottom) * 0.16],
      [half, bottom + (top - bottom) * 0.5],
      [half * 1.15, top],
    ]),
    4,
    2,
  );
const chest = skinned(breast, rib, 2);

// The railguns lie side by side under the beak, in a jaw of their own.
const jaw = [
  [84, 5, -36, -50],
  [96, 15, -30, -56],
  [150, 18, -24, -58],
  [230, 17, -26, -55],
  [300, 9, -30, -46],
  [322, 2, -32, -40],
];
const chin = ([, half, top, bottom]: number[]): P2[] =>
  fillet(
    mirror([
      [half * 0.6, bottom],
      [half, bottom + (top - bottom) * 0.4],
      [half * 0.8, top],
    ]),
    3,
    2,
  );

// The shoulder of a folded wing. It opens aft, and the fins stand in its mouth:
// station, middle, half width, half height and lean.
const shoulder = [
  [386, 47, 12, 2, 4, 0.3],
  [402, 52, 13, 8, 13, 0.35],
  [440, 60, 13, 15, 27, 0.4],
  [500, 69, 11, 21, 39, 0.42],
  [560, 74, 9, 23, 44, 0.42],
  [604, 76, 8, 22, 44, 0.42],
];

// One missile hatch in the breast keel, seven metres by nine and raked with the
// hull. Two leaves close it. Open, they stand out on their hinges and the nose
// of a ship-killer fills the tube.
function hatch(b: HullBuilder, s: number, side: number, open: boolean) {
  const [low, high] = [1.1, 1.5],
    middle = (low + high) / 2,
    [fore, aft] = [s - 7, s + 7],
    lean = { fore: slanted(-7), aft: slanted(-7), step: 40, cols: 1 };
  panel(b, chest, [fore - 3, aft + 3], [low - 0.07, high + 0.07], side, copper, { ...lean, lift: 1 });
  for (const v of [low - 0.045, high + 0.045]) panel(b, chest, [s - 1.6, s + 1.6], [v - 0.02, v + 0.02], side, open ? candle : amber, { lift: 1.4, cols: 1, glow: 1.5 });
  if (!open) {
    for (const [u0, u1] of [[low, middle - 0.012], [middle + 0.012, high]]) {
      panel(b, chest, [fore, aft], [u0, u1], side, bronze, { lift: 2.1, rim: bark, step: 40, cols: 1, fore: slanted(-3.5), aft: slanted(-3.5) });
      panel(b, chest, [fore + 2, aft - 2], [u0 + 0.05, u0 + 0.09], side, sand, { lift: 2.5, step: 40, cols: 1 });
    }
    return;
  }
  panel(b, chest, [fore, aft], [low, high], side, hollow, { ...lean, lift: 1.3 });
  const circle = (r: number, lift: number) =>
    Array.from({ length: 12 }, (_, i): Vec3 => {
      const a = (i * Math.PI) / 6;
      return chest(s - 3.5 + r * Math.cos(a), middle + (r * Math.sin(a)) / 46, side, lift);
    });
  b.skin([circle(6.6, 1.4), circle(6.6, 2.4), circle(5.6, 2.4), circle(5.6, 1.4)], copper, hollow);
  b.skin([circle(4.6, 1.5), circle(4.2, 4), circle(2.6, 7), circle(0.5, 8.6)], sand);
  b.skin([circle(4.6, 2.6), circle(4.45, 3.4)], verdigris);
  // The upper leaf stands out over the tube and the lower one hangs below it.
  for (const [u, up, shift] of [[high, 5, -7], [low, -9, 0]]) {
    const hinge = (at: number, out: number, z: number): Vec3 => {
      const p = chest(at + shift, u, side, 1.6);
      return [p[0], p[1] + side * out * 0.4, p[2] + z * 0.4];
    };
    b.skin(
      [
        [hinge(fore, 0, 0), hinge(aft, 0, 0), hinge(aft, 0, 1.4), hinge(fore, 0, 1.4)],
        [hinge(fore, 10, up), hinge(aft, 10, up), hinge(aft, 10, up + 1.4), hinge(fore, 10, up + 1.4)],
      ],
      bronze,
      copper,
    );
  }
}

function build(open: boolean) {
  const b = new HullBuilder(),
    muzzles: Vec3[] = [];

  // The under-hull, dark, with the plates laid over it.
  sweep(b, body, bird, umber, { step: 18, cap: bark });
  sweep(b, beak, bill, horn, { step: 9, cap: bark });
  sweep(b, breast, rib, umber, { step: 20, cap: bark });
  sweep(b, jaw, chin, umber, { step: 20, cap: bark });

  // The beak: plates over the ridge, a pale cutting edge, and slits of light
  // for the forward sensors.
  both((side) => {
    panel(b, cere, [30, 74], [2.2, 3.5], side, bark, { lift: 1.4, rim: hollow, aft: slanted(12) });
    panel(b, cere, [84, 150], [1.62, 3.5], side, brown, { lift: [2.6, 3.4], rim: bark, fore: (v) => 24 * v - 12, cols: 6 });
    panel(b, cere, [6, 116], [0.76, 1.08], side, tan, { lift: 0.7, rim: bark, cols: 1 });
    for (let i = 0; i < 3; i++) panel(b, cere, [42 + i * 9, 47 + i * 9], [1.3, 1.9], side, amber, { lift: 0.5, glow: 1.3, fore: slanted(5), aft: slanted(5), cols: 1 });
    // The head: a cheek, a heavy brow over the bridge and a crown plate.
    panel(b, hide, [150, 262], [0.62, 1.5], side, bronze, { lift: 2, rim: bark, fore: slanted(16), aft: pointed(-22) });
    panel(b, hide, [132, 290], [2.62, 3.6], side, bronze, { lift: 3.4, rim: bark, fore: slanted(-14), aft: slanted(-26) });
    panel(b, hide, [122, 246], [2.34, 2.74], side, tan, { lift: [7, 2.6], rim: copper, aft: slanted(-26), cols: 2 });
    panel(b, hide, [156, 214], [3.86, 4.5], side, copper, { lift: 2.4, rim: bark, fore: slanted(8), cols: 1 });
  });
  visor(b, hide, [142, 200], [1.82, 2.22], 12);
  // The crest: three aerials laid back from the crown.
  for (const [i, long] of [128, 100, 74].entries())
    quill(b, [[206 + i * 22, 0, 40], [206 + i * 22 + long * 0.4, 0, 60 - i], [206 + i * 22 + long, 0, 84 - i * 9]], [15, 7], 5, [0.5, 0, 1], i ? brown : bronze, { tip: tan });

  // Nostrils, crew windows on the cheek, and what the smiths left on the head.
  both((side) => {
    panel(b, cere, [80, 92], [1.7, 2.1], side, hollow, { lift: 0.6, cols: 1, fore: slanted(-6), aft: slanted(-6) });
    panel(b, cere, [77, 80], [1.6, 2.2], side, tan, { lift: 1.6, rim: bark, cols: 1, fore: slanted(-6), aft: slanted(-6) });
  });
  gallery(b, hide, [206, 292], 1.72, 0.1, 4.6);
  gallery(b, hide, [212, 288], 1.94, 0.1, 4.6, { skip: 6 });
  gallery(b, hide, [218, 284], 2.16, 0.1, 4.6, { skip: 9 });
  fittings(b, hide, [170, 250], [0.75, 1.35], m, 5, 5, 2);
  fittings(b, hide, [176, 268], [2.85, 3.5], m, 7, 9, 3.4);

  // The jaw and its twin railguns.
  both((side) => {
    muzzles.push(railgun(b, 108, side * 8.6, -45, 5, 78));
    slab(b, 118, 172, side * 14.5, 12, -54, -32, bronze, { round: 3, bevel: 10, cap: copper });
    slab(b, 177, 256, side * 13, 13, -53, -32, brown, { round: 3, bevel: 10, cap: copper });
    // Cooling slots and a loading hatch on the breech covers.
    for (let i = 0; i < 6; i++) slab(b, 131 + i * 5, 133.4 + i * 5, side * 20.6, 1.6, -49, -38, bark, { round: 0.3 });
    for (const s of [190, 214, 238]) slab(b, s - 5, s + 5, side * 19.4, 1.8, -48, -39, copper, { round: 0.8 });
    for (const s of [190, 214, 238]) slab(b, s - 1.2, s + 1.2, side * 20.2, 0.8, -45, -42.4, amber, { round: 0.2, glow: 1.4 });
  });

  // A ruff of long scales where the neck meets the shoulders, then contour
  // feathers along the back and the lower flank.
  coverts(b, hide, [284, 350], [0.1, 1.55], 3, 40, [bronze, brown], { lift: 4 });
  coverts(b, hide, [290, 356], [2.45, 4.3], 4, 40, [brown, bronze], { lift: 4.5 });
  coverts(b, hide, [356, 880], [2.9, 3.86], 2, 52, [bronze, brown, bronze], { lift: 2.6 });
  coverts(b, hide, [380, 872], [0.15, 1.45], 3, 52, [bronze, brown, bronze], { lift: 2.4 });
  // The windows of the crew decks run in the dark gap between them.
  gallery(b, hide, [336, 860], 1.7, 0.08, 4.6);
  gallery(b, hide, [336, 850], 1.56, 0.06, 4.6, { skip: 11 });
  gallery(b, hide, [330, 448], 2.02, 0.08, 4.6, { skip: 9 });
  gallery(b, hide, [330, 440], 2.24, 0.08, 4.6);
  gallery(b, hide, [334, 432], 2.44, 0.08, 4.6, { skip: 6 });
  gallery(b, chest, [404, 756], 2.24, 0.05, 4.6);
  gallery(b, chest, [414, 746], 2.42, 0.05, 4.6, { skip: 5 });
  gallery(b, chest, [424, 736], 2.6, 0.05, 4.6, { skip: 9 });
  fittings(b, hide, [600, 860], [1.95, 2.6], m, 9, 2);

  // The keel: a belt of hatches, a shoe of overlapping plates, a pale stem.
  both((side) => {
    panel(b, chest, [398, 772], [1.92, 2.08], side, brown, { lift: 1.8, rim: bark, fore: slanted(-8), aft: slanted(10), cols: 1 });
    for (let i = 0; i < 9; i++) hatch(b, 456 + i * 33, side, open);
    // A second, darker belt under the hatches, with the lift doors in it.
    for (let i = 0; i < 10; i++) panel(b, chest, [434 + i * 33, 462 + i * 33], [0.78, 0.96], side, i % 3 ? umber : copper, { lift: 1.6, rim: bark, fore: slanted(-4), aft: slanted(-4), cols: 1, step: 40 });
    for (let i = 0; i < 9; i++) panel(b, chest, [441 + i * 33, 467 + i * 33], [1.62, 1.8], side, i % 3 === 1 ? tan : brown, { lift: 1.6, rim: bark, fore: slanted(-4), aft: slanted(-4), cols: 1, step: 40 });
    for (let i = 0; i < 8; i++)
      panel(b, chest, [372 + i * 54, 432 + i * 54], [-0.5, 0.7], side, i % 2 ? brown : bronze, { lift: [0.6, 2.8], rim: bark, aft: slanted(-16), fore: slanted(-16), cols: 4 });
  });
  tube(b, [[322, 0, -44], [345, 0, -73], [400, 0, -109], [470, 0, -147]], [2, 4, 4.6, 2.5], tan, { n: 6 });
  fittings(b, chest, [404, 444], [0.95, 1.9], m, 3, 4);
  fittings(b, chest, [748, 786], [0.95, 1.9], m, 3, 8);
  // The foot.
  dock(b, 545, -170, gauge(500), { fore: 40, aft: 58 });

  // Folded wings. Heavy shoulder plates open aft, and the fins come out from
  // under them in a stack, each lower one further out and shorter.
  both((side) => {
    const wrist = pod(b, shoulder, side, umber, { cap: hollow });
    for (const [s0, s1, paint, lift] of [[398, 452, tan, 5], [446, 520, bronze, 5.5], [512, 604, brown, 6]])
      for (const [u0, u1] of [[0.16, 0.92], [1.08, 1.9]])
        panel(b, wrist, [s0, s1], [u0, u1], side, paint, { lift: [1.2, lift], rim: bark, fore: slanted(u0 < 1 ? -10 : 10), aft: slanted(u0 < 1 ? 10 : -10), cols: 4, step: 20 });
    for (const [u, first] of [[0.955, 418], [1.0, 412], [1.045, 420]])
      for (let i = 0; i < 38; i++) {
        if ((i + first) % 11 === 6) continue;
        const s = first + i * 4.6;
        b.quad(wrist(s, u - 0.014, side, 0.8), wrist(s + 2.7, u - 0.014, side, 0.8), wrist(s + 2.7, u + 0.014, side, 0.8), wrist(s, u + 0.014, side, 0.8), i % 5 === 1 ? candle : amber, 1.6);
      }
    if (side > 0) fittings(b, wrist, [446, 590], [1.25, 1.6], m, 5, 6, 5);
    maser(b, 414, side * 60, 24, 7, [side * 0.7, 0.7], brown, bark, amber);
    for (let i = 0; i < 6; i++) {
      const z = 47 - i * 15.5,
        y = 56 + i * 9 - i * i * 0.5,
        end = 1000 - i * 21;
      quill(
        b,
        [
          [560 + i * 5, side * (y - 4), z - 3],
          [700, side * (y + 14), z],
          [840 - i * 4, side * (y + 24 + i * 4), z + (2 - i) * 2],
          [end, side * (y + 30 + i * 11), z + 12 - i * 5],
        ],
        [54, 40],
        8,
        [0, side * 0.94, -0.34 - i * 0.03],
        i % 2 ? brown : bronze,
        { tip: verdigris, belly: copper, heat: amber, barbs: 11 },
      );
    }
    for (let i = 0; i < 5; i++) {
      const z = 41 - i * 15.5,
        y = 66 + i * 9 - i * i * 0.5;
      quill(b, [[540, side * (y - 6), z - 1], [640, side * (y + 9), z + 1], [778 - i * 16, side * (y + 18 + i * 3), z + 3 - i]], [44, 36], 7, [0, side * 0.94, -0.34 - i * 0.03], tan, { shaft: brown, belly: copper, barbs: 7, barb: brown });
    }
  });

  // The back: a spine of tan plates up to the root of the tail, with a hatch
  // for the lifeboats in every second gap.
  for (const [s0, s1] of [[352, 400], [408, 456], [464, 512], [520, 568], [576, 624]])
    both((side) => panel(b, hide, [s0, s1], [3.96, 4.5], side, tan, { lift: 3.2, rim: bark, fore: slanted(-6), aft: slanted(-6), cols: 2 }));
  fittings(b, hide, [360, 616], [4.0, 4.3], m, 9, 11, 3.2);

  // The tail, tall and raked: a leading fin with the command decks lit along
  // its root, and three more fins fanned out behind it.
  const fin = (z: number, lead: number, trail: number, thick: number) => ({ lead: spot([lead, 0, z]), trail: spot([trail, 0, z]), thick });
  const tail = [fin(44, 636, 902, 12), fin(66, 684, 880, 9), fin(104, 742, 868, 6.6), fin(150, 806, 896, 4.8), fin(200, 872, 938, 3.2), fin(238, 926, 972, 1.6), fin(248, 950, 976, 0.8)];
  blade(b, tail, [0, 1, 0], brown, tan, 0.1);
  // Plates on the fin that overlap like scales, and lamps at its tip.
  const sail = bladed(tail, [0, 1, 0]);
  both((side) => {
    for (let r = 0; r < 7; r++)
      for (const [c, [u0, u1]] of [[0.13, 0.4], [0.42, 0.66], [0.68, 0.93]].entries()) {
        const t = 1.15 + r * 0.55 + (c % 2) * 0.27;
        panel(b, sail, [t, t + 0.52], [u0, u1], side, (r + c) % 3 ? bronze : copper, { lift: [1.1, 0.4], rim: bark, step: 0.3, cols: 2, aft: rounded(0.1), fore: rounded(0.1) });
      }
    // Three chevrons, the sign of her squadron.
    for (let i = 0; i < 3; i++) panel(b, sail, [2.2 + i * 0.2, 2.3 + i * 0.2], [0.44, 0.64], side, sand, { lift: 2, rim: sand, step: 1, cols: 2, fore: pointed(0.14), aft: pointed(0.14) });
    for (const t of [3.9, 4.6, 5.3]) panel(b, sail, [t, t + 0.05], [0.3, 0.42], side, amber, { lift: 2, cols: 1, step: 1, glow: 1.6 });
  });
  for (const [i, top] of [196, 158, 122].entries())
    quill(b, [[838 + i * 22, 0, 48], [872 + i * 20, 0, 86 - i * 4], [926 + i * 12, 0, 60 + top * 0.55], [986 + i * 3, 0, top]], [50, 34], 9 - i, [-1, 0, 0.62], i % 2 ? brown : copper, { tip: verdigris, barbs: 7, twice: true });

  // The command deck, raked back along the foot of the tail.
  pillar(b, [{ z: 58, s0: 632, s1: 780, y: 0, w: 27 }, { z: 72, s0: 646, s1: 786, y: 0, w: 23 }, { z: 86, s0: 668, s1: 790, y: 0, w: 17 }, { z: 90, s0: 678, s1: 788, y: 0, w: 12 }], brown, { cap: tan, round: 6 });
  both((side) => {
    lights(b, 648, 776, side * 13.2, 63.5, 28, 2.2, amber, 9);
    lights(b, 654, 776, side * 12, 70, 27, 2.2, amber, 7);
    lights(b, 670, 780, side * 9.6, 80, 24, 2.2, amber, 6);
  });
  slab(b, 690, 812, 0, 9, 89, 96, copper, { round: 3, bevel: 5 });

  // Point defence: on the head, over the back, by the tail and under the keel.
  both((side) => {
    sting(b, [262, side * 17, 41], 5, [side * 0.5, 0.86]);
    sting(b, [508, side * 26, 60], 5.5, [side * 0.4, 0.9]);
    sting(b, [896, side * 26, 46], 5, [side * 0.5, 0.86]);
    sting(b, [776, side * 9, -98], 5, [side * 0.8, -0.6]);
    sting(b, [398, side * 9, -96], 5, [side * 0.8, -0.6]);
  });

  // Frames and pipes round the drive section.
  for (const s of [886, 906, 926]) {
    const hoop = (off: number, grow: number) => ring(s + off, bird(ease(body, s).map((v, k) => (k ? v * grow : v))));
    b.skin([hoop(-3.4, 1.01), hoop(-2.2, 1.06), hoop(2.2, 1.06), hoop(3.4, 1.01)], copper);
  }

  // Coolant tanks and feed pipes in the gaps between the drives.
  both((side) => {
    for (const [y, z] of [[29, 22], [40, 4]]) {
      turned(b, side * y, z, [[900, 1], [904, 5.4], [934, 5.4], [938, 1]], tan, { n: 10 });
      for (const s of [910, 928]) turned(b, side * y, z, [[s - 1.2, 6], [s + 1.2, 6]], copper, { n: 10 });
      tube(b, [[938, side * y, z], [948, side * y * 0.92, z * 0.9], [956, side * y * 0.7, z * 0.7]], 1.5, copper, { n: 5 });
    }
  });

  // Three drives, one above two, in ribbed housings.
  for (const [y, z] of [[0, 27], [-27, -17], [27, -17]]) {
    turned(b, y, z, [[880, 16], [905, 23], [930, 25.5], [934, 25.5], [936, 24], [944, 24], [946, 26], [952, 26]], copper, { n: 20 });
    bell(b, 976, y, z, 25, 30, brown, amber, whiteheat, { n: 20 });
  }
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.9, plates: [8.5, 3.6], gloss: 1.15, sheen: 0xc08a4a },
  glow: 0xffa53a,
  drives: [
    [0, 10.8, 30, -192],
    [10.8, -6.8, 30, -192],
  ],
  close: [
    { label: 'Beak', pose: [136, 0, -2, 0.75, 1.2, 140] },
    { label: 'Feathers', pose: [-95, 25, 14, 2.5, 1.0, 230] },
  ],
  guns: { name: 'Twin railguns', bolt: 'rail', color: 0xffb04a },
  states: [
    { id: 'closed', label: 'Under way' },
    { id: 'doors', label: 'Missile doors open', geometry: () => build(true), shot: { label: 'Missile doors', pose: [-28, 8, -38, 2.6, 1.4, 170] } },
  ],
};
