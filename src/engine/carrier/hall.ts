import type { BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import {
  black,
  bronze,
  gold,
  graphite,
  gunmetal,
  HullBuilder,
  ice,
  iron,
  navy,
  silver,
  steel,
  white,
  zinc,
} from '../aurora/mesh';
import { block, spin } from '../aurora/surfaces';
import { flank, lights } from './hull';
import { plinth, type Gallery, type Measure, type Stand } from './layout';
import * as ship from './ship';

// The gallery from the inside, in the meters of ship.ts. It is drawn round the
// stands that layout.ts lays out, so it is as long as its craft need and no
// longer. The light of the lamps is worked into the paint, and the scene adds
// the sheen and the shadows.

const sides = [-1, 1] as const;
const { floor, roof, lift, throat, parts } = ship;
const warm = 0xffd7a1;
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How far the wall of the hall stands off the keel line at a place along it. */
export const wallAt = (x: number) =>
  x <= parts.lift.fore - parts.lift.length
    ? ship.hall.width / 2
    : mix(ship.hall.width / 2, throat.width / 2 + 2, smooth((x - parts.lift.aft) / (parts.lift.length - 8)));
/** The frames that carry the roof, one between every two windows. */
const frames = Array.from({ length: 30 }, (_, i) => lights.to + lights.pitch / 2 - i * lights.pitch);

/** What the lamps in the roof give a place: even under the rows, less in the corners and low on the walls. */
function lamplight(x: number, y: number, z: number, nz: number, side: number) {
  let sum = 0.26;
  for (const row of [-82, -50, -17, 17, 50, 82]) {
    const dy = row - y,
      dz = roof - 0.8 - z,
      d = Math.max(3, Math.hypot(dy, dz));
    sum += ((0.28 + 0.72 * Math.max(0, (dz / d) * nz + (dy / d) * side)) * 9) / d;
  }
  const beat = 0.94 + 0.06 * Math.cos((2 * Math.PI * (x - lights.to)) / lights.pitch);
  const corner =
    Math.min(1, 0.5 + Math.abs(wallAt(x) - Math.abs(y)) / 14) *
    Math.min(1, 0.55 + Math.abs(z - floor) / 9 + (nz > 0.5 ? 0.45 : 0));
  return Math.min(1.12, sum * beat * corner);
}
/** Works the lamplight into what was built, and a brighter pool round every stand. */
function lit(b: HullBuilder, stands: readonly Stand[] = []): BufferGeometry {
  const geometry = b.geometry(),
    { position: p, normal: n, color: c, glow } = geometry.attributes;
  for (let i = 0; i < p.count; i++) {
    if (glow.getX(i) > 0) continue;
    const y = p.getY(i);
    // A wall looks inward, whichever way its faces were laid.
    let k = lamplight(
      p.getX(i),
      y,
      p.getZ(i),
      Math.abs(n.getZ(i)) * (p.getZ(i) > roof - 2 ? -1 : 1),
      -Math.sign(y) * Math.abs(n.getY(i)),
    );
    for (const s of stands)
      k += 0.95 * Math.exp(-(((p.getX(i) - s.x) / (s.half[0] * 0.8)) ** 2) - ((y - s.y) / (s.half[1] * 0.8)) ** 2);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return geometry;
}

const pane = (b: HullBuilder, p: Vec3, along: Vec3, up: Vec3, w: number, h: number, paint: number, glow = 0) => {
  const at = (u: number, v: number) => p.map((c, i) => c + along[i] * u * w * 0.5 + up[i] * v * h * 0.5) as Vec3;
  b.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), paint, glow);
};
const flat = (b: HullBuilder, x: number, y: number, l: number, w: number, paint: number, glow = 0, high = 0.03) =>
  pane(b, [x, y, floor + high], [1, 0, 0], [0, 1, 0], l, w, paint, glow);

/** The deck underfoot, with its lines. */
export function floorGeometry({ stands, aisle, aft }: Gallery) {
  const b = new HullBuilder();
  const xs: number[] = [];
  for (let x = aft; x < 823; x += 4) xs.push(x);
  xs.push(823, 825);
  const shares = Array.from({ length: 49 }, (_, i) => i / 24 - 1);
  b.shell(
    xs.map((x) => shares.map((s): Vec3 => [x, s * wallAt(x), floor])),
    0x232a33,
    { open: true },
  );
  // The way down the middle: a lit rail for the sleds, and the lines nobody steps over while one moves.
  const fore = lift.x - lift.length / 2 - 3;
  b.box((aft + 12 + fore) / 2, 0, floor + 0.03, fore - aft - 12, 1.1, 0.08, black);
  for (const s of sides) {
    flat(b, (aft + 12 + fore) / 2, s * 0.9, fore - aft - 12, 0.16, ice, 1.2, 0.05);
    for (let x = aft + 14; x < fore - 4; x += 7) flat(b, x + 2, s * (aisle / 2 - 1.4), 4.4, 0.4, gold);
  }
  for (const { x, y, side, turns, radius, half, bench } of stands) {
    // From the rail to the stand.
    if (side) {
      const from = side * 1.4,
        to = y - side * half[1];
      for (const u of [-1, 1]) flat(b, x + u * 1.2, (from + to) / 2, 0.16, Math.abs(to - from), ice, 0.8, 0.04);
    }
    // The circle her wing tips sweep, in dashes.
    if (turns) {
      const n = Math.round(radius * 2.2);
      for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n,
          at = (r: number, d: number): Vec3 => [x + r * Math.cos(a + d), y + r * Math.sin(a + d), floor + 0.04];
        const r = radius - 0.4,
          d = 0.5 / radius;
        b.quad(at(r, -d), at(r, d), at(r + 0.3, d), at(r + 0.3, -d), i % 2 ? gold : white);
      }
    }
    if (bench) {
      // The bench of the weapons crew: an empty frame of hatching, kept clear.
      const { length: l, width: w } = bench;
      for (const s of sides) {
        flat(b, bench.x, bench.y + (s * w) / 2, l, 0.25, silver);
        flat(b, bench.x + (s * l) / 2, bench.y, 0.25, w, silver);
      }
      for (let i = -3; i <= 3; i++)
        flat(
          b,
          bench.x + (i * l) / 7.6,
          bench.y - side * (w / 2 - 0.9),
          l / 15,
          0.7,
          i % 2 ? gold : graphite,
          0,
          0.025,
        );
    }
  }
  // The edge of the lift, in hatching.
  for (const s of sides) {
    for (let i = 0; i < 26; i++) {
      const paint = i % 2 ? gold : black;
      flat(
        b,
        lift.x - lift.length / 2 + ((i + 0.5) * lift.length) / 26,
        s * (lift.width / 2 + 1.1),
        lift.length / 26,
        1.6,
        paint,
      );
      if (i < 16)
        flat(b, lift.x + s * (lift.length / 2 + 1.1), ((i + 0.5) / 16 - 0.5) * lift.width, 1.6, lift.width / 16, paint);
    }
  }
  return lit(b, stands);
}

/** Everything that stands still: walls, roof, frames, pipes and the door aft. */
export function hallGeometry({ aft }: Gallery) {
  const b = new HullBuilder();
  const open = frames
    .map((x) => x - lights.pitch / 2)
    .filter((x) => x - lights.width / 2 > aft + 6 && x >= lights.from - 1);
  const glass = (x: number) => open.some((at) => Math.abs(at - x) < lights.width / 2 + 0.01);
  const [low, high] = [lights.z - lights.height / 2, lights.z + lights.height / 2];
  // The walls, with a hole for every window.
  const xs = new Set<number>([aft, parts.lift.aft]);
  for (const x of open) for (const u of [-0.5, 0, 0.5]) xs.add(x + u * lights.width);
  for (let x = aft; x < 825; x += 12) if (![...xs].some((other) => Math.abs(other - x) < 4)) xs.add(x);
  xs.add(825);
  const along = [...xs].sort((a, c) => a - c);
  const heights = [floor, floor + 3, floor + 3.4, floor + 9, low, high, 1, 6, roof];
  const inward = (z: number) => (z <= 1 ? 0 : z < 8 ? 2.5 : 12);
  for (const side of sides)
    for (let i = 0; i + 1 < along.length; i++)
      for (let j = 0; j + 1 < heights.length; j++) {
        const [x0, x1] = [along[i], along[i + 1]],
          [z0, z1] = [heights[j], heights[j + 1]];
        if (glass((x0 + x1) / 2) && z0 === low) continue;
        const at = (x: number, z: number): Vec3 => [x, side * (wallAt(x) - inward(z)), z];
        b.quad(
          at(x0, z0),
          at(x1, z0),
          at(x1, z1),
          at(x0, z1),
          j === 0 ? graphite : j === 1 ? bronze : j < 4 ? zinc : j > 5 ? gunmetal : 0xa9b4c2,
        );
      }
  // A deep lit reveal from the wall of the hall to the skin of the ship.
  for (const side of sides)
    for (const x of open) {
      const w = lights.width / 2;
      const y = wallAt(x),
        out = Math.min(...[-1, 1].map((u) => flank(x + u * w, lights.z).y)) - 0.4;
      const [lo, hi] = [low, high];
      const at = (u: number, v: number, z: number): Vec3 => [x + u * w, side * v, z];
      b.quad(at(-1, y, lo), at(1, y, lo), at(1, out, lo), at(-1, out, lo), steel);
      b.quad(at(-1, y, hi), at(1, y, hi), at(1, out, hi), at(-1, out, hi), steel);
      for (const u of sides) b.quad(at(u, y, lo), at(u, y, hi), at(u, out, hi), at(u, out, lo), steel);
      for (const z of [lo + 0.3, hi - 0.3])
        pane(b, [x, side * (y + 1.2), z], [1, 0, 0], [0, 1, 0], 2 * w - 1, 0.35, ice, 1.2);
      for (const u of [-1 / 3, 1 / 3])
        b.box(x + u * w, side * (out - 0.6), lights.z, 0.5, 0.6, lights.height, graphite);
    }
  // The roof, up to the lift and on both sides of it.
  const [back, front] = [lift.x - lift.length / 2, lift.x + lift.length / 2];
  const ceiling = (x0: number, x1: number, y0: number, y1: number) => {
    const n = Math.max(1, Math.ceil((x1 - x0) / 15)),
      m = Math.max(1, Math.ceil((y1 - y0) / 12));
    b.patch(
      Array.from({ length: n + 1 }, (_, i) =>
        Array.from({ length: m + 1 }, (_, j): Vec3 => [mix(x0, x1, i / n), mix(y0, y1, j / m), roof]),
      ),
      gunmetal,
    );
  };
  const edge = ship.hall.width / 2 - 12;
  ceiling(aft, back, -edge, edge);
  for (const side of sides) {
    const [a, c] = [side * (lift.width / 2), side * edge].sort((p, q) => p - q);
    ceiling(back, 825, a, c);
  }
  ceiling(front, 825, -lift.width / 2, lift.width / 2);
  // The shaft of the lift, up to the deck.
  const shaft = [
    [back, -lift.width / 2],
    [front, -lift.width / 2],
    [front, lift.width / 2],
    [back, lift.width / 2],
  ];
  shaft.forEach(([x, y], i) => {
    const [u, v] = shaft[(i + 1) % 4];
    b.quad([x, y, roof - 1.5], [u, v, roof - 1.5], [u, v, ship.deck - 1], [x, y, ship.deck - 1], iron);
    b.box((x + u) / 2, (y + v) / 2, roof - 1, Math.abs(x - u) + 1.2, Math.abs(y - v) + 1.2, 1.2, bronze);
    b.box(
      (x + u) / 2,
      (y + v) / 2,
      roof + 2.6,
      Math.max(0.3, Math.abs(x - u) - 2),
      Math.max(0.3, Math.abs(y - v) - 2),
      0.3,
      white,
      1.5,
    );
  });
  // Frames from the deck up the walls and across the roof.
  for (const x of frames) {
    if (x < aft + 3) continue;
    const y = wallAt(x);
    for (const side of sides) {
      const section: [number, number][] = [
        [y + 0.2, floor],
        [y - 2.6, floor],
        [y - 2.2, 0],
        [y - 5.6, 7],
        [y - 14, roof - 2.4],
        [y - 14, roof + 0.2],
        [y, roof + 0.2],
      ];
      const ring = (at: number): Vec3[] => section.map(([v, z]) => [at, side * v, z]);
      b.loft([ring(x - 2), ring(x + 2)], steel, steel);
      // A lamp runs up the inner edge of each.
      pane(b, [x, side * (y - 2.5), (floor + 4) / 2 - 1], [1, 0, 0], [0, 0, 1], 0.5, -floor - 8, ice, 0.9);
      // Lockers and hoses between the feet.
      const between = x - lights.pitch / 2;
      if (between > aft + 12 && between < parts.lift.aft) {
        for (let i = -3; i <= 3; i++)
          block(
            b,
            between + i * 2.7,
            side * (wallAt(between) - 0.9),
            floor + 1.7,
            2.3,
            1.5,
            3.2,
            i % 3 ? silver : navy,
            { bevel: 0.14, n: 8 },
          );
        b.box(between, side * (wallAt(between) - 0.7), floor + 11.2, 25, 1.2, 0.9, graphite);
        b.box(between, side * (wallAt(between) - 0.5), floor + 12.6, 25, 0.7, 0.5, bronze);
      }
    }
    b.box(x, 0, roof - 1, 3.4, 2 * (Math.min(edge, y) - 1), 2, x > back && x < front ? iron : steel);
  }
  // Rows of lamps between the frames, and the rails of the cranes.
  for (let i = 0; i + 1 < frames.length; i++) {
    const x = (frames[i] + frames[i + 1]) / 2;
    if (x < aft + 12) break;
    for (const y of [-82, -50, -17, 17, 50, 82]) {
      if (x > back - 12 && Math.abs(y) < lift.width / 2 + 2) continue;
      b.box(x, y, roof - 0.55, lights.pitch - 9, 3.4, 0.9, graphite);
      pane(b, [x, y, roof - 1.05], [1, 0, 0], [0, 1, 0], lights.pitch - 10, 2.5, white, 1.55);
    }
    for (const y of [-34, 34]) b.box(x, y, roof - 2.5, lights.pitch, 0.9, 1.1, graphite);
    for (const y of [-66, -2, 2, 66]) b.box(x, y, roof - 1.3, lights.pitch, 0.7, 0.7, y > 0 ? bronze : zinc);
  }
  // Two cranes, parked over the aisle.
  for (const x of [aft + 46, (aft + back) / 2 + 20]) {
    for (const u of [-2.4, 2.4]) b.box(x + u, 0, roof - 3.7, 1, 72, 1.5, gold);
    block(b, x, 9, roof - 4.9, 6, 5, 2, silver, { bevel: 0.3 });
    spin(
      b,
      [x, 9, roof - 5.9],
      [
        [0.14, 0],
        [0.14, -4],
      ],
      black,
      { axis: 'z', n: 6 },
    );
    block(b, x, 9, roof - 10.3, 1, 1, 1.1, bronze, { bevel: 0.2 });
  }
  // The great door aft, to the heavy hangar.
  const tall = (roof - floor) / 4;
  b.box(aft - 0.4, 0, (roof + floor) / 2, 0.8, ship.hall.width + 2, roof - floor + 4, black);
  for (let i = 0; i < 4; i++) {
    const z = floor + tall * (i + 0.5);
    b.box(aft + 0.6, 0, z, 1.2, 2 * edge, tall - 0.5, i % 2 ? gunmetal : steel);
    b.box(aft + 1.4, 0, z, 0.8, 2 * edge - 14, tall * 0.5, i % 2 ? zinc : gunmetal);
    for (const side of sides) b.box(aft + 1.9, side * (edge - 12), z, 0.4, 5, tall * 0.5, i % 2 ? gold : black);
  }
  for (const side of sides) b.box(aft + 0.6, side * (edge + 5), (roof + floor) / 2, 1.2, 10.4, roof - floor, graphite);
  for (let i = -4; i <= 4; i++) b.box(aft + 2, i * 15, floor + tall * 2.5, 0.4, 8, 2.6, i % 3 ? warm : white, 1.1);
  b.box(aft + 2.2, 0, roof - 1.6, 0.6, 2 * edge, 0.8, gold, 1.1);
  // The frame round the bore, where the hall meets the throat.
  for (const side of sides) {
    b.box(824, side * (throat.width / 2 + 4), (floor + roof) / 2, 2.4, 10, roof - floor + 2, bronze);
    b.box(822.4, side * (throat.width / 2 - 0.3), floor + throat.height / 2, 0.8, 0.8, throat.height - 6, ice, 1.4);
  }
  b.box(824, 0, floor + throat.height + 2.4, 2.4, throat.width + 18, 5.4, bronze);
  b.box(822.4, 0, floor + throat.height - 0.1, 0.8, throat.width - 6, 0.7, ice, 1.4);
  return lit(b);
}

/** A stand: a round table that turns, or a fixed berth for a craft that is too long to turn. Drawn about its own middle. */
export function standGeometry({ turns, radius, half }: Stand, m: Measure) {
  const b = new HullBuilder();
  if (turns) {
    const r = Math.max(5, Math.min(radius - 2.2, 0.36 * Math.max(m.length, m.span) + 3)),
      h = plinth;
    spin(
      b,
      [0, 0, 0],
      [
        [r, 0],
        [r, 0.55],
        [r - 0.35, 0.8],
        [r - 0.55, 0.8],
        [r - 0.55, 1.05],
        [r - 0.85, 1.05],
        [r - 1.3, h],
        [r - 1.7, h],
        [0, h],
      ],
      (k) => (k < 3 ? graphite : k === 4 ? ice : k < 6 ? steel : k === 6 ? bronze : gunmetal),
      {
        axis: 'z',
        n: 72,
        glow: (k) => (k === 4 ? 1.5 : 0),
      },
    );
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12,
        at = (d: number, e: number): Vec3 => [d * Math.cos(a + e), d * Math.sin(a + e), h + 0.02];
      const w = (i % 6 ? 0.09 : 0.28) / r;
      b.quad(at(r - 3.6, -w), at(r - 3.6, w), at(r - 2.1, w), at(r - 2.1, -w), i % 6 ? silver : gold);
    }
  } else {
    const [l, w] = half;
    block(b, 0, 0, plinth / 2, 2 * l - 4, Math.max(8, w * 0.7), plinth, gunmetal, { bevel: 0.4, round: 9 });
    for (const s of sides)
      b.box(0, s * (Math.max(8, w * 0.7) / 2 + 0.05), plinth * 0.62, 2 * l - 8, 0.2, 0.3, ice, 1.5);
  }
  // Two soft cradles under her keel.
  for (const u of [-0.2, 0.2])
    block(b, u * m.length, 0, plinth - 0.1, Math.min(3, m.length * 0.09), Math.max(1.4, m.span * 0.12), 0.5, black, {
      bevel: 0.15,
    });
  return b.geometry();
}
/** The post that lifts a craft for a look at her belly, one meter high. */
export function postGeometry(m: Measure) {
  const b = new HullBuilder(),
    r = Math.max(0.55, Math.min(1.6, m.length * 0.03));
  for (const u of [-0.16, 0.16])
    spin(
      b,
      [u * m.length, 0, 0],
      [
        [r, 0],
        [r, 0.5],
        [r * 0.72, 0.5],
        [r * 0.72, 1],
        [r * 1.5, 1],
        [0, 1],
      ],
      (k) => (k < 2 ? zinc : k === 2 ? white : graphite),
      { axis: 'z', n: 20 },
    );
  return b.geometry();
}
/** The sled that carries a craft from her stand to the catapult. */
export function sledGeometry(m: Measure) {
  const b = new HullBuilder(),
    l = m.length * 0.55,
    w = Math.max(2.4, Math.min(9, m.span * 0.3));
  block(b, 0, 0, 0.86, l, w, 0.9, zinc, { bevel: 0.25, round: 8 });
  block(b, 0, 0, 1.38, l * 0.8, w * 0.5, 0.34, black, { bevel: 0.1 });
  for (const s of sides) {
    b.box(0, (s * w) / 2, 0.95, l * 0.84, 0.12, 0.2, ice, 1.6);
    b.box((s * l) / 2, 0, 0.9, 0.2, w * 0.5, 0.25, s > 0 ? white : 0xff5a3a, 1.8);
    for (const u of [-0.36, 0.36]) b.box(u * l, s * w * 0.36, 0.3, 1.2, 0.5, 0.56, black);
  }
  return b.geometry();
}
/** The platform of the lift, with its top at z = 0. */
export function platformGeometry() {
  const b = new HullBuilder(),
    { length: l, width: w } = lift;
  b.box(0, 0, -1, l - 0.8, w - 0.8, 1.98, graphite);
  const n = 18;
  for (const s of sides) {
    b.box(0, s * (w / 2 - 1.6), 0.02, l - 4, 0.5, 0.05, ice, 1.3);
    b.box(s * (l / 2 - 1.6), 0, 0.02, 0.5, w - 4, 0.05, ice, 1.3);
    for (let i = 0; i < n; i++)
      b.box(((i + 0.5) / n - 0.5) * (l - 6), s * (w / 2 - 3.2), 0.02, (l - 6) / n, 1.6, 0.05, i % 2 ? gold : black);
  }
  b.box(0, 0, 0.02, l - 10, 1.1, 0.06, black);
  for (const s of sides) b.box(0, s * 0.9, 0.02, l - 10, 0.16, 0.07, white, 0.9);
  for (const x of [-36, 0, 36]) b.box(x, 0, 0.02, 0.4, w - 14, 0.05, steel);
  return b.geometry();
}

// ── People and their carts ──────────────────────────────────────────────

/** One of the deck crew, 1.8 m tall, in white, so that each gets the color of their trade. */
export function crewGeometry() {
  const b = new HullBuilder();
  for (const s of sides) block(b, 0, s * 0.13, 0.43, 0.2, 0.19, 0.86, 0x30343c, { bevel: 0.05, n: 8 });
  block(b, 0, 0, 1.15, 0.27, 0.46, 0.62, 0xffffff, { bevel: 0.09, n: 10 });
  for (const s of sides) block(b, 0.05, s * 0.3, 1.1, 0.16, 0.13, 0.6, 0xffffff, { bevel: 0.05, n: 8 });
  spin(
    b,
    [0, 0, 1.64],
    [
      [0, -0.16],
      [0.11, -0.12],
      [0.145, 0],
      [0.11, 0.12],
      [0, 0.17],
    ],
    (k) => (k < 2 ? 0xb98a6c : 0xffffff),
    { axis: 'z', n: 12 },
  );
  return b.geometry();
}
/** A low tractor with a trailer. */
export function cartGeometry() {
  const b = new HullBuilder();
  block(b, 1.4, 0, 0.72, 2.6, 1.5, 0.8, 0xffffff, { bevel: 0.16 });
  block(b, 0.8, 0, 1.35, 1, 1.3, 0.5, 0x232a34, { bevel: 0.12 });
  block(b, -1.9, 0, 0.55, 3, 1.5, 0.24, 0x4b535e, { bevel: 0.06 });
  for (const x of [-2.9, -0.9, 0.7, 2.2])
    for (const s of sides)
      spin(
        b,
        [x, s * 0.72, 0.3],
        [
          [0, -0.12],
          [0.3, -0.12],
          [0.3, 0.12],
          [0, 0.12],
        ],
        0x111419,
        { axis: 'y', n: 12 },
      );
  for (const s of sides) b.box(2.73, s * 0.5, 0.8, 0.06, 0.2, 0.16, white, 1.8);
  return b.geometry();
}
export type Spot = { x: number; y: number; turn: number; color: number };
// The jerseys of a flight deck: yellow directs, green works the gear, purple
// fuels, red handles rounds, brown has the craft, white watches over all.
const trades = [0xf2c230, 0x3fae5a, 0x8258c9, 0xd8402f, 0x9a6a3c, 0xf1f4f6];
/** Where the crew stand: in the corners a turning craft leaves free, and out of every way. */
export function crewSpots({ stands, aisle }: Gallery, craft: readonly { id: string; m: Measure }[]) {
  const people: Spot[] = [],
    carts: Spot[] = [];
  stands.forEach(({ id, x, y, side, half: [a, c] }, n) => {
    const { m } = craft.find((one) => one.id === id)!;
    const along = Math.max(0.86 * a, m.length / 2 + 1.5);
    if (along > a - 0.3) return;
    [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].forEach(([u, v], i) => {
      if ((i + n) % 4 === 3) {
        // A cart is longer than a person, and keeps to the side of the wall.
        if (side && along + 0.5 < a && v === side)
          carts.push({ x: x + u * along, y: y + v * c * 0.88, turn: Math.PI / 2, color: trades[n % 2 ? 0 : 3] });
        return;
      }
      for (let k = 0; k < 1 + ((n + i) % 2); k++) {
        const at = { x: x + u * (along - k * 0.1), y: y + v * (c * 0.9 - k * 1.3) };
        if (Math.abs(at.y) < aisle / 2 + 0.4 && side) continue;
        people.push({
          ...at,
          turn: Math.atan2(y - at.y, x - at.x) + (k - 0.3) * 0.5,
          color: trades[(n * 3 + i * 2 + k) % trades.length],
        });
      }
    });
  });
  return { people, carts };
}
