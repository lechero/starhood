import { Box3, Mesh, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { capitals, details } from './capitals';
import { armCount, avendahlGeometry, platformArm, platformCore } from './capital-hulls';
import { inspectionPose, makeCapital } from './capital-model';

it('builds lit, bounded meshes and keeps the platform arms clear of one another', () => {
  const arm = platformArm();
  let triangles = 0;
  for (const mesh of [arm, platformCore(), avendahlGeometry()]) {
    const { position, normal, color, glow } = mesh.attributes;
    for (const a of [position, normal, color, glow]) {
      expect(a.count).toBe(position.count);
      expect(a.array.every(Number.isFinite)).toBe(true);
    }
    expect(glow.array.some((v) => v > 1)).toBe(true);
    expect(mesh.index!.array.every((i) => i < position.count)).toBe(true);
    triangles += (mesh.index!.count / 3) * (mesh === arm ? armCount : 1);
    if (mesh === arm) {
      let ratio = 0;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        // Roots of the arms are embedded in the command core.
        if (x > 44) ratio = Math.max(ratio, Math.abs(position.getY(i)) / x);
      }
      expect(ratio).toBeLessThan(Math.tan(Math.PI / armCount));
    }
    mesh.dispose();
  }
  expect(triangles).toBeLessThan(100000);
});

it.each(capitals)('compares $name and Aurora at the same scale without enlarging the hull', (ship) => {
  const dot = new Texture(),
    model = makeCapital(ship, dot);
  const box = new Box3();
  model.root.updateMatrixWorld(true);
  const vertex = new Vector3();
  model.root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    // Measure metal only, without the child sprites for the light halos.
    const positions = node.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++)
      box.expandByPoint(vertex.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld));
  });
  expect(box.getSize(new Vector3()).x * model.metresPerModelUnit).toBeCloseTo(ship.span, 2);
  for (const detail of details) expect(inspectionPose(ship.hull, detail).every(Number.isFinite)).toBe(true);
  expect(model.root.getObjectByName('UES Aurora')).toBeUndefined();
  model.compare(true);
  const ref = model.root.getObjectByName('UES Aurora')!;
  expect(ref.scale.x * 236 * model.metresPerModelUnit).toBeCloseTo(1477, 3);
  expect(new Box3().setFromObject(ref, true).intersectsBox(box)).toBe(false);
  model.compare(false);
  expect(ref.visible).toBe(false);
  model.compare(true);
  expect(model.root.getObjectByName('UES Aurora')).toBe(ref);
  model.dispose();
  dot.dispose();
});
