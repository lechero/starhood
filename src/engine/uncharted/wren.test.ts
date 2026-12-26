import { Mesh, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { magpieGrip } from '../classes/magpie';
import { makeWren, wrenLoads, wrenMetres } from './wren';

const wren = makeWren();
const parts = wren.root.children as Mesh<BufferGeometry>[];
const triangles = (list: Mesh<BufferGeometry>[]) => list.reduce((sum, part) => sum + part.geometry.index!.count / 3, 0);
const corners = (list: Mesh<BufferGeometry>[]) =>
  list.flatMap((part) => {
    const at = part.geometry.attributes.position;
    return Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i)]);
  });
const shown = () => parts.filter((part) => part.visible);

describe('the Wren', () => {
  it('stays under 3,500 triangles with everything she can carry', () => {
    expect(triangles(parts)).toBeLessThan(3500);
    expect(triangles(parts)).toBeGreaterThan(1500);
  });

  it('shows a different load in each of her five states', () => {
    const seen = new Map<string, number>();
    for (const load of wrenLoads) {
      wren.load(load);
      seen.set(shown().map((part) => part.name).join(' + '), triangles(shown()));
    }
    expect(wrenLoads).toEqual(['empty', 'one', 'two', 'cabin', 'drill']);
    expect(seen.size).toBe(5);
    expect(new Set(seen.values()).size).toBe(5);
    // Her own hull is in every one of them, and alone when she is empty.
    wren.load('empty');
    expect(shown().map((part) => part.name)).toEqual(['Hull']);
    wren.load('two');
    expect(shown()).toHaveLength(3);
    wren.load('cabin');
    expect(shown()).toHaveLength(2);
    // A load rides inside the frame: it makes her no longer, wider or higher.
    wren.load('empty');
    const [own] = parts;
    own.geometry.computeBoundingBox();
    for (const part of parts) {
      part.geometry.computeBoundingBox();
      expect(own.geometry.boundingBox!.containsBox(part.geometry.boundingBox!), part.name).toBe(true);
    }
  });

  it('is 19 m long in plain metres, about her own middle, with her bow on +X', () => {
    expect(wren.metres).toBe(19);
    expect(wrenMetres).toBe(19);
    const all = corners(parts);
    const span = (k: number) => [Math.min(...all.map((p) => p[k])), Math.max(...all.map((p) => p[k]))];
    const [aft, fore] = span(0),
      [low, high] = span(2);
    expect(fore - aft).toBeCloseTo(19, 1);
    expect(fore + aft).toBeCloseTo(0, 1);
    expect(high + low).toBeCloseTo(0, 1);
    // The cabin is forward: her glass is all ahead of her middle.
    const glow = parts[0].geometry.attributes.glow,
      at = parts[0].geometry.attributes.position;
    const lit = Array.from({ length: at.count }, (_, i) => i).filter((i) => glow.getX(i) > 0.3 && glow.getX(i) < 0.5);
    expect(lit.length).toBeGreaterThan(8);
    for (const i of lit) expect(at.getX(i)).toBeGreaterThan(3);
  });

  it('is the same on both sides', () => {
    for (const part of parts) {
      const key = ([x, y, z]: number[]) => [x, y, z].map((v) => Math.round(v * 500) + 0).join(',');
      const all = corners([part]),
        have = new Set(all.map(key));
      expect(all.filter(([x, y, z]) => !have.has(key([x, -y, z]))), part.name).toEqual([]);
    }
  });

  it('holds her four lifting lugs up where a cradle takes them', () => {
    const all = corners([parts[0]]);
    expect(Math.max(...all.map((p) => p[2]))).toBeCloseTo(magpieGrip.above, 2);
    for (const fore of [1, -1])
      for (const side of [1, -1]) {
        const lug = [fore * magpieGrip.fore, side * magpieGrip.abeam, magpieGrip.above];
        expect(Math.min(...all.map((p) => Math.hypot(p[0] - lug[0], p[1] - lug[1], p[2] - lug[2])))).toBeLessThan(0.45);
      }
  });

  it('gives her finish back when she made it herself', () => {
    const own = makeWren();
    const skin = (own.root.children[0] as Mesh).material;
    let freed = 0;
    (Array.isArray(skin) ? skin[0] : skin).addEventListener('dispose', () => freed++);
    own.dispose();
    expect(freed).toBe(1);
  });
});
