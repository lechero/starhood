import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { gauge } from '../docking';
import { barrel, both, finish, tube, turned, U, type P2 } from '../parts';
import {
  airlock,
  all,
  bare,
  beast,
  brand,
  bulkhead,
  cabins,
  claw,
  cover,
  cut,
  dock,
  eye,
  furnace,
  ground,
  guts,
  hide,
  hull,
  iron,
  keep,
  leaf,
  lid,
  moss,
  olive,
  on,
  pipe,
  rust,
  scale,
  scute,
  silo,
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

// The Kristang light cruiser, the humpback of the fleet. The bow is low and
// carries two masers. The armor climbs to one great shoulder a third of the way
// back, with a heavy twin turret at the top of it, and a double row of missile
// doors runs down the long curve of the back to a narrow stern.
const metres = 340;

const body = beast([
  [40, -46, 20, -50, 38, -62, 36, -80, 22, -90, -92],
  [100, -16, 34, -24, 66, -48, 60, -86, 38, -102, -104],
  [180, 40, 46, 28, 100, -16, 88, -84, 56, -110, -112],
  [250, 112, 58, 97, 134, 20, 112, -80, 70, -114, -116],
  [330, 156, 64, 141, 154, 42, 124, -74, 78, -112, -114],
  [430, 150, 62, 136, 148, 40, 118, -68, 76, -106, -108],
  [560, 112, 54, 100, 120, 26, 98, -60, 64, -90, -92],
  [700, 72, 46, 62, 90, 10, 76, -50, 50, -72, -74],
  [830, 48, 40, 40, 70, 0, 60, -42, 40, -56, -58],
  [880, 46, 40, 38, 70, 0, 60, -42, 40, -56, -58],
]);
const stern = beast([
  [806, 34, 50, 30, 76, 12, 76, -34, 54, -46, -50],
  [850, 58, 84, 53, 118, 28, 118, -44, 88, -62, -66],
  [930, 58, 84, 53, 118, 28, 118, -44, 88, -62, -66],
  [952, 54, 80, 49, 112, 26, 112, -42, 84, -58, -62],
]);

function geometry() {
  const b = yard(metres);
  const muzzles: Vec3[] = [];
  hull(b, body, hide, { step: 34 });
  lid(b, body, 40, soot);
  hull(b, stern, hide, { step: 50 });
  lid(b, stern, 806, hide);
  lid(b, stern, 952, soot);

  // ---- The turret on the shoulder, on a tower of its own. Under it is the
  // bridge, with one long window on each side of the slope.
  const tower = keep(b, [[104, 236, 470, 74], [138, 266, 440, 66], [152, 280, 424, 62], [168, 296, 408, 52]], iron, { cut: 26, grain: 0.7, busy: 0.7 });
  for (const f of tower.slice(0, 2)) {
    const [, u, , v] = all(f);
    cabins(b, f, [u * 0.16, u * 0.84, v * 0.12, v * 0.62], 3, { seed: 4 });
  }
  const [, wide, , high] = all(tower[2]);
  leaf(b, tower[2], [wide * 0.02, wide * 0.98, high * 0.5, high * 0.68], 1.2, soot);
  for (let i = 0; i < 6; i++) leaf(b, tower[2], [wide * (0.04 + i * 0.155), wide * (0.18 + i * 0.155), high * 0.53, high * 0.65], 1.5, eye, { glow: 1.4, flat: true });
  muzzles.push(...skull(b, 350, 0, 170, 56, { reach: 3.6, paint: scale, trim: moss }));

  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    // ---- The head, low and flat, with a maser in each corner of the mouth.
    muzzles.push(barrel(b, 150, side * 27, -76, 12, 150, steel, { lit: eye, n: 12 }));
    turned(b, side * 27, -76, [[132, 19], [66, 18], [58, 13]], iron, { n: 10 });
    scute(b, body, 44, 152, q(0.04, 1.9), moss, { rise: [3, 11], spike: 26, tip: 0.94, lead: 0, thick: 4 });
    scute(b, body, 132, 226, q(0.04, 1.9), scale, { rise: [4, 17], spike: 34, tip: 0.94, sharp: 1.4, kick: 10, thick: 4 });
    tile(b, body, 84, 128, side * 2.08, side * 2.24, 3, eye, { glow: 1.6 });
    tile(b, body, 136, 146, side * 2.1, side * 2.24, 2.4, eye, { glow: 1.1 });
    scute(b, body, 70, 210, q(2.34, 3.3), scale, { rise: [3, 7], spike: 22, tip: 0.4, thick: 3 });
    claw(b, [[270, side * 116, -70], [180, side * 100, -92], [96, side * 74, -104], [34, side * 52, -106]], [[24, 50], [26, 50], [18, 32], [3, 5]], moss, { bands: 5, trim: scale });
    claw(b, [[250, side * 126, -64], [176, side * 112, -84], [112, side * 88, -96]], [[9, 28], [11, 30], [3, 7]], olive, { bands: 3, trim: moss });

    // ---- The hump: great overlapping shoulder plates, three deep.
    for (const [s0, s1, paint] of [
      [204, 294, scale],
      [268, 372, hide],
      [346, 456, scale],
      [430, 540, hide],
      [514, 624, scale],
    ])
      scute(b, body, s0, s1, q(1.02, 1.86), paint, { rise: [4, 20], spike: 32, tip: 0.66, sharp: 1.5, kick: 10, thick: 5 });
    for (const [s0, s1, paint, out] of [
      [192, 300, moss, 40],
      [276, 388, side > 0 ? moss : bare, 54],
      [362, 478, olive, 54],
      [452, 568, moss, 46],
      [544, 654, moss, 38],
      [630, 736, scale, 30],
    ]) {
      scute(b, body, s0, s1, q(1.7, 2.62), paint, { rise: [4, 21], spike: 42, tip: 0.36, sharp: 1.6, kick: 14, thick: 5 });
      const [, y, z] = on(body, s1, side * 2);
      thorn(b, on(body, s1 - 56, side * 1.98, 14), on(body, s1 + 2, side * 1.98, 20), [s1 + 66, y + side * out, z + 24], 12, iron, { bend: 8 });
    }
    // Skirts hang down the flank, each to a point.
    for (const [s0, s1, paint] of [
      [226, 316, scale],
      [324, 420, scale],
      [428, 524, side > 0 ? rust : scale],
      [532, 624, scale],
    ])
      scute(b, body, s0, s1, q(2.66, 3.96), paint, { rise: [4, 8], spike: 18, tip: 0.8, thick: 4 });
    slits(b, body, 244, 304, side * 2.92, 3);
    slits(b, body, 340, 408, side * 2.92, 3);
    slits(b, body, 548, 614, side * 2.92, 3);
    vent(b, body, 440, 510, side * 2.94, side * 3.3, 7);

    // ---- The missile doors, down the back from the turret to the drives.
    cover(b, body, 470, 808, side * 0.02, side * 1.0, hide, { seed: 8, busy: 0 });
    for (let i = 0; i < 9; i++) {
      const s = 450 + i * 40,
        f = ground(b, body, s - 3, s + 33, side * 0.14, side * 0.93, { lift: 1 });
      silo(b, f, all(f), i % 4 === 2 ? olive : i % 3 ? scale : moss, { open: (i * 2 + (side > 0 ? 1 : 0)) % 7 === 3, seed: i });
      scute(b, body, s - 6, s + 32, q(1.03, 1.3), scale, { rise: [7, 13], spike: 7, thick: 4, rows: 1 });
    }

    // ---- The narrow tail: pipes and machinery in the open.
    guts(b, body, 650, 806, side * 2.1, side * 3.8, 21 + side);
    pipe(b, body, 636, 820, side * 2.5, 6, steel);
    pipe(b, body, 636, 820, side * 2.9, 4, worn);
    pipe(b, body, 636, 820, side * 3.4, 5, rust);
    claw(b, [[640, side * 96, -34], [730, side * 100, -46], [820, side * 102, -30], [858, side * 108, -16]], [[16, 26], [18, 30], [18, 30], [14, 26]], scale, { bands: 6, trim: iron });

    // ---- One housing for the two furnaces.
    furnace(b, 1000, side * 57, -3, cut(100, 92, 0.18), 74, { bars: 3 });
    scute(b, stern, 838, 948, q(0.06, 1.9), side > 0 ? moss : olive, { rise: [3, 14], spike: 22, tip: 0.6, sharp: 1.3, thick: 4.6 });
    scute(b, stern, 838, 946, q(2.05, 2.95), scale, { rise: [3, 12], spike: 20, thick: 4.6 });
    scute(b, stern, 838, 944, q(3.06, 4.94), scale, { rise: [3, 8], spike: 12, thick: 4 });
    vent(b, stern, 858, 926, side * 2.3, side * 2.7, 6);
    thorn(b, on(stern, 860, side * 2, 8), on(stern, 938, side * 2, 12), [1001, side * 176, 76], 13, iron, { bend: 10 });
    spitter(b, 984, side * 56, -62, 12, 40);
    // The throat under the head, and the belly aft of the plates.
    cover(b, body, 56, 212, side * 3.36, side * 4.94, hide, { seed: 5 });
    cover(b, body, 742, 806, side * 3.86, side * 4.94, hide, { seed: 6 });
    cover(b, body, 306, 656, side * 3.98, side * 4.07, iron, { seed: 7 });
    brand(b, body, 104, side * 1.45, 8);
    brand(b, stern, 896, side * 1.5, 10);
    airlock(b, 524, side * 113, -20, [side, 0]);
    stinger(b, body, 238, side * 1.4);
    stinger(b, body, 420, side * 1.5);
    stinger(b, body, 610, side * 1.5);
    stinger(b, body, 720, side * 1.7);
    stinger(b, body, 270, side * 3.6);
  });
  spitter(b, 984, 0, -62, 12, 40);
  scute(b, body, 196, 290, [-1.0, 1.0], moss, { rise: [4, 16], spike: 20, sharp: 1.3, thick: 5 });
  // The clamp of the star carrier takes this one by the belly.
  dock(b, 470, -103, gauge(metres), -1);
  for (const [s0, s1] of [[210, 300], [306, 396], [560, 650], [656, 760]])
    for (const side of [-1, 1]) scute(b, body, s0, s1, [side * 4.08, side * 4.92], scale, { rise: [3, 5], thick: 3, rows: 1 });
  thorn(b, [214, 0, -112], [282, 0, -114], [326, 0, -140], 12, iron, { bend: 6 });
  both((side) => tube(b, [[806, side * 20, 40], [820, side * 24, 88], [852, side * 25, 120]], [1.6, 0.4], steel, { n: 5 }));
  thorn(b, [842, 0, 64], [920, 0, 66], [992, 0, 128], 13, iron, { bend: 10 });
  bulkhead(b, 952.6, [-50, 50, 26, 46], -1, { seed: 3 });
  bulkhead(b, 952.6, [-78, 78, -58, -46], -1, { seed: 4 });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 1, plates: [7.6, 3.6], gloss: 0.7, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [
    [57 * U, -3 * U, 34, -194],
    [56 * U, -62 * U, 9, -194],
  ],
  close: [
    { label: 'Turret', pose: [66, 0, 62, 0.8, 1.05, 190] },
    { label: 'Missile doors', pose: [-34, 0, 40, -0.55, 0.8, 170] },
  ],
  guns: { name: 'Heavy turret and masers', bolt: 'pulse', color: 0xd4ff4e },
};
