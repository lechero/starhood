import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { drive, edge, feathers, hood, lay, lozenge, marks, night, plate, rim, seats, shells, slate, spine, spot, tier, violet, yard, type Yard } from './black-kit'; // prettier-ignore
import { spec } from './shadow.data';

// Shadow, the light destroyer that carries important people. A needle takes up
// almost half of her, and behind it two wings open and droop like those of a
// bat. She has the fewest steps and seams of all black ships. Metres from the
// bow, and one hull unit is three of them.
const METRES = 1200;

/** Station, half the keel and its height, half the beam, the groove, half the deck and its height. */
const body = shells(8, [
  [0, 1, -3, 3, 0, 1, 3],
  [150, 8, -13, 14, 0, 6, 13],
  [330, 18, -25, 32, 0, 14, 26],
  [500, 32, -39, 53, 0, 27, 40],
  [640, 47, -52, 73, 0, 40, 51],
  [780, 57, -60, 86, 0, 48, 58],
  [900, 58, -61, 87, 0, 48, 60],
  [1010, 50, -54, 74, 0, 41, 55],
  [1085, 42, -46, 62, 0, 34, 48],
]);
/** One long low back between the guns and the drives. */
const back = tier([
  [724, 5, 2, 50, 54],
  [800, 24, 13, 54, 78],
  [900, 27, 14, 56, 84],
  [1010, 20, 9, 52, 72],
  [1100, 8, 2, 44, 52],
]);

// ── The wing ────────────────────────────────────────────────────────────
// Four fingers fan out from the shoulder, and skin hangs between them. So the
// after edge is a row of hollows that meet in points.

/** The points along the after edge: a share of the span and a station. */
const points = [
  [0, 1046],
  [0.36, 1128],
  [0.69, 1172],
  [1, 1196],
];
const lead = (v: number) => 540 + 330 * v ** 0.8 + 306 * v ** 3;
function trail(v: number) {
  const i = Math.max(
      1,
      points.findIndex(([at]) => at >= v - 1e-9),
    ),
    [[v0, s0], [v1, s1]] = [points[i - 1], points[i]],
    k = (v - v0) / (v1 - v0);
  return s0 + (s1 - s0) * k - [64, 62, 58][i - 1] * 4 * k * (1 - k);
}
/** A point of the wing: a share of the span, a share of the chord, and which skin. */
function wing(v: number, c: number, up: 1 | -1, lift = 0): Vec3 {
  const y = 60 + 180 * v,
    // It climbs to the wrist, then droops to the tip.
    z = 4 + 112 * v - 196 * v * v,
    thick = (30 * (1 - v) ** 1.2 + 5) * Math.sin(Math.PI * Math.min(1, 0.04 + c * 0.96) ** 0.62) + 1,
    s0 = lead(v),
    lean = Math.atan((112 - 392 * v) / 180),
    off = up * (thick / 2 + lift);
  return [s0 + (trail(v) - s0) * c, y - Math.sin(lean) * off, z + Math.cos(lean) * off];
}
function drawWing(h: Yard) {
  const at = (side: number, [s, y, z]: Vec3): Vec3 => [200 - s * h.u, side * y * h.u, z * h.u],
    spans = points.slice(1).flatMap(([v1], i) => Array.from({ length: 10 }, (_, j) => points[i][0] + ((v1 - points[i][0]) * j) / 10)).concat(1), // prettier-ignore
    chord = [0, 0.03, 0.09, 0.2, 0.36, 0.55, 0.75, 0.9, 1];
  for (const side of sides) {
    for (const up of [1, -1] as const) {
      h.b.patch(
        spans.map((v) => chord.map((c) => at(side, wing(v, c, up)))),
        night,
      );
      // The line of light along the leading edge.
      h.b.patch(spans.map((v) => [0, 0.012, 0.026].map((c) => at(side, wing(v, c, up, 0.9 * (1 - c / 0.026) + 0.3)))), rim); // prettier-ignore
      // Skin between the fingers, laid in three long strips that lap aft.
      for (let i = 1; i < points.length; i++) {
        const [v0, v1] = [points[i - 1][0], points[i][0]],
          k = Array.from({ length: 10 }, (_, j) => v0 + (v1 - v0) * (0.05 + (0.9 * j) / 9));
        for (const [n, [c0, c1]] of [
          [0.1, 0.4],
          [0.4, 0.71],
          [0.71, 0.985],
        ].entries()) {
          const row = (c: number, lift: number) => k.map((v) => at(side, wing(v, c, up, lift))),
            tint = (n + i) % 2 ? night : slate;
          h.b.patch([row(c0, 0.25), row((c0 + c1) / 2, 0.9), row(c1 - 0.018, 1.5)], tint);
          h.b.patch([row(c1 - 0.018, 1.5), row(c1, 1.6), row(c1, -0.4)], rim);
        }
      }
    }
    // The edge between the two skins, fore and aft.
    for (const c of [0, 1])
      h.b.patch(
        spans.map((v) => [at(side, wing(v, c, 1)), at(side, wing(v, c, -1))]),
        rim,
      );
    h.b.patch(
      chord.map((c) => [at(side, wing(1, c, 1)), at(side, wing(1, c, -1))]),
      rim,
    );
  }
}
/** A finger: from the shoulder over the wing to a point of the after edge. */
const finger = (v: number, r: number): [Vec3, Vec3, Vec3, number] => {
  const [a, b, c] = [wing(v * 0.62, 0.05, 1), wing(v * 0.94, 0.42, 1, 2), wing(v, 1, 1)];
  return [a, b, [Math.min(METRES, c[0] + 26), c[1] + 1, c[2] - 2], r];
};

export function geometry() {
  const h = yard(METRES);
  lay(h, body, { step: 30, tint: (face) => (face === 6 || face === 0 ? slate : night) });
  lay(h, back, { step: 30 });
  drawWing(h);

  // Long plates, few of them, and none where the back or a wing covers her.
  const covered = (s: number, y: number, z: number) => (z > 40 && s > 750 && y < 22) || (s > 560 && y > 58 && z > -14 && z < 24); // prettier-ignore
  feathers(h, body, [1, 5], { seed: 'shadow-needle', from: 170, to: 600, long: 104, wide: 34, lift: 1.3 });
  feathers(h, body, [0, 6], { seed: 'shadow-needle-deck', from: 220, to: 600, long: 110, wide: 30, lift: 1.1 });
  feathers(h, body, [1, 5], { seed: 'shadow-flank', from: 600, to: 1070, long: 76, wide: 26, lift: 1.5, skip: covered }); // prettier-ignore
  feathers(h, body, [0, 6], { seed: 'shadow-deck', from: 600, to: 1070, long: 80, wide: 24, lift: 1.2, skip: covered });
  feathers(h, back, [0, 1], { seed: 'shadow-back', from: 800, to: 1090, long: 74, wide: 20, lift: 1.2 });
  marks(h, body, [0, 1, 5, 6], { seed: 'shadow-marks', from: 200, to: 1050, count: 64, over: 1.8, size: 0.7, mounts: spec.mounts, skip: covered }); // prettier-ignore

  edge(h, body, 2, [6, 1070], 2.4);
  edge(h, body, 5, [6, 1070], 2.8);
  edge(h, body, 6, [60, 1080], 2);
  edge(h, body, 1, [60, 1080], 2);
  edge(h, back, 1, [724, 1100], 2);

  for (const [v, r] of [[0.36, 7], [0.69, 6], [1, 5]]) spine(h, finger(v, r).slice(0, 3) as [Vec3, Vec3, Vec3], r); // prettier-ignore
  // Two short spines beside the drives close the gap to the wing.
  spine(h, [[1000, 62, 26], [1080, 78, 40], [1170, 82, 40]], 6, 10); // prettier-ignore
  spine(h, [[1000, 62, -24], [1080, 76, -44], [1160, 78, -50]], 6, 10); // prettier-ignore

  // The bridge, deep under a drop of armor on her back.
  const crown = spot(h, 872, 0, 83.4, [0.05, 0, 1]);
  plate(h, crown, [[40, 3], [20, 9], [-34, 9], [-58, 0], [-34, -9], [20, -9], [40, -3]], [-3, 4.6], slate, { cut: 1.4 }); // prettier-ignore

  // One plasma cannon a side lies across the deck under a cover.
  for (const side of sides) {
    plate(h, spot(h, 716, side * 28, 54.6), [[17, -24], [17, 22], [-17, 22], [-17, -24]], [-6, 0.6], slate, { cut: 0.8 }); // prettier-ignore
    hood(h, spot(h, 716, side * 22, 54.6, [0, 0, 1], [0, -side, 0]), 40, 38, 22, 5);
  }

  // The arrival bay for guests, apart from the hangar: a frame like an open
  // flower around the door, and a soft line of light on its inner side.
  const door = spot(h, 566, 0, -46, [0.09, 0, -1]);
  for (const side of [1, -1]) {
    const leaf = (k: number, foot: number, top: number, tint: number, glow = 0) => {
      const ring: [number, number][] = [[33 * k, 5], [22 * k, 22 * k], [-24 * k, 22 * k], [-46 * k, 5]]; // prettier-ignore
      const inner: [number, number][] = [[-41 * k, 5], [-22.6 * k, 20 * k], [20.6 * k, 20 * k], [28 * k, 5]]; // prettier-ignore
      for (let i = 0; i < 3; i++) {
        const q = [ring[i], ring[i + 1], inner[2 - i], inner[3 - i]];
        plate(h, door, side > 0 ? q : q.map(([f, l]): [number, number] => [f, -l]).reverse(), [foot, top], tint, { cut: glow ? 0 : 0.5, glow }); // prettier-ignore
      }
    };
    leaf(1.42, -8, 3.4, slate);
    leaf(1.24, -8, 1.5, violet.glow, 0.35);
    leaf(1.56, -8, 1.2, night);
  }

  drive(h, 1108, 34, 2, 52, 62, violet);
  // A shelf over the two drives hides them from above.
  plate(h, spot(h, 1096, 0, 42), [[20, 40], [-24, 52], [-44, 34], [-28, 0], [-44, -34], [-24, -52], [20, -40]], [-6, 1], slate, { cut: 1.4 }); // prettier-ignore
  plate(h, spot(h, 1100, 0, 2), lozenge(26, 9, 14), [-30, 32], night, { cut: 1 });

  seats(h, spec.mounts);
  return h.b.geometry();
}
