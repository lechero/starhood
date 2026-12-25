import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { claw, drive, edge, feathers, lay, lozenge, marks, night, plate, seats, shells, slate, spine, spot, tier, violet, yard, type Spot, type Yard } from './black-kit'; // prettier-ignore
import { spec } from './noir-navio.data';

// Noir Navio, the assault destroyer of the title. A spear tip: a long blunt
// prow that carries the pulse beam, a back that climbs in steps under the four
// rail guns, and a claw on each side that holds the engine block. The spines
// that point aft from the claws give her the beam and the outline. Metres from
// the bow, and one hull unit is 4.58 of them.
const METRES = 1832;

/** Station, half the keel and its height, half the beam, the groove, half the deck and its height. */
const body = shells(18, [
  [0, 44, -88, 90, 0, 52, 84],
  [26, 54, -100, 100, 0, 62, 100],
  [240, 58, -100, 106, 0, 66, 98],
  [470, 72, -108, 122, 0, 78, 93],
  [640, 88, -122, 152, 0, 98, 91],
  [800, 106, -138, 194, 0, 128, 92],
  [930, 116, -150, 216, 0, 147, 94],
  [1120, 118, -154, 216, 0, 148, 94],
  [1290, 104, -146, 176, 0, 122, 94],
  [1420, 84, -128, 128, 0, 92, 92],
  [1480, 76, -120, 112, 0, 80, 90],
]);
/** The engine block, between the tips of the claws. */
const block = shells(14, [
  [1370, 70, -104, 104, 0, 76, 88],
  [1450, 104, -128, 156, 0, 114, 116],
  [1600, 108, -130, 164, 0, 118, 120],
  [1690, 100, -120, 152, 0, 110, 112],
]);
/** Three plates on her back, one on another, each a step for a rail gun. */
const steps = [
  tier([
    [645, 40, 26, 88, 92],
    [700, 88, 70, 88, 121],
    [1330, 96, 78, 88, 123],
    [1420, 74, 52, 86, 119],
  ]),
  tier([
    [806, 28, 18, 118, 123],
    [862, 66, 54, 118, 150],
    [1300, 70, 58, 118, 152],
    [1392, 48, 36, 116, 146],
  ]),
  tier([
    [966, 24, 14, 147, 152],
    [1022, 54, 44, 147, 179],
    [1250, 56, 46, 147, 181],
    [1350, 34, 20, 144, 172],
  ]),
];
/** The keel plate under the four heavy lasers. */
const keel = tier([
  [610, 34, 20, -112, -124],
  [680, 74, 52, -118, -178],
  [1220, 82, 56, -146, -184],
  [1330, 50, 28, -136, -160],
]);
/** Over the drives. It hides their light from above. */
const cover = tier([
  [1450, 60, 40, 108, 120],
  [1530, 104, 84, 108, 142],
  [1690, 100, 78, 104, 140],
  [1764, 70, 44, 108, 128],
]);
const arm = claw([
  [770, 140, 192, 2, 26, -30],
  [860, 168, 250, 2, 46, -52],
  [980, 206, 320, 4, 58, -66],
  [1120, 246, 356, 6, 62, -70],
  [1280, 264, 358, 8, 58, -66],
  [1440, 252, 332, 10, 48, -56],
  [1580, 224, 290, 10, 36, -42],
  [1700, 190, 236, 10, 22, -26],
  [1770, 170, 182, 10, 13, -4],
]);

/** The spines of one side: root, bend and tip, and half the height at the root. */
const spines: [root: Vec3, bend: Vec3, tip: Vec3, r: number][] = [
  // From the edge of the claw, fanned like the long feathers of a wing.
  [[930, 262, 4], [1200, 480, 4], [1660, 508, -6], 27],
  [[1030, 306, 26], [1300, 470, 50], [1740, 476, 44], 24],
  [[1030, 306, -26], [1290, 448, -72], [1700, 446, -84], 23],
  [[1150, 322, 30], [1420, 420, 88], [1800, 412, 96], 24],
  [[1170, 326, -32], [1420, 398, -112], [1780, 378, -140], 22],
  [[1290, 326, 10], [1520, 374, 14], [1832, 350, 6], 25],
  [[1400, 304, -14], [1570, 316, -40], [1800, 288, -58], 18],
  // From the back.
  [[1230, 48, 160], [1480, 104, 236], [1790, 118, 242], 21],
  [[1290, 22, 160], [1500, 34, 214], [1822, 40, 204], 18],
  [[1310, 78, 108], [1500, 168, 178], [1740, 198, 184], 19],
  // From the keel.
  [[1220, 74, -150], [1470, 134, -198], [1770, 156, -200], 21],
  [[1310, 40, -144], [1520, 52, -178], [1800, 58, -166], 17],
];

/** A cover over a gun or a vent: flush ahead, and open under a sharp edge aft
 * or outboard. It leans on one cheek at each side. */
function hood(h: Yard, p: Spot, long: number, wide: number, high: number, thick: number) {
  const [l, w] = [long / 2, wide / 2];
  plate(h, p, [[l, w * 0.72], [l * 0.2, w], [-l, w * 0.86], [-l * 1.16, 0], [-l, -w * 0.86], [l * 0.2, -w], [l, -w * 0.72]], [high - thick, high], slate, { cut: thick * 0.3 }); // prettier-ignore
  for (const side of [1, -1])
    plate(h, p, [[l, side * w * 0.7], [l * 0.2, side * w * 0.96], [-l * 0.8, side * w * 0.86], [-l * 0.8, side * w * 0.72], [l, side * w * 0.56]], [-thick, high - thick * 0.6], night); // prettier-ignore
}

/** A narrow slot between two plates with something hot at the bottom of it. */
function slot(h: Yard, p: Spot, long: number, wide: number, tint: number, glow: number) {
  plate(h, p, lozenge(long + wide * 2, wide * 3.4, wide * 2), [-wide * 2, wide * 0.5], night, { cut: wide * 0.24 });
  plate(h, p, lozenge(long, wide, wide), [0, wide * 0.56 + 0.06 / h.u], tint, { glow });
}

export function geometry() {
  const h = yard(METRES);
  const groove = (face: number) => (face > 1 && face < 5 ? night : face === 6 || face === 0 ? slate : night);
  lay(h, body, { tint: groove, cap: slate, bore: [0, 30] });
  lay(h, block, { tint: groove });
  for (const step of steps) lay(h, step, { step: 60 });
  lay(h, keel, { step: 60 });
  lay(h, cover, { step: 60 });
  lay(h, arm, { step: 24 });

  // The muzzle of the pulse beam: steps down into the dark, and a faint ring.
  const tube = (from: [r: number, s: number], to: [r: number, s: number], tint: number, glow = 0) =>
    h.b.lathe(0, 0, 0, [from, to].map(([r, s]) => [r * h.u, 200 - s * h.u]), tint, glow, 'x', 24); // prettier-ignore
  tube([30, 0], [30, 12], slate);
  tube([30, 12], [25, 14], night);
  tube([25, 14], [25, 46], night);
  tube([25, 46], [22, 47], 0x2c2358, 0.2);
  tube([22, 47], [22, 90], night);
  tube([22, 90], [0.1, 91], slate);
  // Two heavy lips above and below it, so the bow stays blunt.
  for (const up of [1, -1]) {
    const lip = spot(h, 70, 0, up * 99, [0, 0, up]);
    plate(h, lip, [[56, 40], [-40, 48], [-86, 0], [-40, -48], [56, -40]], [-14, 3.6], slate, { cut: 1.6 }); // prettier-ignore
  }

  // Few and large plates on the prow, and more of them toward the claws.
  const covered = (s: number, y: number, z: number) => (z > 0 ? s > 700 && y < 82 : s > 670 && s < 1240 && y < 66);
  feathers(h, body, [1, 5], { seed: 'prow', from: 130, to: 600, long: 110, wide: 44, lift: 2.6 });
  feathers(h, body, [0, 6], { seed: 'deck', from: 190, to: 700, long: 120, wide: 36, lift: 2.2 });
  feathers(h, body, [1, 5], { seed: 'flank', from: 600, to: 1420, long: 78, wide: 30, lift: 2.8 });
  feathers(h, body, [0, 6], { seed: 'back', from: 700, to: 1380, long: 74, wide: 26, lift: 2.2, skip: covered });
  for (const [i, step] of steps.entries())
    feathers(h, step, [0, 1], { seed: `step-${i}`, from: step.knots[1][0], to: step.knots[3][0], long: 60, wide: 22, lift: 2 }); // prettier-ignore
  feathers(h, keel, [0, 1], { seed: 'keel', from: 680, to: 1320, long: 66, wide: 24, lift: 2 });
  feathers(h, block, [0, 1, 5, 6], { seed: 'block', from: 1430, to: 1680, long: 62, wide: 26, lift: 2.4, skip: (s, y, z) => z > 100 && y < 86 }); // prettier-ignore
  feathers(h, cover, [0, 1], { seed: 'cover', from: 1530, to: 1750, long: 62, wide: 22, lift: 2.2 });
  feathers(h, arm, [1, 2], { seed: 'claw', from: 840, to: 1740, long: 66, wide: 22, lift: 3 });
  feathers(h, arm, [0, 3, 4, 5], { seed: 'palm', from: 960, to: 1720, long: 80, wide: 26, lift: 2 });

  // Service hatches and vents, all of the same few sizes.
  marks(h, body, [0, 1, 5, 6], {
    seed: 'marks',
    from: 140,
    to: 1400,
    count: 74,
    over: 3.2,
    mounts: spec.mounts,
    skip: covered,
  });
  marks(h, block, [1, 5], { seed: 'marks-block', from: 1450, to: 1670, count: 16, over: 2.8, mounts: spec.mounts });
  marks(h, arm, [2, 3], { seed: 'marks-claw', from: 940, to: 1600, count: 22, over: 3.4, mounts: spec.mounts });
  marks(h, steps[0], [1], {
    seed: 'marks-back',
    from: 1010,
    to: 1320,
    count: 8,
    over: 2.4,
    mounts: spec.mounts,
    skip: (s, y) => y < 72,
  });

  // The lines that catch a star.
  edge(h, body, 2, [26, 1300], 5);
  edge(h, body, 5, [26, 1300], 6);
  edge(h, body, 6, [26, 1300], 4);
  edge(h, body, 1, [26, 1300], 4);
  edge(h, arm, 2, [800, 1764], 7, 24);
  edge(h, arm, 5, [1040, 1764], 5, 24);
  for (const step of steps) edge(h, step, 1, [step.knots[0][0], step.knots[3][0]], 4);
  edge(h, keel, 1, [610, 1330], 4);
  edge(h, cover, 1, [1450, 1764], 4);

  for (const [root, bend, tip, r] of spines) spine(h, [root, bend, tip], r);

  // The bridge is deep inside. A slight blister over it, and no window.
  const crown = spot(h, 1196, 0, 180);
  plate(h, crown, [[62, 10], [34, 25], [-52, 25], [-88, 0], [-52, -25], [34, -25], [62, -10]], [-4, 9], night, { cut: 2.4 }); // prettier-ignore
  plate(h, crown, [[34, 6], [16, 15], [-40, 15], [-64, 0], [-40, -15], [16, -15], [34, -6]], [6, 16], slate, { cut: 2 }); // prettier-ignore

  // Four plasma cannons a side lie on the deck, each under a cover of its own.
  for (const side of sides)
    for (const s of [896, 968, 1040, 1112]) {
      plate(h, spot(h, s, side * 112, 96), [[30, -36], [30, 34], [-30, 34], [-30, -36]], [-6, 0.6], slate, { cut: 1 }); // prettier-ignore
      hood(h, spot(h, s, side * 104, 96, [0, 0, 1], [0, -side, 0]), 58, 62, 25, 6);
    }

  // Hot slots, deep between the plates of the block and in the palms of the claws.
  for (const side of sides) {
    for (const s of [1490, 1530, 1570]) slot(h, spot(h, s, side * 141, 64, [0, 0.84, 0.54].map((v, i) => (i === 1 ? side * v : v)) as Vec3), 24, 3.4, violet.glow, 0.5); // prettier-ignore
  }

  // Low and wide drives, two over two behind a shelf, and a small one at each side.
  drive(h, 1724, 58, 42, 100, 50, violet);
  drive(h, 1720, 56, -50, 96, 44, violet);
  drive(h, 1712, 131, -4, 28, 58, violet);
  plate(h, spot(h, 1712, 0, 4), [[40, 118], [-28, 112], [-52, 60], [-34, 0], [-52, -60], [-28, -112], [40, -118]], [-14, 0], slate, { cut: 2 }); // prettier-ignore

  seats(h, spec.mounts);
  return h.b.geometry();
}
