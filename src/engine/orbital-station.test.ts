import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { launchable } from '../lib/flight/controls';
import { orbitalPort } from './ship-ports';
import { designFor, designs, facilitiesFor, facilityKey } from './facilities';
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

it('assigns independent station kits to the same berth on different bodies', () => {
  const earth = facilitiesFor('earth'),
    moon = facilitiesFor('moon');
  expect(earth).toHaveLength(13);
  expect(moon).toHaveLength(10);
  expect(new Set([...earth, ...moon].map(facilityKey)).size).toBe(23);
  expect(designFor(orbitalPort('earth', 0))).toBe('habitat');
  expect(designFor(orbitalPort('moon', 0))).toBe('relay');
  expect(designFor(orbitalPort('ceres', 0))).toBe('mining');
  const kits = new Map([...earth, orbitalPort('ceres', 0)].map((p) => [designFor(p), p]));
  expect(kits.size).toBe(Object.keys(designs).length);
  const shapes = new Set<number>();
  for (const port of kits.values()) {
    const geometry = stationGeometry(port);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.min.y).toBeCloseTo(21);
    expect(geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
    expect(geometry.attributes.position.count).toBeLessThan(100000);
    shapes.add(geometry.attributes.position.count);
    geometry.dispose();
  }
  expect(shapes.size).toBe(kits.size);
});
