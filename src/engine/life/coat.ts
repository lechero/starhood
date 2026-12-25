import type { Baked } from './bake';

// Hair and feathers that stand off the skin. Fur is mostly drawn as shells by
// its material; the tufts here break the outline. Feathers are drawn one by one.

export type Coat = Baked & {
  /** Across, -1 to 1, then along from root to tip, then a number of its own. */
  leaf: Float32Array;
};

/** A repeatable random number. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Kind = {
  /** How many for each square meter of full coat. */
  density: number;
  most: number;
  /** Half its width, against its length or in meters. */
  width: (long: number) => number;
  /** How far it lifts off the skin when it lies as flat as it can, in radians. */
  lift: number;
  rows: number;
  /** Half width along its length. */
  shape: (t: number) => number;
};
const fur: Kind = {
  density: 30_000,
  most: 44_000,
  width: () => 0.0009,
  lift: 0.1,
  rows: 3,
  shape: (t) => 1 - t * t,
};

export function growCoat(
  skin: Baked,
  kind: 'fur' | 'feathers',
  longest: number,
  lie: number,
  sag: number,
): Coat | undefined {
  if (kind === 'feathers') return plumage(skin, longest, lie, sag);
  const { density, most, width, rows, shape } = fur,
    lift = fur.lift + (1 - lie) * 0.9;
  const { position: P, normal: N, color: C, feel: F, flow: W, joint: J, weight: G, index: I } = skin;
  const roll = dice(7);
  // Short coats need more of them to cover the same skin.
  const grown = new Float64Array(I.length / 3 + 1);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]],
      v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    const coat = (F[a + 1] + F[b + 1] + F[c + 1]) / 3;
    const want = coat < 0.06 ? 0 : (area * density) / Math.max(0.12, coat);
    grown[t / 3 + 1] = grown[t / 3] + want;
  }
  const total = grown.at(-1)!,
    count = Math.min(most, Math.round(total));
  if (!count) return;
  const stride = 2 * rows + 1;
  const verts = count * stride,
    faces = count * (2 * (rows - 1) + 1);
  const out: Coat = {
    layer: skin.layer,
    position: new Float32Array(verts * 3),
    normal: new Float32Array(verts * 3),
    color: new Float32Array(verts * 3),
    feel: new Float32Array(verts * 3),
    flow: new Float32Array(verts * 3),
    joint: new Uint8Array(verts * 4),
    weight: new Float32Array(verts * 4),
    leaf: new Float32Array(verts * 3),
    index: new Uint32Array(faces * 3),
  };
  let face = 0,
    triangle = 0;
  for (let i = 0; i < count; i++) {
    const at = ((i + roll()) / count) * total;
    while (triangle + 1 < grown.length - 1 && grown[triangle + 1] < at) triangle++;
    let u = roll(),
      v = roll();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const corners = [0, 1, 2].map((k) => I[triangle * 3 + k]),
      share = [1 - u - v, u, v];
    const blend = (from: Float32Array) =>
      [0, 1, 2].map((k) => corners.reduce((sum, c, j) => sum + from[c * 3 + k] * share[j], 0));
    const p = blend(P),
      n = blend(N),
      w = blend(W),
      feel = blend(F),
      color = blend(C);
    const long = longest * feel[1] * (0.72 + 0.5 * roll()),
      seed = roll(),
      tilt = (roll() - 0.5) * 0.9;
    // Across the leaf, then the way it grows, turned a little to one side.
    const cross = [n[1] * w[2] - n[2] * w[1], n[2] * w[0] - n[0] * w[2], n[0] * w[1] - n[1] * w[0]];
    const size = Math.hypot(...cross) || 1;
    const across = cross.map((c, k) => (c / size) * Math.cos(tilt) - w[k] * Math.sin(tilt)),
      along = w.map((c, k) => c * Math.cos(tilt) + (cross[k] / size) * Math.sin(tilt));
    const nearest = corners[share.indexOf(Math.max(...share))];
    const first = i * stride,
      shine = 0.82 + 0.36 * seed;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows,
        half = r === rows ? 0 : width(long) * shape(t);
      // It leaves the skin at an angle and bends back along it.
      const rise = long * Math.sin(lift) * (t - 0.4 * t * t),
        run = long * Math.cos(lift) * t;
      for (const side of r === rows ? [0] : [-1, 1]) {
        const o = (first + 2 * r + (side > 0 ? 1 : 0)) * 3;
        for (let k = 0; k < 3; k++) {
          out.position[o + k] =
            p[k] + n[k] * rise + along[k] * run - (k === 1 ? sag * long * t * t : 0) + across[k] * half * side;
          out.normal[o + k] = n[k] * 0.92 + along[k] * 0.22 + across[k] * side * 0.3;
          out.color[o + k] = Math.min(1, color[k] * shine);
          out.flow[o + k] = along[k];
        }
        out.feel[o] = feel[0];
        out.feel[o + 1] = feel[1];
        out.feel[o + 2] = feel[2];
        out.leaf[o] = side;
        out.leaf[o + 1] = t;
        out.leaf[o + 2] = seed;
        for (let k = 0; k < 4; k++) {
          out.joint[(o / 3) * 4 + k] = J[nearest * 4 + k];
          out.weight[(o / 3) * 4 + k] = G[nearest * 4 + k];
        }
      }
    }
    for (let r = 0; r < rows; r++) {
      const a = first + 2 * r;
      const net = r === rows - 1 ? [a, a + 1, a + 2] : [a, a + 1, a + 3, a, a + 3, a + 2];
      out.index.set(net, face);
      face += net.length;
    }
  }
  return out;
}

/** Half the width of a feather: broad where it is short, narrow where it is long. */
const vane = (long: number) => long * (0.31 - 0.18 * Math.min(1, Math.max(0, (long - 0.03) / 0.08)));
const MOST_FEATHERS = 24_000;

/**
 * Feathers lie in rows like tiles, each over the gap between two below it, as
 * close as their size asks. They are planted from the top down, and a place is
 * taken when no other feather is too near along or across it. The round tip is
 * cut by the material.
 */
function plumage(skin: Baked, longest: number, lie: number, sag: number): Coat | undefined {
  const { position: P, normal: N, color: C, feel: F, flow: W, joint: J, weight: G, index: I } = skin;
  const roll = dice(11);
  const triangles = I.length / 3,
    sum = new Float64Array(triangles + 1);
  let bare = 0;
  for (let t = 0; t < triangles; t++) {
    const [a, b, c] = [I[t * 3] * 3, I[t * 3 + 1] * 3, I[t * 3 + 2] * 3];
    const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]],
      v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    // Beside a bare place nothing grows, or it would be a stump.
    const coat = Math.min(F[a + 1], F[b + 1], F[c + 1]) < 0.04 ? 0 : (F[a + 1] + F[b + 1] + F[c + 1]) / 3,
      long = longest * coat;
    if (coat < 0.04) bare++;
    sum[t + 1] = sum[t] + (coat < 0.04 ? 0 : area / Math.min(0.31 * long * vane(long), 2e-5));
  }
  if (bare === triangles) return;
  // Many more tries than feathers, so that the rows close up.
  const tries = Math.min(340_000, Math.ceil(sum[triangles] * 13)),
    spot = new Float32Array(tries * 3),
    from = new Uint32Array(tries),
    high = new Float32Array(tries);
  for (let i = 0, t = 0; i < tries; i++) {
    const at = ((i + roll()) / tries) * sum[triangles];
    while (t + 1 < triangles && sum[t + 1] < at) t++;
    let u = roll(),
      v = roll();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    spot.set([1 - u - v, u, v], i * 3);
    from[i] = t;
    high[i] = P[I[t * 3] * 3 + 1] * (1 - u - v) + P[I[t * 3 + 1] * 3 + 1] * u + P[I[t * 3 + 2] * 3 + 1] * v;
  }
  const order = new Uint32Array(tries).map((_, i) => i).sort((a, b) => high[b] - high[a]);

  type Feather = { p: number[]; n: number[]; w: number[]; across: number[]; long: number; i: number };
  const cell = Math.max(0.006, 0.16 * longest),
    grid = new Map<number, Feather[]>(),
    planted: Feather[] = [];
  const key = (x: number, y: number, z: number) => x + 512 + 1024 * (y + 512 + 1024 * (z + 512));
  const p = [0, 0, 0],
    n = [0, 0, 0],
    w = [0, 0, 0];
  for (const i of order) {
    if (planted.length >= MOST_FEATHERS) break;
    const t = from[i] * 3;
    let coat = 0;
    p.fill(0);
    n.fill(0);
    w.fill(0);
    for (let c = 0; c < 3; c++) {
      const v = I[t + c] * 3,
        s = spot[i * 3 + c];
      coat += F[v + 1] * s;
      for (let k = 0; k < 3; k++) {
        p[k] += P[v + k] * s;
        n[k] += N[v + k] * s;
        w[k] += W[v + k] * s;
      }
    }
    const long = longest * coat;
    if (long < 0.0035) continue;
    const across = [n[1] * w[2] - n[2] * w[1], n[2] * w[0] - n[0] * w[2], n[0] * w[1] - n[1] * w[0]];
    const size = Math.hypot(...across) || 1;
    for (let k = 0; k < 3; k++) across[k] /= size;
    // The long ones of an arm or a tail stand in single rows, half over each other.
    const slim = Math.min(1, Math.max(0, (long - 0.035) / 0.035)),
      down = (0.28 - 0.18 * slim) * long,
      beside = (1.12 - 0.66 * slim) * vane(long);
    const reach = Math.ceil(Math.max(down, beside) / cell),
      at = p.map((v) => Math.floor(v / cell));
    let free = true;
    search: for (let x = -reach; x <= reach; x++)
      for (let y = -reach; y <= reach; y++)
        for (let z = -reach; z <= reach; z++)
          for (const f of grid.get(key(at[0] + x, at[1] + y, at[2] + z)) ?? []) {
            const dx = f.p[0] - p[0],
              dy = f.p[1] - p[1],
              dz = f.p[2] - p[2];
            const a = (dx * w[0] + dy * w[1] + dz * w[2]) / down,
              b = (dx * across[0] + dy * across[1] + dz * across[2]) / beside,
              c = (dx * n[0] + dy * n[1] + dz * n[2]) / beside;
            if (a * a + b * b + c * c < 1) {
              free = false;
              break search;
            }
          }
    if (!free) continue;
    const feather = { p: [...p], n: [...n], w: [...w], across, long, i };
    planted.push(feather);
    const k = key(at[0], at[1], at[2]),
      there = grid.get(k);
    if (there) there.push(feather);
    else grid.set(k, [feather]);
  }

  const rows = longest > 0.08 ? 9 : 4,
    stride = 2 * (rows + 1),
    verts = planted.length * stride;
  const out: Coat = {
    layer: skin.layer,
    position: new Float32Array(verts * 3),
    normal: new Float32Array(verts * 3),
    color: new Float32Array(verts * 3),
    feel: new Float32Array(verts * 3),
    flow: new Float32Array(verts * 3),
    joint: new Uint8Array(verts * 4),
    weight: new Float32Array(verts * 4),
    leaf: new Float32Array(verts * 3),
    index: new Uint32Array(planted.length * rows * 6),
  };
  let face = 0;
  planted.forEach(({ p, n, w, across, long: full, i }, f) => {
    const seed = roll(),
      tilt = (roll() - 0.5) * 0.16,
      long = full * (0.93 + 0.14 * roll()),
      lift = 0.1 + (1 - lie) * 0.9 + 0.05 * roll(),
      // Long ones are turned about their shafts, like the slats of a blind.
      slat = full > 0.07 ? 0.2 : 0;
    const side = across.map((c, k) => c * Math.cos(tilt) - w[k] * Math.sin(tilt)),
      along = w.map((c, k) => c * Math.cos(tilt) + across[k] * Math.sin(tilt));
    const t = from[i] * 3,
      share = [0, 1, 2].map((c) => spot[i * 3 + c]),
      corners = [0, 1, 2].map((c) => I[t + c]),
      nearest = corners[share.indexOf(Math.max(...share))];
    const blend = (list: Float32Array, k: number) => corners.reduce((s, c, j) => s + list[c * 3 + k] * share[j], 0);
    const color = [0, 1, 2].map((k) => blend(C, k)),
      feel = [0, 1, 2].map((k) => blend(F, k));
    const half = vane(long),
      first = f * stride,
      shine = 0.86 + 0.28 * seed;
    for (let r = 0; r <= rows; r++) {
      const s = r / rows,
        // A bare quill, then the vane at its full width up to the tip.
        wide = half * Math.min(1, 0.2 + 2.4 * s),
        rise = long * Math.sin(lift) * (s - 0.42 * s * s) + 0.0004 + 0.0012 * seed,
        run = long * Math.cos(lift) * s;
      for (const e of [-1, 1]) {
        const o = (first + 2 * r + (e > 0 ? 1 : 0)) * 3;
        for (let k = 0; k < 3; k++) {
          out.position[o + k] =
            p[k] +
            n[k] * (rise + wide * (slat * e - 0.26)) +
            along[k] * run -
            (k === 1 ? sag * long * s * s : 0) +
            side[k] * wide * e;
          out.normal[o + k] = n[k] * 0.92 + along[k] * 0.2 + side[k] * e * 0.34;
          out.color[o + k] = Math.min(1, color[k] * shine);
          out.flow[o + k] = along[k];
        }
        out.feel.set(feel, o);
        out.leaf.set([e, s, seed], o);
        out.joint.set(J.subarray(nearest * 4, nearest * 4 + 4), (o / 3) * 4);
        out.weight.set(G.subarray(nearest * 4, nearest * 4 + 4), (o / 3) * 4);
      }
      if (r === rows) continue;
      const a = first + 2 * r;
      out.index.set([a, a + 1, a + 3, a, a + 3, a + 2], face);
      face += 6;
    }
  });
  return out;
}
