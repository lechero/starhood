import type { Vec3 } from '../lib/astro/kepler';
import { HullBuilder, blue, graphite, gunmetal, ice, iron, navy, pearl, red, silver, white, zinc } from './aurora/mesh';
import { sides } from './aurora/shell';
import { seiiki } from './canon-craft';

// The Seiiki, from the one cover that shows her and the author's account of
// her decks. Positions are in thousandths of the length: station from the
// nose, distance from the centreline, height above the chine. A unit is a
// metre, with the nose towards +X and port towards +Y.
const U = seiiki.metres / 1000,
  origin = 500;
export const seiikiFrame = { unit: U, origin };
const P = (s: number, y: number, z: number): Vec3 => [(origin - s) * U, y * U, z * U];
const haze = 0x9dbdd2,
  cobalt = 0x1d3f6e,
  glass = 0x0a121d;

// A smooth line through knots that never overshoots them.
function curve(knots: number[][]) {
  const n = knots.length;
  const rise = knots.slice(1).map(([x, y], i) => (y - knots[i][1]) / (x - knots[i][0]));
  const slope = knots.map((_, i) => {
    if (i === 0) return rise[0];
    if (i === n - 1) return rise[n - 2];
    return rise[i - 1] * rise[i] <= 0 ? 0 : (2 * rise[i - 1] * rise[i]) / (rise[i - 1] + rise[i]);
  });
  return (s: number) => {
    const next = knots.findIndex(([x]) => x > s);
    const i = next < 0 ? n - 2 : Math.max(0, next - 1);
    const [x0, y0] = knots[i],
      [x1, y1] = knots[i + 1];
    const h = x1 - x0,
      t = Math.min(1, Math.max(0, (s - x0) / h));
    return (
      (2 * t ** 3 - 3 * t * t + 1) * y0 +
      (t ** 3 - 2 * t * t + t) * h * slope[i] +
      (3 * t * t - 2 * t ** 3) * y1 +
      (t ** 3 - t * t) * h * slope[i + 1]
    );
  };
}

// Our lines. The cover fixes the look: a blunt nose, a wedge that is widest
// at the stern, upright flanks and a flat roof. Half beam at the chine, height
// of the roof, depth of the keel, and how round the section is: near 1 at the
// domed nose, 0.4 for the square cabin.
const chine = curve([
  [0, 0],
  [4, 24],
  [12, 44],
  [24, 62],
  [40, 79],
  [60, 94],
  [85, 108],
  [110, 119],
  [140, 130],
  [200, 148],
  [300, 172],
  [400, 191],
  [500, 206],
  [600, 217],
  [700, 225],
  [810, 232],
  [845, 226],
  [860, 214],
]);
const crown = curve([
  [0, 0],
  [4, 22],
  [12, 42],
  [24, 62],
  [40, 80],
  [60, 96],
  [85, 110],
  [110, 120],
  [140, 131],
  [170, 141],
  [200, 150],
  [240, 160],
  [280, 167],
  [330, 172],
  [820, 172],
  [845, 166],
  [860, 154],
]);
const keel = curve([
  [0, 0],
  [4, 13],
  [12, 25],
  [24, 35],
  [40, 44],
  [60, 51],
  [85, 56],
  [140, 62],
  [250, 67],
  [400, 70],
  [800, 70],
  [845, 63],
  [860, 54],
]);
const round = curve([
  [0, 0.95],
  [80, 0.85],
  [200, 0.72],
  [320, 0.5],
  [440, 0.4],
  [860, 0.4],
]);
const stations = [
  0, 4, 12, 24, 40, 60, 85, 110, 140, 170, 200, 240, 280, 320, 360, 400, 440, 480, 520, 560, 600, 640, 680, 720, 760,
  800, 830, 845, 860,
];
const stern = stations.at(-1)!;

// A point on the upper hull. The angle runs from the port chine over the roof
// to the starboard chine. Lift moves it clear of the plating.
function dome(s: number, degrees: number, lift = 0): Vec3 {
  const a = (degrees * Math.PI) / 180,
    c = Math.cos(a),
    e = round(s);
  return P(s, (chine(s) + lift) * Math.sign(c) * Math.abs(c) ** e, (crown(s) + lift) * Math.sin(a) ** e);
}
function belly(s: number, degrees: number): Vec3 {
  const a = (degrees * Math.PI) / 180,
    c = Math.cos(a);
  return P(s, chine(s) * Math.sign(c) * Math.abs(c) ** 0.6, -keel(s) * Math.sin(a) ** 0.75);
}
// The same surface by height and by breadth: how far out the flank stands at
// a height, and how high the roof is at a distance from the centreline.
const flankAt = (s: number, z: number) =>
  chine(s) * (1 - Math.min(1, z / crown(s)) ** (2 / round(s))) ** (round(s) / 2);
const roofAt = (s: number, y: number) =>
  crown(s) * (1 - Math.min(1, Math.abs(y) / chine(s)) ** (2 / round(s))) ** (round(s) / 2);
const sweep = (steps: number) => Array.from({ length: steps + 1 }, (_, i) => (180 * i) / steps);

// Where things stand, for the tests and the check drawings. The deck runs
// from the front of the glazing to the stern edge of the roof. The cabin is
// the main deck between its bulkheads, with the floor and the thickness of
// the hull, and the bay is the side of the square cargo bay under the suite.
export const seiikiPlan = {
  hull: stern,
  deck: [130, 850],
  door: { fore: 402, aft: 474, low: 0.15, high: 0.74 },
  hatch: { s: 522, y: 74, radius: 54 },
  dorsal: [306, 597],
  pod: { s: 935, y: 380, z: -46, radius: 54 },
  cabin: { fore: 130, aft: 838, floor: 12, wall: 12, bay: 254 },
};
// Half the breadth of the roof, out to where it turns down into the flank.
const edge = (s: number) => chine(s) * 0.5 ** (round(s) / 2);
export const seiikiLines = { chine, crown, keel, edge, flankAt, roofAt };

// Main deck and suite in square metres. The suite covers the cargo bay.
export function seiikiFloor() {
  const { fore, aft, floor, wall, bay } = seiikiPlan.cabin;
  let area = bay * bay;
  for (let s = fore; s < aft; s++) area += 2 * (flankAt(s + 0.5, floor) - wall);
  return area * U * U;
}

function block(b: HullBuilder, [s0, s1]: number[], [y0, y1]: number[], [z0, z1]: number[], paint: number, glow = 0) {
  const [x, y, z] = P((s0 + s1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  b.box(x, y, z, Math.abs(s1 - s0) * U, Math.abs(y1 - y0) * U, Math.abs(z1 - z0) * U, paint, glow);
}
// A panel on one flank between two stations, following the hull. The edges
// are heights as fractions of the roof.
function flank(
  b: HullBuilder,
  side: number,
  [from, to]: number[],
  low: (s: number) => number,
  high: (s: number) => number,
  paint: number,
  glow = 0,
  lift = 1.4,
) {
  const at = [from, ...stations.filter((s) => s > from && s < to), to];
  b.patch(
    [0, 1 / 3, 2 / 3, 1].map((v) =>
      at.map((s) => {
        const z = (low(s) + (high(s) - low(s)) * v) * crown(s);
        return P(s, side * (flankAt(s, z) + lift), z);
      }),
    ),
    paint,
    glow,
  );
}
// A pane on the nose between two stations. Each end gives its lower and
// upper edge as angles up from the chine.
function pane(b: HullBuilder, side: number, [s0, low0, high0]: number[], [s1, low1, high1]: number[], paint = glass) {
  const steps = 5;
  b.patch(
    [0, 0.5, 1].map((v) =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps,
          degrees = low0 + (low1 - low0) * t + (high0 + (high1 - high0) * t - low0 - (low1 - low0) * t) * v;
        return dome(s0 + (s1 - s0) * t, side > 0 ? degrees : 180 - degrees, 1.6);
      }),
    ),
    paint,
    0.05,
  );
}
// A low plate standing on the roof, and a panel let into it that follows
// the camber.
function plate(b: HullBuilder, [s0, s1]: number[], [y0, y1]: number[], height: number, paint: number) {
  const z = Math.min(roofAt(s0, y0), roofAt(s0, y1), roofAt(s1, y0), roofAt(s1, y1));
  block(b, [s0, s1], [y0, y1], [z - 2, z + height], paint);
}
function panel(b: HullBuilder, [s0, s1]: number[], [y0, y1]: number[], paint: number, glow = 0, lift = 1.2) {
  const at = [s0, ...stations.filter((s) => s > s0 && s < s1), s1];
  b.patch(
    [0, 1 / 3, 2 / 3, 1].map((v) =>
      at.map((s) => {
        const y = y0 + (y1 - y0) * v;
        return P(s, y, roofAt(s, y) + lift);
      }),
    ),
    paint,
    glow,
  );
}
// Rounded sections along the hull, for the pod on the roof.
function barrel(b: HullBuilder, z: number, wide: number, high: number, profile: number[][], paint: number, lift = 0) {
  b.skin(
    profile.map(([s, k]) =>
      Array.from({ length: 14 }, (_, i) => {
        const a = (Math.PI * 2 * i) / 14,
          c = Math.cos(a),
          d = Math.sin(a);
        return P(
          s,
          (wide * k + lift) * Math.sign(c) * Math.abs(c) ** 0.6,
          z + (high * k + lift) * Math.sign(d) * Math.abs(d) ** 0.6,
        );
      }),
    ),
    paint,
  );
}
// Round sections along any axis, for the drums on the wing tips.
type Spot = [s: number, y: number, z: number];
function axes(from: Spot, to: Spot) {
  const d = to.map((v, i) => v - from[i]),
    length = Math.hypot(...d),
    [ds, dy, dz] = d.map((v) => v / length);
  // Across the axis: level, and then upright.
  const flat = Math.hypot(ds, dy),
    level: Spot = [-dy / flat, ds / flat, 0],
    up: Spot = [(-ds * dz) / flat, (-dy * dz) / flat, flat];
  return { d: [ds, dy, dz] as Spot, length, level, up };
}
function spindle(b: HullBuilder, from: Spot, to: Spot, profile: number[][], paint: number, cap = paint) {
  const { d, length, level, up } = axes(from, to);
  b.skin(
    profile.map(([t, r]) =>
      Array.from({ length: 16 }, (_, i) => {
        const a = (Math.PI * 2 * i) / 16;
        return P(
          ...(from.map((v, k) => v + d[k] * length * t + r * (level[k] * Math.cos(a) + up[k] * Math.sin(a))) as Spot),
        );
      }),
    ),
    paint,
    cap,
  );
}

function shell(b: HullBuilder) {
  b.patch(
    stations.map((s) => sweep(20).map((degrees) => dome(s, degrees))),
    pearl,
  );
  b.patch(
    stations.map((s) => sweep(12).map((degrees) => belly(s, degrees))),
    zinc,
  );
  // Flat transom.
  for (const edge of [
    sweep(20).map((degrees) => dome(stern, degrees)),
    sweep(12).map((degrees) => belly(stern, degrees)),
  ])
    b.patch([edge, edge.map(([x, y]): Vec3 => [x, y, 0])], gunmetal);
}

// The pale band along each flank, pointed at its fore end, with the door, the
// seams between its panels and the blue stripe that follows the chine and
// climbs to the band at the stern.
const bandTop = curve([
  [185, 0.4],
  [260, 0.5],
  [340, 0.68],
  [430, 0.82],
  [806, 0.82],
]);
const bandFoot = curve([
  [185, 0.4],
  [230, 0.31],
  [285, 0.27],
  [806, 0.27],
]);
const stripeTop = curve([
  [26, 0.1],
  [690, 0.085],
  [800, 0.25],
  [852, 0.25],
]);
const stripeFoot = curve([
  [26, 0.05],
  [690, 0.045],
  [800, 0.15],
  [852, 0.15],
]);
function livery(b: HullBuilder) {
  const { door } = seiikiPlan;
  for (const side of sides) {
    flank(b, side, [185, 806], bandFoot, bandTop, haze);
    flank(b, side, [26, 852], stripeFoot, stripeTop, cobalt);
    for (const seam of [318, 496, 628, 742]) flank(b, side, [seam, seam + 2.4], bandFoot, bandTop, iron, 0, 2.2);
    // Door frame, and the keypad beside it.
    const frame = (from: number, to: number, low: number, high: number) =>
      flank(
        b,
        side,
        [from, to],
        () => low,
        () => high,
        iron,
        0,
        2.4,
      );
    frame(door.fore, door.aft, door.high - 0.018, door.high);
    frame(door.fore, door.aft, door.low, door.low + 0.018);
    frame(door.fore, door.fore + 3, door.low, door.high);
    frame(door.aft - 3, door.aft, door.low, door.high);
    flank(
      b,
      side,
      [door.aft + 5, door.aft + 11],
      () => 0.44,
      () => 0.5,
      iron,
      0,
      2.4,
    );
    // Three vents on the quarter, and the square ports under them.
    for (const at of [812, 822, 832])
      flank(
        b,
        side,
        [at, at + 5],
        () => 0.55,
        () => 0.84,
        navy,
        0,
        2.2,
      );
    flank(
      b,
      side,
      [826, 838],
      () => 0.34,
      () => 0.42,
      glass,
      0,
      2.2,
    );
  }
}

// Three panes a side wrap the dome ahead of the cabin: a wide one on top, a
// wide one on the shoulder and a pointed one above the band.
function glazing(b: HullBuilder) {
  for (const side of sides) {
    pane(b, side, [130, 62, 83], [232, 58, 83]);
    pane(b, side, [146, 39, 57], [264, 36, 54]);
    pane(b, side, [222, 29, 30], [300, 23, 34]);
  }
}

function roof(b: HullBuilder) {
  const { hatch, dorsal } = seiikiPlan;
  for (const side of sides) {
    // Round hatch: rim, dished cover and hub.
    const [x, y, z] = P(hatch.s, side * hatch.y, roofAt(hatch.s, hatch.y + hatch.radius) - 1);
    const turn = (profile: number[][], paint: number) =>
      b.lathe(
        x,
        y,
        z,
        profile.map(([r, d]) => [r * U, d * U]),
        paint,
        0,
        'z',
        20,
      );
    turn(
      [
        [hatch.radius, 0],
        [hatch.radius, 5],
        [hatch.radius - 6, 7],
        [hatch.radius - 12, 6],
      ],
      pearl,
    );
    turn(
      [
        [hatch.radius - 12, 6],
        [28, 7.5],
        [16, 6.2],
      ],
      haze,
    );
    turn(
      [
        [16, 6.2],
        [9, 8],
        [0, 8],
      ],
      cobalt,
    );
    // Square hatch ahead of it, the gridded panel abaft it, then two skylights.
    plate(b, [372, 446], [side * 52, side * 112], 3, silver);
    plate(b, [384, 434], [side * 62, side * 102], 4.5, haze);
    panel(b, [588, 700], [side * 38, side * 150], haze);
    for (const y of [38, 75, 112, 150]) panel(b, [588, 700], [side * (y - 1.6), side * (y + 1.6)], white, 0, 2.2);
    for (let s = 588; s <= 700; s += 22.4) panel(b, [s - 1.6, s + 1.6], [side * 38, side * 150], white, 0, 2.2);
    for (const [from, to] of [
      [714, 758],
      [768, 810],
    ])
      panel(b, [from, to], [side * 48, side * 142], navy, 0.12, 1.4);
  }

  // Pod on the roof, on a faired base, with an intake grille on its brow.
  const [fore, aft] = dorsal,
    top = crown(450),
    z = top + 46;
  b.loft(
    [
      [fore + 22, aft - 18, 27, top - 3],
      [fore + 44, aft - 44, 31, z],
    ].map(([s0, s1, w, at]) => [
      P(s0, 0, at),
      P(s0 + 30, w, at),
      P(s1 - 30, w, at),
      P(s1, 0, at),
      P(s1 - 30, -w, at),
      P(s0 + 30, -w, at),
    ]),
    pearl,
  );
  const profile = [
    [fore, 0.3],
    [fore + 12, 0.72],
    [fore + 40, 0.96],
    [fore + 90, 1],
    [aft - 70, 1],
    [aft - 28, 0.84],
    [aft - 6, 0.6],
    [aft, 0.42],
  ];
  barrel(b, z, 40, 22, profile, pearl);
  for (const side of sides) block(b, [fore + 60, aft - 72], [side * 39.4, side * 41], [z - 4, z - 0.5], cobalt);
  // Grille slats across the brow.
  for (let i = 0; i < 5; i++) {
    const s = fore + 16 + i * 9,
      k = 0.72 + i * 0.05;
    block(b, [s, s + 5], [-27 * k, 27 * k], [z + 22 * k - 3, z + 22 * k + 1], i % 2 ? navy : blue, i % 2 ? 0 : 0.5);
  }
  const [x, y, cap] = P(fore + 100, 0, z + 21);
  b.lathe(
    x,
    y,
    cap,
    [
      [20, 0],
      [20, 3],
      [12, 5],
      [0, 5],
    ].map(([r, d]) => [r * U, d * U]),
    silver,
    0,
    'z',
    16,
  );
}

// Swept wings that droop to a drum on each tip. The cover shows the port
// one, with two slots in its leading edge, a grille on the brow of the drum
// and a round cap on top.
function wings(b: HullBuilder) {
  const { pod } = seiikiPlan;
  for (const side of sides) {
    const centre: Spot = [pod.s, pod.y, pod.z],
      lean: Spot = [0.518, 0.819, -0.246],
      inner = centre.map((v, i) => v - 62 * lean[i]) as Spot,
      outer = centre.map((v, i) => v + 62 * lean[i]) as Spot;
    // Chords from the hull to the collar: leading edge, trailing edge, the
    // height of the middle and the thickness.
    const chords = [
      [640, 858, 214, 214, -24, 56],
      [760, 900, 276, 262, -27, 50],
      [inner[0] - 40, inner[0] + 40, inner[1] + 25, inner[1] - 25, inner[2], 44],
    ];
    const section = ([le, te, out, inn, mid, t]: number[]): Vec3[] => {
      const at = (k: number, z: number) => P(le + (te - le) * k, side * (out + (inn - out) * k), mid + z);
      return [at(0, 0), at(0.16, t / 2), at(0.8, t / 2.6), at(1, 0), at(0.8, -t / 2.6), at(0.16, -t / 2)];
    };
    b.loft(chords.map(section), zinc);
    // Two slots let into the upper face of the leading edge.
    for (const [from, to] of [
      [0.3, 0.6],
      [0.7, 0.98],
    ]) {
      const face = (t: number, f: number): Vec3 => {
        const [le, te, out, inn, mid, thick] = chords[0].map((v, i) => v + (chords[1][i] - v) * t),
          k = 0.16 * f;
        return P(le + (te - le) * k - 0.8, side * (out + (inn - out) * k + 0.8), mid + (thick / 2) * f + 1);
      };
      b.quad(face(from, 0.2), face(to, 0.2), face(to, 0.8), face(from, 0.8), glass);
    }

    const drum = (profile: number[][], paint: number, cap = paint) =>
      spindle(b, [inner[0], side * inner[1], inner[2]], [outer[0], side * outer[1], outer[2]], profile, paint, cap);
    const r = pod.radius;
    drum(
      [
        [0, r * 0.8],
        [0.06, r * 0.96],
        [0.2, r],
        [0.7, r],
        [0.86, r * 0.92],
        [0.96, r * 0.7],
        [1, r * 0.4],
      ],
      graphite,
      iron,
    );
    // Collar where the wing meets the drum.
    drum(
      [
        [-0.05, r * 0.9],
        [-0.05, r * 1.05],
        [0.1, r * 1.05],
        [0.1, r * 0.9],
      ],
      gunmetal,
    );
    // Grille on the brow, facing ahead and up, and the cap on top.
    const { level, up, d } = axes([inner[0], side * inner[1], inner[2]], [outer[0], side * outer[1], outer[2]]);
    const brow = (t: number, a: number, lift: number): Vec3 => {
      // Level points ahead on the port drum and astern on the other.
      const c = side * Math.cos(a),
        e = Math.sin(a);
      return P(
        ...([0, 1, 2].map(
          (k) => [inner[0], side * inner[1], inner[2]][k] + d[k] * 124 * t + (r + lift) * (level[k] * c + up[k] * e),
        ) as Spot),
      );
    };
    const grid = (from: number, to: number, paint: number, glow: number, lift: number) =>
      b.patch(
        [0.25, 0.45, 0.65, 0.85, 1.05].map((a) => [from, to].map((t) => brow(t, a, lift))),
        paint,
        glow,
      );
    grid(0.24, 0.7, navy, 0, 1.2);
    for (let i = 0; i < 5; i++) grid(0.27 + i * 0.09, 0.3 + i * 0.09, blue, 0.6, 2);
    const [x, y, z] = brow(0.5, Math.PI / 2, -2);
    b.lathe(
      x,
      y,
      z,
      [
        [24, 0],
        [24, 6],
        [15, 9],
        [0, 9],
      ].map(([radius, depth]) => [radius * U, depth * U]),
      iron,
      0,
      'z',
      16,
    );
    const lamp = brow(0.94, 0.2, 0);
    b.box(lamp[0], lamp[1], lamp[2], 5 * U, 5 * U, 5 * U, side > 0 ? red : ice, 2);
  }
}

// Not on the cover, which shows her from ahead: the stern is ours. The cargo
// bay opens through a ramp between two drives set low in the quarters.
function transom(b: HullBuilder) {
  const back = stern + 0.6;
  block(b, [stern - 2, back], [-64, 64], [-44, 84], iron);
  block(b, [stern - 2, back + 0.8], [-58, 58], [-40, 80], graphite);
  for (const z of [-2, 38]) block(b, [stern, back + 1.4], [-58, 58], [z, z + 2], iron);
  for (const side of sides) {
    block(b, [stern - 2, back + 2], [side * 96, side * 176], [-34, 6], iron);
    block(b, [stern, back + 2.6], [side * 104, side * 168], [-28, 0], ice, 1.5);
    block(b, [stern, back + 3.2], [side * 122, side * 150], [-20, -8], white, 2.2);
  }
}

export function seiikiGeometry() {
  const b = new HullBuilder();
  shell(b);
  livery(b);
  glazing(b);
  roof(b);
  wings(b);
  transom(b);
  return b.geometry();
}
