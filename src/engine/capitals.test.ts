import { Box3, Mesh, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { falconPose, slips } from './karuzara';
import { capitals, details, fighters } from './capitals';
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
  model.root.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    // Measure metal only, without the child sprites for the light halos.
    const positions = node.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++)
      box.expandByPoint(vertex.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld));
  });
  expect(box.getSize(new Vector3()).x * model.metresPerModelUnit).toBeCloseTo(ship.span, 2);
  for (const detail of details) expect(inspectionPose(ship.hull, detail).every(Number.isFinite)).toBe(true);
  if (ship.hull === 'karuzara') {
    for (const [i, name] of ['Picket berth', 'Explorer berth', 'Tender berth'].entries()) {
      const bounds = new Box3().setFromObject(model.root.getObjectByName(name)!, true);
      expect(bounds.min.x).toBeGreaterThan(slips[i] - 2.76);
      expect(bounds.max.x).toBeLessThan(slips[i] + 2.76);
      expect(bounds.min.z).toBeGreaterThan(-4);
      expect(bounds.max.z).toBeLessThan(-0.5);
    }
    const bubble = model.root.getObjectByName('Jump field')!;
    expect(model.update('Hull', 0.1, false, 'linked')).toBe(true);
    expect(bubble.visible).toBe(true);
    expect(model.update('Hull', 0.1, false, 'isolated')).toBe(false);
    expect(bubble.visible).toBe(false);
    expect(model.update('Hull', 0.1, true, 'linked')).toBe(false);
    expect(bubble.visible).toBe(true);
    const crown = model.root.getObjectByName('Upper crust')!;
    const antenna = model.root.getObjectByName('Antenna array')!;
    const lip = model.root.getObjectByName('Section through the mine')!;
    for (const view of ['Section', 'Battery', 'Bays', 'Hull'] as const) {
      expect(model.update(view, 1, true)).toBe(false);
      expect(crown.visible).toBe(view === 'Hull');
      expect(antenna.visible).toBe(crown.visible);
      expect(lip.visible).toBe(!crown.visible);
    }
    expect(model.update('Bays', 4, false)).toBe(true);
    const y = model.duty!.position.y;
    model.update('Bays', 3, false);
    expect(model.duty!.position.y).toBeLessThan(y);
    model.update('Bays', 5, false);
    expect(model.duty!.position.y).toBeCloseTo(y);
    model.update('Scale', 0, false);
  }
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

it('turns the Falcon clear of the tunnel, then retraces the flight line nose first', () => {
  expect(falconPose(0)).toEqual(falconPose(18));
  for (let i = 0; i < 60; i++) {
    const t = 1 + i / 10,
      out = falconPose(t),
      back = falconPose(16 - t);
    expect(out.y).toBeCloseTo(back.y);
    expect(out.z).toBeCloseTo(back.z);
    expect(out.heading).toBeCloseTo(-Math.PI / 2);
    expect(back.heading).toBeCloseTo(Math.PI / 2);
    if (out.y < -3 && out.y > -5.7) expect(out.z).toBeCloseTo(0.22);
  }
  expect(falconPose(8).y).toBeLessThan(-6);
});

it.each(fighters)('shows $name on its own and preserves physical sizes in the lineup', (ship) => {
  const dot = new Texture(),
    model = makeCapital(ship, dot);
  const body = model.root.children[0] as Mesh;
  for (const a of Object.values(body.geometry.attributes)) expect(a.array.every(Number.isFinite)).toBe(true);
  expect(new Box3().setFromObject(body, true).getSize(new Vector3()).x * model.metresPerModelUnit).toBeCloseTo(
    ship.span,
    2,
  );
  model.compare(true);
  expect(body.visible).toBe(false);
  let edge = -Infinity;
  for (const item of fighters) {
    const mesh = model.root.children[1].getObjectByName(item.name)!;
    const bounds = new Box3().setFromObject(mesh, true);
    expect(bounds.min.x).toBeGreaterThan(edge);
    edge = bounds.max.x;
    expect(((bounds.max.y - bounds.min.y) * 39) / 400).toBeCloseTo(item.span, 2);
  }
  model.compare(false);
  expect(body.visible).toBe(true);
  expect(model.root.children[1].visible).toBe(false);
  model.dispose();
  dot.dispose();
});
