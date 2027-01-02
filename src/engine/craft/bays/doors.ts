import type { WeaponBay } from '../types';
import { HullBuilder, black, bronze, gold, navy, silver, slate, steel } from '../../aurora/mesh';
import { roomOf, type Room } from './frame';

// The doors of a bay and how they move. All leaves of a bay are one shape, in
// its own space: the hinge at the origin, the leaf towards -Y and its outer
// face at z = 0. A leaf on the other side is the same one turned about.

/** How far the shut doors stand proud of the skin, and how deep a leaf is with its frames. */
export const PROUD = 0.02,
  DEEP = 0.055;
const GAP = 0.012;

export type Leaf = { side: 1 | -1; panel: 0 | 1 };
/** Where a leaf is: the place of its hinge across the bay and out of it, and how far it has turned. */
export type LeafPose = Leaf & { y: number; z: number; turn: number };

export const leavesOf = (doors: WeaponBay['doors']): Leaf[] =>
  ([1, -1] as const).flatMap((side): Leaf[] =>
    doors === 'fold'
      ? [
          { side, panel: 0 },
          { side, panel: 1 },
        ]
      : [{ side, panel: 0 }],
  );
/** From the hinge of a leaf to its free edge. */
export const leafWidth = (doors: WeaponBay['doors'], { w }: Room) => (doors === 'fold' ? w / 4 : w / 2) - 1.5 * GAP;

const between = (v: number, from: number, to: number) => {
  const k = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
const SPLIT = (98 * Math.PI) / 180,
  FOLD = Math.PI / 2,
  LIFT = 0.08;

/** Where a leaf is when its doors are so far open, from 0 to 1. */
export function leafPose(doors: WeaponBay['doors'], room: Room, { side, panel }: Leaf, open: number): LeafPose {
  const hinge = room.w / 2 - GAP,
    wide = leafWidth(doors, room);
  // Work on the port side, where the leaf lies towards -Y. The other side mirrors it.
  let y = hinge,
    z = PROUD,
    turn = 0;
  if (doors === 'split') turn = -SPLIT * open;
  else if (doors === 'slide') {
    // It lifts clear of the skin before it goes aside, and comes down after it is back.
    z += LIFT * between(open, 0, 0.3);
    y += (room.w / 2 - 0.06) * between(open, 0.3, 1);
  } else {
    const a = FOLD * open,
      c = Math.cos(a),
      s = Math.sin(a);
    if (!panel) turn = -a;
    else {
      // The joint between two panels lies on their inner faces, so they close like a book.
      const reach = wide + GAP,
        py = y - reach * c - DEEP * s,
        pz = z + reach * s - DEEP * c;
      turn = a;
      y = py - DEEP * s;
      z = pz + DEEP * c;
    }
  }
  return { side, panel, y: side * y, z, turn: side * turn };
}
/** A point of a leaf, in the space of the bay. `inward` runs from the hinge to the free edge. */
export const onLeaf = ({ side, y, z, turn }: LeafPose, inward: number, height: number): [y: number, z: number] => {
  const across = -side * inward,
    c = Math.cos(turn),
    s = Math.sin(turn);
  return [y + across * c - height * s, z + across * s + height * c];
};

const tint = (color: number, by: number) =>
  [16, 8, 0].reduce((sum, bit) => sum | (Math.min(255, Math.round(((color >> bit) & 255) * by)) << bit), 0);
/** Four tones of one paint, so that a door belongs to the hull it is in. */
const tonesOf = (paint: number | undefined) =>
  paint === undefined
    ? { rim: slate, face: steel, dark: navy, edge: silver }
    : { rim: tint(paint, 0.78), face: paint, dark: tint(paint, 0.55), edge: tint(paint, 1.3) };

/** What lies on a door: a box without the face that nobody sees. Without `walls` it is its upper face alone. */
function plate(
  b: HullBuilder,
  x: number,
  y: number,
  z: number,
  l: number,
  w: number,
  h: number,
  paint: number,
  walls = true,
) {
  const top = z + h / 2,
    foot = z - h / 2;
  const at = (i: number, high: number): [number, number, number] => [
    x + (i % 3 ? l / 2 : -l / 2),
    y + (i > 1 ? w / 2 : -w / 2),
    high,
  ];
  b.quad(at(0, top), at(1, top), at(2, top), at(3, top), paint);
  if (walls)
    for (let i = 0; i < 4; i++) b.quad(at(i, top), at((i + 1) % 4, top), at((i + 1) % 4, foot), at(i, foot), paint);
}

/** The outside of a leaf: armor with a darker rim, service panels, and hinges that show. */
export function leafFace(b: HullBuilder, { l }: Room, wide: number, hinged: boolean, paint?: number) {
  const { rim, face, dark, edge } = tonesOf(paint);
  const long = l - 2 * GAP,
    mid = -wide / 2;
  b.box(0, mid, -0.011, long, wide, 0.018, rim);
  plate(b, 0, mid, -0.004, long - 0.05, wide - 0.05, 0.008, face);
  // Plates of different lengths, so the eye has something to measure the door by.
  const inner = wide - 0.16;
  const plates = [0.3, 0.17, 0.33, 0.2];
  let x = -long / 2 + 0.09;
  const room = long - 0.18;
  plates.forEach((share, i) => {
    const size = room * share;
    plate(b, x + size / 2, mid, -0.001, size - 0.035, inner, 0.004, i % 2 ? rim : edge);
    plate(b, x + size / 2, mid, 0.001, size - 0.06, inner - 0.025, 0.003, i % 2 ? dark : face);
    for (const end of [-1, 1])
      for (const side of [-1, 1])
        plate(
          b,
          x + size / 2 + end * (size / 2 - 0.05),
          mid + side * (inner / 2 - 0.03),
          0.003,
          0.016,
          0.016,
          0.004,
          edge,
          false,
        );
    x += size;
  });
  // A mark at each end of the free edge: keep clear, this opens.
  for (const end of [-1, 1]) plate(b, end * (long / 2 - 0.2), 0.06 - wide, 0, 0.22, 0.022, 0.003, gold);
  if (!hinged) return;
  const n = Math.max(3, Math.round(l / 1.1));
  for (let i = 0; i < n; i++) plate(b, ((i + 0.5) / n - 0.5) * long, -0.016, 0, 0.17, 0.026, 0.006, bronze);
}

/** The same leaf from far off, as a craft in a parked row has it: its color and two dark panels. */
export function leafPlain(b: HullBuilder, { l }: Room, wide: number, paint?: number) {
  const { face, dark } = tonesOf(paint),
    long = l - 2 * GAP;
  plate(b, 0, -wide / 2, -0.004, long - 0.05, wide - 0.05, 0.008, face, false);
  for (const [at, share] of [
    [-0.115, 0.17],
    [0.39, 0.2],
  ])
    plate(b, at * long, -wide / 2, 0.001, share * long, wide - 0.18, 0.003, dark, false);
}

/** The inside of a leaf: a pale lining between frames, with a seal round the edge. */
export function leafLining(b: HullBuilder, { l }: Room, wide: number) {
  const long = l - 2 * GAP,
    lining = 0xaeb8bf,
    frame = 0x6d7882;
  b.box(0, -wide / 2, -0.023, long - 0.02, wide - 0.02, 0.008, lining, 0.1);
  const h = DEEP - 0.026,
    z = -0.026 - h / 2;
  for (const y of [-0.02, 0.02 - wide]) b.box(0, y, z, long - 0.03, 0.02, h, black);
  for (const x of [-1, 1]) b.box(x * (long / 2 - 0.02), -wide / 2, z, 0.02, wide - 0.04, h, black);
  const n = Math.max(4, Math.round(l / 0.62));
  for (let i = 1; i < n; i++) b.box((i / n - 0.5) * long, -wide / 2, z + 0.004, 0.035, wide - 0.07, h - 0.008, frame);
  if (wide > 0.4) b.box(0, -wide * 0.52, z + 0.002, long - 0.1, 0.03, h - 0.004, frame);
  for (const x of [-1, 1]) b.box(x * long * 0.3, -wide * 0.3, z - 0.001, 0.12, 0.06, h - 0.001, bronze);
}

/** One leaf as the moving doors need it. */
export function leafGeometry(bay: WeaponBay) {
  const b = new HullBuilder(),
    room = roomOf(bay),
    wide = leafWidth(bay.doors, room);
  leafFace(b, room, wide, bay.doors !== 'slide', bay.paint);
  leafLining(b, room, wide);
  return b.geometry();
}
