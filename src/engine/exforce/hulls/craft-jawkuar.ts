import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { at, barrel, both, finish, type HullBuilder, tube, turned, U, type P2, type P3 } from '../parts';
import {
  all,
  bare,
  beast,
  bulkhead,
  clad,
  claw,
  cut,
  eye,
  faceOf,
  furnace,
  ground,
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
  port,
  rust,
  scale,
  scute,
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

// The Jawkuar, the craft the Kristang send when somebody is waiting for them on
// the ground. A flat armored wedge built around one cannon, with missile racks
// in the wing stubs and four engines in a tight square.
//
// Thirty-four metres long, so a metre is 29 thousandths and a person 53.

const metres = 34;
const body = beast([
  [112, 12, 38, 6, 72, -10, 68, -42, 46, -56, -58],
  [190, 30, 52, 22, 104, -3, 98, -48, 64, -65, -67],
  [330, 50, 70, 40, 138, 8, 130, -54, 84, -72, -74],
  [560, 66, 84, 56, 166, 16, 156, -56, 98, -76, -78],
  [760, 66, 84, 56, 170, 18, 158, -54, 98, -72, -74],
  [910, 58, 76, 48, 154, 14, 142, -42, 90, -54, -56],
]);
// The door in each flank, and the ground under the skids.
const door = { front: 372, back: 536, floor: -50 };
const footing = -122;

// The troop bay runs straight through from one door to the other.
function bay(b: HullBuilder) {
  const { front, back, floor } = door;
  const v = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];
  const inner = (s: number) => [-2, -1, 0, 1, 2].map((q) => on(body, s, q, -7)).map(([a, y, z]) => v(a, y, z));
  const [a, c] = [inner(front), inner(back)];
  const sill = (s: number, side: number) => side * (Math.abs(on(body, s, 3)[1]) - 2);
  for (let i = 0; i < 4; i++) b.quad(a[i], c[i], c[i + 1], a[i + 1], hide, 0.3);
  b.quad(v(front, sill(front, -1), floor), v(back, sill(back, -1), floor), v(back, sill(back, 1), floor), v(front, sill(front, 1), floor), iron, 0.25);
  for (const [s, top] of [[front, a], [back, c]] as const) {
    const foot = [-1, -0.5, 0, 0.5, 1].map((k) => v(s, sill(s, 1) * k, floor));
    for (let i = 0; i < 4; i++) b.quad(foot[i], foot[i + 1], top[i + 1], top[i], steel, 0.35);
  }
  // Seats back to back down the middle, with a rail of lamps above.
  for (let i = 0; i < 4; i++) {
    const s = front + 30 + i * 35;
    b.box(at(s), 0, -30 * U, 24 * U, 40 * U, 6 * U, rust);
    b.box(at(s), 0, -8 * U, 24 * U, 6 * U, 50 * U, i % 2 ? moss : iron, 0.15);
  }
  both((side) => {
    b.box(at((front + back) / 2), side * 46 * U, 36 * U, 130 * U, 5 * U, 4 * U, 0xffd9a0, 1.7);
    // Rifle lockers at both ends.
    b.box(at(front + 5), side * 78 * U, -18 * U, 8 * U, 44 * U, 52 * U, soot);
    b.box(at(back - 5), side * 78 * U, -18 * U, 8 * U, 44 * U, 52 * U, moss, 0.15);
  });
}

// A door in two leaves. The first falls to the ground as a ramp, and the second
// stands up at its foot for the troops to shelter behind.
function dropped(b: HullBuilder, side: number) {
  const { front, back, floor } = door,
    sill = Math.abs(on(body, (front + back) / 2, 3)[1]),
    foot = sill + 74;
  const v = (s: number, y: number, z: number): Vec3 => [at(s), side * y * U, z * U];
  const slab = (s: number) => [v(s, sill - 2, floor), v(s, foot, footing + 8), v(s, foot, footing), v(s, sill - 2, floor - 9)];
  b.loft([slab(front + 4), slab(back - 4)], steel, worn);
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    b.box(at((front + back) / 2), side * (sill + (foot - sill) * t) * U, (floor + (footing + 8 - floor) * t + 1) * U, 140 * U, 4 * U, 2 * U, soot);
  }
  // The shield, with two firing slots and a brace behind each end.
  const wall = (s: number) => [v(s, foot - 2, footing + 2), v(s, foot + 9, footing + 2), v(s, foot + 14, footing + 60), v(s, foot + 6, footing + 62)];
  b.loft([wall(front + 4), wall(front + 40), wall(back - 40), wall(back - 4)], moss, worn);
  for (const s of [front + 46, back - 46]) b.box(at(s), side * (foot + 9) * U, (footing + 46) * U, 26 * U, 14 * U, 5 * U, pit);
  for (const s of [front + 10, back - 10]) tube(b, [[s, side * (foot + 4), footing + 48], [s, side * (foot - 34), footing + 30]], 2.6, worn, { n: 5 });
}

// Short legs with skids, two a side.
function gear(b: HullBuilder) {
  both((side) => {
    for (const [s, y] of [[250, 58], [700, 86]]) {
      tube(b, [[s, side * y, -66], [s + 8, side * (y + 8), footing + 10]], [9, 7], steel, { n: 6 });
      tube(b, [[s + 44, side * y, -66], [s + 14, side * (y + 6), footing + 22]], 4, worn, { n: 5 });
      housing(b, [[s - 40, 12, 5, side * (y + 8), footing + 7], [s - 26, 24, 10, side * (y + 8), footing + 5], [s + 40, 24, 10, side * (y + 8), footing + 5], [s + 52, 12, 5, side * (y + 8), footing + 7]], iron);
    }
  });
}

// The missile rack of one wing. It lies in the wing until it is wanted.
function rack(b: HullBuilder, side: number, out: boolean) {
  const y = side * 208;
  if (!out) {
    housing(b, [[566, 40, 14, y, 8], [586, 60, 32, y, 10], [716, 60, 32, y, 10], [736, 44, 18, y, 8]], olive, { cut: 8 });
    // Two doors over the rounds, with their hinges and a red lamp.
    for (const [s0, s1] of [[592, 648], [654, 710]]) {
      b.box(at((s0 + s1) / 2), y * U, 26.8 * U, (s1 - s0) * U, 44 * U, 1.8 * U, moss);
      for (const s of [s0 + 12, s1 - 12]) b.box(at(s), y * U, 28.2 * U, 5 * U, 38 * U, 1.6 * U, iron);
      b.box(at((s0 + s1) / 2), (y + side * 16) * U, 28 * U, 6 * U, 4 * U, 1 * U, 0xff2a12, 1.5);
    }
    return;
  }
  housing(b, [[566, 58, 12, y, 0], [736, 58, 12, y, 0]], pit, { cut: 3 });
  for (const s of [612, 690]) {
    tube(b, [[s, y - side * 14, 2], [s - 8, y - side * 10, 48]], 5, steel, { n: 6 });
    tube(b, [[s + 26, y + side * 8, 2], [s - 4, y - side * 8, 40]], 3, worn, { n: 5 });
  }
  housing(b, [[568, 84, 56, y, 74], [578, 90, 62, y, 74], [712, 90, 62, y, 74], [724, 70, 42, y, 74]], moss, { cut: 9, cap: soot, grain: 0.6 });
  for (const v of [-26, 0, 26])
    for (const u of [-13, 13]) turned(b, y + v, 74 + u, [[580, 9.4], [562, 9.4], [550, 6.4], [540, 0.6]], v ? bare : rust, { n: 7 });
}

type Look = 'flight' | 'landed' | 'armed';

function build(look: Look) {
  const b = yard(metres, { grain: 2.8, busy: 0.8 });
  const muzzles: Vec3[] = [];
  const open = look === 'landed';
  if (open) {
    hull(b, body, hide, { band: [0, 2], step: 90 });
    hull(b, body, hide, { band: [3, 5], step: 90 });
    hull(b, body, hide, { band: [2, 3], to: door.front, step: 90 });
    hull(b, body, hide, { band: [2, 3], from: door.back, step: 90 });
    bay(b);
    gear(b);
  } else hull(b, body, hide, { step: 90 });
  lid(b, body, 112, soot);
  lid(b, body, 910, soot);

  // The cannon, in a square cradle that runs back under the cockpit. Rails and
  // clamps hold the barrel, and the brake at its mouth is as wide as a door.
  muzzles.push(barrel(b, 230, 0, -20, 24, 230, steel, { n: 12, lit: 0xff8a50 }));
  housing(b, [[42, 56, 52, 0, -20], [34, 70, 62, 0, -20], [10, 70, 62, 0, -20], [3, 58, 52, 0, -20]], iron, { cut: 17, cap: soot });
  both((side) => b.box(at(22), side * 35.4 * U, -20 * U, 14 * U, 1.6 * U, 26 * U, pit));
  for (const s of [66, 88]) housing(b, [[s + 9, 62, 58, 0, -20], [s, 62, 58, 0, -20]], scale, { cut: 13 });
  housing(b, [[140, 88, 74, 0, -20], [106, 78, 68, 0, -20]], iron, { cut: 14, cap: soot });
  // Two recoil tubes beside the barrel, and the cables that feed it.
  both((side) => {
    tube(b, [[104, side * 26, 6], [40, side * 26, 6]], 5, steel, { n: 7 });
    tube(b, [[116, side * 34, -38], [84, side * 37, -44], [48, side * 30, -44]], 3, rust, { n: 5 });
  });
  // Jaws of plate over and under the barrel.
  scute(b, body, 214, 84, [-0.98, 0.98], moss, { rise: [4, 15], spike: -24, lead: 0, thick: 5, band: 6, rows: 2 });
  for (const e of [-1, 1]) scute(b, body, 250, 92, [e * 3.05, e * 4.96], scale, { rise: [3, 10], spike: -16, tip: 0.9, lead: 0, thick: 5, band: 6, rows: 2 });

  // The back: wide low scales down to the engines.
  for (const [s0, s1, paint] of [
    [356, 512, moss],
    [474, 640, scale],
    [600, 770, moss],
    [730, 902, scale],
  ])
    scute(b, body, s0, s1, [-1.94, 1.94], paint, { rise: [3, 13], spike: 36, sharp: 1.4, kick: 5, thick: 4, band: 6, rows: 2 });
  // The cockpit is a low steel brow with a band of slits, not a window.
  housing(b, [[230, 92, 34, 0, 42], [240, 106, 38, 0, 46], [330, 110, 38, 0, 60], [396, 74, 18, 0, 66]], scale, { cut: 9 });
  housing(b, [[214, 84, 7, 0, 63], [246, 92, 12, 0, 67], [330, 84, 12, 0, 81], [370, 50, 8, 0, 80]], olive, { cut: 3 });
  for (const y of [-29, -10, 10, 29]) b.box(at(229.4), y * U, 51 * U, 3 * U, 15 * U, 7 * U, eye, 1.4);
  // Posts between the slits, and a periscope on the roof.
  for (const y of [-19.5, 0, 19.5]) b.box(at(228.6), y * U, 51 * U, 4 * U, 2.6 * U, 10 * U, iron);
  housing(b, [[292, 16, 12, 0, 92], [300, 20, 16, 0, 94], [322, 18, 12, 0, 92]], steel, { plain: true, cap: soot });
  b.box(at(291.4), 0, 93 * U, 1 * U, 9 * U, 5 * U, eye, 1.5);

  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    // The face of the wedge.
    scute(b, body, 116, 250, q(1.04, 1.96), scale, { rise: [3, 10], spike: 24, thick: 4, band: 6, rows: 2 });
    scute(b, body, 220, 380, q(1.04, 1.96), side > 0 ? rust : hide, { rise: [3, 11], spike: 26, thick: 4, band: 6, rows: 2 });
    scute(b, body, 114, 240, q(2.05, 2.94), moss, { rise: [3, 9], spike: 22, thick: 4, band: 6, rows: 2 });
    scute(b, body, 216, 362, q(2.05, 2.94), side > 0 ? scale : bare, { rise: [3, 9], spike: 0, thick: 4, band: 6, rows: 2 });
    for (const [s0, s1] of [[232, 372], [350, 520], [500, 740], [720, 904]]) scute(b, body, s0, s1, q(3.06, 4.94), scale, { rise: [2, 7], spike: 18, thick: 3, band: 5, rows: 2 });
    // Two masers in the cheeks, back from the cannon.
    muzzles.push(barrel(b, 230, side * 74, -28, 8.5, 146, steel, { n: 8, lit: eye }));
    claw(b, [[260, side * 94, -36], [180, side * 86, -34], [112, side * 66, -30]], [[32, 44], [24, 34], [6, 10]], iron);

    if (open) dropped(b, side);
    else {
      tile(b, body, door.front, door.back, side * 2.03, side * 2.98, 5, iron, { bevel: 4 });
      // The upper leaf is the shield, and has its two firing slots already.
      const leaves = ground(b, body, door.front + 8, door.back - 8, side * 2.08, side * 2.94, { lift: 5 }),
        [, l, , w] = all(leaves);
      port(b, leaves, [0, l * 0.49, 0, w], moss);
      port(b, leaves, [l * 0.51, l, 0, w], moss);
    }
    // The frame round the door, in rubbed steel.
    for (const s of [door.front - 6, door.back - 2]) tile(b, body, s, s + 8, side * 2.03, side * 2.98, 9, worn, { bevel: 2 });

    scute(b, body, 560, 720, q(2.05, 2.94), scale, { rise: [3, 9], spike: 22, thick: 4, band: 6, rows: 2 });
    scute(b, body, 696, 900, q(2.05, 2.94), moss, { rise: [3, 10], spike: 22, thick: 4, band: 6, rows: 2 });

    // The wing stub: a thick plate with the rack in it and a blade at the tip.
    const rib = (y: number, lead: number, trail: number, z: number, thick: number): Vec3[] =>
      [
        [lead, 0],
        [lead + 40, thick],
        [trail - 20, thick * 0.8],
        [trail, 0],
        [trail - 20, -thick * 0.8],
        [lead + 40, -thick],
      ].map(([s, u]) => [at(s), side * y * U, (z + u) * U]);
    const ribs = [rib(150, 520, 800, 10, 18), rib(206, 546, 778, 6, 13), rib(244, 590, 768, 2, 9)];
    b.loft(ribs, scale, worn);
    for (const [i, k, up] of [[1, 2, 1], [4, 5, -1]]) {
      const f = faceOf(b, ribs.map((r) => [r[i], r[k]]), [0, 0, up]);
      clad(b, f, scale, { grain: 0.8, busy: up < 0 ? 0.8 : 0, seed: i }, all(f, 0.14));
    }
    b.box(at(620), side * 255 * U, 0, 12 * U, 4 * U, 5 * U, eye, 1.6);
    const tip: P3[] = [[560, side * 248, 2], [640, side * 250, 0], [790, side * 254, -8], [860, side * 262, -22]];
    claw(b, tip, [[4, 8], [12, 34], [10, 40], [2, 4]], iron);
    rack(b, side, look === 'armed');

    // Lift thrusters by the wing root, and a short fin over each side.
    spitter(b, 934, side * 118, -14, 15, 30);
    spitter(b, 934, side * 118, 18, 11, 30);
    thorn(b, on(body, 752, side * 1.6, 8), on(body, 890, side * 1.6, 12), [986, side * 176, 132], 16, moss, { bend: 16 });
    vent(b, body, 780, 880, side * 0.4, side * 0.8, 5);
    pipe(b, body, 560, 900, side * 3.02, 5, steel, 5);
    stinger(b, body, 442, side * 1.5, 0.7);
    // The drives: four in a square, shoulder to shoulder.
    for (const z of [32, -28]) furnace(b, 1000, side * 39, z, cut(74, 56, 0.24), 62, { bars: 2 });
  });
  stinger(b, body, 640, 5, 0.4);
  housing(b, [[896, 188, 136, 0, 2], [944, 172, 126, 0, 2]], iron, { cut: 20, cap: soot, grain: 0.6 });
  housing(b, [[880, 120, 12, 0, 74], [972, 108, 9, 0, 72]], moss, { cut: 3 });
  both((side) => bulkhead(b, 910.6, [side * 98, side * 136, -44, -28], -1, { seed: 2, tall: 0.4, grain: 1 }));
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry: () => build('flight'),
  skin: { seams: 1, plates: [36, 18], gloss: 0.65, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [
    [39 * U, 32 * U, 24, -194],
    [39 * U, -28 * U, 24, -194],
  ],
  close: [
    { label: 'Cannon', pose: [140, 0, 0, 0.85, 1.15, 180] },
    { label: 'Engines', pose: [-130, 0, 4, -2.2, 1.12, 200] },
  ],
  guns: { name: 'Nose cannon and masers', bolt: 'plasma', color: 0xff8a50 },
  states: [
    {
      id: 'landed',
      label: 'Doors down',
      geometry: () => build('landed'),
      dark: true,
      people: [
        [at(420), 200 * U, -98 * U],
        [at(492), 194 * U, -93 * U],
        [at(454), -200 * U, -98 * U],
        [at(588), 212 * U, footing * U],
        [at(500), 90 * U, door.floor * U],
      ],
      shot: { label: 'Door', pose: [18, 50, -18, 2.72, 1.4, 190] },
    },
    {
      id: 'armed',
      label: 'Racks out',
      geometry: () => build('armed'),
      shot: { label: 'Missile racks', pose: [-40, 40, 14, 2.4, 1.1, 210] },
    },
  ],
};
