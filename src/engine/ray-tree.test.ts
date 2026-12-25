import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, TorusKnotGeometry, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { rayTree } from './ray-tree';

it('finds the same first face as a search of the whole mesh', () => {
  const mesh = new TorusKnotGeometry(10, 3, 90, 12),
    whole = new Mesh(mesh, new MeshBasicMaterial({ side: DoubleSide })),
    first = rayTree(mesh);
  let hits = 0;
  for (let i = 0; i < 1000; i++) {
    const place = (k: number) => 20 * Math.sin(i * 12.9898 + k * 78.233);
    const from = new Vector3(place(0), place(1), place(2)),
      way = new Vector3(place(3), place(4), place(5)).normalize();
    const far = i % 3 ? 1000 : 6;
    const wanted = new Raycaster(from, way, 0, far).intersectObject(whole)[0]?.distance;
    const got = first(from, way, far);
    if (wanted === undefined) expect(got).toBeUndefined();
    else {
      expect(got).toBeCloseTo(wanted, 4);
      hits++;
    }
  }
  expect(hits).toBeGreaterThan(50);
});
