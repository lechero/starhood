import { Matrix4 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { Bay } from '../docking';
import type { Halo, ShipModel } from '../model';
import { HullBuilder, U, at, bell, both, ease, turned, tube, type P2, type P3 } from '../parts';
import {
  band,
  body,
  bristles,
  cuff,
  dew,
  dewdrop,
  dusk,
  eyes,
  flow,
  gangway,
  gland,
  glow,
  grown,
  iris,
  lid,
  limb,
  needle,
  onBody,
  onLimb,
  onto,
  orb,
  orchid,
  pewter,
  pores,
  sap,
  scales,
  scute,
  sheen,
  sickle,
  silver,
  spiderClamp,
  spur,
  thread,
  town,
  umbra,
  violet,
  type Surface,
} from '../kit-rindhalu';

// The Rindhalu star carrier: a spider with a fleet in her web. The books say
// only that she exists, so the whole design is ours. A small old head sits on a
// long slim body, and two groups of four limbs arch out of it and reach forward.
// Between the limbs of each group lie four bays: above, to port, below and to
// starboard. Silk closes every gap that no ship has to pass through.
const metres = 4200,
  // Thousandths of her length to the metre.
  k = 1000 / metres,
  tau = 2 * Math.PI,
  up = Math.PI / 2;

// The two stations, and the plane between them where the rooms of the bays leave
// thirty metres free. All that stands above the floor of a bay has to keep to
// the diagonals, where two rooms leave a gap of seventy metres.
const stations = [327, 658],
  middle = 492.5;
const floor = 150,
  face = 176,
  half = 100,
  room = 680,
  reach = 200;
const sides4 = [
  ['above', up],
  ['port', 0],
  ['below', -up],
  ['starboard', Math.PI],
] as const;
const bays: Bay[] = stations.flatMap((s, i) =>
  sides4.map(([side, angle], j): Bay => {
    const out: Vec3 = [0, Math.round(Math.cos(angle)), Math.round(Math.sin(angle))],
      r = face * k * U;
    return {
      id: `bay-${i * 4 + j + 1}`,
      name: `${i ? 'After' : 'Forward'} bay, ${side}`,
      kind: 'clamp',
      at: [at(s), r * out[1], r * out[2]],
      out,
      ahead: [1, 0, 0],
      reach,
      room: { fore: room, aft: room, half, flare: 1, clear: face - floor },
    };
  }),
);

// ---- The body from the nose to the root of the spinnerets.

const trunk = [
  [34, 0.4, 0.4, -0.4],
  [44, 5, 5, -4],
  [60, 12, 12.6, -10],
  [84, 17.6, 19, -15.6],
  [104, 16.6, 18, -15.6],
  [122, 11, 12, -11],
  [133, 8.6, 9, -8.6],
  [146, 15, 15.6, -15],
  [159, 20, 20.6, -20],
  [174, 16, 16.4, -16],
  [230, 12.6, 12.6, -12.6],
  [327, 15.4, 15.4, -15.4],
  [420, 12.8, 12.8, -12.8],
  [474, 17, 17, -17],
  [492, 23, 23, -23],
  [510, 17, 17, -17],
  [566, 12.8, 12.8, -12.8],
  [658, 15.4, 15.4, -15.4],
  [752, 12.8, 12.8, -12.8],
  [806, 18, 18, -18],
  [825, 24, 24, -24],
  [842, 14, 14, -14],
  [848, 13, 13, -13],
  [860, 28, 31, -26],
  [880, 46, 51, -43],
  [902, 53, 58, -49],
  [926, 48, 52, -45],
  [946, 37, 39, -36],
  [960, 26, 26, -26],
];
const tail: [from: number, to: number, n: number] = [852, 954, 9];
// The body between the hubs is cut into rings, ten to a station.
const rows = 10;
const hull = scales(scales(scales(trunk, 180, 470, rows, 0.06), 514, 802, rows, 0.06), ...tail, 0.15);
const skin = onBody(hull);

// ---- The limbs, each in its own diagonal plane: station, distance from the
// keel line, half width across the plane and half depth in it.

const front = [
  [492, 10, 7.6, 11],
  [497, 58, 6.7, 15.6],
  [510, 122, 6.5, 15.8],
  [515, 184, 6, 13.6],
  [496, 234, 6.6, 13],
  [436, 260, 5.8, 12.6],
  [338, 258, 5.2, 11.8],
  [232, 230, 4.5, 10],
  [136, 180, 3.6, 7.8],
  [56, 122, 2.6, 5.4],
  [0.4, 90, 0.2, 0.4],
];
const rear = [
  [826, 10, 8, 12],
  [836, 64, 6.8, 17],
  [854, 134, 6.7, 17.4],
  [864, 206, 6.3, 14.8],
  [846, 262, 6.8, 14.4],
  [780, 296, 6.2, 14.2],
  [682, 306, 5.6, 13],
  [592, 301, 4.8, 10.8],
  [526, 290, 3.6, 7.6],
  [468, 286, 0.3, 0.6],
];
// A pair of arms from the first hub that props the long shins of the front four.
const prop = [
  [157, 8, 5, 7],
  [149, 58, 4.4, 8.6],
  [154, 120, 3.8, 7.6],
  [180, 180, 3, 6],
  [212, 216, 1.4, 3],
];
// The lower limbs are a little shorter than the upper ones.
const shorter = (knots: number[][], f: number) => knots.map(([s, r, ...rest]) => [s, r > 60 ? 60 + (r - 60) * f : r, ...rest]);
const onDiagonal =
  (angle: number) =>
  (s: number, r: number): P3 => [s, r * Math.cos(angle), r * Math.sin(angle)];

// Four tendons run from hub to hub round the body, one on each diagonal, and
// carry the floors of the bays. Distance from the keel line by the distance from
// the middle of the station.
const tendon = (d: number) => ease([[0, 43], [62, 41.4], [116, 35], [167, 20]], Math.abs(d))[1];

function limbs(b: HullBuilder, angle: number, f: number) {
  const go = onDiagonal(angle),
    line = (knots: number[][]) => knots.map(([s, r, w, h]) => [...go(s, r), w, h]);
  const groups = [front, rear].map((knots) => shorter(knots, f));
  for (const [i, knots] of groups.entries()) {
    const grain = limb(b, line(knots), { up: [-1, 0, 0], steps: 5, lit: 0.42 }),
      on = onLimb(grain);
    const share = (n: number) => n / (knots.length - 1);
    for (const n of [0.72, 1.7, 2.6, 3.7, 4.4, 5.3, 6.4]) cuff(b, grain, share(n), { long: 0.006, wide: n < 1 ? 1.22 : 1.16 });
    // Sheaths of shell overlap along the crest, and shrink towards the tip.
    for (const [n, l] of [[0.84, 0.8], [1.78, 0.8], [2.66, 0.62], [3.12, 0.6], [4.42, 0.86], [5.36, 0.62], [5.82, 0.6], [6.46, 0.8], [7.36, 0.8]])
      for (const v of [-0.3, 0.3]) scute(b, on, [share(n), share(n + l)], [v - 0.24, v + 0.24], 1.1, (n * 10) % 3 < 1 ? orchid : violet, { nu: 4, nv: 4 });
    // Whole towns live in the thick of the limbs. A window is two metres wide.
    for (const [n, l, rows, count] of [[1.05, 0.34, 5, 20], [2.05, 0.3, 5, 18], [4.6, 0.4, 4, 20], [5.6, 0.4, 4, 18], [6.6, 0.3, 3, 14]])
      for (const side of [-1, 1]) town(b, on, [share(n), share(n + l)], [side * 0.52, side * 0.68], rows, count, [0.62, 0.36], { du: 0.002 });
    const [s, r] = knots[4];
    spur(b, ...go(s + 6, r + 4), 7.4, 4);
    // The thin wall of silk between this limb and the body.
    const station = stations[i],
      n = 12;
    const walls = Array.from({ length: n }, (_, j) => j / (n - 1));
    orb(
      b,
      walls.map((t) => go(station + 156 - 312 * t, tendon(156 - 312 * t))),
      walls.map((t) => onto(on(share(2.5 + 5 * t), 1))),
      { turns: 5, thick: 0.32, from: 0.12, dew: 13, lit: (n) => n === 2, ray: pewter },
    );
    tube(
      b,
      Array.from({ length: 17 }, (_, j) => go(station + 167 - 334 * (j / 16), tendon(167 - 334 * (j / 16)))),
      [2.6, 1.7, 1.5, 1.7, 2.6],
      pewter,
      { n: 6 },
    );
    // Short stays keep the tendon off the body.
    for (const d of [-104, -52, 52, 104]) tube(b, [go(station + d, 11), go(station + d * 0.94, tendon(d))], [1.8, 0.9], orchid, { n: 5 });
  }
  const arm = limb(b, line(shorter(prop, f)), { up: [1, 0, 0], steps: 5, flank: orchid, lit: 0.5 });
  for (const t of [0.17, 0.4, 0.7, 0.92]) cuff(b, arm, t, { long: 0.014 });
  // Silk ties the tips of the rear four to the knees of the front four.
  const knee = groups[0][4],
    tip = groups[1][8];
  for (const d of [-14, 0, 14]) thread(b, [go(tip[0] + d, tip[1] - 3), go(knee[0] + d * 1.6, knee[1] + 4)], 0.5, silver);
}

// ---- The three great webs that stand across her: behind the head, between the
// two groups and behind the second. The one in the middle has to be flat.

function greatWebs(b: HullBuilder, lower: number) {
  const corners = [0.25, 0.75, 1.25, 1.75];
  for (const [s0, r0, s1, r1, turns, spokes, hold] of [
    [156, 17, 140, 176, 10, 9, 0],
    [middle, 22, middle, 184, 13, 11, 18],
    [824, 23, 850, 210, 13, 11, 12],
  ])
    for (let i = 0; i < 4; i++) {
      const far = (j: number) => 60 + (r1 - 60) * (j % 4 > 1 ? lower : 1);
      const rays = Array.from({ length: spokes }, (_, j) => {
        const t = j / (spokes - 1);
        // The frame is drawn in between the limbs, as if they pulled it tight.
        return { a: corners[i] * Math.PI + (t * tau) / 4, r: (far(i) + (far(i + 1) - far(i)) * t) * (1 - 0.41 * Math.sin(Math.PI * t) ** 0.8) };
      });
      orb(
        b,
        rays.map(({ a }) => onDiagonal(a)(s0, r0)),
        rays.map(({ a, r }) => onDiagonal(a)(s0 + ((s1 - s0) * r) / r1, r)),
        { turns, thick: 0.42, from: 0.05, dew: 13, lit: (n) => n % 4 === 1 },
      );
      // Where a limb does not touch the frame, short threads hold the corner.
      const go = onDiagonal(corners[i] * Math.PI);
      if (hold) for (const d of [-26, 0, 22]) thread(b, [go(s1, far(i)), go(s1 + hold, far(i) + d)], 0.8, silver);
    }
}

// ---- One bay, drawn in metres about the face of its clamp: x ahead, y across
// and z out. It is drawn once, above the middle of the hull, and set down eight
// times. Nothing here stands higher than the floor, 26 m below the face.

const m = (x: number, y: number, z: number): P3 => [500 - x * k, y * k, (face + z) * k];
const spotOf = ([s, y, z]: P3): Vec3 => [at(s), y * U, z * U];
const long = 86,
  wide = 31,
  deck = -32;
// The plan of the cradle is a leaf, open in the middle for the clamp.
const leaf = (a: number): P2 => [long * Math.cos(a), wide * Math.sin(a) * Math.abs(Math.sin(a)) ** 0.35];
const beam = (x: number) => wide * Math.max(0, 1 - (x / long) ** 2) ** 0.675;

function cradle(b: HullBuilder) {
  const n = 32,
    well = 16.6;
  const loop = (r: number, t: number, z: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i * tau) / n,
        [x, y] = leaf(a);
      return spotOf(m(r * Math.cos(a) * (1 - t) + x * t, r * Math.sin(a) * (1 - t) + y * t, z));
    });
  b.shell(
    [
      loop(well, 0, -56),
      loop(well, 0, deck + 1),
      loop(well + 2.2, 0, deck + 1),
      loop(well + 3, 0, deck),
      loop(well + 3, 0.9, deck),
      loop(well + 3, 1, deck - 3),
      loop(well + 3, 0.84, deck - 9),
      loop(well + 3, 0.3, deck - 20),
      loop(well + 1, 0, deck - 26),
    ],
    (j) => [gland, silver, pewter, dusk, silver, violet, dusk, umbra][j],
  );
  // The barrel under it swallows the telescope of the clamp.
  b.shell(
    [[19, -55], [18, -70], [11, -78], [6, -80]].map(([r, z]) => Array.from({ length: 18 }, (_, i) => spotOf(m(r * Math.cos((i * tau) / 18), r * Math.sin((i * tau) / 18), z)))),
    (j) => [dusk, violet, umbra][j],
  );
  gangway(b, m(0, 0, -78), m(0, 0, -118), 7.4 * k, 2);

  // Plates on the deck, lying back from the well like petals.
  const top: Surface = (x, v, lift = 0) => spotOf(m(x, v * beam(x), deck + lift));
  for (const e of [-1, 1])
    for (const [x0, x1, v0, v1] of [[23, 52, 0.08, 0.86], [46, 72, 0.08, 0.86]])
      both((side) => scute(b, top, [e * x0, e * x1], [side * v0, side * v1], 1.1, x0 < 30 ? violet : orchid, { nu: 5, nv: 5 }));

  // Lights at true size: a lane down the middle, a ring round the well, and
  // lamps on the rim that show the whole leaf from far off.
  const lamp = (x: number, y: number, z: number, r: number, tint: number, light = 1.9) =>
    b.quad(spotOf(m(x - r, y, z)), spotOf(m(x, y - r, z)), spotOf(m(x + r, y, z)), spotOf(m(x, y + r, z)), tint, light);
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) lamp(e * (24 + i * 6.4), 0, deck + 0.2, i % 3 ? 0.8 : 1.4, i % 3 ? sap : dew);
  for (let i = 0; i < 16; i++) lamp((well + 1.1) * Math.cos((i * tau) / 16), (well + 1.1) * Math.sin((i * tau) / 16), deck + 1.15, 0.7, sap);
  for (let i = 0; i < 40; i++) {
    const [x, y] = leaf(((i + 0.5) * tau) / 40);
    lamp(x * 0.965, y * 0.965, deck - 0.75, 0.7, i % 5 ? dew : sap);
  }

  both((side) => {
    for (const e of [-1, 1]) {
      // Four legs stand on the body, and four arms reach the tendons.
      limb(
        b,
        [
          [66, 27, -134, 4.8, 7],
          [59, 37, -98, 4.2, 7.4],
          [45, 30, -66, 3.4, 5.6],
          [30, 15, -48, 2.6, 4],
        ].map(([x, y, z, w, h]) => [...m(e * x, side * y, z), w * k, h * k]),
        { up: [e, side * 0.4, 0], steps: 2, flank: orchid },
      );
      const hold = tendon(100 * k) * Math.SQRT1_2;
      const arm = limb(
        b,
        flow(
          [
            [...m(e * 46, side * 14, -41), 2.6 * k, 4.4 * k],
            [...m(e * 66, side * 52, -36), 2.3 * k, 4.4 * k],
            [...m(e * 88, side * 96, -38), 2 * k, 3.6 * k],
            [500 - e * 100 * k, side * hold, hold, 1.7 * k, 2.8 * k],
          ],
          2,
        ),
        { up: [0, 0, 1], steps: 1, flank: orchid },
      );
      cuff(b, arm, 0.4, { long: 0.03, wide: 1.3 });
      // Hoses hang from the pumps on the body to the underside of the leaf.
      for (const [r, x, y, tint] of [[1, 17, 40, pewter], [0.7, 24, 47, sap]] as const)
        thread(
          b,
          flow([m(e * x, side * 27, -118), m(e * (x + 7), side * y, -100), m(e * (x + 11), side * (y - 7), -70), m(e * (x + 8), side * 19, -46)], 3) as P3[],
          r * k,
          tint,
          tint === sap ? 0.25 : 0,
        );
      // Stores for the guests hang below in a clutch of eggs.
      if (side > 0) {
        const [s, y, z] = m(e * 30, 0, -86);
        turned(b, y, z, [[-9, 1], [-7.4, 4.6], [-3, 7], [2, 7.4], [6.4, 5.2], [8.6, 1.4]].map(([x, r]) => [s + x * k, r * k]), silver, { n: 10 });
        for (const x of [-4, 3]) band(b, y, z, [[s + (x - 0.8) * k, 6.8 * k], [s + x * k, 7.9 * k], [s + (x + 0.8) * k, 6.8 * k]], sap, 10, 0.7);
        thread(b, [[s, y, z], m(e * 34, 0, -46)], 0.8 * k, silver);
      }
    }
    // The gangway to the guest lies folded on the deck beside the well.
    const folded = Array.from({ length: 13 }, (_, i): P3 => m(-22 - i * 2.8, side * (17.6 - i * 0.72), deck + 2.3));
    tube(b, folded, folded.map((_, i) => (i % 2 ? 2.2 : 1.7) * k), pewter, { n: 6 });
    const [s, y, z] = m(-18.6, side * 18.4, deck + 2.3);
    turned(b, y, z, [[s, 2.3 * k], [s + 2.8 * k, 2.6 * k], [s + 3.4 * k, 1.8 * k]], silver, { n: 10, cap: dew, glow: 0.2 });

    // The cabin of the dock masters: a bulb on a stalk, with one great eye on
    // the clamp and a row of windows.
    const cabin = [[-10, 0.4, 0.3], [-7.6, 3.4, 3], [-2, 5, 4.4], [4, 4.6, 4], [8.6, 2.4, 2.2], [10, 0.3, 0.3]].map(([x, w, h]) => [500 - (x - 34) * k, w * k, h * k, -h * k]).reverse();
    const [, cy, cz] = m(0, side * 42, -35);
    body(b, cabin, (_, down) => (down < 0.3 ? silver : down > 0.66 ? umbra : violet), { n: 12, step: 9 * k, y: cy, z: cz });
    const wall = onBody(cabin, cy, cz);
    for (const v of [0.15, -0.25]) pores(b, wall, [500 + 28 * k, 500 + 40 * k], side > 0 ? Math.PI - v : v, 9, [0.9 * k, 0.9 * k], { du: 0.1, dv: 0.05, lift: 0.03, full: true });
    {
      const [es, ey, ez] = m(-26, side * 39.6, -34.4);
      turned(b, ey, ez, [[es - 1.9 * k, 0.3 * k], [es - 1.3 * k, 1.5 * k], [es, 2 * k], [es + 1.6 * k, 1.4 * k]], gland, { n: 10, glow: 0.01 });
    }
    tube(b, [m(-34, side * 40, -37), m(-33, side * 30, -40), m(-30, side * 20, -42)], [1.6 * k, 1.3 * k, 2 * k], orchid, { n: 6 });
  });

  // The floor of the bay is a web, strung between the tendons, and the clamp
  // stands at its heart. Long threads hold its two open ends to the body.
  const n0 = 20,
    end = 210;
  const outer = Array.from({ length: n0 }, (_, i) => {
    const a = ((i + 0.5) * tau) / n0,
      x = end * Math.cos(a),
      r = tendon(x * k) * Math.SQRT1_2,
      side = Math.sign(Math.sin(a)) * Math.min(1, Math.abs(Math.sin(a)) * 1.5);
    return [500 - x * k, side * r, r - (1 - Math.abs(side)) * 3] as P3;
  });
  const inner = Array.from({ length: n0 }, (_, i) => {
    const [x, y] = leaf(((i + 0.5) * tau) / n0);
    return m(x * 0.98, y * 0.98, deck - 4);
  });
  orb(b, inner, outer, { turns: 8, thick: 0.26, from: 0.1, closed: true, dew: 13, lit: (j) => j % 4 === 1 });
  for (const e of [-1, 1]) for (const y of [-7, 0, 7]) thread(b, [[500 + e * end * k, y, outer[0][2]], [500 + e * 96, y * 0.6, 12]], 0.4, silver);
}

function eightBays(b: HullBuilder) {
  const one = new HullBuilder();
  cradle(one);
  for (const [i, s] of stations.entries())
    for (const [j, [, angle]] of sides4.entries()) {
      const place = new Matrix4().makeTranslation(at(s) - at(500), 0, 0).multiply(new Matrix4().makeRotationX(angle - up));
      b.graft(one, place);
      // The number of the bay is so many lights on the deck, four to a row.
      const own = new HullBuilder();
      const count = i * 4 + j + 1;
      for (let n = 0; n < count; n++) dewdrop(own, m(48 + (n % 4) * 5, n < 4 ? 6 : -6, deck + 2.6), 1.2 * k, dew, 1.6);
      b.graft(own, place);
    }
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  body(b, hull, (s, down) => (s < 136 ? (down < 0.42 ? silver : down > 0.72 ? dusk : orchid) : down < 0.05 || (s > 845 && down < 0.15) ? silver : down > 0.8 ? dusk : violet), { step: 18, n: 28 });
  const lower = 0.9;
  for (const [angles, f] of [[[0.25, 0.75], 1], [[1.25, 1.75], lower]] as const) {
    const one = new HullBuilder();
    limbs(one, Math.PI / 4, f);
    for (const a of angles) b.graft(one, new Matrix4().makeRotationX(a * Math.PI - Math.PI / 4));
  }
  greatWebs(b, lower);
  eightBays(b);
  fittings(b);
  headOf(b, muzzles);
  stern(b);
  return grown(b, muzzles, (s, y, z) => Math.max((150 - s) / 260, (Math.hypot(y, z) - 230) / 160));
}

// ---- The body between the hubs. Ridges of shell run along its four diagonals,
// with lit decks on both sides of them.
function fittings(b: HullBuilder) {
  for (const [s0, s1] of [[180, 470], [514, 802]])
    for (let i = 0; i < rows; i++) {
      const l = (s1 - s0) / rows,
        s = s0 + l * i;
      for (let j = 0; j < 4; j++) {
        const a = ((j + 0.5) * tau) / 4;
        scute(b, skin, [s + 1, s + l * 1.12], [a - 0.24, a + 0.24], 0.9, i % 3 ? violet : orchid, { nu: 4, nv: 4 });
        if (i % 3 === (j + 1) % 3) for (const e of [-1, 1]) town(b, skin, [s + 4, s + l - 2], [a + e * 0.34, a + e * 0.56], 4, 20, [0.5, 0.34]);
      }
    }
}

// ---- The head. It is small and very old: rings of growth, eight eyes, two
// fangs, and a mane of hairs that listen to the void.
function headOf(b: HullBuilder, muzzles: Vec3[]) {
  eyes(b, [
    [56, 5.4, 9, 4.2],
    [64, 11, 6.4, 3.2],
    [73, 14.4, 9.4, 2.4],
    [70, 6.4, 15.6, 2.6],
  ]);
  for (let i = 0; i < 5; i++) {
    const s = 82 + i * 9.6;
    scute(b, skin, [s, s + 14], [up - 0.5, up + 0.5], 1.2, silver, { rim: pewter });
    both((side) => scute(b, skin, [s + 2, s + 14], [up - side * 1.02 - 0.34, up - side * 1.02 + 0.34], 1, orchid, { rim: silver, nv: 5 }));
  }
  both((side) => {
    const flank = (a: number) => (side > 0 ? a : Math.PI - a);
    town(b, skin, [80, 116], [flank(0.18), flank(-0.42)], 9, 38, [0.5, 0.36]);
    town(b, skin, [150, 166], [flank(0.4), flank(-0.4)], 9, 20, [0.5, 0.36]);
    // Fangs under the nose, and feelers beside them.
    limb(b, [[62, side * 5, -9, 3.4, 4], [48, side * 8, -17, 3.4, 4.4], [32, side * 8.6, -22, 2.4, 3.2], [20, side * 5, -19, 0.2, 0.4]], { up: [0, side * 0.4, -1], steps: 4, crest: silver });
    const feeler = limb(
      b,
      [[76, side * 14, -8, 2.4, 3], [62, side * 28, -16, 2, 2.6], [36, side * 34, -18, 1.6, 2.2], [10, side * 27, -12, 1, 1.4], [0.12, side * 22, -7, 0.1, 0.2]],
      { up: [0, side, -0.4], steps: 4, flank: orchid },
    );
    for (const t of [0.25, 0.5, 0.72]) cuff(b, feeler, t, { long: 0.02 });
    // Four particle cannons grow from the first hub and look past the head.
    for (const z of [13, 1]) muzzles.push(needle(b, 138, side * 27, z, 1.5, 34));
    for (const z of [13, 1]) limb(b, [[152, side * 13, z * 0.7, 2.4, 3], [147, side * 21, z * 0.9, 2, 2.6], [142, side * 27, z, 1.2, 1.6]], { up: [0, 0, 1], steps: 3 });
    lid(b, skin, [508, 530], flank(up - 0.785), 0.2, 0.7);
  });
  // The mane.
  const mane = Array.from({ length: 150 }, (_, i): P2 => [104 + (i % 5) * 5.4, (i * tau) / 150 + (i % 5) * 0.4]);
  bristles(b, skin, mane, 26, 0.3, 0.62);
  // A sickle above and one below, as on every ship of theirs.
  for (const d of [1, -1]) {
    const line = sickle(
      b,
      [
        [152, 0, d * 15, 4.6, 8],
        [150, 0, d * 58, 4, 8],
        [134, 0, d * 104, 3.2, 7.4],
        [100, 0, d * 138, 2.6, 6.6],
        [56, 0, d * 152, 1.8, 4.8],
        [8, 0, d * 146, 0.2, 0.4],
      ],
      [70, 0, d * 84],
      { up: [-1, 0, 0], steps: 5, teeth: 28, tooth: 13, lit: 0.3 },
    );
    for (const t of [0.12, 0.34, 0.56, 0.76]) cuff(b, line, t, { long: 0.01 });
  }
}

// ---- The abdomen and the spinnerets, which are her drives: one great one in
// the middle and six about it.
const jets = Array.from({ length: 6 }, (_, i) => {
  const a = ((i + 0.5) * tau) / 6;
  return { y: 25.6 * Math.cos(a), z: 25.6 * Math.sin(a), r: 8.2 };
});
const lip = 991;
function stern(b: HullBuilder) {
  const [from, to, n] = tail,
    l = (to - from) / n;
  // Light rings the abdomen in every tuck.
  for (let i = 1; i < n; i++) {
    const [s, w, top, bottom] = ease(trunk, from + l * i - 0.4);
    tube(
      b,
      Array.from({ length: 27 }, (_, j): P3 => {
        const a = (j * Math.PI) / 13;
        return [s, w * 0.945 * Math.sin(a), (top + bottom) / 2 + ((top - bottom) / 2) * 0.945 * Math.cos(a)];
      }),
      0.8 + i * 0.06,
      sap,
      { n: 3, glow: 0.8 + i * 0.1 },
    );
  }
  for (let i = 0; i < n; i++) {
    const s = from + l * i;
    for (const [a, w] of [[0, 0.2], [0.42, 0.18], [-0.42, 0.18]]) scute(b, skin, [s + 1, s + l * (i < n - 1 ? 1.16 : 0.6)], [up + a - w, up + a + w], 1.5, a ? orchid : silver, { rim: pewter, nv: 5 });
    if (i === 0 || i === n - 1) continue;
    both((side) => {
      const flank = (a: number) => (side > 0 ? a : Math.PI - a);
      for (const v of [0.5, 0.12]) iris(b, skin, s + l * 0.5, flank(v), 0.9, { lit: (i + Math.round(v * 5)) % 3 === 0 });
      town(b, skin, [s + 2.6, s + l - 2], [flank(-0.2), flank(-0.7)], 7, 15, [0.5, 0.36]);
    });
  }
  // A spinneret is a finger of three joints, each a little bent from the last,
  // that ends in a bell.
  const finger = (y: number, z: number, r: number, s0: number, s1: number) => {
    const d = s1 - s0;
    const path = [0.74, 0.8, 0.9, 1].map((q): P2 => [y * q, z * q]);
    const joint = (i: number, a: number, e: number, w: number, paint: number) => {
      const [[y0, z0], [y1, z1]] = [path[i], path[i + 1]];
      tube(
        b,
        [0, 0.1, 0.4, 0.85, 1].map((t): P3 => [s0 + d * (a + (e - a) * t), y0 + (y1 - y0) * t, z0 + (z1 - z0) * t]),
        [w * 0.8, w, w * 1.04, w * 0.94, w * 0.76].map((q) => q * r),
        paint,
        { n: 13, up: [0, 1, 0] },
      );
    };
    joint(0, 0, 0.36, 1.62, violet);
    joint(1, 0.3, 0.62, 1.4, orchid);
    joint(2, 0.56, 0.82, 1.2, violet);
    bell(b, s1, y, z, r, d * 0.34, pewter, sap, dew, { n: 15 });
    band(b, y, z, [[0.92, 0.9], [0.928, 1.12], [0.952, 1.12], [0.96, 0.9]].map(([a, w]) => [s0 + d * a, r * w]), silver, 15);
  };
  finger(0, 0, 13, 950, 1000);
  for (const { y, z, r } of jets) finger(y, z, r, 942, lip);
  // Eight long claws close round them, and silk runs from claw to claw.
  const claws = Array.from({ length: 8 }, (_, i) => ((i + 0.5) * tau) / 8);
  for (const a of claws) {
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const line = limb(
      b,
      [
        [936, 38 * c, 38 * d, 5, 6.4],
        [956, 51 * c, 51 * d, 4.4, 6.4],
        [978, 51 * c, 51 * d, 3.2, 5],
        [999, 41 * c, 41 * d, 0.2, 0.4],
      ],
      { up: [0, c, d], steps: 4, flank: orchid },
    );
    for (const t of [0.34, 0.6]) cuff(b, line, t, { long: 0.03 });
    for (const [s, r, tint] of [[962, 50, silver], [971, 51, sap], [980, 50, silver], [988, 46, sap]])
      thread(b, [onDiagonal(a)(s, r), onDiagonal(a + tau / 16)(s, r * 0.95), onDiagonal(a + tau / 8)(s, r)], 0.45, tint, tint === sap ? 1.1 : 0);
  }
}

const halo = (y: number, z: number, r: number, s: number): Halo => [y * U, z * U, r * 1.36 * U, at(s)];
const drives: Halo[] = [halo(0, 0, 13, 1000), ...jets.filter(({ y }) => y > -0.1).map(({ y, z, r }) => halo(Math.max(0, y), z, r, lip))];

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.12, plates: [2.6, 1.1], gloss: 1.7, sheen, film: 0.72 },
  glow,
  drives,
  close: [
    { label: 'Docking bay', pose: [at(327), 0, 12, 0.8, 0.95, 44] },
    { label: 'Head', pose: [158, 0, 0, 0.9, 1.2, 110] },
  ],
  guns: { name: 'Particle cannons', bolt: 'plasma', color: 0x9dffc4 },
  bays,
  clamp: spiderClamp(metres, reach),
  states: [
    {
      id: 'docked',
      label: 'Ships docked',
      docked: {
        'bay-1': 'rindhalu-battleship',
        'bay-2': 'rindhalu-fast-battleship',
        'bay-3': 'rindhalu-battleship',
        'bay-4': 'rindhalu-cruiser',
        'bay-5': 'rindhalu-fast-battleship',
        'bay-6': 'rindhalu-battleship',
        'bay-7': 'rindhalu-cruiser',
        'bay-8': 'rindhalu-battleship',
      },
      shot: { label: 'Ships in the web', pose: [-21, 0, 0, 0.75, 0.82, 470] },
    },
  ],
};
