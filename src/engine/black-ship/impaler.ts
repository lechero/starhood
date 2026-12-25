import type { Vec3 } from '../../lib/astro/kepler';
import { sides, type P2 } from '../hull-kit';
import { claw, drive, edge, ember, feathers, ice, lay, lozenge, marks, night, plate, rim, seats, shells, slate, spine, spot, tier, yard, type Form, type Spot, type Yard } from './black-kit'; // prettier-ignore
import { spec } from './impaler.data';

// Impaler, the black cruiser: a long pointed prow, a wing on each side, and
// four nacelles that stand in a cross round the stern. Each breathes in
// through an orange intake and burns blue. Metres from the bow, and one hull
// unit is 7.75 of them.
const METRES = 3100;

/** Station, half the keel and its height, half the beam, the groove, half the deck and its height. */
const body = shells(28, [
  [0, 3, -6, 9, 0, 3, 6],
  [250, 34, -40, 62, 0, 30, 38],
  [600, 80, -76, 136, 0, 70, 72],
  [1000, 130, -106, 216, 0, 112, 102],
  [1450, 178, -128, 296, 0, 152, 126],
  [1900, 205, -138, 344, 0, 172, 138],
  [2250, 195, -132, 324, 0, 164, 134],
  [2550, 150, -112, 246, 0, 126, 114],
  [2800, 112, -92, 182, 0, 94, 94],
  [2910, 96, -80, 158, 0, 80, 82],
]);
/** The wing that carries a side nacelle. */
const wing = claw([
  [1380, 232, 280, 0, 8, -8],
  [1650, 272, 348, 0, 26, -28],
  [1900, 292, 414, 0, 38, -42],
  [2100, 296, 474, 0, 43, -47],
  [2350, 292, 482, 0, 41, -45],
  [2520, 342, 482, 0, 31, -33],
  [2630, 424, 474, 0, 14, -14],
]);
/** The step on her back, with a particle beam at its head and the bridge below. */
const step = tier([
  [1440, 40, 26, 118, 127],
  [1512, 84, 64, 118, 160],
  [1850, 98, 76, 124, 167],
  [1990, 66, 44, 124, 142],
]);

/** A nacelle round a line at a height and so far out. It has eight sides, or
 * four and two halves on the middle line. A row is a station, half the width
 * and half the height. */
const nacelle = (y: number, z: number, rows: number[][]): Form => ({
  closed: y > 0,
  knots: rows.map(([s, w, t]) => {
    const half: P2[] = [[0.52 * w, -t], [w, -0.36 * t], [w, 0.36 * t], [0.52 * w, t]]; // prettier-ignore
    const ring: P2[] = y ? [...half, ...half.map(([v, u]): P2 => [-v, u]).reverse()] : [[0, -t], ...half, [0, t]];
    return [s, ...ring.flatMap(([v, u]) => [y + v, z + u])];
  }),
});
const OUT = 510,
  HIGH = 190;
const run = [
  [2070, 62, 56],
  [2180, 86, 73],
  [2480, 92, 78],
  [2800, 80, 68],
  [3000, 62, 53],
];
const flank = nacelle(OUT, 0, run);
const crown = nacelle(0, HIGH, run);
const keel = nacelle(0, -HIGH, run);
// What holds the upper and the lower one to the hull.
const pylons = [1, -1].map((up) =>
  tier([
    [2040, 40, 22, up * 100, up * 128],
    [2160, 66, 48, up * 100, up * 134],
    [2700, 60, 44, up * 70, up * 134],
    [2890, 44, 30, up * 60, up * 134],
  ]),
);

/** The spines of one side: root, bend and tip, and half the height at the root. */
const spines: [root: Vec3, bend: Vec3, tip: Vec3, r: number][] = [
  [[2560, 596, 14], [2840, 632, 22], [3100, 625, 26], 26],
  [[2600, 596, -16], [2850, 622, -34], [3070, 610, -46], 24],
  [[2560, 420, 26], [2820, 392, 60], [3040, 398, 70], 20],
  [[2600, 200, 56], [2860, 236, 118], [3080, 238, 132], 24],
  [[2600, 200, -60], [2860, 230, -126], [3060, 230, -142], 24],
  [[2740, 130, 70], [2920, 146, 92], [3070, 144, 98], 16],
];

/** The mouth of a nacelle: a dark lip, and embers behind three upright vanes. */
function intake(h: Yard, y: number, z: number) {
  for (const side of y ? sides : [1]) {
    const mouth = spot(h, 2070, side * y, z, [1, 0, 0], [0, 0, 1]);
    const face = (w: number, t: number): P2[] =>
      ([[-t, 0.52 * w], [-0.36 * t, w], [0.36 * t, w], [t, 0.52 * w], [t, -0.52 * w], [0.36 * t, -w], [-0.36 * t, -w], [-t, -0.52 * w]]); // prettier-ignore
    plate(h, mouth, face(60, 54), [-6, 5], slate, { cut: 4 });
    plate(h, mouth, face(46, 40), [0, 6], ember, { glow: 0.5 });
    for (const v of [-30, -10, 10, 30])
      plate(h, mouth, [[-42, v + 5], [42, v + 5], [42, v - 5], [-42, v - 5]], [0, 22], night, { cut: 2 }); // prettier-ignore
    // The upper and the lower jaw reach ahead and hide the glow from the side.
    for (const up of [1, -1])
      plate(h, spot(h, 2092, side * y, z + up * 56, [0, 0, up]), [[112, 6], [34, 46], [-60, 58], [-60, -58], [34, -46], [112, -6]], [-12, 6], slate, { cut: 3 }); // prettier-ignore
  }
}

/** A heat sink that lies open between the plates: thin fins over dull embers. */
function sink(h: Yard, p: Spot) {
  plate(h, p, lozenge(120, 74, 26), [-34, 5], night, { cut: 2.4 });
  plate(h, p, lozenge(106, 46, 12), [4, 5.5], 0x54260f, { glow: 0.3 });
  for (let i = 0; i < 12; i++) {
    const f = (i - 5.5) * 9.4;
    plate(h, p, [[f + 3.2, 27], [f + 3.2, -27], [f - 3.2, -27], [f - 3.2, 27]], [4, 12], i % 3 ? slate : rim); // prettier-ignore
  }
}

export function geometry() {
  const h = yard(METRES);
  lay(h, body, { step: 80, tint: (face) => (face === 6 || face === 0 ? slate : night) });
  lay(h, wing, { step: 50 });
  lay(h, step, { step: 90 });
  for (const form of [flank, crown, keel]) lay(h, form, { step: 90 });
  for (const form of pylons) lay(h, form, { step: 120 });

  // Large plates on the prow, and smaller ones where she is thick.
  const covered = (s: number, y: number, z: number) =>
    (s > 1500 && s < 1960 && y < 70 && z > 0) || (s > 2130 && s < 2880 && y < 40) || (s > 1450 && s < 2400 && y > 262 && Math.abs(z) < 22); // prettier-ignore
  feathers(h, body, [1, 5], { seed: 'impaler-prow', from: 200, to: 960, long: 170, wide: 40, lift: 4 });
  feathers(h, body, [0, 6], { seed: 'impaler-deck', from: 230, to: 960, long: 180, wide: 38, lift: 3.4 });
  feathers(h, body, [1, 5], { seed: 'impaler-flank', from: 960, to: 2890, long: 112, wide: 44, lift: 4.4, skip: covered }); // prettier-ignore
  feathers(h, body, [0, 6], { seed: 'impaler-back', from: 960, to: 2890, long: 116, wide: 44, lift: 3.6, skip: covered }); // prettier-ignore
  feathers(h, wing, [0, 1, 2, 3], { seed: 'impaler-wing', from: 1500, to: 2590, long: 96, wide: 34, lift: 4 });
  feathers(h, step, [0, 1], { seed: 'impaler-step', from: 1512, to: 1980, long: 90, wide: 30, lift: 3 });
  feathers(h, flank, [0, 1, 2, 3, 4, 5, 6, 7], { seed: 'impaler-side', from: 2170, to: 2990, long: 100, wide: 46, lift: 3.6 }); // prettier-ignore
  feathers(h, crown, [1, 2, 3, 4], { seed: 'impaler-crown', from: 2170, to: 2990, long: 100, wide: 46, lift: 3.6 });
  feathers(h, keel, [0, 1, 2, 3], { seed: 'impaler-keel', from: 2170, to: 2990, long: 100, wide: 46, lift: 3.6 });
  marks(h, body, [0, 1, 5, 6], { seed: 'impaler-marks', from: 260, to: 2860, count: 110, over: 5.2, mounts: spec.mounts, size: 1.5, skip: covered }); // prettier-ignore
  marks(h, wing, [0, 1, 2, 3], {
    seed: 'impaler-wing-marks',
    from: 1650,
    to: 2480,
    count: 26,
    over: 4.8,
    mounts: spec.mounts,
    size: 1.4,
  });
  marks(h, flank, [0, 2, 3, 4, 6, 7], { seed: 'impaler-side-marks', from: 2200, to: 2960, count: 26, over: 4.4, mounts: spec.mounts, size: 1.4 }); // prettier-ignore

  edge(h, body, 2, [10, 2900], 8, 70);
  edge(h, body, 5, [10, 2900], 9, 70);
  edge(h, body, 6, [120, 2900], 7, 70);
  edge(h, body, 1, [120, 2900], 7, 70);
  edge(h, wing, 2, [1400, 2150], 11, 50);
  edge(h, wing, 5, [2360, 2625], 9, 50);
  edge(h, step, 1, [1440, 1990], 6, 60);
  for (const c of [0, 3, 4, 7]) edge(h, flank, c, [2072, 2996], 5, 90);
  for (const c of [1, 4]) {
    edge(h, crown, c, [2072, 2996], 5, 90);
    edge(h, keel, c, [2072, 2996], 5, 90);
  }
  for (const [root, bend, tip, r] of spines) spine(h, [root, bend, tip], r);

  // A crest on the upper nacelle and one below the lower, the ends of the cross.
  for (const up of [1, -1])
    plate(h, spot(h, 2600, 0, up * 264, [0, 0, up]), [[240, 4], [120, 16], [-260, 16], [-330, 0], [-260, -16], [120, -16], [240, -4]], [-14, 4], slate, { cut: 3 }); // prettier-ignore
  // The bridge lies under the step on her back. It shows as a low cover.
  const roof = spot(h, 1800, 0, 166);
  plate(h, roof, [[74, 10], [40, 28], [-60, 28], [-104, 0], [-60, -28], [40, -28], [74, -10]], [-6, 9], night, { cut: 2.6 }); // prettier-ignore
  plate(h, roof, [[40, 6], [18, 16], [-46, 16], [-74, 0], [-46, -16], [18, -16], [40, -6]], [6, 16], slate, { cut: 2.2 }); // prettier-ignore

  // Heat sinks on her shoulders and under them, abaft the hangars.
  for (const side of sides)
    for (const [s, y, z, up] of [
      [2200, 246, 76, 1],
      [2350, 226, 74, 1],
      [2500, 196, 68, 1],
      [2250, 262, -72, -1],
      [2400, 236, -68, -1],
    ])
      sink(h, spot(h, s, side * y, z, [0, side * 0.62, up * 0.78], [1, side * -0.16, 0]));

  for (const [y, z] of [
    [OUT, 0],
    [0, HIGH],
    [0, -HIGH],
  ]) {
    intake(h, y, z);
    drive(h, 3032, y, z, 100, 78, ice);
  }
  // A shelf that closes the stern between the four drives.
  for (const up of [1, -1])
    plate(h, spot(h, 2915, 0, up * 26, [0, 0, up]), [[40, 140], [-20, 128], [-58, 60], [-34, 0], [-58, -60], [-20, -128], [40, -140]], [-14, 2], slate, { cut: 4 }); // prettier-ignore

  seats(h, spec.mounts);
  return h.b.geometry();
}
