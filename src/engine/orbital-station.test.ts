import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { launchable } from '../lib/flight/controls';
import { orbitalPort } from './ship-ports';
import { stationGeometry } from './orbital-station';

it('gives each orbital slot its own call sign and keeps the yard separate', () => {
  const names = sol.bodies
    .filter(launchable)
    .flatMap((body) => Array.from({ length: 8 }, (_, slot) => orbitalPort(body.id, slot).name));
  expect(new Set(names).size).toBe(names.length);
  expect(names).not.toContain(orbitalPort('earth', null).name);
});

it.each(['earth', 'moon', 'mars', 'vesta'])('builds a lit %s station with the arm reaching the port rail', (id) => {
  const mesh = stationGeometry(orbitalPort(id, 0));
  const vertices = mesh.attributes.position.count;
  expect(vertices).toBeGreaterThan(1000);
  expect(vertices).toBeLessThan(100000);
  for (const key of ['position', 'normal', 'color', 'glow']) {
    expect(mesh.attributes[key].count).toBe(vertices);
    expect(mesh.attributes[key].array.every(Number.isFinite)).toBe(true);
  }
  expect(mesh.attributes.glow.array.some((v) => v > 0)).toBe(true);
  mesh.computeBoundingBox();
  expect(mesh.boundingBox!.min.y).toBeCloseTo(21);
  expect(mesh.boundingBox!.max.y).toBeGreaterThan(300);
  mesh.dispose();
});
