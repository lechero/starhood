import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { both, finish, type HullBuilder, tube, turned, U, type P2, type P3 } from '../parts';
import {
  all,
  bare,
  beast,
  blades,
  brand,
  bulkhead,
  bundle,
  claw,
  cover,
  curveOf,
  cut,
  dock,
  eye,
  fire,
  furnace,
  ground,
  guts,
  hide,
  housing,
  hull,
  iron,
  lid,
  moss,
  olive,
  on,
  pipe,
  pit,
  railgun,
  rust,
  scale,
  scute,
  skull,
  slits,
  soot,
  spitter,
  steel,
  stinger,
  thorn,
  tile,
  vent,
  worn,
  yard,
} from '../kit-kristang';

// The Kristang destroyer: too many guns on too small a hull. Three long
// railguns reach out ahead of a small armored head. Behind it the hull is
// little more than a spine inside open ribs, with a missile pod hung on each
// side, and the last quarter is two square furnaces. The ribs close under her on
// a breastbone, and the docking collar sits in the middle of it.
const metres = 260;

const body = beast([
  [176, 18, 18, 14, 34, -4, 30, -28, 18, -40, -42],
  [230, 38, 28, 32, 58, 4, 50, -38, 32, -54, -56],
  [320, 58, 38, 50, 84, 12, 72, -46, 46, -66, -68],
  [410, 64, 40, 56, 90, 16, 76, -48, 48, -70, -72],
  [450, 60, 34, 52, 66, 16, 58, -40, 38, -58, -60],
  [500, 56, 26, 48, 48, 14, 44, -30, 28, -44, -46],
  [690, 56, 26, 48, 48, 14, 44, -30, 28, -44, -46],
  [740, 78, 56, 70, 98, 18, 90, -52, 60, -74, -76],
  [880, 84, 60, 76, 106, 18, 96, -56, 64, -80, -82],
  [920, 74, 54, 66, 92, 18, 84, -48, 56, -70, -72],
]);
const block = (side: number) =>
  beast(
    [
      [716, 40, 30, 36, 46, 20, 46, -20, 30, -36, -40],
      [756, 78, 50, 74, 68, 52, 68, -52, 50, -74, -78],
      [890, 80, 50, 76, 70, 54, 70, -54, 50, -76, -80],
      [930, 76, 48, 72, 67, 51, 67, -51, 48, -72, -76],
    ],
    side * 92,
    2,
  );
const over = 92,
  under = -58;

function pods(b: HullBuilder, side: number) {
  const y = side * 152,
    z = -14;
  housing(b, [[372, 58, 68, y, z], [384, 66, 78, y, z], [610, 66, 78, y, z], [654, 44, 52, y, z + 4]], iron, { cap: soot, cut: 9 });
  // Six tubes a side. The rounds sit bare in them, noses out.
  for (const v of [-15, 15])
    for (const u of [-23, 0, 23]) {
      turned(b, y + v, z + u, [[374, 11], [366, 11], [366, 8.6], [373, 8]], steel, { n: 10, cap: pit });
      turned(b, y + v, z + u, [[371, 6.4], [366, 5], [361, 2], [359.6, 0.4]], v * side > 0 && u > 0 ? worn : rust, { n: 8 });
    }
  // Lid plates, and the arms that hold the pod off the ribs.
  for (const [s0, s1, paint] of [[388, 470, moss], [476, 556, side > 0 ? moss : bare], [562, 622, scale]]) {
    housing(b, [[s0, 58, 7, y, z + 42], [s1, 58, 7, y, z + 45]], paint, { cut: 2 });
    housing(b, [[s0, 6, 58, y + side * 35, z], [s1, 6, 58, y + side * 37, z]], paint === bare ? scale : paint, { cut: 2 });
  }
  // The blast doors at the back of the tubes.
  bulkhead(b, 654.6, [y - 17, y + 17, z - 15, z + 23], -1, { seed: 2 });
  thorn(b, [560, y + side * 34, z - 14], [630, y + side * 34, z - 14], [706, y + side * 66, z - 26], 10, iron, { bend: 6 });
  for (const s of [424, 520, 604]) {
    tube(b, [[s - 14, side * 44, 18], [s, side * 92, 14], [s, side * 124, 6]], [9, 7], steel, { n: 6 });
    tube(b, [[s + 10, side * 40, -26], [s + 8, side * 122, -34]], 4, worn, { n: 5 });
  }
}

function geometry() {
  const b = yard(metres, { grain: 8, busy: 0.8 });
  const muzzles: Vec3[] = [];
  hull(b, body, hide, { step: 40 });
  lid(b, body, 176, soot);
  lid(b, body, 920, soot);

  // ---- The claws: two railguns below and one above, all longer than the head.
  both((side) => muzzles.push(railgun(b, 404, side * 50, under, 38, 404, { paint: scale, clamps: 5 })));
  muzzles.push(railgun(b, 470, 0, over, 40, 424, { paint: scale, clamps: 5 }));
  // Two masers through the snout.
  housing(b, [[190, 58, 34, 0, -12], [166, 48, 26, 0, -12]], iron, { cap: soot });
  both((side) => muzzles.push(...bundle(b, 172, side * 12, -12, 7, 46, [[0, 0]])));
  // The cradle of the upper gun: a breech block on two pairs of legs.
  housing(b, [[494, 40, 36, 0, over], [476, 58, 54, 0, over], [398, 58, 54, 0, over], [374, 46, 44, 0, over]], moss, { cap: soot });
  housing(b, [[470, 30, 10, 0, over + 30], [404, 34, 12, 0, over + 30]], scale);
  thorn(b, [420, 0, over + 32], [474, 0, over + 32], [548, 0, over + 78], 11, iron, { bend: 8 });
  both((side) => {
    claw(b, [[300, side * 24, 46], [310, side * 24, 72], [318, side * 12, over - 10]], [[16, 26], [14, 22], [10, 16]], iron, { up: [1, 0, 0] });
    claw(b, [[430, side * 34, 50], [434, side * 32, 74], [436, side * 20, over - 8]], [[18, 40], [16, 34], [12, 26]], iron, { up: [1, 0, 0] });
  });

  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    // ---- The head: little armor, all of it in front.
    scute(b, body, 180, 282, q(0.05, 1.62), moss, { rise: [3, 9], spike: 22, tip: 0.94, lead: 0, thick: 3.4 });
    scute(b, body, 262, 366, q(0.9, 1.84), scale, { rise: [3, 15], spike: 40, tip: 0.9, sharp: 1.4, kick: 10, thick: 3.6 });
    scute(b, body, 344, 446, q(0.7, 1.84), moss, { rise: [4, 16], spike: 34, tip: 0.9, sharp: 1.4, kick: 10, thick: 3.6 });
    tile(b, body, 206, 250, side * 1.76, side * 1.87, 2.6, eye, { glow: 1.6 });
    tile(b, body, 258, 270, side * 1.79, side * 1.87, 2, eye, { glow: 1.1 });
    scute(b, body, 196, 330, q(2.03, 3.1), scale, { rise: [2, 6], spike: 24, tip: 0.3, thick: 3 });
    scute(b, body, 326, 430, q(2.03, 3.1), side > 0 ? rust : scale, { rise: [3, 9], spike: 30, tip: 0.3, thick: 3 });
    thorn(b, on(body, 300, side * 1.95, 8), on(body, 364, side * 1.95, 12), [452, side * 146, 48], 11, iron, { bend: 8 });
    // The breeches of the lower guns, with a plate on the outer face.
    housing(b, [[424, 40, 38, side * 52, under], [410, 54, 52, side * 52, under], [306, 54, 52, side * 52, under], [282, 44, 44, side * 51, under]], iron, { cap: soot });
    housing(b, [[416, 6, 42, side * 81, under], [298, 5, 38, side * 80, under]], moss, { cut: 2 });
    housing(b, [[416, 40, 6, side * 52, under - 28], [298, 36, 5, side * 52, under - 27]], scale, { cut: 2 });
    thorn(b, [360, side * 52, under - 28], [416, side * 52, under - 28], [468, side * 66, under - 50], 9, iron, { bend: 5 });

    // ---- The open ribs, with the feed lines and the shot hoists inside them.
    for (let i = 0; i < 7; i++) {
      const s = 462 + i * 40,
        w = 84 + 10 * Math.sin((i / 6) * Math.PI);
      const path: P3[] = [
        [s, side * 10, 78],
        [s + 5, side * w * 0.62, 78],
        [s + 10, side * w, 42],
        [s + 6, side * w * 1.02, -10],
        [s - 6, side * w * 0.92, -54],
        [s - 14, side * 66, -80],
      ];
      claw(b, curveOf(path, 2), [[17, 13], [16, 12], [14, 12], [13, 11], [12, 10]], i % 3 === 1 ? moss : scale, { up: [1, 0, 0], edge: steel });
    }
    pipe(b, body, 452, 740, side * 1.5, 5, steel);
    pipe(b, body, 452, 740, side * 2.3, 6, rust);
    pipe(b, body, 452, 740, side * 2.8, 4, worn);
    guts(b, body, 500, 690, side * 1.1, side * 3.6, 11 + side);
    for (let i = 0; i < 4; i++) tile(b, body, 482 + i * 56, 502 + i * 56, side * 2.44, side * 2.6, 3, fire, { glow: 0.9 });
    pods(b, side);

    // ---- The furnaces and their housings.
    const box = block(side);
    hull(b, box, hide, { step: 60 });
    lid(b, box, 716, iron);
    lid(b, box, 930, soot);
    furnace(b, 1000, side * 92, 2, cut(130, 142, 0.14), 86, { bars: 4 });
    for (const [s0, s1, paint] of [
      [744, 836, scale],
      [818, 924, side > 0 ? moss : olive],
    ]) {
      scute(b, box, s0, s1, [-1.9, 1.9], paint, { rise: [3, 13], spike: 18, sharp: 1.3, kick: 5, thick: 4 });
      scute(b, box, s0 + 6, s1, q(2.06, 2.94), paint === scale ? moss : scale, { rise: [3, 12], spike: 18, sharp: 1.3, thick: 4 });
      scute(b, box, s0 + 6, s1, [3.1, 4.94], scale, { rise: [2, 7], spike: 10, thick: 3 });
      scute(b, box, s0 + 6, s1, [-4.94, -3.1], scale, { rise: [2, 7], spike: 10, thick: 3 });
    }
    vent(b, box, 760, 826, side * 2.3, side * 2.7, 6);
    thorn(b, on(box, 850, side * 1.95, 10), on(box, 914, side * 1.95, 13), [1000, side * 196, 118], 12, iron, { bend: 10 });
    thorn(b, on(box, 850, side * 3.05, 6), on(box, 914, side * 3.05, 8), [990, side * 192, -92], 11, iron, { bend: -8 });
    cover(b, box, 720, 752, side * 0.1, side * 3.9, hide, { seed: 4, busy: 0.3 });
    brand(b, box, 780, side * 1.45, 6);
    stinger(b, body, 430, side * 1.5);
    stinger(b, box, 790, side * 1.2);
  });
  // ---- The spine: a row of vertebrae that carry the ribs.
  for (let i = 0; i < 7; i++) {
    const s = 462 + i * 40;
    housing(b, [[s - 13, 20, 24, 0, 68], [s + 15, 30, 32, 0, 72]], i % 2 ? iron : scale, { cut: 5 });
    if (i > 1) thorn(b, [s - 10, 0, 84], [s + 14, 0, 86], [s + 46, 0, 122 - i * 2], 8, iron, { bend: 5 });
  }
  slits(b, body, 356, 400, 2.5);
  slits(b, body, 356, 400, -2.5);

  // A maser mount under the chin, and one on the back that looks aft.
  muzzles.push(...skull(b, 336, 0, -76, 27, { flip: true, reach: 3 }));
  skull(b, 886, 0, 90, 26, { aim: -1, reach: 1.8 });
  // The breastbone, hung from the spine by four hoists.
  dock(b, 584, -93, gauge(metres), -1, { deep: 0.6 });
  for (let i = 0; i < 4; i++) {
    const s = 494 + i * 60;
    housing(b, [[s - 11, 34, 40, 0, -58], [s + 11, 34, 40, 0, -58]], i % 2 ? iron : hide, { cut: 6, plain: true });
    both((side) => tube(b, [[s + 20, side * 26, -36], [s + 24, side * 40, -56], [s + 18, side * 52, -78]], 4, i % 2 ? rust : worn, { n: 5 }));
  }
  // The back between the furnaces: two plates and a bed of coolers.
  scute(b, body, 736, 806, [-1.1, 1.1], moss, { rise: [3, 11], spike: 14, sharp: 1.2, thick: 4 });
  const bed = ground(b, body, 814, 862, -0.7, 0.7);
  blades(b, bed, all(bed, 1), 7, 2.2);
  // Between the furnaces: a tail block with four small thrusters.
  housing(b, [[900, 40, 120, 0, 0], [962, 34, 100, 0, 0]], iron, { cap: soot });
  for (const z of [-30, 0, 30]) spitter(b, 978, 0, z, 11, 22);
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.9, plates: [9, 4.4], gloss: 0.7, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [[92 * U, 2 * U, 44, -193]],
  close: [
    { label: 'Railguns', pose: [120, 0, 0, 0.85, 1.12, 210] },
    { label: 'Ribs', pose: [-28, 22, 4, 0.55 + Math.PI, 1.1, 170] },
  ],
  guns: { name: 'Three railguns', bolt: 'rail', color: 0xff8a50 },
};

