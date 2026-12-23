import { BufferAttribute, BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  at,
  U,
  sides,
  pale,
  ash,
  lead,
  gun,
  soot,
  crimson,
  blood,
  ember,
  flame,
  lamp,
  glass,
  fillet,
  armored,
  face,
  ring,
  sweep,
  plate,
  slab,
  pillar,
  lights,
  windows,
  type P2,
} from './kit';
import { collar, troopshipGeometry, troopshipLines } from './troopship';

// The Jung assembly station, our own design: two troopships with their guns
// landed, moored flank to flank on their docking collars. A pressurised core
// sits between the collars, under a control tower and over a docking boom,
// and a yard frame clamps both hulls at four of their gallery posts. Tanks
// hang in the gap and radiators stand on the frame. Everything is in
// thousandths of the length.
const {
  beam,
  fore,
  aft,
  floor,
  collar: [dock, level, bore, rise],
  posts,
} = troopshipLines;
// Each hull lies this far off the keel line. The inner walls and the outer
// rails follow from it.
const berth = 190,
  inner = berth - beam,
  outer = berth + beam + 12;
// The frames, and the heights of the girders over the decks and under the
// keels.
const frames = [posts[1], posts[3], posts[4], posts[6]],
  crown = 133,
  sole = -151;

const pt = ([s, y, z]: number[]): Vec3 => [at(s), y * U, z * U];
const cross = (a: number[], b: number[]) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const round = (r: number, n = 10): P2[] =>
  Array.from({ length: n }, (_, i) => [r * Math.cos((i * Math.PI * 2) / n), r * Math.sin((i * Math.PI * 2) / n)]);
const rect = (w: number, h: number, r = Math.min(w, h) * 0.2): P2[] =>
  fillet(
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ],
    r,
    2,
  );
// A straight member between two points, with its section drawn across it:
// the first number of the section lies level, or athwart on an upright.
function member(b: HullBuilder, p: number[], q: number[], section: P2[], paint: number, cap = paint, glow = 0) {
  const a = pt(p),
    c = pt(q),
    d = c.map((v, k) => v - a[k]),
    l = Math.hypot(...d),
    w = d.map((v) => v / l);
  const side = cross(Math.abs(w[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], w),
    n = Math.hypot(...side),
    u = side.map((v) => v / n),
    v = cross(u, w);
  b.skin(
    [a, c].map((o) => section.map(([i, j]) => o.map((x, k) => x + (u[k] * i + v[k] * j) * U) as Vec3)),
    paint,
    cap,
    glow,
  );
}

// The core: two arms and a drum that carries both mating rings. Station,
// half beam, top and bottom.
const core = [
  [frames[1] + 6, 24, 6, -46],
  [frames[1] + 16, 32, 18, -58],
  [436, 32, 18, -58],
  [450, 45, 34, -74],
  [530, 45, 34, -74],
  [544, 32, 18, -58],
  [frames[2] - 16, 32, 18, -58],
  [frames[2] - 6, 24, 6, -46],
];
const hub = ([, half, top, bottom]: number[]) => armored(half, top, bottom, 0.6, 0.6, 0.15, 0.15, 3);

// A tank lying along the keel line, with domed ends and two crimson straps.
function tank(b: HullBuilder, s0: number, s1: number, z: number, r: number) {
  const dome = [
      [0, 0.34],
      [0.03, 0.62],
      [0.08, 0.84],
      [0.15, 0.96],
      [0.24, 1],
    ],
    l = s1 - s0;
  const hoop = (s: number, k: number) => ring(s, round(r * k, 20), 0, z);
  b.skin(
    [...dome.map(([d, k]) => hoop(s0 + d * l, k)), ...[...dome].reverse().map(([d, k]) => hoop(s1 - d * l, k))],
    pale,
    ash,
  );
  for (const s of [s0 + l * 0.3, s1 - l * 0.3]) b.skin([hoop(s - 3, 1.03), hoop(s + 3, 1.03)], crimson, blood);
  for (const s of [s0, s1]) member(b, [s - 6, 0, z], [s + 6, 0, z], round(r * 0.3, 10), gun);
}

// Several meshes as one, each moved across the keel line.
function joined(parts: [mesh: BufferGeometry, y: number][]) {
  const out = new BufferGeometry(),
    count = parts.reduce((n, [m]) => n + m.attributes.position.count, 0);
  for (const [name, size] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['glow', 1],
  ] as const) {
    const data = new Float32Array(count * size);
    let o = 0;
    for (const [m, y] of parts) {
      const a = m.attributes[name].array;
      data.set(a, o);
      if (name === 'position') for (let i = 1; i < a.length; i += 3) data[o + i] += y;
      o += a.length;
    }
    out.setAttribute(name, new BufferAttribute(data, size));
  }
  const index: number[] = [];
  let base = 0;
  for (const [m] of parts) {
    for (const i of m.index!.array) index.push(i + base);
    base += m.attributes.position.count;
  }
  out.setIndex(index);
  return out;
}

export const stationMuzzles: Vec3[] = [];

export function stationGeometry() {
  const b = new HullBuilder();
  const [head, , , tail] = frames;

  // The frames: a girder over the decks and one under the keels, on posts
  // outside both hulls and in the gap between them.
  for (const s of frames) {
    const deck = s < 447 ? fore : aft;
    for (const z of [crown, sole]) {
      member(b, [s, -outer - 6, z], [s, outer + 6, z], rect(16, 14), lead, gun);
      for (const side of sides) {
        member(b, [s, side * (outer - 44), z], [s, side * (outer - 10), z], rect(18, 16), crimson, blood);
        member(b, [s, side * (berth - 20), z], [s, side * (berth + 20), z], rect(18, 16), ash, gun);
        b.box(at(s), side * (outer + 6.4) * U, z * U, 7 * U, 1 * U, 7 * U, flame, 1.7);
      }
    }
    for (const y of [-outer, 0, outer]) member(b, [s, y, sole], [s, y, crown], rect(12, 12), lead, gun);
    for (const side of sides) {
      // Feet on the deck and under the keel, clear of the hatches.
      for (const o of [-84, 84]) {
        member(b, [s, side * berth + o, deck - 1], [s, side * berth + o, crown - 6], rect(16, 12), gun, soot);
        member(b, [s, side * berth + o, sole + 6], [s, side * berth + o, floor + 1], rect(16, 12), gun, soot);
      }
      // Clamps from the posts to the walls, above and below the gallery.
      for (const z of [62, -98]) {
        member(b, [s, side * (berth + beam - 1), z], [s, side * (outer - 5), z], rect(12, 12), gun);
        member(b, [s, side * 5, z], [s, side * (inner + 1), z], rect(9, 9), gun);
      }
      // Knees under the upper girder and over the lower one.
      member(b, [s, side * 5, crown - 44], [s, side * (inner - 8), crown - 6], round(3.2, 8), gun);
      member(b, [s, side * 5, sole + 44], [s, side * (inner - 8), sole + 6], round(3.2, 8), gun);
    }
  }
  // Rails along the corners and the keel line, with ties across each bay.
  for (const z of [crown, sole]) {
    for (const y of [-outer, 0, outer]) member(b, [head - 10, y, z], [tail + 10, y, z], rect(12, 12), lead, gun);
    for (const side of sides) {
      frames.slice(1).forEach((s, i) => {
        const [from, to] = i % 2 ? [side * outer, 0] : [0, side * outer];
        member(b, [frames[i], from, z], [s, to, z], round(2.6, 8), gun);
      });
      lights(b, head, tail, side * (outer + 6), z, 18, 2.2);
    }
  }

  // The core between the collars, with a mating ring to each.
  sweep(b, core, hub, lead, { step: 12, cap: gun });
  plate(b, core, hub, 454, 526, face(3), crimson, { lift: 0.7, cap: blood });
  for (const starboard of [false, true]) {
    plate(b, core, hub, 452, 466, face(1, 3, starboard), crimson, { lift: 0.7, cap: blood });
    plate(b, core, hub, 514, 528, face(1, 3, starboard), crimson, { lift: 0.7, cap: blood });
    for (const [from, to] of [
      [frames[1] + 22, 430],
      [550, frames[2] - 22],
    ])
      plate(b, core, hub, from, to, face(2, 3, starboard), ash, { lift: 0.5, cap: gun });
  }
  for (const side of sides)
    member(b, [dock, side * 44, level], [dock, side * (inner - rise + 0.6), level], round(bore * 1.12, 24), ash, soot);
  windows(b, core, frames[1] + 22, 430, -18, 7, { size: 2 });
  windows(b, core, 550, frames[2] - 22, -18, 7, { size: 2 });
  windows(b, core, 456, 524, 10, 9, { size: 2, tint: lamp });

  // The control tower rises through the gap to a gallery well above the frame.
  const watch = 208;
  pillar(
    b,
    [
      { z: 30, s0: 462, s1: 518, y: 0, w: 52 },
      { z: 116, s0: 466, s1: 514, y: 0, w: 46 },
      { z: 122, s0: 460, s1: 520, y: 0, w: 54 },
      { z: 144, s0: 460, s1: 520, y: 0, w: 54 },
      { z: 150, s0: 468, s1: 512, y: 0, w: 40 },
      { z: watch - 22, s0: 468, s1: 512, y: 0, w: 40 },
      { z: watch - 12, s0: 446, s1: 534, y: 0, w: 82 },
      { z: watch + 16, s0: 446, s1: 534, y: 0, w: 82 },
      { z: watch + 23, s0: 456, s1: 524, y: 0, w: 62 },
    ],
    lead,
    { cap: gun, round: 8 },
  );
  pillar(
    b,
    [
      { z: watch - 5, s0: 445, s1: 535, y: 0, w: 84 },
      { z: watch + 9, s0: 445, s1: 535, y: 0, w: 84 },
    ],
    glass,
    { cap: soot, round: 8.4 },
  );
  for (const side of sides) {
    lights(b, 454, 526, side * 42, watch + 2, 12, 6, lamp, 4);
    for (const y of [-26, -9, 9, 26])
      b.box(at(490 + side * 45.2), y * U, (watch + 2) * U, 0.7 * U, 10 * U, 6 * U, y === 9 ? flame : lamp, 1.7);
    slab(b, 470, 510, side * 20.4, 1.6, 156, watch - 28, crimson, { round: 0.5, bevel: 2, cap: blood });
  }
  slab(b, 468, 512, 0, 40, watch + 22.4, watch + 25, crimson, { round: 1, bevel: 1.2, cap: blood });
  member(b, [490, 0, watch + 23], [490, 0, watch + 84], round(2.4, 8), gun);
  member(b, [474, 0, watch + 56], [506, 0, watch + 56], round(1.2, 6), ash);
  member(b, [490, -14, watch + 68], [490, 14, watch + 68], round(1.2, 6), ash);
  b.box(at(490), 0, (watch + 85.5) * U, 2.4 * U, 2.4 * U, 3 * U, ember, 2);

  // The docking boom hangs under the core, with a collar at its foot and one
  // on each side.
  pillar(
    b,
    [
      { z: -228, s0: 472, s1: 508, y: 0, w: 36 },
      { z: -222, s0: 466, s1: 514, y: 0, w: 48 },
      { z: -168, s0: 466, s1: 514, y: 0, w: 48 },
      { z: -160, s0: 472, s1: 508, y: 0, w: 36 },
      { z: -70, s0: 472, s1: 508, y: 0, w: 36 },
    ],
    lead,
    { cap: gun, round: 6 },
  );
  collar(b, { c: pt([490, 0, -228]), n: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0] }, 13, 5);
  for (const side of sides) {
    collar(b, { c: pt([490, side * 24, -195]), n: [0, side, 0], u: [1, 0, 0], v: [0, 0, 1] }, 15, 5);
    slab(b, 474, 506, side * 18.4, 1.6, -150, -110, crimson, { round: 0.5, bevel: 2, cap: blood });
  }

  // Tanks in the gap, two to a bay, and a pair of radiators over each.
  for (const [from, to] of [
    [frames[0], frames[1]],
    [frames[2], frames[3]],
  ]) {
    for (const z of [26, -64]) tank(b, from + 14, to - 14, z, 39);
    const s = (from + to) / 2;
    slab(b, s - 52, s + 52, 0, 30, crown + 4, crown + 12, gun, { round: 2, bevel: 3 });
    for (const side of sides) {
      const root = [side * 9, crown + 9],
        tip = [side * 108, crown + 132];
      member(b, [s, ...root], [s, ...tip], rect(100, 2.4, 0.8), soot, gun);
      for (const e of [-50, 50]) member(b, [s + e, ...root], [s + e, ...tip], rect(4.4, 4.4), gun);
      for (let i = -3; i <= 3; i++)
        member(b, [s + i * 12.5, ...root], [s + i * 12.5, ...tip], rect(1.5, 3.4, 0.4), ember, ember, 1.2);
      // Stays from the head of each panel to the outer rail.
      for (const end of [from, to]) member(b, [s, ...tip], [end, side * outer, crown], round(1.1, 6), ash);
    }
  }

  const hull = troopshipGeometry(false);
  const mesh = joined([
    [b.geometry(), 0],
    [hull, -berth * U],
    [hull, berth * U],
  ]);
  hull.dispose();
  return mesh;
}
