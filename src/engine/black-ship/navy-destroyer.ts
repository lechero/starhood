import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { panel, upon, upright, yard, type Yard } from '../new-species/craft-kit';
import {
  bed,
  belt,
  bridge,
  casemate,
  crest,
  cutRooms,
  engines,
  faceted,
  feet,
  flank,
  foot,
  hatch,
  house,
  hull,
  jets,
  lamp,
  launcher,
  lay,
  mast,
  navy,
  paint,
  plating,
  room,
  rounded,
  sail,
  spar,
  stripe,
  twin,
  windows,
  type Area,
  type Coat,
  type Form,
  type House,
  type Room,
} from './navy-kit';

// The destroyer, 1,800 m: a lance. Half of her is nose, and everything heavy
// sits behind it: a crowded tower, two pods on short arms, and a keel that
// runs out in a long spike below and behind. The light destroyer comes from
// the same yard and from `lance` below, with a plan of her own, because a
// window and a turret keep their size. Everything is in metres.

/** Steel gray with brown shadows. */
export const steel: Coat = {
  ...navy,
  plates: [paint.shade, paint.gray, paint.gray, 0x515c68, 0x463b34, 0x3b332f],
  band: 0x4d4038,
};
export type Plan = {
  /** The body and the spike, as knots of `faceted`. */
  body: number[][];
  spike: number[][];
  /** The pods: how far out, radius, the station of the nose, of the shoulder and of the lip. */
  pod: { out: number; r: number; nose: number; full: number; lip: number };
  /** The arms, as ribs of `sail`. */
  arm: [number, number, number, number, number][];
  /** Mean length of a plate, and how high the plates lie. */
  long: number;
  lift: [number, number];
  houses: House[];
  /** Curved rails along the flanks: from and to, the place round the hull, and how far they stand off. */
  rails: [s0: number, s1: number, t: number, off: number][];
  rooms: Room[];
  /** What the plates leave bare. */
  bare: (body: Form) => Area[];
};
export function lance(y: Yard, coat: Coat, plan: Plan) {
  const [under, over] = coat.plates,
    { long, lift, pod } = plan;
  const body = hull(y, plan.body, faceted, true),
    spike = hull(y, plan.spike, faceted, true),
    arm = sail(y, plan.arm),
    grow = pod.full - pod.nose;
  const pods = twin(
    y,
    [[0, 0.12], [0.12, 0.46], [0.42, 0.84], [1, 1], [(pod.lip - pod.r * 2.55 - pod.nose) / grow, 1]].map(([u, v]) => [pod.nose + grow * u, pod.r * v, pod.r * v, -pod.r * v, 0, 2]), // prettier-ignore
    rounded(10),
    pod.out,
  );
  lay(body, (_, face) => (face < 2 ? paint.recess : under), { tail: paint.recess });
  lay(spike, (_, face) => (face < 2 ? paint.recess : under));
  lay(arm, under);
  lay(pods, under, { step: long * 0.24, bow: coat.trim });

  const laps = { gap: long * 0.03, corner: long * 0.09, lift, step: long * 1.2 },
    bare = plan.bare(body),
    from = plan.body[1][0] * 0.6;
  plating(body, coat, { ...laps, seed: 'lance side', courses: [[2.04, 2.5], [2.5, 2.96]], long, from, bare }); // prettier-ignore
  plating(body, coat, {
    ...laps,
    seed: 'lance back',
    courses: [
      [3.04, 3.96],
      [4.05, 5.95],
    ],
    long: long * 1.3,
    from,
  });
  plating(body, { ...coat, plates: [under, coat.plates[4], coat.plates[5], over] }, { ...laps, seed: 'lance keel', courses: [[1.05, 1.95], [-0.95, 0.95]], long: long * 1.5, from }); // prettier-ignore
  plating(spike, coat, { ...laps, seed: 'lance spike', courses: [[1.05, 1.95], [2.05, 2.95], [3.05, 3.95]], long: long * 1.4, to: plan.spike.at(-2)![0] }); // prettier-ignore
  plating(arm, coat, { ...laps, seed: 'lance arm', courses: [[0.15, 0.95], [1.03, 1.97], [2.05, 2.9], [4.1, 4.95], [5.03, 5.97]], long: long * 0.8 }); // prettier-ignore
  plating(pods, coat, { ...laps, lift: [lift[0] * 1.6, lift[1]], step: long * 0.4, seed: 'lance pod', courses: [[0.12, 3.88], [4.12, 7.88], [8.12, 11.88], [12.12, 15.88], [16.12, 19.88]], long: [0.3, 0.75, 1.25].map((u) => pod.nose + grow * u), from: pod.nose + grow * 0.13, bands: [[pod.full, pod.lip]] }); // prettier-ignore
  cutRooms(y, plan.rooms);

  for (const one of plan.houses) house(y, one, coat, { tint: one.y ? coat.plates[3] : over });
  engines(y, sides.map((side) => ({ s: pod.lip, y: side * pod.out, z: 0, r: pod.r * 0.94, long: pod.r * 2.8 })), coat, { ring: true }); // prettier-ignore

  // The rails swing away from the flank and come back to it, on short posts.
  for (const [s0, s1, t, off] of plan.rails) {
    const n = 14;
    const at = (i: number, side: number, share = 1): Vec3 => {
      const u = i / n,
        s = s0 + (s1 - s0) * u,
        [, p, z] = body.point(s, t, off * Math.sin(Math.PI * u) * share + 0.5); // prettier-ignore
      return [s, side * p, z];
    };
    for (const side of sides)
      for (let i = 0; i < n; i++) {
        spar(y, at(i, side), at(i + 1, side), off * 0.11, over);
        if (i && i % 2 === 0) spar(y, at(i, side, 0), at(i, side), off * 0.09, coat.trim, 4);
      }
  }
  return { body, spike, arm, pods };
}

const doors = sides.map((side): Room => ({ s: 1214, y: 102, z: 1, side, w: 78, h: 28, deep: 76 }));
const ports = [955, 1040].flatMap((s, i) => sides.map((side): Room => ({ s, y: 87 + i * 6, z: 0, side, w: 27, h: 23, deep: 62 }))); // prettier-ignore
const plan: Plan = {
  // Station, half width of the keel, keel, half beam, foot and head of the
  // side, half width of the deck, and the deck.
  body: [
    [0, 0.6, -2, 1.4, -0.8, 0.8, 0.6, 2],
    [60, 4, -12, 9, -4, 5, 4, 11],
    [400, 14, -36, 40, -14, 16, 17, 32],
    [900, 32, -72, 83, -26, 32, 42, 62],
    [1180, 42, -90, 102, -32, 40, 54, 76],
    [1480, 40, -88, 98, -30, 36, 50, 72],
    [1614, 28, -66, 72, -22, 24, 34, 50],
  ],
  spike: [
    [880, 1, -70, 2, -68, -60, 2, -50],
    [1130, 8, -118, 22, -106, -84, 30, -60],
    [1470, 8, -132, 20, -120, -92, 28, -60],
    [1610, 6, -129, 15, -119, -98, 12, -78],
    [1760, 2, -122, 5, -118, -110, 4, -104],
    [1800, 0.4, -116, 1, -115, -113, 0.8, -112],
  ],
  pod: { out: 227, r: 73, nose: 1180, full: 1360, lip: 1752 },
  arm: [
    [64, 1296, 1606, 48, 0],
    [120, 1322, 1598, 42, 0],
    [176, 1356, 1590, 36, 0],
  ],
  long: 74,
  lift: [0.8, 3],
  houses: [
    { s: 1062, y: 0, z: 68, long: 410, wide: 88, high: 32 },
    { s: 1108, y: 0, z: 98, long: 236, wide: 62, high: 26 },
    { s: 1140, y: 0, z: 122, long: 118, wide: 50, high: 28 },
    { s: 1282, y: 17, z: 122, long: 46, wide: 24, high: 44 },
    { s: 1362, y: 0, z: 98, long: 84, wide: 46, high: 36 },
    { s: 1382, y: 0, z: 132, long: 40, wide: 26, high: 26 },
    { s: 1216, y: 58, z: 58, long: 150, wide: 26, high: 46 },
    { s: 1400, y: 54, z: 58, long: 58, wide: 24, high: 32 },
  ],
  rails: [
    [330, 900, 2.94, 17],
    [360, 880, 2.06, 13],
  ],
  rooms: [...doors, ...ports],
  bare: (body) => [belt(body, 470, 916, -4, 14), [934, 1064, 2, 3], [1084, 1262, 2, 3], belt(body, 1276, 1330, -8, 14)],
};

export function geometry(coat: Coat = steel) {
  const y = yard(1800),
    { body, arm, pods } = lance(y, coat, plan);
  for (const door of doors) room(y, door, coat, { rim: 4, proud: 6, field: true });
  for (const port of ports) casemate(y, port, coat);
  windows(body, coat, { s: [474, 912], z: 0, decks: 4, wide: 5, step: 60, lift: 0.8 });
  windows(body, coat, { s: [1090, 1172], z: 24, decks: 3, wide: 5, step: 40, lift: 0.8 });
  windows(arm, coat, { s: [90, 160], z: 0, wide: 4 });
  stripe(body, [70, 1600], 3.03, 2.4, 3.2, coat.trim, { run: 74 });

  // The bridge on the highest block, and the masts of the after tower.
  bridge(y, { s: 1146, z: 149, long: 62, wide: 60, high: 33 }, coat);
  mast(y, 1190, 0, 178, 191, coat);
  mast(y, 1304, 17, 166, 188, coat);
  mast(y, 1304, -17, 166, 182, coat);
  mast(y, 1400, 0, 158, 179, coat);

  const deck = (s: number, out: number, z: number, up = 1) => upright(y, s, out, z, [0, 0, up]);
  foot(y, deck(690, 0, 60), 'L', coat, 18);
  foot(y, deck(870, 0, 78), 'L', coat, 26);
  for (const up of [1, -1]) for (const side of sides) foot(y, deck(1410, side * 227, up * 84, up), 'L', coat, 30);
  feet(body, [[520, 3.5], [1088, 3.5], [900, 3.5]], 'M', 6, coat); // prettier-ignore
  foot(y, deck(1540, 0, 72), 'M', coat, 14);
  bed(y, deck(700, 0, -64, -1), 80, 42, 10, coat);
  for (const s of [650, 726, 802]) for (const side of sides) launcher(y, body.spot(s, 3.5, 8, side), 46, 27, 11, coat);
  feet(body, [[300, 3.5], [440, 3.5], [588, 3.86], [972, 3.15], [1030, 3.15], [1160, 3.15]], 'S', 3.4, coat); // prettier-ignore
  feet(body, [[340, 0.7], [520, 0.7], [860, 0.86], [1040, 1.5], [1200, 1.5], [1360, 1.5]], 'S', 3.4, coat); // prettier-ignore
  feet(pods, [[1310, 5], [1500, 7.5], [1500, 2.5], [1390, 6.2]], 'S', 3.4, coat); // prettier-ignore

  for (const side of sides) {
    crest(y, flank(body, 1126, -4, side, 1), 42, coat);
    jets(y, body.spot(250, 2.5, 3.2, side), 30, 9, coat);
    jets(y, pods.spot(1450, 5, 3.4, side), 34, 16, coat);
    for (let i = 0; i < 12; i++) hatch(y, body.spot(920 + i * 24, 1.8, 3.2, side), 5, coat, i);
    for (let i = 0; i < 14; i++)
      lamp(y, body.spot(110 + i * 58, 3.5, 3.2, side), 3.4, i % 5 ? paint.engine : paint.warn);
    for (let i = 0; i < 6; i++) lamp(y, arm.spot(82 + i * 14, 0.5, 2.6, side), 3.6, paint.window, coat, i);
  }
  // Her stern plate, with the vents of the reactor over the spike.
  for (const v of [-1.5, -0.5, 0.5, 1.5])
    panel(y, upon(y, 1614, v * 26, -6, [-1, 0, 0]), 17, 30, [-2, 3], paint.engine, { round: 5, glow: 0.6 });
  return y.done();
}
