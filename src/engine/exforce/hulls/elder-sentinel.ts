import { Color, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { Smooth, dice, type Look } from '../kit-elder';

// The Sentinel. The books give two things: a huge spider, and jagged spurs on
// long limbs. The rest is ours. Ten limbs, no two alike, stand out of a knot of
// rings round a core with holes in it. It has no bow, no lights and no pattern
// that repeats. The page fades parts of it out of space, so nothing here needs
// to be missing. Six limbs are drawn with the body and four move on their own.
//
// It is grown, not built. A limb is a chain of long bones with three ridges
// that wind along them. Spurs stand on the ridges and get longer towards the
// next joint. It was pearl once: the skin is burnt, and only the ridges and the
// points of the spurs are worn bright. One unit is fifteen metres.

const char = new Color(0x15131c),
  coal = new Color(0x272331),
  ash = new Color(0x463f55),
  bone = new Color(0x8d82a4),
  worn = new Color(0xddd0f2),
  dark = new Color(0x050407);

type Dice = () => number;
const span = (roll: Dice, lo: number, hi: number) => lo + (hi - lo) * roll();
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const v3 = (p: Vec3) => new Vector3(...p);
const row = (p: Vector3) => p.toArray() as Vec3;
const tone = (from: Color, to: Color, k: number): Look => ({ color: from.clone().lerp(to, Math.min(1, Math.max(0, k))), glow: 0 });
const flat = (color: Color): Look => ({ color, glow: 0 });

// Two directions across a line. The second is square to the first.
function across(along: Vector3, turn: number): [Vector3, Vector3] {
  const e = new Vector3(0, 0, 1);
  if (Math.abs(along.z) > 0.9) e.set(1, 0, 0);
  e.cross(along).normalize();
  const f = along.clone().cross(e);
  return [
    e.clone().multiplyScalar(Math.cos(turn)).addScaledVector(f, Math.sin(turn)),
    f.clone().multiplyScalar(Math.cos(turn)).addScaledVector(e, -Math.sin(turn)),
  ];
}

// A spur: a wide foot that flows out of the bone, a body with a keel along its
// outer side, and a worn point. `bend` is where the point leans.
type Spur = { n?: number; steps?: number; from?: Color; flare?: number; foot?: number };
function spur(m: Smooth, root: Vector3, way: Vector3, long: number, r: number, bend: Vector3, o: Spur = {}) {
  const { n = 5, steps = 4, from = coal, flare = 0.9, foot = -0.05 } = o;
  // The keel stands on the outside of the bend.
  const keel = bend.clone().addScaledVector(way, -bend.dot(way)).negate();
  if (keel.lengthSq() < 1e-4) keel.copy(across(way, 1)[0]);
  keel.normalize();
  const side = way.clone().cross(keel),
    p = new Vector3();
  const rings = Array.from({ length: steps + 1 }, (_, j) => {
    // The first ring lies inside the bone.
    const t = j ? ((j - 0.6) / (steps - 0.6)) ** 1.25 : foot,
      size = j === steps ? 0.004 : r * ((1 - Math.max(0, t)) ** 0.85 + flare * Math.exp(-Math.max(0, t) * 11));
    p.copy(root).addScaledVector(way, long * t).addScaledVector(bend, long * 0.34 * Math.max(0, t) ** 2);
    return Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i * 2 * Math.PI) / n,
        c = size * Math.cos(a) * (i ? 0.9 : 1.45),
        d = size * Math.sin(a) * 0.78;
      return [p.x + keel.x * c + side.x * d, p.y + keel.y * c + side.y * d, p.z + keel.z * c + side.z * d];
    });
  });
  m.hide(rings, (j, i) => {
    const t = j / steps;
    return t < 0.5 ? tone(from, i ? ash : bone, t * 1.6) : tone(i ? ash : bone, worn, (t - 0.45) * 1.8);
  });
}

// ---- A bone.

// Its section: three ridges, and between them hollows. Angle, reach, and how
// worn the skin is there.
const half: [angle: number, reach: number, wear: number][] = [[0, 1.62, 1], [0.2, 1.08, 0.12], [0.62, 0.82, 0], [1.2, 0.88, 0.03], [1.78, 0.98, 0.1], [2.06, 1.5, 0.9], [2.3, 1.02, 0.1], [2.76, 0.8, 0]];
const section = [...half, [Math.PI, 0.86, 0.05] as (typeof half)[0], ...half.slice(1).toReversed().map(([a, r, w]): (typeof half)[0] => [-a, r, w])];

type Shaft = {
  // The middle of the bone, its thickness, and a point on its skin.
  mid: (t: number) => Vector3;
  size: (t: number) => number;
  skin: (t: number, a: number, out?: number) => Vector3;
  out: (t: number, a: number) => Vector3;
  along: Vector3;
  long: number;
};
type Kind = 'bone' | 'claw' | 'torn';
function shaft(m: Smooth, a: Vector3, c: Vector3, [r0, r1]: [number, number], dorsal: Vector3, roll: Dice, kind: Kind, nodes: number[]): Shaft {
  const along = c.clone().sub(a),
    long = along.length();
  along.divideScalar(long);
  const e = dorsal.clone().addScaledVector(along, -dorsal.dot(along));
  if (e.lengthSq() < 1e-3) e.copy(across(along, roll() * 7)[0]);
  e.normalize();
  const f = along.clone().cross(e),
    // The two bones that end where the whole thing ends must not swing past.
    bow = span(roll, 0.03, 0.075) * long * (Math.abs(c.x) > 199 ? 0.4 : 1),
    lean = span(roll, -0.03, 0.03) * long,
    twist = span(roll, 0.35, 0.9) * (roll() < 0.5 ? -1 : 1);
  const mid = (t: number) => {
    const s = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    return a.clone().addScaledVector(along, long * t).addScaledVector(e, bow * s).addScaledVector(f, lean * s * Math.cos(Math.PI * t));
  };
  // Thick at both ends and thin between. At each node the skin flares into a
  // cuff that ends in a lip.
  const size = (t: number) => {
    let k = 0.6 + 0.4 * Math.exp(-(((t - 0.03) / 0.08) ** 2));
    if (kind === 'claw') k *= Math.max(0, 1 - t) ** 0.62 * 1.12;
    else k += 0.52 * Math.exp(-(((t - 0.95) / 0.075) ** 2));
    for (const at of nodes) {
      const d = t - at;
      if (d > -0.1 && d <= 0.001) k += 0.34 * (1 + d / 0.1) ** 2;
    }
    return lerp(r0, r1, t) * k;
  };
  const out = (t: number, angle: number) => {
    const u = angle + twist * t;
    return e.clone().multiplyScalar(Math.cos(u)).addScaledVector(f, Math.sin(u));
  };
  const skin = (t: number, angle: number, reach = 1) => mid(t).addScaledVector(out(t, angle), size(t) * reach);
  const end = kind === 'torn' ? 0.8 : 1;
  const stops = [0, 0.03, 0.08, 0.15, ...nodes.flatMap((n) => [n - 0.1, n - 0.05, n - 0.015, n, n + 0.004, n + 0.05]), ...(kind === 'claw' ? [0.8, 0.88, 0.95, 1] : [0.8, 0.86, 0.905, 0.94, 0.97, 1])].filter((t) => t <= end);
  const rough = stops.map(() => section.map(() => span(roll, 0.95, 1.06)));
  m.hide(
    stops.map((t, j) => {
      const [p, r] = [mid(t), Math.max(0.003, size(t))];
      return section.map(([angle, reach], i): Vec3 => row(p.clone().addScaledVector(out(t, angle), r * lerp(1, reach, t > 0.01 && t < 0.995 ? 1 : 0.4) * rough[j][i])));
    }),
    (j, i) => {
      const lip = nodes.includes(stops[j]) ? 0.55 : 0,
        point = kind === 'claw' ? Math.max(0, stops[j] - 0.5) * 1.5 : 0,
        band = j % 2 ? 0.08 : 0;
      return tone(char, bone, section[i][2] * 0.85 + 0.12 + lip + point - band - (stops[j] === 0 ? 0.4 : 0));
    },
  );
  return { mid, size, skin, out, along, long };
}
const ridges = [2.06, -2.06, 0];

// A broad pointed scale with a crest, that curls away at its tip.
function scale(m: Smooth, root: Vector3, way: Vector3, face: Vector3, long: number, wide: number, curl: number) {
  const side = way.clone().cross(face).normalize(),
    steps = 5;
  const rings = Array.from({ length: steps + 1 }, (_, j) => {
    const t = j / steps,
      w = wide * Math.sin(Math.PI * (0.24 + 0.76 * t)) ** 0.8,
      p = root.clone().addScaledVector(way, long * t).addScaledVector(face, long * curl * t * t);
    return [-1, -0.5, 0, 0.5, 1].map((u): Vec3 => row(p.clone().addScaledVector(side, u * w).addScaledVector(face, w * (0.42 - 0.6 * u * u))));
  });
  m.hide(rings, (j, i) => tone(coal, i === 2 ? worn : bone, (j / steps) ** 2 * 0.8 + (i === 2 ? 0.25 : 0) + (i % 4 ? 0 : 0.22)), { open: true });
}

function globe(m: Smooth, at: Vector3, r: number, paint: Color) {
  m.hide(
    Array.from({ length: 7 }, (_, j) => {
      const a = (Math.PI * j) / 6;
      return Array.from({ length: 9 }, (_, i): Vec3 => {
        const c = (2 * Math.PI * i) / 9,
          s = Math.max(0.002, Math.sin(a)) * r;
        return [at.x + r * Math.cos(a), at.y + s * Math.cos(c), at.z + s * Math.sin(c)];
      });
    }),
    () => flat(paint),
  );
}
// A cord through points, for the sinews that work a joint.
function cord(m: Smooth, points: Vector3[], r: number) {
  m.hide(
    points.map((p, j) => {
      const way = points[Math.min(points.length - 1, j + 1)].clone().sub(points[Math.max(0, j - 1)]).normalize(),
        [e, f] = across(way, 0),
        k = r * (1.5 - 0.8 * Math.sin((Math.PI * j) / (points.length - 1)));
      return [0, 1, 2, 3].map((i): Vec3 => row(p.clone().addScaledVector(e, k * Math.cos((i * Math.PI) / 2)).addScaledVector(f, k * Math.sin((i * Math.PI) / 2))));
    }),
    (j) => (j % 2 ? flat(ash) : flat(coal)),
  );
}

type Limb = {
  seed: number;
  // Corners of the limb, from the core outwards.
  path: Vec3[];
  // Thickness at the root and at the tip.
  thick: [number, number];
  // How torn the cuffs of the joints are.
  wild: number;
  // Spurs on one ridge of a bone, and their length against the thickness.
  spurs: number;
  long: number;
  // The last length is a bare blade of bone.
  scythe?: boolean;
  // Something took the rest.
  stump?: boolean;
  // Side limbs that leave from a corner.
  forks?: { from: number; path: Vec3[]; thick: number }[];
};
function limb(m: Smooth, o: Limb) {
  const roll = dice(o.seed),
    line = o.path.map(v3),
    bones = line.length - 1,
    hand = o.forks?.some((f) => f.from === bones);
  const size = (k: number) => o.thick[1] + (o.thick[0] - o.thick[1]) * (1 - k / bones) ** 1.15;
  const way = (k: number) => line[k + 1].clone().sub(line[k]).normalize();
  // The outside of the bend at a corner.
  const outside = (k: number) => {
    const bend = k > 0 && k < bones ? way(k - 1).sub(way(k)) : new Vector3(0, 0, 1);
    return bend.lengthSq() < 0.01 ? new Vector3(0, 0, 1) : bend.normalize();
  };
  let before: Shaft | undefined;
  for (let k = 0; k < bones; k++) {
    const end = k + 1 === bones,
      kind: Kind = end && o.stump ? 'torn' : end && !hand ? 'claw' : 'bone';
    const r: [number, number] = [size(k), size(k + 1)];
    if (end && o.scythe) {
      blade(m, line[k], line[k + 1], r[0], outside(k), roll);
      if (before) joint(m, before, undefined, line[k], outside(k), r[0], o, roll);
      break;
    }
    const nodes = kind === 'torn' ? [0.42] : [span(roll, 0.3, 0.4), span(roll, 0.58, 0.68)];
    const one = shaft(m, line[k], line[k + 1], r, outside(k).add(outside(k + 1)), roll, kind, nodes);
    // Small spurs in rows. They lean towards the next joint and grow towards
    // it, and here and there one is broken off.
    for (const [q, angle] of ridges.entries()) {
      const n = q === 2 ? Math.ceil(o.spurs / 2) : o.spurs;
      for (let i = 0; i < n; i++) {
        // They stand close together near the joint and thin out behind it.
        const t = lerp(0.2, kind === 'claw' ? 0.7 : 0.9, ((i + 0.25 + 0.5 * roll()) / n) ** 0.7),
          at = one.size(t);
        if (kind === 'torn' && t > 0.7) continue;
        const long = at * o.long * (0.3 + 1.15 * t * t) * span(roll, 0.6, 1.3) * (roll() < 0.12 ? 0.35 : 1);
        spur(m, one.skin(t, angle, 1.3), one.out(t, angle).addScaledVector(one.along, span(roll, 0.3, 0.8)).normalize(), long, at * 0.2, one.along.clone().multiplyScalar(span(roll, 0.4, 1.1)));
      }
    }
    // A ring of longer ones round each lip.
    for (const node of nodes)
      for (let i = 0; i < 3; i++) {
        const angle = ((i + roll() * 0.6) * 2 * Math.PI) / 3,
          at = one.size(node - 0.002);
        spur(m, one.skin(node - 0.012, angle, 0.82), one.out(node, angle).multiplyScalar(0.75).add(one.along).normalize(), at * span(roll, 1.1, 2.3), at * 0.2, one.out(node, angle).multiplyScalar(0.7));
      }
    if (kind === 'torn') break_(m, one, roll);
    if (before) joint(m, before, one, line[k], outside(k), r[0], o, roll);
    if (end && hand) joint(m, one, undefined, line[bones], way(k), r[1] * 1.1, o, roll);
    before = one;
  }
  for (const fork of o.forks ?? [])
    limb(m, {
      ...o,
      seed: o.seed + 31 + fork.from + Math.round(fork.thick + fork.path[0][0]),
      path: [row(line[fork.from]), ...fork.path],
      thick: [fork.thick, o.thick[1] * (hand ? 0.5 : 1)],
      spurs: Math.max(3, o.spurs - 2),
      forks: undefined,
      scythe: false,
    });
}

// A joint: a dark ball, a cuff of scales over it from the bone before, sinews
// across the inside of the bend and great spurs on the outside.
function joint(m: Smooth, a: Shaft, c: Shaft | undefined, at: Vector3, out: Vector3, r: number, { wild, long }: Limb, roll: Dice) {
  globe(m, at, r * 1.02, char);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const angle = ((i + 0.3 * roll()) * 2 * Math.PI) / n,
      face = a.out(0.93, angle),
      reach = r * span(roll, 1.3, 2.1) * (0.7 + 0.4 * wild);
    scale(m, a.skin(0.915, angle, 0.98), a.along.clone().addScaledVector(face, 0.16 * wild).normalize(), face, reach, r * span(roll, 0.5, 0.68), span(roll, 0.12, 0.5) * wild);
  }
  if (c)
    for (const angle of [2.5, Math.PI, -2.5]) {
      const [p, q] = [a.skin(0.83, angle, 0.95), c.skin(0.2, angle, 0.95)],
        sag = p.clone().add(q).multiplyScalar(0.5).sub(at).normalize().multiplyScalar(r * 0.7);
      cord(m, [p, p.clone().lerp(q, 0.25).addScaledVector(sag, 0.7), p.clone().lerp(q, 0.5).add(sag), p.clone().lerp(q, 0.75).addScaledVector(sag, 0.7), q], r * 0.13);
    }
  // Keep the ends of the whole thing clean: they set its size.
  if (Math.abs(at.x) > 170) return;
  const [e, f] = across(out, roll() * 7);
  for (let i = 0; i < 3; i++) {
    const away = out.clone().addScaledVector(i % 2 ? e : f, i ? span(roll, 0.5, 1) * (i > 1 ? -1 : 1) : 0.1).normalize();
    spur(m, at.clone().addScaledVector(away, r * 0.7), away, r * long * span(roll, 1.2, 1.7) * (i ? 0.7 : 1.7), r * (i ? 0.3 : 0.42), a.along.clone().multiplyScalar(span(roll, -0.9, 0.9)).addScaledVector(e, span(roll, -0.4, 0.4)), { n: 8, steps: 7, flare: 0.7 });
  }
}

// The torn end of a bone: a hollow, a wall that ends in splinters, and what ran
// through it.
function break_(m: Smooth, one: Shaft, roll: Dice) {
  const t = 0.8,
    n = 14;
  m.hide(
    [[0.8, 1], [0.8, 0.72], [0.6, 0.55], [0.5, 0.02]].map(([s, k]) => section.map(([angle, reach]): Vec3 => row(one.mid(s).addScaledVector(one.out(s, angle), one.size(t) * reach * k)))),
    (j) => flat(j ? dark : ash),
  );
  for (let i = 0; i < n; i++) {
    const angle = ((i + 0.6 * roll()) * 2 * Math.PI) / n,
      face = one.out(t, angle),
      r = one.size(t);
    scale(m, one.skin(t - 0.03, angle, 0.92), one.along.clone().addScaledVector(face, span(roll, -0.1, 0.35)).normalize(), face, r * span(roll, 0.7, 3), r * span(roll, 0.2, 0.36), span(roll, -0.15, 0.3));
  }
  for (let i = 0; i < 6; i++) {
    const p = one.mid(0.6).addScaledVector(one.out(0, i * 1.05), one.size(t) * 0.36),
      loose = one.along.clone().multiplyScalar(one.long * span(roll, 0.07, 0.13)),
      hang = new Vector3(span(roll, -1, 1), span(roll, -1, 1), span(roll, -1, 1)).multiplyScalar(one.size(t) * 1.5);
    cord(m, [0, 1, 2, 3, 4].map((j) => p.clone().addScaledVector(loose, j * 0.62).addScaledVector(hang, (j / 4) ** 2)), 0.32);
  }
}

// A thin curved blade: a round back, a groove along the flat, and an inner edge
// with teeth that lie back like those of a saw.
function blade(m: Smooth, first: Vector3, end: Vector3, r: number, out: Vector3, roll: Dice) {
  const chord = end.clone().sub(first),
    long = chord.length(),
    along = chord.clone().divideScalar(long),
    up = out.clone().addScaledVector(along, -out.dot(along)).normalize(),
    side = along.clone().cross(up);
  const teeth = 13,
    steps = teeth * 3,
    depth = Array.from({ length: teeth + 1 }, () => span(roll, 0.55, 1));
  const place = (t: number, h: number, w: number) =>
    first.clone().addScaledVector(along, long * t).addScaledVector(up, long * 0.24 * Math.sin(Math.PI * t ** 0.86) + h).addScaledVector(side, w);
  // Height over the middle, share of the width, and wear, round the section.
  const cut: [height: number, thick: number, wear: number][] = [[0.42, 0, 0.7], [0.36, 0.7, 0.55], [0.22, 1, 0.4], [0.12, 0.62, 0.1], [-0.1, 0.55, 0.1], [-0.2, 0.7, 0.45], [-1, 0, 1]];
  const ring = [...cut, ...cut.slice(1, -1).toReversed().map(([h, w, k]): (typeof cut)[0] => [h, -w, k])];
  m.hide(
    Array.from({ length: steps + 1 }, (_, j) => {
      const t = j / steps,
        wide = r * 3.1 * (1 - t) ** 0.72 * (0.26 + 0.74 * Math.min(1, t * 5)) + 0.004,
        thin = r * 0.44 * (1 - t) ** 0.8 * (1.6 - 0.6 * Math.min(1, t * 6)) + 0.002,
        // Two steps up the back of a tooth, one straight down.
        tooth = lerp(0.62, 1.04 * depth[Math.floor(j / 3)], (j % 3) / 2);
      return ring.map(([h, w]): Vec3 => row(place(t - (h < -0.9 ? 0.012 * (j % 3) : 0), wide * (h < -0.5 ? h * tooth : h), thin * w)));
    }),
    (j, i) => tone(coal, worn, ring[i][2] * 0.75 + 0.25 * (j / steps)),
  );
  // Spurs along the back, near the root.
  for (let i = 0; i < 6; i++) {
    const t = 0.05 + i * 0.075;
    spur(m, place(t, r * 1.1 * (0.5 + t), 0), up.clone().addScaledVector(along, -0.5).normalize(), r * span(roll, 1.2, 2.2) * (1 - t), r * 0.22, along.clone().multiplyScalar(-0.8));
  }
}

// ---- The rings. The limbs are wild, and the rings are not: a band with two
// rails and a ladder of slats between them, a tooth at every even step along
// its inner edge, broken in one place. Spokes run in from it and miss the
// middle.
type Band = { seed: number; mid?: Vec3; axis: Vec3; r: number; wide: number; steps: number; spokes: number; gap: number; fine?: number };
// Half of its section, from the outer edge in: reach, height, wear.
const rail: [reach: number, high: number, wear: number][] = [[0.62, 0.05, 1], [0.44, 0.28, 0.5], [0.28, 0.3, 0.2], [0.22, 0.13, 0], [-0.16, 0.12, 0.4], [-0.22, 0.25, 0.6], [-0.36, 0.22, 0.4], [-0.52, 0.04, 0.9]];
function band(m: Smooth, o: Band) {
  const roll = dice(o.seed),
    mid = v3(o.mid ?? [0, 0, 0]),
    axis = v3(o.axis).normalize(),
    [e, f] = across(axis, roll() * 7),
    fine = o.fine ?? 1;
  const spoke = (a: number) => e.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a));
  const place = (a: number, r: number, off: number) => mid.clone().addScaledVector(spoke(a), r).addScaledVector(axis, off);
  const step = (2 * Math.PI) / o.steps,
    all = o.steps - o.gap,
    ends = (i: number) => Math.min(1, 0.03 + Math.min(i, all - i) * 0.24);
  const loop = [...rail, ...rail.toReversed().map(([r, h, w]): (typeof rail)[0] => [r, -h, w])];
  const lines = [...loop, loop[0]].map(([reach, high]) =>
    Array.from({ length: all * fine + 1 }, (_, j): Vec3 => {
      const i = j / fine,
        // The outer edge is cut back at every sixth step.
        notch = reach > 0.4 && Math.abs((i % 6) - 3) < 0.6 ? 0.74 : 1;
      return row(place(i * step, o.r + o.wide * reach * notch * ends(i), o.wide * high * ends(i)));
    }),
  );
  m.ribbon(lines, loop.map(([, , wear], k) => tone(char, bone, (wear + loop[(k + 1) % loop.length][2]) * 0.42 + 0.04)));
  for (let i = 1; i < all; i++) {
    const a = i * step,
      inward = spoke(a).negate(),
      along = spoke(a + Math.PI / 2),
      k = ends(i);
    // A slat to every step, on both faces.
    if (k > 0.9)
      for (const face of [-1, 1]) {
        const slat = ([[-0.2, 0.12], [-0.13, 0.21], [0.13, 0.21], [0.2, 0.12]] as const).map(([d, h]) => [0.2, -0.14].map((r): Vec3 => row(place(a + d * step, o.r + o.wide * r, face * o.wide * h))));
        m.ribbon(slat, [flat(coal), flat(i % 6 === 3 ? bone : ash), flat(char)]);
      }
    if (i % 2) spur(m, place(a, o.r - o.wide * 0.4 * k, 0), inward.clone().addScaledVector(along, 0.55).normalize(), o.wide * (i % 6 === 3 ? 3.2 : 1.7) * k, o.wide * (i % 6 === 3 ? 0.2 : 0.14), along, { from: ash });
    if (i % 6 === 0)
      spur(m, place(a, o.r + o.wide * 0.3, 0), inward.clone().negate().addScaledVector(along, -0.4).normalize(), o.wide * span(roll, 1.7, 3.4) * k, o.wide * 0.22, along.clone().negate(), { n: 6, steps: 6 });
  }
  for (let i = 0; i < o.spokes; i++) {
    const a = ((i + 0.4 * roll()) * all * step) / o.spokes,
      from = place(a, o.r, 0),
      goes = place(a + 2.6, o.r * span(roll, 0.1, 0.4), o.r * span(roll, -0.25, 0.25)).sub(from),
      long = goes.length() * span(roll, 0.8, 1.2);
    spur(m, from, goes.normalize(), long, o.wide * 0.24, axis.clone().multiplyScalar(span(roll, -0.4, 0.4)), { n: 8, steps: 9, flare: 0.25, foot: 0 });
  }
}

// ---- The core: a burnt stone with three hollows that have teeth. Scales lie
// over it like those of a cone, and the stone between them is cracked.
const pits: { way: Vector3; size: number }[] = [
  { way: new Vector3(0.7, 0.52, 0.42).normalize(), size: 0.74 },
  { way: new Vector3(-0.82, 0.3, -0.35).normalize(), size: 0.5 },
  { way: new Vector3(0.1, -0.9, 0.34).normalize(), size: 0.58 },
];
function core(m: Smooth, size: number) {
  const roll = dice(4),
    n = 72,
    rows = 46,
    p = new Vector3();
  const rough = Array.from({ length: 26 }, () => ({
    way: new Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize(),
    k: span(roll, -0.16, 0.24),
    w: span(roll, 8, 40),
  }));
  const shape = (d: Vector3): [r: number, dark: number, wear: number] => {
    let r = 1 + rough.reduce((sum, { way, k, w }) => sum + k * Math.exp(-w * (1 - d.dot(way))), 0),
      deep = 0,
      wear = 0;
    // Cracks: where two slow waves cross zero together.
    const crack = Math.exp(-((Math.sin(d.x * 11 + 3 * Math.sin(d.y * 5)) * Math.sin(d.z * 12 + 2.5 * Math.sin(d.x * 6 + 1))) ** 2) * 40);
    r *= 1 - 0.035 * crack;
    for (const pit of pits) {
      const off = Math.acos(Math.min(1, d.dot(pit.way))) / pit.size;
      if (off < 1) {
        // The hollow goes down in steps, like a shell seen from its mouth.
        const steps = off + 0.028 * Math.sin(off * 34);
        r *= 0.14 + 0.86 * Math.max(0, steps) ** 2.4;
        deep = Math.max(deep, 1 - off);
        wear = Math.max(wear, 0.5 * Math.max(0, Math.sin(off * 34)) * off);
      } else {
        const lip = Math.exp(-((off - 1) ** 2) * 30);
        r *= 1 + 0.18 * lip;
        wear = Math.max(wear, 0.6 * lip);
      }
    }
    return [r, deep, wear - 0.2 * crack];
  };
  const looks: Look[][] = [];
  const rings = Array.from({ length: rows + 1 }, (_, j) => {
    looks.push([]);
    return Array.from({ length: n }, (_, i): Vec3 => {
      const a = (Math.PI * j) / rows,
        c = (2 * Math.PI * i) / n,
        s = Math.max(1e-4, Math.sin(a));
      const [r, deep, wear] = shape(p.set(Math.cos(a), s * Math.cos(c), s * Math.sin(c)));
      looks[j].push(deep > 0.45 ? tone(dark, char, (0.75 - deep) * 2) : tone(char, bone, 0.22 + wear - deep * 0.4));
      return row(p.multiplyScalar(size * r));
    });
  });
  m.hide(rings, (j, i) => looks[j][i]);
  // Scales, set out in the spiral of a seed head.
  const count = 78;
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count,
      a = i * 2.39996,
      d = new Vector3(Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a));
    const near = Math.min(...pits.map((pit) => Math.acos(Math.min(1, d.dot(pit.way))) / pit.size));
    if (near < 1.02) continue;
    // Each points away from the nearest hollow.
    const away = pits.reduce((sum, pit) => sum.addScaledVector(pit.way, -Math.exp(3 * d.dot(pit.way))), new Vector3());
    away.addScaledVector(d, -away.dot(d)).normalize();
    const face = d.clone();
    scale(m, d.clone().multiplyScalar(size * (shape(d)[0] - 0.02)), away.addScaledVector(face, 0.28).normalize(), face, size * span(roll, 0.26, 0.5), size * span(roll, 0.1, 0.17), span(roll, 0.1, 0.6));
  }
  // Teeth stand round each hollow in two rows and lean in over it.
  for (const { way, size: wide } of pits) {
    const [e, f] = across(way, 1);
    for (const [ring, many] of [[1, Math.round(34 * wide)], [0.72, Math.round(20 * wide)]])
      for (let i = 0; i < many; i++) {
        const a = ((i + (ring < 1 ? 0.5 : 0)) * 2 * Math.PI) / many,
          lip = e.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a)),
          d = way.clone().multiplyScalar(Math.cos(wide * ring)).addScaledVector(lip, Math.sin(wide * ring));
        const goes = way.clone().multiplyScalar(0.7).addScaledVector(lip, ring < 1 ? -0.35 : -0.6).normalize();
        spur(m, d.clone().multiplyScalar(size * (shape(d)[0] - 0.03)), goes, size * wide * span(roll, 0.55, 1.1) * ring, size * 0.034, lip.clone().multiplyScalar(-0.9), { n: 6, steps: 6, from: ash });
      }
  }
}

// ---- The ten limbs.

const still: Limb[] = [
  // The longest: up over the core, then a dead straight fall to the far end.
  {
    seed: 11,
    path: [[12, 8, 10], [44, 28, 62], [96, 40, 112], [140, 30, 86], [176, 18, 8], [200, 6, -92]],
    thick: [8.4, 2.2],
    wild: 1.1,
    spurs: 5,
    long: 2.5,
  },
  // Its answer on the other side, bent the wrong way at the third joint.
  {
    seed: 23,
    path: [[-14, 4, 8], [-52, 12, 54], [-88, -8, 34], [-122, -30, 96], [-168, -22, 60], [-200, 14, -44]],
    thick: [9, 2.1],
    wild: 1.3,
    spurs: 5,
    long: 2.2,
    forks: [{ from: 3, path: [[-140, -72, 128], [-128, -96, 168]], thick: 4.4 }],
  },
  // A scythe raised over the whole thing.
  {
    seed: 37,
    path: [[2, -10, 16], [-8, -38, 78], [22, -52, 134], [70, -40, 164], [138, 4, 142]],
    thick: [8, 2.6],
    wild: 0.9,
    spurs: 5,
    long: 2.8,
    scythe: true,
  },
  // Straight down, like a leg that has found the ground.
  {
    seed: 41,
    path: [[6, 8, -14], [26, 44, -34], [18, 74, -10], [22, 98, -74], [8, 112, -172]],
    thick: [7.6, 1.9],
    wild: 1.2,
    spurs: 5,
    long: 2.3,
  },
  // Low and reaching, split in three at the end like a hand.
  {
    seed: 59,
    path: [[14, -10, -6], [58, -46, 14], [98, -88, -18], [132, -112, -34]],
    thick: [8, 4],
    wild: 1,
    spurs: 5,
    long: 2,
    forks: [
      { from: 3, path: [[160, -108, -20], [184, -120, -58]], thick: 3.6 },
      { from: 3, path: [[146, -142, -44], [142, -168, -86]], thick: 3.6 },
      { from: 3, path: [[126, -124, -70], [138, -112, -112]], thick: 3 },
    ],
  },
  // A stump. Something took the rest.
  {
    seed: 67,
    path: [[-10, 12, -8], [-44, 46, -22], [-70, 74, 4]],
    thick: [10, 6],
    wild: 1.7,
    spurs: 6,
    long: 1.8,
    stump: true,
  },
];
const moved: Limb[] = [
  {
    seed: 73,
    path: [[-8, -12, 4], [-34, -56, 40], [-56, -104, 28], [-62, -138, -36], [-94, -150, -118]],
    thick: [7.6, 1.9],
    wild: 1.1,
    spurs: 5,
    long: 2.4,
  },
  {
    seed: 83,
    path: [[4, 14, 8], [18, 62, 50], [2, 112, 74], [-22, 148, 38], [-30, 160, -40]],
    thick: [7.4, 2],
    wild: 1.2,
    spurs: 5,
    long: 2.5,
  },
  {
    seed: 97,
    path: [[-12, -2, -12], [-50, -8, -52], [-104, 10, -58], [-128, 24, -112], [-116, 20, -178]],
    thick: [8, 1.9],
    wild: 1,
    spurs: 5,
    long: 2.2,
    scythe: true,
  },
  {
    seed: 101,
    path: [[-4, 6, 16], [-26, 30, 72], [-70, 52, 104], [-84, 60, 160], [-60, 74, 196]],
    thick: [6.6, 1.7],
    wild: 1.4,
    spurs: 6,
    long: 2.7,
  },
];

// The light falls off towards the core, so the limbs come out of the dark.
function grown(draw: (m: Smooth) => void) {
  const m = new Smooth();
  draw(m);
  const mesh = m.geometry(),
    at = mesh.attributes.position.array,
    color = mesh.attributes.color.array;
  for (let i = 0; i < at.length; i += 3) {
    const k = 0.62 + 0.6 * Math.min(1, Math.hypot(at[i], at[i + 1], at[i + 2]) / 150);
    for (let d = 0; d < 3; d++) color[i + d] *= k;
  }
  return mesh;
}
const geometry = () =>
  grown((m) => {
    core(m, 25);
    band(m, { seed: 5, mid: [3, 2, 2], axis: [0.35, 0.5, 0.8], r: 43, wide: 7, steps: 66, spokes: 6, gap: 7, fine: 2 });
    band(m, { seed: 8, mid: [-8, 10, -4], axis: [0.9, -0.3, 0.2], r: 56, wide: 6, steps: 72, spokes: 4, gap: 11, fine: 2 });
    for (const one of still) limb(m, one);
  });
const part = (draw: (m: Smooth) => void) => () => grown(draw);
const nowhere: Vec3 = [0, 0, 0];

export const model: ShipModel = {
  geometry,
  skin: { seams: 0, gloss: 1.35, sheen: 0x8478b4, film: 0.14, phase: 0.6 },
  glow: 0x8f88b4,
  drives: [],
  close: [
    { label: 'Core', pose: [4, 0, 6, 1.9, 1.05, 190] },
    { label: 'Limbs', pose: [66, 10, 66, 1.1, 1.35, 260] },
  ],
  moving: [
    // Rings that pass through each other and through the core.
    {
      geometry: part((m) => band(m, { seed: 13, axis: [0.1, 0.9, 0.4], r: 68, wide: 6.4, steps: 84, spokes: 5, gap: 9 })),
      pivot: nowhere,
      axis: [0.1, 0.9, 0.4],
      rate: 0.045,
    },
    {
      geometry: part((m) => band(m, { seed: 17, mid: [8, -12, 6], axis: [0.7, 0.4, -0.6], r: 78, wide: 5, steps: 96, spokes: 0, gap: 16 })),
      pivot: nowhere,
      axis: [0.5, -0.2, 0.84],
      rate: -0.031,
    },
    {
      geometry: part((m) => band(m, { seed: 19, mid: [-6, 4, 10], axis: [-0.5, 0.2, 0.8], r: 97, wide: 4.4, steps: 120, spokes: 0, gap: 31 })),
      pivot: nowhere,
      axis: [-0.5, 0.2, 0.8],
      rate: 0.019,
      offset: 1.3,
    },
    // Four limbs that sway, each to its own slow time.
    ...moved.map((one, i) => ({
      geometry: part((m) => limb(m, one)),
      pivot: nowhere,
      axis: ([[0.3, 0.2, 0.93], [0.9, -0.1, 0.4], [0.2, 0.95, 0.2], [0.6, 0.7, 0.2]] as Vec3[])[i],
      rate: [0.17, 0.113, 0.139, 0.083][i],
      sway: [0.09, 0.13, 0.1, 0.16][i],
      offset: i * 1.9,
    })),
  ],
};
