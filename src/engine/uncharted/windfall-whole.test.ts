import { BufferAttribute, Matrix4, Mesh, Texture, Vector3, type Material, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import type { EngineId, Tier } from '~/lib/uncharted/types';
import windfall from './windfall';
import { dressLines, showWindfall, type WindfallLook } from './windfall-look';

// Nothing on her hangs in space: every piece of plating, rail and lamp is
// fast to the next one, whatever a yard has fitted.

/** How far apart two pieces may be and still count as touching, in hull units: 12 to 23 cm. */
const CELL = 0.2;
const seen = (o: Object3D): boolean => o.visible && (!o.parent || seen(o.parent));

/** The pieces of her that touch nothing else: where each group of them begins and ends, by station. */
function loose(look: WindfallLook) {
  showWindfall(look);
  const she = windfall.make(new Texture());
  she.chart(false);
  she.ship.updateMatrixWorld(true);
  const into = she.ship.children[0].matrixWorld.clone().invert(), m = new Matrix4(), v = new Vector3();
  const corners: number[] = [], faces: number[] = [];
  she.ship.traverse((o) => {
    // Light and lettering are not parts.
    if (!(o instanceof Mesh) || !seen(o) || !o.geometry.attributes.color || (o.material as Material).transparent || /shield|name of|jet|glow/i.test(o.name)) return;
    const at = o.geometry.attributes.position as BufferAttribute, index = o.geometry.index, base = corners.length / 3;
    m.multiplyMatrices(into, o.matrixWorld);
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(m);
      corners.push(v.x / CELL, v.y / CELL, v.z / CELL);
    }
    for (let i = 0; i < (index?.count ?? at.count); i++) faces.push(base + (index ? index.getX(i) : i));
  });
  const up: number[] = [];
  const find = (a: number) => {
    while (up[a] !== a) a = up[a] = up[up[a]];
    return a;
  };
  // Every face marks the cells it passes through. They are kept in bricks of 16 a side, and only where she is.
  const low = [0, 1, 2].map((axis) => corners.reduce((n, value, i) => (i % 3 === axis ? Math.min(n, value) : n), Infinity)).map((n) => Math.floor(n) - 1);
  const wide = [0, 1, 2].map((axis) => corners.reduce((n, value, i) => (i % 3 === axis ? Math.max(n, value) : n), -Infinity)).map((n, axis) => ((Math.floor(n) + 1 - low[axis]) >> 4) + 1);
  const bricks: (Int32Array | undefined)[] = Array.from({ length: wide[0] * wide[1] * wide[2] });
  const brickOf = (x: number, y: number, z: number) => ((x >> 4) * wide[1] + (y >> 4)) * wide[2] + (z >> 4);
  const placeOf = (x: number, y: number, z: number) => ((x & 15) << 8) | ((y & 15) << 4) | (z & 15);
  const [x0, y0, z0] = low;
  const box: { min: number; max: number }[] = [];
  for (let t = 0; t < faces.length; t += 3) {
    const [a, b, c] = [3 * faces[t], 3 * faces[t + 1], 3 * faces[t + 2]];
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [corners[a], corners[a + 1], corners[a + 2], corners[b], corners[b + 1], corners[b + 2], corners[c], corners[c + 1], corners[c + 2]];
    const n = Math.min(90, Math.ceil(Math.max(Math.hypot(ax - bx, ay - by, az - bz), Math.hypot(bx - cx, by - cy, bz - cz), Math.hypot(cx - ax, cy - ay, cz - az)) / 0.8)) || 1;
    const own = up.push(up.length) - 1;
    box[own] = { min: Math.min(ax, bx, cx) * CELL + 120, max: Math.max(ax, bx, cx) * CELL + 120 };
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++) {
        const q = i / n, r = j / n, s = 1 - q - r;
        const x = Math.floor(ax * s + bx * q + cx * r) - x0, y = Math.floor(ay * s + by * q + cy * r) - y0, z = Math.floor(az * s + bz * q + cz * r) - z0;
        const brick = (bricks[brickOf(x, y, z)] ??= new Int32Array(4_096)), place = placeOf(x, y, z);
        // A cell holds the number of its face and one more, so that 0 is empty.
        const before = brick[place] - 1;
        if (before === own) continue;
        if (before < 0) brick[place] = own + 1;
        else up[find(before)] = find(own);
      }
  }
  // Cells side by side belong together, at a corner too.
  const ahead = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).slice(14);
  bricks.forEach((brick, h) => {
    if (!brick) return;
    const [bx, by, bz] = [Math.floor(h / wide[2] / wide[1]) << 4, (Math.floor(h / wide[2]) % wide[1]) << 4, (h % wide[2]) << 4];
    for (let place = 0; place < 4_096; place++) {
      const mine = brick[place] - 1;
      if (mine < 0) continue;
      const x = bx + (place >> 8), y = by + ((place >> 4) & 15), z = bz + (place & 15);
      for (const [dx, dy, dz] of ahead) {
        const other = (bricks[brickOf(x + dx, y + dy, z + dz)]?.[placeOf(x + dx, y + dy, z + dz)] ?? 0) - 1;
        if (other >= 0) up[find(other)] = find(mine);
      }
    }
  });
  const groups = new Map<number, { min: number; max: number; faces: number }>();
  box.forEach((f, i) => {
    const g = groups.get(find(i)) ?? { min: Infinity, max: -Infinity, faces: 0 };
    groups.set(find(i), { min: Math.min(g.min, f.min), max: Math.max(g.max, f.max), faces: g.faces + 1 });
  });
  she.dispose?.();
  return [...groups.values()].sort((p, q) => q.faces - p.faces);
}

describe('the Windfall in one piece', () => {
  const craft = ['empty', 'lark'] as const;
  it.each([0, 1, 2, 3] as Tier[])('has nothing that hangs loose at tier %i of every line', (tier) => {
    const upgrades = Object.fromEntries(dressLines.map((id) => [id, tier]));
    const [hull, ...rest] = loose({ pods: 0, cradles: craft, upgrades });
    expect(hull.min).toBeLessThan(3);
    expect(hull.max).toBeGreaterThan(239);
    // The fire and the dark inside her two drive bells stand free, where nobody sees past the lip.
    expect(rest.filter((g) => g.max > 11.1)).toEqual([]);
  }, 30_000);
  it.each(['lantern', 'hotfoot', 'hush', 'torch', 'bonfire'] as EngineId[])('has nothing that hangs loose with %s on her mounts and the last tier of every line', (engine) => {
    const upgrades = Object.fromEntries(dressLines.map((id) => [id, 4 as Tier]));
    const [hull, ...rest] = loose({ pods: 0, cradles: craft, upgrades, engine });
    expect(hull.min).toBeLessThan(3);
    expect(rest.filter((g) => g.max > 11.1)).toEqual([]);
  }, 30_000);
  it('holds every pod she carries', () => {
    const [, ...rest] = loose({ pods: 32, cradles: craft });
    expect(rest.filter((g) => g.max > 11.1)).toEqual([]);
  }, 30_000);
});
