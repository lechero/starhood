import type { Vec3 } from '../../lib/astro/kepler';
import { sides, stops, type P2 } from '../hull-kit';
import { drive, edge, ember, feathers, lay, lozenge, marks, night, plate, pointOf, rim, seats, shells, slate, slot, spine, spot, teal, tier, yard, type Form, type Yard } from './black-kit'; // prettier-ignore
import { spec } from './revenant.data';

// Revenant, the heavy destroyer: the bigger and slower cousin of Noir Navio.
// She shares the blunt prow and the spines. The rest is her own: a high back
// of armor in five hoops, smooth horns that close around the engine block, and
// hot slots between the plates, because she stays in the fight. Metres from
// the bow, and one hull unit is 5.12 of them.
const METRES = 2050;

/** Station, half the keel and its height, half the beam, the groove, half the deck and its height. */
const body = shells(22, [
  [14, 52, -92, 104, 0, 60, 88],
  [34, 64, -106, 116, 0, 74, 104],
  [280, 70, -110, 124, 0, 82, 104],
  [520, 90, -122, 150, 0, 98, 104],
  [700, 112, -140, 192, 0, 128, 106],
  [880, 132, -158, 236, 0, 162, 108],
  [1040, 142, -170, 260, 0, 178, 112],
  [1260, 144, -174, 262, 0, 180, 112],
  [1450, 130, -166, 224, 0, 154, 110],
  [1600, 108, -148, 172, 0, 122, 106],
  [1660, 96, -138, 150, 0, 104, 102],
]);
/** The engine block between the horns. */
const block = shells(16, [
  [1540, 90, -124, 140, 0, 100, 104],
  [1660, 130, -150, 194, 0, 142, 146],
  [1830, 134, -152, 200, 0, 146, 154],
  [1930, 122, -138, 184, 0, 132, 142],
]);
/** The hoops of the armored back: where each begins and ends, half its foot, half its roof and its height. */
const hoops = (
  [
    [700, 900, 84, 54, 166],
    [890, 1090, 98, 60, 199],
    [1080, 1280, 110, 64, 231],
    [1270, 1470, 112, 64, 262],
    [1460, 1660, 100, 54, 236],
  ] as const
).map(([from, to, foot, roof, top], i) =>
  tier([
    [from - 34, foot * 0.72, roof * 0.5, 98, i && i < 4 ? top - 40 : top - 56],
    [from + 6, foot, roof, 98, top],
    [to - 6, foot + 7, roof + 5, 98, top + 5],
    [to + (i < 4 ? 20 : 60), foot * 0.94, roof * 0.86, 98, top - (i < 4 ? 14 : 46)],
  ]),
);
/** The keel plate under the six heavy lasers. */
const keel = tier([
  [950, 44, 28, -156, -172],
  [1036, 122, 98, -164, -234],
  [1480, 126, 100, -164, -242],
  [1600, 84, 48, -140, -188],
]);

// ── Horns ───────────────────────────────────────────────────────────────

/** A smooth horn, like bone: its root, a point that bends it and its tip, then
 * how wide and how high it is where it is thickest. */
const horn = ([a, b, c]: [Vec3, Vec3, Vec3], wide: number, high: number): Form => {
  const rows = Array.from({ length: 19 }, (_, i) => {
    const t = i / 18,
      [s, y, z] = a.map((v, k) => (1 - t) ** 2 * v + 2 * t * (1 - t) * b[k] + t * t * c[k]),
      // Rings of growth near the root, as on the horn of an animal.
      size = Math.max(0.05, Math.min(1, 0.62 + 1.5 * t) * (1 - t ** 2.6) ** 0.9) * (1 + (i % 2 && t < 0.5 ? 0.045 : 0));
    return [s, ...Array.from({ length: 14 }, (_, k) => {
      const q = ((k - 3.5) * Math.PI) / 7,
        // Sharper on the outside than on the side of the hull.
        out = Math.cos(q) > 0 ? 1.12 : 0.9;
      return [y + Math.cos(q) * out * wide * 0.5 * size, z + Math.sin(q) * high * 0.5 * size * (1 - 0.12 * Math.abs(Math.cos(q)))]; // prettier-ignore
    }).flat()]; // prettier-ignore
  });
  return { closed: true, knots: rows };
};
const horns = [
  horn([[850, 176, 0], [1240, 834, 0], [1990, 236, 0]], 150, 136), // prettier-ignore
  horn([[1392, 104, 84], [1650, 384, 246], [1996, 116, 196]], 78, 70), // prettier-ignore
  horn([[1410, 104, -118], [1660, 376, -246], [1990, 112, -192]], 74, 66), // prettier-ignore
];
function drawHorn(h: Yard, form: Form) {
  const marks = stops(form.knots, 46);
  for (const side of sides) {
    const rings = marks.map((s) =>
      Array.from({ length: 14 }, (_, k): Vec3 => {
        const [y, z] = pointOf(form, s, side > 0 ? k : 13 - k, 0);
        return [200 - s * h.u, side * y * h.u, z * h.u];
      }),
    );
    h.b.skin(rings, slate, night);
  }
}

/** The spines of one side: fewer than those of Noir Navio, and thicker. */
const spines: [root: Vec3, bend: Vec3, tip: Vec3, r: number][] = [
  [[1556, 472, 10], [1790, 566, 76], [2050, 500, 100], 40],
  [[1540, 480, -14], [1770, 566, -84], [2030, 482, -112], 38],
  [[1470, 66, 232], [1740, 128, 296], [2050, 142, 270], 38],
  [[1540, 90, -170], [1770, 184, -262], [2040, 196, -252], 36],
  [[1590, 24, 214], [1780, 40, 268], [2030, 44, 238], 30],
];

export function geometry() {
  const h = yard(METRES);
  const paint = (face: number) => (face === 6 || face === 0 ? slate : night);
  lay(h, body, { tint: paint, cap: slate });
  lay(h, block, { tint: paint });
  for (const hoop of hoops) lay(h, hoop, { step: 80, cap: slate });
  lay(h, keel, { step: 60 });
  for (const form of horns) drawHorn(h, form);

  // She has no gun in her nose. Two shields of armor close it, over a dark gap.
  for (const up of [1, -1]) {
    const face = spot(h, 14, 0, up * 47, [1, 0, 0], [0, 0, up]);
    plate(h, face, [[36, 46], [-4, 84], [-34, 70], [-34, -70], [-4, -84], [36, -46]], [-20, 8], night, { cut: 3 }); // prettier-ignore
    plate(h, face, [[26, 26], [2, 48], [-24, 38], [-24, -38], [2, -48], [26, -26]], [5, 14], slate, { cut: 2 }); // prettier-ignore
    plate(h, spot(h, 90, 0, up * 106, [0, 0, up]), [[62, 48], [-40, 58], [-96, 0], [-40, -58], [62, -48]], [-16, 4], slate, { cut: 2 }); // prettier-ignore
  }

  const covered = (s: number, y: number, z: number) => (z > 0 ? s > 670 && y < 92 : s > 980 && y < 104) || (s > 730 && s < 1090 && z > 100); // prettier-ignore
  feathers(h, body, [1, 5], { seed: 'revenant-prow', from: 150, to: 660, long: 132, wide: 52, lift: 3 });
  feathers(h, body, [0, 6], { seed: 'revenant-deck', from: 210, to: 700, long: 136, wide: 44, lift: 2.4 });
  feathers(h, body, [1, 5], { seed: 'revenant-flank', from: 660, to: 1600, long: 104, wide: 40, lift: 3.4 });
  feathers(h, body, [0, 6], { seed: 'revenant-back', from: 700, to: 1560, long: 96, wide: 34, lift: 2.4, skip: covered }); // prettier-ignore
  for (const [i, hoop] of hoops.entries())
    feathers(h, hoop, [0], { seed: `revenant-hoop-${i}`, from: hoop.knots[1][0] + 4, to: hoop.knots[2][0], long: 92, wide: 34, lift: 2.8 }); // prettier-ignore
  feathers(h, keel, [0, 1], { seed: 'revenant-keel', from: 1040, to: 1590, long: 92, wide: 34, lift: 2.4 });
  feathers(h, block, [0, 1, 5, 6], { seed: 'revenant-block', from: 1650, to: 1920, long: 86, wide: 36, lift: 2.8 });

  marks(h, body, [0, 1, 5, 6], { seed: 'revenant-marks', from: 170, to: 1560, count: 92, over: 3.4, mounts: spec.mounts, skip: covered }); // prettier-ignore
  marks(h, block, [1, 5, 6], { seed: 'revenant-marks-block', from: 1670, to: 1900, count: 16, over: 3.2, mounts: spec.mounts }); // prettier-ignore
  for (const [i, hoop] of hoops.entries())
    marks(h, hoop, [0, 1], { seed: `revenant-marks-${i}`, from: hoop.knots[1][0] + 20, to: hoop.knots[2][0] - 20, count: 7, over: 3.2, mounts: spec.mounts }); // prettier-ignore

  edge(h, body, 2, [34, 1600], 6);
  edge(h, body, 5, [34, 1600], 7);
  edge(h, body, 6, [34, 1600], 5);
  edge(h, body, 1, [34, 1600], 5);
  for (const hoop of hoops) edge(h, hoop, 1, [hoop.knots[0][0], hoop.knots[3][0]], 5);
  edge(h, keel, 1, [950, 1600], 5);
  edge(h, block, 6, [1560, 1930], 5);
  edge(h, block, 5, [1560, 1930], 6);
  edge(h, horns[0], 3, [900, 1960], 6, 40);

  for (const [root, bend, tip, r] of spines) spine(h, [root, bend, tip], r);

  // One long eave a side covers the four plasma cannons. They stand between ribs.
  for (const side of sides) {
    const eave = (outline: P2[]) => (side > 0 ? outline : outline.map(([f, l]): P2 => [f, -l]).reverse());
    plate(h, spot(h, 910, side * 126, 108), eave([[182, 30], [150, 44], [-176, 48], [-196, 30], [-190, -44], [176, -44]]), [20, 27], slate, { cut: 2 }); // prettier-ignore
    for (const s of [789, 871, 953, 1035])
      plate(h, spot(h, s, side * 126, 135), lozenge(44, 60, 14), [-3, 2.4], night, { cut: 1.4 });
    for (const s of [748, 830, 912, 994, 1076])
      plate(
        h,
        spot(h, s, side * 124, 108),
        eave([
          [8, 34],
          [-8, 42],
          [-8, -44],
          [8, -44],
        ]),
        [-8, 21],
        night,
      );
  }

  // Hot slots between the hoops and along her flanks. They open in a fight.
  for (const side of sides) {
    for (const hoop of hoops.slice(1, 4)) {
      const s = hoop.knots[0][0] + 16,
        [y, z] = pointOf(hoop, hoop.knots[1][0], 0, 0.56, 1);
      slot(h, spot(h, s + 4, side * (y - 1), z - 3, [0.35, side * 0.8, 0.5], [0, side * -0.5, 0.8]), 44, 5, ember, 0.5);
    }
    for (const s of [1180, 1290, 1400]) {
      const [y, z] = pointOf(body, s, 5, 0.86, 2);
      slot(h, spot(h, s, side * y, z, [0, side * 0.72, 0.7]), 74, 6, ember, 0.5);
    }
  }

  // The bridge, deep under the fifth hoop.
  const crown = spot(h, 1560, 0, 239);
  plate(h, crown, [[56, 10], [30, 24], [-46, 24], [-78, 0], [-46, -24], [30, -24], [56, -10]], [-6, 9], night, { cut: 2.4 }); // prettier-ignore
  plate(h, crown, [[30, 6], [14, 14], [-34, 14], [-56, 0], [-34, -14], [14, -14], [30, -6]], [6, 16], slate, { cut: 2 }); // prettier-ignore

  // Three tall drives, and a shelf over them.
  drive(h, 1974, 0, 6, 90, 176, teal);
  drive(h, 1970, 118, 4, 104, 138, teal);
  plate(h, spot(h, 1950, 0, 118), [[34, 120], [-26, 142], [-50, 76], [-32, 0], [-50, -76], [-26, -142], [34, -120]], [-14, 4], slate, { cut: 2.4 }); // prettier-ignore
  for (const side of sides) plate(h, spot(h, 1936, side * 55, 4), lozenge(40, 14, 20), [-100, 92], night, { cut: 2 });
  for (const side of sides) plate(h, spot(h, 1946, side * 180, 4, [0, side, 0]), lozenge(46, 96, 20), [-14, 6], rim, { cut: 2 }); // prettier-ignore

  seats(h, spec.mounts);
  return h.b.geometry();
}
