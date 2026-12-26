import { BufferGeometry, PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';

import { ExplorerRings } from './explorer-rings';

it('projects labels from the picked point and clears them when switching units or hiding rings', () => {
  const camera = new PerspectiveCamera(60, 1, 0.01, 100);
  // The ecliptic is the XZ plane in the renderer. Look straight down on it.
  camera.position.y = 1;
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const circle = new BufferGeometry().setFromPoints([new Vector3(1, 0, 0), new Vector3(0, 1, 0)]);
  const names: string[] = [];
  const visible = new Map<string, number>();
  const rings = new ExplorerRings(circle, [0, 0, 1], {
    add(specs) {
      names.push(...specs.map((s) => s.text));
      return 0;
    },
    place(i, x, _y, _r, show) {
      if (show) visible.set(names[i], x);
      else visible.delete(names[i]);
    },
  });
  const view = {
    enabled: true,
    light: false,
    radius: (au: number) => au,
    camera,
    target: [0, 0, 0],
    distance: Math.sqrt(3),
    tilt: 0,
    azimuth: 0,
    width: 800,
    height: 800,
    halfView: 1,
    bodyPx: 0,
  };
  rings.update(view);
  const start = visible.get('0.5 AU')!;
  expect(start).toBeGreaterThan(0);
  rings.group.position.x = 0.25;
  rings.update(view);
  expect(visible.get('0.5 AU')).toBeCloseTo(start + 100);
  // Seen along the plane, the rings step aside for the galactic dust lane.
  camera.position.set(1, 0, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  rings.update({ ...view, tilt: 1 });
  expect(visible.size).toBe(0);
  expect(rings.group.children.every((line) => !line.visible)).toBe(true);
  camera.position.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  rings.update({ ...view, light: true });
  expect(visible.size).toBeGreaterThan(0);
  for (const name of visible.keys()) expect(name).toContain('light-');
  rings.update({ ...view, enabled: false });
  expect(visible.size).toBe(0);
  expect(rings.group.visible).toBe(false);
  rings.dispose();
  circle.dispose();
});
