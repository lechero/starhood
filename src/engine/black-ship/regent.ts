import type { Vec3 } from '../../lib/astro/kepler';
import { layout } from '../../lib/fitting/hardpoints';
import { random } from '../../lib/world/random';
import { sides } from '../hull-kit';
import { edge, feathers, frame, hood, ice, lay, lozenge, marks, mast, night, plate, rim, seats, shells, slate, slot, spot, tier, tiles, turbine, yard, type Form } from './black-kit'; // prettier-ignore
import { spec } from './regent.data';

// Rightful Honor, the only battleship of the Regent class. She is a fortress
// and no animal: blocks, terraces and trenches, with hardly a curve on her.
// The lance looks out of the bow above the middle line, the tower stands
// behind the middle, and seven round drives share one frame. Metres from the
// bow, and one hull unit is 19 of them.
const METRES = 7600;

/** Station, half the keel and its height, half the beam, the groove, half the deck and its height.
 * Two rows a few metres apart make a wall, and between two blocks lies a trench. */
const body = shells(90, [
  [36, 110, -130, 190, -10, 130, 210],
  [500, 190, -210, 330, -10, 230, 270],
  [900, 250, -260, 440, -10, 320, 300],
  [906, 280, -290, 490, -10, 360, 322],
  [1500, 330, -330, 600, -10, 440, 340],
  [1506, 300, -300, 540, -10, 400, 318],
  [1570, 300, -300, 540, -10, 400, 318],
  [1576, 360, -360, 650, -10, 480, 360],
  [2690, 360, -360, 650, -10, 480, 360],
  [2696, 320, -320, 580, -10, 430, 336],
  [2760, 320, -320, 580, -10, 430, 336],
  [2766, 400, -400, 720, -10, 540, 380],
  [4390, 400, -400, 720, -10, 540, 380],
  [4396, 350, -350, 640, -10, 480, 356],
  [4460, 350, -350, 640, -10, 480, 356],
  [4466, 430, -420, 780, -10, 590, 380],
  [6290, 430, -420, 780, -10, 590, 380],
  [6296, 350, -350, 620, -10, 470, 330],
  [6420, 350, -350, 620, -10, 470, 330],
  [6426, 380, -380, 660, -10, 510, 350],
  [7060, 360, -370, 630, -10, 480, 350],
]);
const box = (from: number, to: number, foot: number, roof: number, low: number, high: number, ramp = 40) =>
  tier([
    [from, foot * 0.8, roof * 0.7, low, low + (high - low) * 0.34],
    [from + ramp, foot, roof, low, high],
    [to - ramp, foot, roof, low, high],
    [to, foot * 0.8, roof * 0.7, low, low + (high - low) * 0.34],
  ]);
/** The terraces of the back, the tower on top of them, and the terrace under the keel. */
const terraces = [
  box(1900, 6240, 380, 364, 310, 450, 60),
  box(2500, 5900, 262, 250, 440, 530),
  box(3500, 5600, 170, 152, 520, 590),
  box(4260, 5060, 112, 92, 580, 656),
  box(4400, 4820, 76, 56, 646, 706),
];
const keel = box(1800, 6100, 282, 262, -300, -480, 70);
/** The housing of the lance, from the bow to the first terrace. */
const housing = tier([
  [44, 74, 52, 196, 224],
  [420, 96, 70, 240, 306],
  [900, 104, 76, 280, 344],
  [1860, 110, 80, 300, 402],
  [1960, 90, 60, 300, 390],
]);

/** A long block that stands off the middle: a station, its inner and outer
 * side, its floor and its roof, and how much is cut off its outer corners.
 * Faces: 0 floor, 1 lower cut, 2 side, 3 upper cut, 4 roof, 5 inner side. */
const slab = (rows: number[][]): Form => ({
  closed: true,
  knots: rows.map(([s, inner, outer, low, high, cut]) => [s, inner, low, outer - cut, low, outer, low + cut, outer, high - cut, outer - cut, high, inner, high]), // prettier-ignore
});
/** Three galleries a side, each wider than the one ahead of it. */
const galleries = [
  [1600, 2660, 540, 800, -120, 130],
  [2790, 4360, 600, 868, -150, 160],
  [4490, 6260, 660, 921, -170, 185],
].map(([from, to, inner, outer, low, high]) =>
  slab([
    [from, inner, outer - 130, low * 0.5, high * 0.5, 20],
    [from + 110, inner, outer, low, high, 34],
    [to - 50, inner, outer, low, high, 34],
    [to, inner, outer - 60, low * 0.6, high * 0.6, 24],
  ]),
);

/** The seven drives: one in the middle and six around it. */
const DRIVE = 112,
  APART = 250;
const drives: [y: number, z: number][] = [
  [0, 0],
  [APART, 0],
  [APART / 2, APART * 0.866],
  [APART / 2, -APART * 0.866],
];

export function geometry() {
  const h = yard(METRES);
  const paint = (face: number) => (face === 6 || face === 0 ? slate : night);
  lay(h, body, { step: 200, tint: paint, bore: [104, 66] });
  for (const form of [...terraces, keel]) lay(h, form, { step: 200 });
  lay(h, housing, { step: 200, tint: slate });
  for (const form of galleries) lay(h, form, { step: 200, tint: (face) => (face === 4 ? slate : night) });

  // The mouth of the lance: a heavy ring, and steps down to a cold glow.
  const tube = (from: [r: number, s: number], to: [r: number, s: number], tint: number, glow = 0) =>
    h.b.lathe(0, 0, 104 * h.u, [from, to].map(([r, s]) => [r * h.u, 200 - s * h.u]), tint, glow, 'x', 28); // prettier-ignore
  tube([92, 70], [92, 12], slate);
  tube([92, 12], [84, 0], rim);
  tube([84, 0], [66, 0], slate);
  tube([66, 0], [66, 60], night);
  tube([66, 60], [54, 62], slate);
  tube([54, 62], [54, 150], night);
  tube([54, 150], [44, 152], ice.glow, 0.35);
  tube([44, 152], [44, 260], night);
  tube([44, 260], [0.1, 262], slate);
  // Four clamps hold the ring, and a jaw of plates closes the bow under it.
  for (const a of [0.25, 0.75, 1.25, 1.75].map((k) => k * Math.PI))
    plate(h, spot(h, 44, Math.cos(a) * 92, 104 + Math.sin(a) * 92, [0, Math.cos(a), Math.sin(a)]), [[40, 14], [28, 22], [-60, 26], [-60, -26], [28, -22], [40, -14]], [-20, 10], night, { cut: 3 }); // prettier-ignore
  for (const z of [-34, -92])
    plate(h, spot(h, 36, 0, z, [1, 0, 0], [0, 0, 1]), [[22, 96], [-20, 82], [-20, -82], [22, -96]], [-20, 16], slate, { cut: 3 }); // prettier-ignore

  // Armor in large tiles. Small houses stand where no gun looks across them.
  const points = layout(spec.mounts).hardpoints.filter(({ mount, builtIn }) => mount !== 'internal' && !builtIn);
  const free = (s: number, y: number, z: number, room: number) =>
    points.every(({ at }) => Math.hypot(at[0] - 200 + s * h.u, at[1] - y * h.u, at[2] - z * h.u) > room * h.u);
  const inside = (s: number, y: number, z: number) =>
    (z > 250 && s > 1880 && s < 6260 && y < 376) || (z > 180 && s < 1960 && y < 96) || (z < -280 && s > 1790 && s < 6110 && y < 276) || (s > 1600 && s < 6260 && y > 520 && z > -150 && z < 150); // prettier-ignore
  const blocks: [number, number][] = [[60, 896], [912, 1496], [1582, 2684], [2772, 4384], [4472, 6284], [6432, 7050]]; // prettier-ignore
  for (const [i, [from, to]] of blocks.entries())
    tiles(h, body, [0, 1, 5, 6], { seed: `regent-${i}`, from, to, long: 134, wide: 96, lift: 7, skip: inside });
  tiles(h, terraces[0], [1], { seed: 'regent-t0', from: 1964, to: 6176, long: 134, wide: 74, lift: 6, skip: (s, y) => s > 2490 && s < 5910 && y < 258 }); // prettier-ignore
  tiles(h, terraces[1], [1], { seed: 'regent-t1', from: 2544, to: 5856, long: 134, wide: 74, lift: 6, skip: (s, y) => s > 3490 && s < 5610 && y < 166 }); // prettier-ignore
  tiles(h, keel, [0], { seed: 'regent-keel', from: 1874, to: 6026, long: 134, wide: 88, lift: 6 });
  for (const [i, form] of galleries.entries())
    tiles(h, form, [0, 2, 4], { seed: `regent-g${i}`, from: form.knots[1][0] + 4, to: form.knots[2][0] - 4, long: 134, wide: 92, lift: 6 }); // prettier-ignore

  const town = (form: Form, faces: number[], seed: string, from: number, to: number, share: number, tall: number) => {
    const roll = random(`${seed}-lots`);
    tiles(h, form, faces, { seed, from, to, long: 58, wide: 34, lift: tall, skip: (s, y, z) => roll() > share || !free(s, y, z, 62) }); // prettier-ignore
  };
  for (const [i, form] of terraces.entries())
    town(form, [0], `regent-town-${i}`, form.knots[1][0], form.knots[2][0], 0.4, 13);
  town(body, [1, 5, 6], 'regent-town-stern', 6436, 7050, 0.3, 26);
  town(body, [6], 'regent-town-bow', 100, 880, 0.12, 13);
  town(keel, [1], 'regent-town-keel', 1880, 6020, 0.3, 15);
  town(terraces[2], [1], 'regent-town-top', 5080, 5560, 0.4, 20);
  for (const [i, form] of galleries.entries())
    town(form, [2], `regent-town-g${i}`, form.knots[1][0] + 10, form.knots[2][0] - 10, 0.3, 10);
  // The floor of the long trench between the two shells is full of pipes and rooms.
  town(body, [3], 'regent-town-trench', 80, 1490, 0.5, 14);
  town(body, [3], 'regent-town-trench-aft', 6430, 7050, 0.6, 18);

  marks(h, body, [1, 5], { seed: 'regent-marks', from: 120, to: 6260, count: 70, over: 9.6, size: 1.8, mounts: spec.mounts, skip: inside }); // prettier-ignore

  for (const [from, to] of blocks)
    for (const [corner, wide] of [[2, 13], [5, 14], [6, 13], [1, 12]]) edge(h, body, corner, [from, to], wide, 400); // prettier-ignore
  for (const form of [...terraces, keel]) edge(h, form, form === keel ? 2 : 1, [form.knots[1][0], form.knots[2][0]], 10, 600); // prettier-ignore
  edge(h, housing, 1, [44, 1900], 9, 300);
  for (const form of galleries)
    for (const corner of [2, 4]) edge(h, form, corner, [form.knots[0][0], form.knots[3][0]], 12, 400);

  // Coils of the lance show through the housing as rows of cold slots.
  for (const side of sides)
    for (const s of [300, 420, 540, 660, 780, 1020, 1140, 1260, 1380])
      slot(h, spot(h, s, side * (s < 500 ? 80 : 90), s < 500 ? 262 + (s - 300) * 0.16 : 312 + (s - 540) * 0.04, [0, side * 0.92, 0.4]), 40, 7, ice.glow, 0.3); // prettier-ignore

  // Eleven plasma cannons a side lie on the last gallery, each under a cover.
  for (const side of sides)
    for (let i = 0; i < 11; i++) {
      const s = 4720 + 130 * i;
      plate(
        h,
        spot(h, s, side * 836, 185),
        [
          [50, -56],
          [50, 46],
          [-50, 46],
          [-50, -56],
        ],
        [-10, 8],
        slate,
        { cut: 2 },
      );
      hood(h, spot(h, s, side * 822, 193, [0, 0, 1], [0, -side, 0]), 80, 98, 32, 8);
    }

  // The tower: a crown over the bridge, balconies, and a grove of masts.
  feathers(h, terraces[3], [0], { seed: 'regent-tower', from: 4300, to: 5020, long: 120, wide: 40, lift: 5 });
  for (const [z, long, wide] of [
    [618, 700, 262],
    [676, 380, 178],
  ])
    plate(h, spot(h, z < 650 ? 4660 : 4600, 0, z), lozenge(long, wide, 50), [-6, 6], slate, { cut: 3 });
  const crown = spot(h, 4560, 0, 706);
  plate(h, crown, [[96, 26], [70, 48], [-90, 48], [-120, 0], [-90, -48], [70, -48], [96, -26]], [-8, 14], slate, { cut: 4 }); // prettier-ignore
  mast(h, 4720, 0, 706, 58, 6);
  mast(h, 4790, 34, 700, 48, 5, 2);
  mast(h, 4900, 0, 656, 104, 7);
  mast(h, 4980, 56, 656, 84, 6);
  mast(h, 5160, 60, 590, 124, 7);
  mast(h, 5420, 90, 590, 96, 6);
  mast(h, 3640, 80, 590, 72, 5, 2);

  // The frame of the seven drives. Its wall is deep enough to hold their light.
  frame(h, [
    [7404, 486, 376, night],
    [7440, 500, 388, slate],
    [7580, 512, 396, night],
    [7600, 524, 404, rim],
    [7600, 556, 424, slate],
    [7560, 590, 446, slate],
    [7180, 600, 452, night],
    [7120, 560, 420, slate],
    [6980, 540, 400, night],
  ]);
  for (const [y, z] of drives) turbine(h, 7520, y, z, DRIVE, ice);
  // Clamps of armor grip the frame from ahead.
  for (const up of [1, -1])
    for (const y of [-300, -100, 100, 300])
      plate(h, spot(h, 7300, y, up * 450, [0, 0, up]), [[250, 40], [190, 66], [-190, 66], [-230, 30], [-230, -30], [-190, -66], [190, -66], [250, -40]], [-60, 12], night, { cut: 5 }); // prettier-ignore
  for (const side of sides)
    for (const z of [-150, 0, 150])
      plate(h, spot(h, 7300, side * 596, z, [0, side, 0] as Vec3), [[250, 34], [190, 58], [-190, 58], [-230, 26], [-230, -26], [-190, -58], [190, -58], [250, -34]], [-60, 12], night, { cut: 5 }); // prettier-ignore

  seats(h, spec.mounts, { plain: true });
  return h.b.geometry();
}
