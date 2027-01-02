import { Box3, Mesh, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { makeBench } from './fab-bench-view';
import { benchItems, shapeOf } from './fab-shapes';


const corners = (g: BufferGeometry) => (g.index ?? g.attributes.position).count;
const meshes = (bench: ReturnType<typeof makeBench>) => bench.root.children as Mesh<BufferGeometry>[];
/** The thing on the bed is the last that was put in. */
const piece = (bench: ReturnType<typeof makeBench>) => meshes(bench).at(-1)!;

describe('the bench in the engine room', () => {
  it('costs little', () => {
    const bench = makeBench(), all = meshes(bench);
    expect(all.length).toBeLessThanOrEqual(6);
    const own = all.slice(0, -1).reduce((sum, mesh) => sum + corners(mesh.geometry), 0);
    expect(own).toBeLessThan(5_000);
    for (const id of benchItems) expect(corners(shapeOf(id).geometry), id).toBeLessThan(9_000);
    bench.dispose();
  });
  it('lays a thing down, and lifts it over when it is done', () => {
    const bench = makeBench(), on = piece(bench);
    bench.turn(undefined, 0, false, 0);
    expect(on.visible).toBe(false);
    bench.turn({ item: 'crates', share: 0.5 }, 1, false, 0);
    expect(on.visible).toBe(true);
    const from = on.position.clone();
    bench.turn(undefined, 2, false, 0);
    bench.turn(undefined, 4.6, false, 0);
    expect(on.position.x).toBeGreaterThan(from.x + 4);
    bench.turn(undefined, 9, false, 0);
    expect(on.visible).toBe(false);
    bench.dispose();
  });
  it('does not fly about for who wants no movement', () => {
    const bench = makeBench();
    bench.turn({ item: 'eyes', share: 0.99 }, 0, true, 0);
    bench.turn(undefined, 0, true, 0);
    expect(piece(bench).visible).toBe(false);
    bench.dispose();
  });
  it('sets every piece down inside the pod', () => {
    for (const item of benchItems) {
      const bench = makeBench(), on = piece(bench);
      bench.turn({ item, share: 0.5 }, 0, false, 0);
      bench.turn(undefined, 0, false, 0);
      bench.turn(undefined, 5.4, false, 0);
      const box = new Box3().setFromObject(on);
      expect(box.min.x, item).toBeGreaterThan(5.6 - 3.4);
      expect(box.max.x, item).toBeLessThan(5.6 + 3.4);
      bench.dispose();
    }
  });
});
