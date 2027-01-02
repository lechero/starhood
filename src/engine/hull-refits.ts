import type { HullId } from '../lib/uncharted/old-hulls';
import type { Fit } from '../lib/uncharted/refits';
import { bend } from './company-hulls';
import { paints, sides, type HullTools } from './hull-tools';
import type { P, StationKit } from './station-kit';

// What a refit adds to a ship, bolted on where there is room for it. Every hull
// says where that is, in her own metres: bow along +Y and deck along +Z. The
// rules and the names are in src/lib/uncharted/refits.ts.

const { white, alloy, steel, iron, dark, soot, gold, amber, warm, red, green, flame } = paints;

interface Room {
  /** Her bells, for the ring round each: where the mouth is, and how wide. */
  bells: [x: number, y: number, z: number, n: number][];
  /** Two engines more on either side, and two after that. */
  boost: { at: [P, P]; r: number };
  /** Racks along her sides: how far out, how high, from where to where, and the size of a box. */
  racks: { x: number; z: number; from: number; to: number; size: number; tall?: number; sway?: (y: number) => number };
  /** A cabin for whoever loads her. */
  cabin: { at: P; n: number; down?: boolean };
  /** Four places for a lamp or a gun, on both sides each. */
  guns: { at: [P, P]; n: number };
}
const pusher = bend(-117);
const rooms: Partial<Record<HullId, Room>> = {
  mule: {
    bells: [[0, -40, 0, 4.6], [-7.4, -40, -2, 2.7], [7.4, -40, -2, 2.7]],
    boost: { at: [[13.6, -35, 1], [11, -34, 9.8]], r: 2.5 },
    racks: { x: 18.2, z: 0, from: -28, to: 28, size: 8.4 },
    cabin: { at: [0, 20, 9.4], n: 4.6 },
    guns: { at: [[5.6, 34, 10.5], [7, -32, 10.5]], n: 1.5 },
  },
  pelican: {
    bells: [[-6.4, -52, 0, 4], [6.4, -52, 0, 4]],
    boost: { at: [[14.4, -45, 0], [9, -45, 11]], r: 2.8 },
    racks: { x: 17.6, z: -2, from: -38, to: 36, size: 8 },
    cabin: { at: [0, 32, -12], n: 4.8, down: true },
    guns: { at: [[6.4, 41, 8.4], [8, -46, 9]], n: 1.6 },
  },
  starling: {
    bells: [[0, -45, 0, 5], [-26, -50, -2.4, 2.9], [26, -50, -2.4, 2.9]],
    boost: { at: [[15.5, -38, -4], [9, -40, -12]], r: 2.5 },
    racks: { x: 14.6, z: -4, from: -8, to: 38, size: 7 },
    cabin: { at: [0, 8, -10.6], n: 5, down: true },
    guns: { at: [[7, 32, 8.4], [18, -26, 1]], n: 1.3 },
  },
  ox: {
    bells: [[-15, -93, -9, 6.6], [15, -93, -9, 6.6], [-15, -93, 9, 6.6], [15, -93, 9, 6.6]],
    boost: { at: [[32, -86, 0], [20, -85, 24]], r: 5.6 },
    racks: { x: 38, z: 2, from: -70, to: 70, size: 14 },
    cabin: { at: [0, 60, 24], n: 9 },
    guns: { at: [[17, 88, 21], [22, -84, 21]], n: 3.2 },
  },
  whippet: {
    bells: [[0, -31, 0, 3.6]],
    boost: { at: [[9.6, -25, 5.6], [0.01, -25, -11]], r: 2 },
    racks: { x: 8.2, z: 0.6, from: 5, to: 24, size: 4.8 },
    cabin: { at: [0, 5, -6], n: 3.2, down: true },
    guns: { at: [[3.8, 20, 2.8], [5, -11, 4.6]], n: 1 },
  },
  parasol: {
    bells: [[0, -79, 0, 6.4], [-9.4, -78, -2, 3.4], [9.4, -78, -2, 3.4]],
    boost: { at: [[20, -72, -3], [16, -72, -15]], r: 4.6 },
    racks: { x: 31, z: 17.5, from: -50, to: 34, size: 13 },
    cabin: { at: [0, -71, -12.6], n: 9, down: true },
    guns: { at: [[11, -66, 15], [24, 40, 26]], n: 2.6 },
  },
  centipede: {
    bells: [[pusher - 25, -137, -4, 5.4], [pusher + 25, -137, -4, 5.4], [pusher - 9, -136, -5, 6.2], [pusher + 9, -136, -5, 6.2]],
    boost: { at: [[37.5, -121, -4], [31, -121, 11]], r: 5 },
    racks: { x: 17.6, z: 14, from: -90, to: 168, size: 29, tall: 11, sway: bend },
    cabin: { at: [pusher, -130, 23], n: 9 },
    guns: { at: [[14, -100, 18], [10, 176, 9]], n: 2.9 },
  },
  abacus: {
    bells: [-28, -14, 0, 14, 28].map((x): [number, number, number, number] => [x, -109, 0, 4.6]),
    boost: { at: [[28, -98, 20], [28, -98, -20]], r: 5.6 },
    racks: { x: 60, z: 0, from: -74, to: 92, size: 15, tall: 24 },
    cabin: { at: [0, 96, 21], n: 10 },
    guns: { at: [[44, 100, 17], [46, -84, 17]], n: 3.2 },
  },
  windjammer: {
    bells: [[-12, -214, -12, 6.6], [12, -214, -12, 6.6], [0, -214, -15, 8]],
    boost: { at: [[28, -196, -8], [30, -196, 6]], r: 5.4 },
    racks: { x: 41, z: -31, from: -158, to: 128, size: 20 },
    cabin: { at: [0, -142, 27], n: 9 },
    guns: { at: [[25, -74, 20], [24, 62, 20]], n: 3.4 },
  },
  albatross: {
    bells: [[0, -119, 0, 11]],
    boost: { at: [[24, -84, 2], [22, -86, -18]], r: 4.6 },
    racks: { x: 31, z: -3, from: -58, to: 62, size: 13 },
    cabin: { at: [0, 70, 15], n: 6.4 },
    guns: { at: [[7.6, 132, 16], [17, -62, 12]], n: 2.4 },
  },
  scarab: {
    bells: [[-17, -54, 8, 6.4], [17, -54, 8, 6.4], [-25, -54, -12, 5], [25, -54, -12, 5]],
    boost: { at: [[36, -38, 2], [9, -42, -22]], r: 4 },
    racks: { x: 38, z: -12, from: -38, to: 12, size: 10.5 },
    cabin: { at: [0, 14, -23], n: 6.4, down: true },
    guns: { at: [[17, 28, 10], [26, -38, 21]], n: 2.1 },
  },
  samovar: {
    bells: [[0, -85, 12, 6.8], [-10.4, -85, -6, 6.8], [10.4, -85, -6, 6.8]],
    boost: { at: [[30, -78, 0], [24, -78, 22]], r: 4.6 },
    racks: { x: 52, z: -23, from: -26, to: 32, size: 14 },
    cabin: { at: [0, 4, -43.4], n: 5.8, down: true },
    guns: { at: [[19, 34, 29], [30, -36, 30]], n: 2.5 },
  },
  dormouse: {
    bells: [[0, -99, -10.5, 6.2], [-9.1, -99, 5.3, 6.2], [9.1, -99, 5.3, 6.2]],
    boost: { at: [[24, -92, 0], [18, -92, -18]], r: 4 },
    racks: { x: 35, z: -8, from: -46, to: 52, size: 12 },
    cabin: { at: [0, 2, -29], n: 7, down: true },
    guns: { at: [[14, 74, 17], [20, -62, 21]], n: 2.2 },
  },
};

/** A box, a tank, a cabin or a higher wall, by what she carries. */
const tones = [0xd9563c, 0x3f9f83, white, 0xe2b23f, 0x2f7f9e, 0x8a939c];
function racks(k: StationKit, t: HullTools, { x, z, from, to, size, tall = size, sway = () => 0 }: Room['racks'], level: number, fresh: number) {
  // A few amidships, then from end to end, then a second row outside the first.
  const span = (to - from) * (level > 1 ? 1 : 0.56), mid = (from + to) / 2, n = Math.max(2, Math.round(span / (size * 1.14))), step = span / n, liquid = t.use === 'tanker', people = t.use === 'liner', board = sway(1) !== 0;
  for (const s of sides)
    for (let row = 0; row < (level > 2 ? 2 : 1); row++) {
      const wide = board ? 2.2 : size * 0.62, at = (y: number): P => board ? [sway(y) + s * (x + row * 3), y, z + row * 9] : [s * (x + row * wide * 1.16), y, z + row * size * 0.18];
      for (let i = 0; i < n; i++) {
        const y = mid - span / 2 + step * (i + 0.5), tone = tones[(i * 2 + row * 3 + (s > 0 ? 1 : 0)) % tones.length], [px, , pz] = at(y);
        // A train gets higher walls. The others get boxes, and a tender more tanks.
        if (board) k.box(px, y, pz, wide, size * 0.94, tall, (i + row) % 2 ? fresh : 0xe2b23f);
        else if (liquid) {
          k.capsule([px, y, pz], 'y', wide * 0.56, step * 0.94, i % 2 ? white : fresh, { head: 0.8, steps: t.steps(14) });
          k.lathe([px, y, pz], 'y', [[wide * 0.59, -size * 0.05], [wide * 0.59, size * 0.05]], amber, { steps: t.steps(14) });
        } else if (people) {
          // Cabins, with a window each. The view is of the next cabin.
          k.pod(px, y, pz, wide, step * 0.9, tall * 0.9, white, { round: 0.6 });
          k.box(px, y, pz + tall * 0.08, wide * 1.04, step * 0.5, tall * 0.26, warm, 0, 1.3);
          k.box(px, y, pz + tall * 0.44, wide * 0.5, step * 0.6, tall * 0.1, fresh);
        } else {
          k.pod(px, y, pz, wide, step * 0.86, tall, tone, { round: 0.14 });
          if (!t.sketched) k.box(px + s * wide * 0.51, y, pz, 0.3, step * 0.06, tall * 0.9, iron);
        }
      }
      if (board) continue;
      // The rail they hang on, and its arms back to the hull.
      const [rx, , rz] = at(0), low = rz - tall * 0.56;
      k.tube([rx, mid - span / 2, low], [rx, mid + span / 2, low], size * 0.07, steel, { sides: 4 });
      if (!row) for (const e of [-0.42, 0, 0.42]) k.tube([rx, mid + span * e, low], [rx - s * wide * 1.1, mid + span * e, low + tall * 0.34], size * 0.06, steel, { sides: 4 });
    }
}

/** Everything that was fitted, on top of the ship as she is drawn. */
export function refits(k: StationKit, hull: HullId, t: HullTools, fit: Fit, fresh: number) {
  const room = rooms[hull];
  if (!room || !t.flies || t.old) return;
  const { engine = 0, hold = 0, crew = 0, guard = 0 } = fit;
  const { steps, bell, lamp, lit } = t;
  if (engine) {
    // Bells sanded to a shine, with a ring of light round each mouth.
    for (const [x, y, z, n] of room.bells) k.lathe([x, y, z], [0, -1, 0], [[n * 0.72, n * 0.7, gold, 0], [n * 1.1, n * 1.72], [n * 1.16, n * 1.95, flame, 1.3], [n * 1.02, n * 1.95], [n * 0.95, n * 1.7]], gold, { steps: steps(18) });
    const { at, r } = room.boost;
    for (const [i, [x, y, z]] of at.slice(0, engine - 1).entries()) {
      // One under the keel has no twin.
      for (const s of Math.abs(x) < 1 ? [1] : sides) {
        const px = (hull === 'centipede' ? pusher : 0) + s * x;
        k.capsule([px, y, z], 'y', r, r * (i ? 6.4 : 7.6), i ? white : fresh, { head: 1.3, steps: steps(18) });
        for (const e of [-1.5, 1.7]) k.lathe([px, y + r * e, z], 'y', [[r * 1.06, -r * 0.24], [r * 1.06, r * 0.24]], i ? gold : dark, { steps: steps(16) });
        k.tube([px, y, z], [px * 0.62, y, z * 0.62], r * 0.42, alloy, { sides: 5 });
        bell(px, y - r * (i ? 3.3 : 3.9), z, r * 0.92);
      }
    }
  }
  if (hold) racks(k, t, room.racks, hold, fresh);
  if (crew) {
    const { at: [x, y, z], n, down } = room.cabin, up = down ? -1 : 1;
    k.pod(x, y, z + up * n * 0.3, n * 1.7, n * 1.9, n * 1.1, white, { round: 0.5 });
    lit(x, y + n * 0.3, z + up * n * 0.42, n * 1.74, n * 1.1, n * 0.28);
    if (crew > 1) {
      // A second one for the other shift, and an arm that never rests.
      k.pod(x, y - n * 2, z + up * n * 0.24, n * 1.5, n * 1.5, n * 0.95, fresh, { round: 0.5 });
      lit(x, y - n * 1.8, z + up * n * 0.34, n * 1.54, n * 0.9, n * 0.24, flame);
      for (const s of sides) {
        k.pipe([[x + s * n * 0.7, y - n, z + up * n * 0.5], [x + s * n * 1.5, y - n * 0.5, z + up * n * 2], [x + s * n * 2.6, y + n * 0.7, z + up * n * 1.3]], n * 0.12, amber, { sides: 4 });
        k.ball(x + s * n * 2.6, y + n * 0.7, z + up * n * 1.2, n * 0.2, iron);
      }
    }
    if (crew > 2) {
      // The purser sits higher than anybody, under a dish of their own.
      k.lathe([x, y + n * 0.1, z + up * n * 0.8], [0, 0, up], [[n * 0.62, 0, gold, 0], [n * 0.62, n * 0.5], [n * 0.7, n * 0.56, warm, 1.2], [n * 0.7, n * 0.86], [n * 0.5, n * 1, gold, 0], [0, n * 1.06]], gold, { steps: steps(16) });
      k.dish([x, y - n * 1.9, z + up * n * 1.5], [0.2, 0.5, up], n * 0.7, n * 0.2, white, gold);
    }
  }
  if (guard) {
    const { at, n } = room.guns;
    for (const [i, [x, y, z]] of at.entries()) for (const s of sides) {
      const px = (hull === 'centipede' ? bend(y) : 0) + s * x;
      // Lamps everywhere first, and decoys in a drum. Then guns in front, then guns behind.
      lamp(px, y - n * 1.5, z + n * 0.5, n * 0.34, s > 0 ? green : red, 2.4);
      if (guard - 1 <= i) {
        k.lathe([px, y, z], 'z', [[n * 0.5, -n * 0.4, steel, 0], [n * 0.6, 0], [n * 0.6, n * 0.5], [n * 0.44, n * 0.66, amber, 0.5], [0, n * 0.7]], steel, { steps: steps(10) });
        continue;
      }
      k.lathe([px, y, z], 'z', [[n * 1.1, -n * 0.5, steel, 0], [n * 1.1, 0], [n * 0.95, n * 0.7, fresh, 0], [n * 0.5, n * 1.1], [0, n * 1.16]], fresh, { steps: steps(12) });
      for (const e of sides) k.tube([px + e * n * 0.34, y + n * 0.5, z + n * 0.55], [px + e * n * 0.34, y + n * 3.4, z + n * 0.9], n * 0.17, soot, { sides: 5 });
      k.box(px, y + n * 0.9, z + n * 0.72, n * 0.4, n * 0.3, n * 0.16, red, 0, 1.4);
    }
  }
}
