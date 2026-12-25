import { Clay, melt, shares, unit, type Lump, type Solid, type V3 } from './clay';
import type { Body, Layer, Rgb } from './body';

// Turns a sculpted body into meshes with joints, in a worker or in a test. The
// surface is found with surface nets: one vertex in every cell that the skin
// passes through, pulled onto the true surface, which gives even triangles and
// normals straight from the clay.

/** One mesh, ready to hand over to the page. */
export type Baked = {
  layer: number;
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  /** Shade from the body itself, 0 to 1, then length of the coat, then shine from -1 to 1. */
  feel: Float32Array;
  flow: Float32Array;
  joint: Uint8Array;
  weight: Float32Array;
  index: Uint32Array;
};
export type Box = { lo: V3; hi: V3; cell: number };

const EDGES = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];
const B = 8,
  S = B + 1,
  PIECE = 4;

type Block = { at: V3; lumps: Lump[]; value: Float32Array; ids: Int32Array; over: Lump[][] };

class Growing {
  list: number[] = [];
}

/** The net over one box. Cells of a finer box inside it are left to that box, and what `cover` hides is left out. */
function net(
  clay: Clay,
  box: Box,
  without: readonly Box[],
  cover: readonly Clay[],
  emit: (p: V3, n: V3, near: readonly Lump[]) => number,
) {
  const { lo, hi, cell } = box;
  const count = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / cell / B));
  const blocks = new Map<number, Block>();
  const key = (i: number, j: number, k: number) => i + 1 + (count[0] + 2) * (j + 1 + (count[1] + 2) * (k + 1));
  const half = (B * cell) / 2,
    radius = Math.sqrt(3) * half,
    piece = (Math.sqrt(3) * PIECE * cell) / 2;
  for (let k = 0; k < count[2]; k++)
    for (let j = 0; j < count[1]; j++)
      for (let i = 0; i < count[0]; i++) {
        const at: V3 = [lo[0] + i * B * cell, lo[1] + j * B * cell, lo[2] + k * B * cell],
          middle: V3 = [at[0] + half, at[1] + half, at[2] + half];
        if (
          without.some((w) =>
            middle.every((v, a) => v - half > w.lo[a] + 4 * w.cell && v + half < w.hi[a] - 4 * w.cell - cell),
          )
        )
          continue;
        const lumps = clay.near(...middle, radius);
        if (!lumps) continue;
        const over = cover.map((c) => c.near(...middle, radius));
        if (over.some((near, n) => !near && cover[n].at(...middle) < 0)) continue;
        const value = new Float32Array(S * S * S);
        let inside = 0,
          outside = 0;
        // Most of a block is far from the skin. There one look in the middle of a piece will do.
        for (let c = 0; c < B; c += PIECE)
          for (let b = 0; b < B; b += PIECE)
            for (let a = 0; a < B; a += PIECE) {
              const h = PIECE / 2,
                d = melt(lumps, at[0] + (a + h) * cell, at[1] + (b + h) * cell, at[2] + (c + h) * cell),
                far = Math.abs(d) > 1.6 * piece;
              // The last row of a piece belongs to the next one, unless there is none.
              const [u, v, w] = [a, b, c].map((n) => n + PIECE + (n + PIECE === B ? 1 : 0));
              for (let z = c; z < w; z++)
                for (let y = b; y < v; y++)
                  for (let x = a; x < u; x++) {
                    const e = far ? d : melt(lumps, at[0] + x * cell, at[1] + y * cell, at[2] + z * cell);
                    value[x + S * (y + S * z)] = e;
                    if (e < 0) inside++;
                    else outside++;
                  }
            }
        if (inside && outside)
          blocks.set(key(i, j, k), {
            at,
            lumps,
            value,
            ids: new Int32Array(B * B * B).fill(-1),
            over: over.filter((near) => !!near),
          });
      }
  const e = cell * 0.35;
  const skip = (p: V3) =>
    without.some((w) => p.every((v, a) => v > w.lo[a] + 3 * w.cell && v < w.hi[a] - 3 * w.cell - cell));
  const corner = new Float64Array(8);
  for (const { at, lumps, value, ids, over } of blocks.values())
    for (let c = 0; c < B; c++)
      for (let b = 0; b < B; b++)
        for (let a = 0; a < B; a++) {
          const n = a + S * (b + S * c);
          let inside = 0;
          for (let v = 0; v < 8; v++) {
            corner[v] = value[n + (v & 1) + (v & 2 ? S : 0) + (v & 4 ? S * S : 0)];
            if (corner[v] < 0) inside++;
          }
          if (!inside || inside === 8) continue;
          let x = 0,
            y = 0,
            z = 0,
            hits = 0;
          for (const [p, q] of EDGES) {
            if (corner[p] < 0 === corner[q] < 0) continue;
            const t = corner[p] / (corner[p] - corner[q]);
            x += (p & 1) + ((q & 1) - (p & 1)) * t;
            y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t;
            z += (p >> 2) + ((q >> 2) - (p >> 2)) * t;
            hits++;
          }
          let p: V3 = [at[0] + (a + x / hits) * cell, at[1] + (b + y / hits) * cell, at[2] + (c + z / hits) * cell];
          if (skip(p)) continue;
          if (over.some((near) => melt(near, ...p) < -0.002)) continue;
          // Four looks about the place give its slope, and their mean its distance.
          let g: V3 = [0, 0, 0];
          for (let pass = 0; pass < 2; pass++) {
            const o = melt(lumps, p[0] + e, p[1] - e, p[2] - e),
              q = melt(lumps, p[0] - e, p[1] - e, p[2] + e),
              r = melt(lumps, p[0] - e, p[1] + e, p[2] - e),
              s = melt(lumps, p[0] + e, p[1] + e, p[2] + e);
            g = [(o - q - r + s) / (4 * e), (-o - q + r + s) / (4 * e), (-o + q - r + s) / (4 * e)];
            const steep = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1,
              d = Math.max(-0.6 * cell, Math.min(0.6 * cell, (o + q + r + s) / 4 / steep));
            p = [p[0] - g[0] * d, p[1] - g[1] * d, p[2] - g[2] * d];
            // Where the net was already on the skin, the second look adds nothing.
            if (Math.abs(d) < 0.06 * cell) break;
          }
          ids[a + B * (b + B * c)] = emit(p, unit(g), lumps);
        }
  const index: number[] = [];
  const cellId = (i: number, j: number, k: number, a: number, b: number, c: number) => {
    const block = blocks.get(key(i + Math.floor(a / B), j + Math.floor(b / B), k + Math.floor(c / B)));
    return block ? block.ids[((a + B) % B) + B * (((b + B) % B) + B * ((c + B) % B))] : -1;
  };
  for (const [id, { value }] of blocks) {
    const i = (id % (count[0] + 2)) - 1,
      j = (Math.floor(id / (count[0] + 2)) % (count[1] + 2)) - 1,
      k = Math.floor(id / (count[0] + 2) / (count[1] + 2)) - 1;
    for (let c = 0; c < B; c++)
      for (let b = 0; b < B; b++)
        for (let a = 0; a < B; a++) {
          const n = a + S * (b + S * c),
            here = value[n] < 0;
          for (let axis = 0; axis < 3; axis++) {
            if (here === value[n + (axis === 0 ? 1 : axis === 1 ? S : S * S)] < 0) continue;
            const u = (axis + 1) % 3,
              v = (axis + 2) % 3;
            const four = [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ].map(([s, t]) => {
              const q = [a, b, c];
              q[u] -= s;
              q[v] -= t;
              return cellId(i, j, k, q[0], q[1], q[2]);
            });
            if (four.some((f) => f < 0)) continue;
            const [p, q, r, s] = here ? four : [four[3], four[2], four[1], four[0]];
            index.push(p, q, r, p, r, s);
          }
        }
  }
  return index;
}

/** How open each place is to the sky about it, read off a coarse map of the whole body. */
function shadeOf(all: Clay, lo: V3, hi: V3) {
  const cell = 0.022,
    pad = 0.3;
  const from = lo.map((v) => v - pad),
    size = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a] + 2 * pad) / cell / B) * B + 1);
  const grid = new Float32Array(size[0] * size[1] * size[2]).fill(pad);
  const at = (i: number, j: number, k: number) => i + size[0] * (j + size[1] * k);
  for (let k = 0; k + 1 < size[2]; k += B)
    for (let j = 0; j + 1 < size[1]; j += B)
      for (let i = 0; i + 1 < size[0]; i += B) {
        const half = (B * cell) / 2,
          x = from[0] + i * cell,
          y = from[1] + j * cell,
          z = from[2] + k * cell;
        const middle = all.at(x + half, y + half, z + half);
        const lumps = Math.abs(middle) > 3 * half ? undefined : all.near(x + half, y + half, z + half, 2 * half);
        for (let c = 0; c <= B; c++)
          for (let b = 0; b <= B; b++)
            for (let a = 0; a <= B; a++)
              grid[at(i + a, j + b, k + c)] = lumps
                ? melt(lumps, x + a * cell, y + b * cell, z + c * cell)
                : Math.max(-pad, Math.min(pad, middle));
      }
  const read = (x: number, y: number, z: number) => {
    const p = [(x - from[0]) / cell, (y - from[1]) / cell, (z - from[2]) / cell];
    const q = p.map((v, a) => Math.max(0, Math.min(size[a] - 2, Math.floor(v))));
    const [u, v, w] = p.map((n, a) => Math.max(0, Math.min(1, n - q[a])));
    const o = at(q[0], q[1], q[2]),
      sx = size[0],
      sy = size[0] * size[1];
    const low = (grid[o] * (1 - u) + grid[o + 1] * u) * (1 - v) + (grid[o + sx] * (1 - u) + grid[o + sx + 1] * u) * v,
      high =
        (grid[o + sy] * (1 - u) + grid[o + sy + 1] * u) * (1 - v) +
        (grid[o + sy + sx] * (1 - u) + grid[o + sy + sx + 1] * u) * v;
    return low * (1 - w) + high * w;
  };
  // A few feelers over the half sphere, each at three lengths.
  const feelers = Array.from({ length: 14 }, (_, i): V3 => {
    const h = 0.18 + (0.82 * (i + 0.5)) / 14,
      r = Math.sqrt(1 - h * h),
      t = i * 2.39996;
    return [r * Math.cos(t), r * Math.sin(t), h];
  });
  return (p: V3, n: V3) => {
    const side = unit(Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, n[2], -n[1]]);
    const up: V3 = [n[1] * side[2] - n[2] * side[1], n[2] * side[0] - n[0] * side[2], n[0] * side[1] - n[1] * side[0]];
    let open = 0,
      sum = 0;
    for (const [a, b, h] of feelers) {
      const dir = [0, 1, 2].map((i) => side[i] * a + up[i] * b + n[i] * h);
      let clear = 1;
      for (const reach of [0.035, 0.09, 0.2])
        clear = Math.min(
          clear,
          Math.max(0, read(p[0] + dir[0] * reach, p[1] + dir[1] * reach, p[2] + dir[2] * reach)) /
            (reach * 0.62 * h + 0.004),
        );
      open += clear * h;
      sum += h;
    }
    return Math.min(1, open / sum);
  };
}

/** A paint in linear light, as three.js reads it. Written out, so that the worker does not load three.js for it. */
export const linear = (hex: number): Rgb => {
  const part = (shift: number) => {
    const v = ((hex >> shift) & 255) / 255;
    return v < 0.04045 ? v * 0.0773993808 : (v * 0.9478672986 + 0.0521327014) ** 2.4;
  };
  return [part(16), part(8), part(0)];
};

export function sculpt(body: Body): Clay[] {
  return body.layers.reduce<Clay[]>((made, layer) => {
    const clay = new Clay();
    layer.sculpt(clay, made);
    return [...made, clay];
  }, []);
}

/** `only` names the layers to make. `rough` makes every cell that much larger, for a quick look or a test. */
export function bake(body: Body, only?: readonly string[], rough = 1): Baked[] {
  const clays = sculpt(body),
    names = Object.keys(body.joints);
  const pad = 0.03,
    lo = body.box.lo.map((v) => v - pad) as unknown as V3,
    hi = body.box.hi.map((v) => v + pad) as unknown as V3;
  const all = new Clay();
  body.layers.forEach((layer, i) => {
    if (!layer.thin) all.over(clays[i], 0);
  });
  const shade = shadeOf(all, body.box.lo, body.box.hi);
  return body.layers.flatMap((layer, i) => {
    if (only && !only.includes(layer.name)) return [];
    const mesh = { p: new Growing(), n: new Growing(), c: new Growing(), f: new Growing(), w: new Growing() },
      joint: number[] = [],
      weight: number[] = [];
    const paints = new Map<number, Rgb>();
    const share = new Float64Array(4096);
    // Under its clothes a body is not drawn at all.
    const cover = (layer.under ?? []).map((name) => clays[body.layers.findIndex((l) => l.name === name)]);
    const emit = (p: V3, n: V3, lumps: readonly Lump[]) => {
      shares(lumps, ...p, share);
      const color: [number, number, number] = [0, 0, 0],
        flow: [number, number, number] = [0, 0, 0],
        pull = new Map<string, number>();
      let coat = 0;
      // Cloth moves with the body beneath it, however many layers down that is.
      const follow = (list: readonly Lump[], amount: ArrayLike<number>, of: number) => {
        list.forEach((l, j) => {
          const s = amount[j] * of;
          if (!s) return;
          if (l.inner && l.joint === 'inner') {
            const near = l.inner.clay.near(...p, Math.abs(l.inner.grow) + 0.03) ?? l.inner.clay.lumps,
              part = new Float64Array(near.length);
            shares(near, ...p, part);
            follow(near, part, s);
          } else {
            pull.set(l.joint, (pull.get(l.joint) ?? 0) + s);
            for (let a = 0; a < 3; a++) flow[a] += l.flow[a] * s;
          }
        });
      };
      follow(lumps, share, 1);
      lumps.forEach((l, j) => {
        const s = share[j];
        if (!s) return;
        let rgb = paints.get(l.paint);
        if (!rgb) paints.set(l.paint, (rgb = linear(l.paint)));
        for (let a = 0; a < 3; a++) color[a] += rgb[a] * s;
        coat += l.coat * s;
      });
      const skin = layer.tint?.(p, n, color, coat) ?? { color, shine: 0 };
      const id = mesh.p.list.length / 3;
      mesh.p.list.push(...p);
      mesh.n.list.push(...n);
      mesh.c.list.push(...skin.color);
      mesh.f.list.push(shade(p, n), skin.coat ?? coat, skin.shine ?? 0);
      // The flow runs along the skin, not into it.
      const into = flow[0] * n[0] + flow[1] * n[1] + flow[2] * n[2];
      mesh.w.list.push(...unit([flow[0] - n[0] * into, flow[1] - n[1] * into, flow[2] - n[2] * into]));
      const strongest = [...pull].sort((a, b) => b[1] - a[1]).slice(0, 4),
        sum = strongest.reduce((t, [, s]) => t + s, 0);
      for (let a = 0; a < 4; a++) {
        const [name, s] = strongest[a] ?? [names[0], 0];
        const at = names.indexOf(name);
        if (at < 0) throw new Error(`${layer.name}: no joint called ${name}`);
        joint.push(at);
        weight.push(s / sum);
      }
      return id;
    };
    const fine: Box[] = (layer.fine ?? []).map((f) => ({ ...f, cell: f.cell * rough }));
    const index: number[] = [];
    for (const box of [{ lo, hi, cell: layer.cell * rough }, ...fine]) {
      const part = net(clays[i], box, box.lo === lo ? fine : [], cover, emit);
      for (const v of part) index.push(v);
    }
    return [
      {
        layer: i,
        position: new Float32Array(mesh.p.list),
        normal: new Float32Array(mesh.n.list),
        color: new Float32Array(mesh.c.list),
        feel: new Float32Array(mesh.f.list),
        flow: new Float32Array(mesh.w.list),
        joint: new Uint8Array(joint),
        weight: new Float32Array(weight),
        index: new Uint32Array(index),
      },
    ];
  });
}

export type { Layer, Solid };
