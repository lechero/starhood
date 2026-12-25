import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';

// Parts for the machines of the Elders. They have no plates, so they are not
// built from plates: a form is a formula, sampled finely, with its true normal
// at every point. The same form can be cut open, split or shattered, and every
// piece keeps the curve it had when it was whole.
export const pearl = 0xddd2f6,
  lilac = 0xab98dc,
  deep = 0x6f5cae,
  blush = 0xecc9e4,
  frost = 0xbdd3f4,
  dawn = 0xe9dcff,
  hollow = 0x14101f;
export const glow = 0xe4d3ff,
  sheen = 0xd8c2ff;

// A point on a form: t runs from the front tip (0) to the back tip (1), and a
// goes round from the crown, first down the port side.
export type Form = (t: number, a: number) => Vec3;
export type Look = { color: Color; glow: number };
// `u` is the share of the way across the sheet, 0 to 1. Paint that follows it
// runs along the lines of the mesh, so it can be as fine as the mesh is.
export type Tint = (p: Vector3, n: Vector3, t: number, a: number, u: number) => Look;

// A vertex as one row: place, normal, colour, glow.
type Row = number[];
export type Plane = { n: Vector3; d: number };

// A small chain of random numbers that is the same every time.
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Mother of pearl: pale above and deep below, with slow bands of rose and ice.
// `silk` lays a fine pattern over it, from -1 to 1 at each point, like the
// fringes where two layers thinner than light lie on each other. `inner` is a
// light from within that shows on the underside, so that it is not dead grey.
// The normal of a sampled form points inwards, so `up` is 1 on the underside.
export type Silk = (p: Vector3, t: number, a: number, u: number) => number;
const tones = [pearl, lilac, deep, blush, frost].map((hex) => new Color(hex));
export const nacre =
  (dim = 1, o: { silk?: Silk; inner?: number; scale?: number } = {}): Tint =>
  (p, n, t, a, u) => {
    const up = 0.5 + 0.5 * n.z,
      k = o.scale ?? 1,
      color = tones[2].clone().lerp(tones[1], Math.min(1, up * 1.7)).lerp(tones[0], up ** 2.2);
    const out = (p.y * p.y * k * k) / 60;
    const wave = Math.sin(p.x * k * 0.021 + n.z * 2.6 + out * 0.03),
      fine = Math.sin(p.x * k * 0.052 - n.z * 4.1 + out * 0.06);
    color.lerp(wave > 0 ? tones[3] : tones[4], 0.34 * Math.abs(wave) + 0.12 * Math.max(0, fine));
    const fringe = o.silk?.(p, t, a, u) ?? 0;
    if (o.inner) color.lerp(tones[1], 0.55 * up ** 2).lerp(tones[3], 0.3 * up ** 2 * (0.5 + 0.5 * wave));
    if (fringe) color.lerp(fringe > 0 ? tones[0] : tones[2], Math.min(0.75, 0.42 * Math.abs(fringe)));
    return { color: color.multiplyScalar(dim), glow: (o.inner ?? 0) * up ** 1.5 * (1 + 0.4 * fringe) };
  };
// One flat colour, lit or not.
export const plain = (hex: number, light = 0): Tint => {
  const color = new Color(hex);
  return () => ({ color, glow: light });
};

// The part of a polygon on the inner side of a plane, and the part outside.
function cleave(poly: Row[], { n, d }: Plane): [inside: Row[], outside: Row[]] {
  const inside: Row[] = [],
    outside: Row[] = [];
  const side = poly.map((v) => v[0] * n.x + v[1] * n.y + v[2] * n.z - d);
  poly.forEach((v, i) => {
    const k = (i + 1) % poly.length,
      a = side[i],
      b = side[k];
    if (a <= 0) inside.push(v);
    if (a >= 0) outside.push(v);
    if (a * b < 0) {
      const u = a / (a - b),
        w = v.map((x, j) => x + (poly[k][j] - x) * u);
      inside.push(w);
      outside.push(w);
    }
  });
  return [inside, outside];
}

export type Patch = {
  t?: [number, number];
  a?: [number, number];
  rows?: number;
  cols?: number;
  edge?: (t: number) => [number, number];
  // Where the lines of the mesh run between the two edges: a share for a share.
  flow?: (u: number, t: number) => number;
};
export const look = (hex: number, light = 0): Look => ({ color: new Color(hex), glow: light });

export class Smooth {
  private rows: Row[] = [];
  private index: number[] = [];

  private place(list: Row[], move?: Matrix4) {
    const base = this.rows.length;
    if (!move) this.rows.push(...list);
    else {
      const p = new Vector3();
      for (const v of list) {
        const w = [...v];
        p.set(v[0], v[1], v[2]).applyMatrix4(move).toArray(w, 0);
        p.set(v[3], v[4], v[5]).transformDirection(move).toArray(w, 3);
        this.rows.push(w);
      }
    }
    return base;
  }

  // Sample a form. `edge` gives the first and last angle at each station, for
  // a piece whose side is a curve.
  static sample(form: Form, tint: Tint, o: Patch = {}): Row[][] {
    const { rows = 60, cols = 48, t: [t0, t1] = [0, 1], a = [0, 2 * Math.PI] } = o;
    const e = 1e-4,
      p = new Vector3(),
      dt = new Vector3(),
      da = new Vector3(),
      n = new Vector3(),
      q = new Vector3();
    return Array.from({ length: rows + 1 }, (_, j) => {
      const t = t0 + ((t1 - t0) * j) / rows,
        [a0, a1] = o.edge ? o.edge(t) : a;
      return Array.from({ length: cols + 1 }, (_, i) => {
        const share = i / cols,
          b = a0 + (a1 - a0) * (o.flow ? o.flow(share, t) : share);
        const u = Math.min(1 - 2 * e, Math.max(2 * e, t));
        p.set(...form(t, b));
        dt.set(...form(u + e, b)).sub(q.set(...form(u - e, b)));
        da.set(...form(u, b + e)).sub(q.set(...form(u, b - e)));
        n.crossVectors(dt, da).normalize();
        const seen = tint(p, n, t, b, share);
        return [p.x, p.y, p.z, n.x, n.y, n.z, seen.color.r, seen.color.g, seen.color.b, seen.glow];
      });
    });
  }

  sheet(grid: Row[][], move?: Matrix4) {
    const stride = grid[0].length,
      base = this.place(grid.flat(), move);
    for (let j = 1; j < grid.length; j++)
      for (let i = 1; i < stride; i++) {
        const c = base + j * stride + i,
          d = c - 1,
          b = c - stride,
          a = b - 1;
        this.index.push(a, b, c, a, c, d);
      }
  }

  // One smooth surface through rings of points, each point with a look of its
  // own. A closed ring joins its last point to its first.
  hide(rings: Vec3[][], paint: (j: number, i: number) => Look, o: { open?: boolean; move?: Matrix4 } = {}) {
    const stride = rings[0].length,
      last = rings.length - 1,
      along = new Vector3(),
      round = new Vector3(),
      n = new Vector3();
    const step = (a: Vec3, b: Vec3, into: Vector3) => into.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const rows = rings.map((ring, j) =>
      Array.from({ length: o.open ? stride : stride + 1 }, (_, c): Row => {
        const i = c % stride,
          v = ring[i];
        const [before, after] = o.open ? [Math.max(0, i - 1), Math.min(stride - 1, i + 1)] : [(i + stride - 1) % stride, (i + 1) % stride];
        step(ring[before], ring[after], round);
        // At a point the ring has no size, so ask the ring beside it.
        if (round.lengthSq() < 1e-8) {
          const near = rings[j ? j - 1 : 1];
          step(near[before], near[after], round);
        }
        step(rings[Math.max(0, j - 1)][i], rings[Math.min(last, j + 1)][i], along);
        n.crossVectors(along, round);
        if (n.lengthSq() < 1e-14) n.set(0, 0, 1);
        n.normalize();
        const { color, glow: light } = paint(j, i);
        return [v[0], v[1], v[2], n.x, n.y, n.z, color.r, color.g, color.b, light];
      }),
    );
    this.sheet(rows, o.move);
  }

  // Strips between lines of equally many points: the edge of a shell in its
  // layers, a rib, a blade. Each strip has a look of its own, or one for each
  // of its points. It is smooth along the lines and has a corner at each line.
  ribbon(lines: Vec3[][], looks: (Look | Look[])[], move?: Matrix4) {
    const along = new Vector3(),
      across = new Vector3(),
      n = new Vector3(),
      at = (v: Vec3, w: Vec3, into: Vector3) => into.set(w[0] - v[0], w[1] - v[1], w[2] - v[2]);
    for (let k = 0; k + 1 < lines.length; k++) {
      const [p, q] = [lines[k], lines[k + 1]],
        last = p.length - 1;
      const row = (line: Vec3[]): Row[] =>
        line.map((v, i) => {
          at(line[Math.max(0, i - 1)], line[Math.min(last, i + 1)], along);
          n.crossVectors(along, at(p[i], q[i], across));
          if (n.lengthSq() < 1e-12) n.set(0, 0, 1);
          n.normalize();
          const seen = looks[k % looks.length],
            { color, glow: light } = Array.isArray(seen) ? seen[i] : seen;
          return [...v, n.x, n.y, n.z, color.r, color.g, color.b, light];
        });
      this.sheet([row(p), row(q)], move);
    }
  }

  // A shell with a thickness. The wall is drawn along the open sides given.
  shell(
    form: Form,
    inner: Form,
    tint: Tint,
    lining: Tint,
    rim: Tint,
    o: Patch & { ends?: boolean; sides?: boolean } = {},
    move?: Matrix4,
  ) {
    const out = Smooth.sample(form, tint, o),
      inn = Smooth.sample(inner, lining, o),
      lip = Smooth.sample(form, rim, o),
      seat = Smooth.sample(inner, rim, o);
    this.sheet(out, move);
    this.sheet(
      inn.map((r) => r.map((v) => v.map((x, k) => (k > 2 && k < 6 ? -x : x)))),
      move,
    );
    // Each point of the wall looks away from its neighbour inside the sheet.
    const wall = (a: Row[], b: Row[], next: Row[]) => {
      const n = new Vector3();
      const face = (line: Row[]) =>
        line.map((v, i) => {
          n.set(a[i][0] - next[i][0], a[i][1] - next[i][1], a[i][2] - next[i][2]);
          if (n.lengthSq() < 1e-9) n.set(0, 0, 1);
          n.normalize();
          return [v[0], v[1], v[2], n.x, n.y, n.z, ...v.slice(6)];
        });
      this.sheet([face(a), face(b)], move);
    };
    const last = out[0].length - 1,
      column = (grid: Row[][], i: number) => grid.map((r) => r[i]);
    if (o.sides !== false) {
      wall(column(lip, 0), column(seat, 0), column(out, 1));
      wall(column(lip, last), column(seat, last), column(out, last - 1));
    }
    if (o.ends) {
      wall(lip[0], seat[0], out[1]);
      wall(lip.at(-1)!, seat.at(-1)!, out.at(-2)!);
    }
  }

  // A triangle mesh of a form cut to the inside of some planes, with its
  // thickness and its broken edges. Used for the pieces of a wreck.
  shard(outer: Row[][], inner: Row[][], planes: Plane[], rim: Color, move?: Matrix4) {
    const eps = 1e-3;
    for (let j = 1; j < outer.length; j++)
      for (let i = 1; i < outer[0].length; i++)
        for (const [a, b, c] of [
          [
            [j - 1, i - 1],
            [j - 1, i],
            [j, i],
          ],
          [
            [j - 1, i - 1],
            [j, i],
            [j, i - 1],
          ],
        ]) {
          // Carry the point under each corner with it through the cuts.
          let poly = [a, b, c].map(([r, k]) => [...outer[r][k], ...inner[r][k]]);
          for (const plane of planes) {
            poly = cleave(poly, plane)[0];
            if (poly.length < 3) break;
          }
          if (poly.length < 3) continue;
          const top = this.place(poly.map((v) => v.slice(0, 10)), move),
            under = this.place(
              poly.map((v) => v.slice(10).map((x, k) => (k > 2 && k < 6 ? -x : x))),
              move,
            );
          for (let k = 2; k < poly.length; k++)
            this.index.push(top, top + k - 1, top + k, under, under + k, under + k - 1);
          // An edge that lies in one of the planes is a break.
          poly.forEach((v, k) => {
            const w = poly[(k + 1) % poly.length];
            const cut = planes.find(
              ({ n, d }) =>
                Math.abs(v[0] * n.x + v[1] * n.y + v[2] * n.z - d) < eps && Math.abs(w[0] * n.x + w[1] * n.y + w[2] * n.z - d) < eps,
            );
            if (!cut) return;
            // The break shows that the shell is grown in layers.
            for (const [from, to, shade] of [[0, 0.3, 1], [0.3, 0.42, 0.45], [0.42, 0.8, 0.8], [0.8, 1, 0.5]]) {
              const tail = [cut.n.x, cut.n.y, cut.n.z, rim.r * shade, rim.g * shade, rim.b * shade, 0];
              const down = (r: Row, f: number) => [0, 1, 2].map((i) => r[i] + (r[i + 10] - r[i]) * f);
              const base = this.place([[...down(v, from), ...tail], [...down(w, from), ...tail], [...down(w, to), ...tail], [...down(v, to), ...tail]], move);
              this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
          });
        }
  }

  // The same surface with a convex hole cut through it.
  pierced(grid: Row[][], planes: Plane[], move?: Matrix4) {
    for (let j = 1; j < grid.length; j++)
      for (let i = 1; i < grid[0].length; i++)
        for (const three of [
          [grid[j - 1][i - 1], grid[j - 1][i], grid[j][i]],
          [grid[j - 1][i - 1], grid[j][i], grid[j][i - 1]],
        ]) {
          const keep: Row[][] = [];
          let rest = three;
          for (const plane of planes) {
            const [inside, outside] = cleave(rest, plane);
            if (outside.length > 2) keep.push(outside);
            rest = inside;
            if (rest.length < 3) break;
          }
          // Whole again where the hole did not reach it.
          for (const poly of rest.length < 3 ? [three] : keep) {
            const base = this.place(poly, move);
            for (let k = 2; k < poly.length; k++) this.index.push(base, base + k - 1, base + k);
          }
        }
  }

  // Take in a mesh from a HullBuilder.
  add(mesh: BufferGeometry, move?: Matrix4) {
    const { position, normal, color, glow: light } = mesh.attributes;
    const base = this.place(
      Array.from({ length: position.count }, (_, i) => [
        position.getX(i),
        position.getY(i),
        position.getZ(i),
        normal.getX(i),
        normal.getY(i),
        normal.getZ(i),
        color.getX(i),
        color.getY(i),
        color.getZ(i),
        light.getX(i),
      ]),
      move,
    );
    for (const i of mesh.index!.array) this.index.push(base + i);
    mesh.dispose();
  }

  geometry() {
    const mesh = new BufferGeometry();
    const pick = (from: number, size: number) => {
      const list = new Float32Array(this.rows.length * size);
      this.rows.forEach((v, i) => {
        for (let k = 0; k < size; k++) list[i * size + k] = v[from + k];
      });
      return new Float32BufferAttribute(list, size);
    };
    mesh.setAttribute('position', pick(0, 3));
    mesh.setAttribute('normal', pick(3, 3));
    mesh.setAttribute('color', pick(6, 3));
    mesh.setAttribute('glow', pick(9, 1));
    mesh.setIndex(this.index);
    return mesh;
  }
}
