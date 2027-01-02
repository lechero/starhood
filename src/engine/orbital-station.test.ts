import { beltReaches } from '../lib/flight/belt-reaches';
import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { launchable } from '../lib/flight/controls';
import { farWorlds } from '../lib/flight/far-worlds';
import { lagrangePoints } from '../lib/flight/lagrange';
import { orbitalPort } from './ship-ports';
import { designFor, designs, facilitiesFor, facilityKey } from './facilities';
import { Matrix4, Triangle, Vector3 } from 'three';
import { explorerGeometry } from './aurora/fittings';
import { metresPerUnit } from './aurora/shell';
import { workboats } from './mining-shift';
import { kestrelGeometry, mammothGeometry, miteGeometry } from './mining-vessels';
import { approachPose, workboatMetresPerUnit, dockingOptions, stationPerspective } from './docking';
import { enclosed } from '../lib/flight/ship-docking';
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
  expect(mesh.index!.count / 3).toBeLessThan(100000);
  for (const key of ['position', 'normal', 'color', 'glow', 'cell']) {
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
  expect(earth).toHaveLength(15);
  expect(moon).toHaveLength(12);
  expect(new Set([...earth, ...moon].map(facilityKey)).size).toBe(27);
  expect(designFor(orbitalPort('earth', 0))).toBe('habitat');
  expect(designFor(orbitalPort('moon', 0))).toBe('relay');
  expect(designFor(orbitalPort('ceres', 0))).toBe('mining');
  const points = [...lagrangePoints, ...beltReaches, ...farWorlds].flatMap((p) => facilitiesFor(p.id));
  const kits = new Map([...points, ...earth, orbitalPort('ceres', 0)].map((p) => [designFor(p), p]));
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

it('measures working craft and pier lighters on the same station grid', () => {
  for (const [type, shape] of [
    ['Cutter', kestrelGeometry],
    ['Hauler', mammothGeometry],
    ['Tug', miteGeometry],
  ] as const) {
    const geometry = shape();
    geometry.computeBoundingBox();
    const length = geometry.boundingBox!.getSize(new Vector3()).x * workboatMetresPerUnit;
    expect(Math.round(length), type).toBe(workboats[type].metres);
    geometry.dispose();
  }
});

it('keeps the terminal corridor in metres and the distant approach continuous', () => {
  for (const gap of [0, 100, 1000, 4000]) expect(stationPerspective(gap)).toEqual({ scale: 1, gap });
  expect(stationPerspective(4001).gap).toBeCloseTo(4001);
  expect(stationPerspective(1e9).gap).toBeLessThan(14000);
});

it.each(['earth', 'moon', 'vesta'])('puts both arm contacts on the port rail at %s', (id) => {
  const port = orbitalPort(id, 0);
  const geometry = stationGeometry(port);
  const pos = geometry.attributes.position;
  const [a, b] = dockingOptions(port).map((berth) => approachPose(port, berth, 1));
  expect(Math.abs(a.z - b.z)).toBeGreaterThan(300);
  for (const pose of [a, b]) {
    let contact = Infinity;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getZ(i) - pose.z) < 10) contact = Math.min(contact, pos.getY(i));
    }
    expect(contact - pose.y).toBeCloseTo(22 * metresPerUnit);
  }
  geometry.dispose();
});

it('fits the entire Aurora envelope along both slip approaches and the drydock cradle', () => {
  const ship = explorerGeometry();
  ship.computeBoundingBox();
  const part = new Triangle();
  const yards = facilitiesFor('earth').filter((p) => ['foundry', 'shipyard', 'drydock'].includes(designFor(p)));
  expect(yards.length).toBeGreaterThanOrEqual(3);
  for (const port of yards) {
    for (const berth of dockingOptions(port).filter(enclosed)) {
      const { x, y, z, angle } = approachPose(port, berth, 1);
      const pose = new Matrix4()
        .makeRotationZ(angle)
        .scale(new Vector3().setScalar(metresPerUnit))
        .setPosition(x, y, z);
      const bounds = ship.boundingBox!.clone().applyMatrix4(pose);
      const geometry = stationGeometry(port, berth);
      geometry.computeBoundingBox();
      expect(geometry.boundingBox!.containsBox(bounds), port.name).toBe(true);
      bounds.max.y += approachPose(port, berth, 0).y - y;
      const pos = geometry.attributes.position,
        index = geometry.index!;
      for (let i = 0; i < index.count; i += 3) {
        part.a.fromBufferAttribute(pos, index.getX(i));
        part.b.fromBufferAttribute(pos, index.getX(i + 1));
        part.c.fromBufferAttribute(pos, index.getX(i + 2));
        if (bounds.intersectsTriangle(part)) throw Error(port.name + ' intersects the ship at face ' + i / 3);
      }
      geometry.dispose();
    }
  }
  ship.dispose();
});

it('moors her at a buoy on the long belt: one probe, and nothing anybody could live in', () => {
  const dark = beltReaches.filter((reach) => !reach.camp);
  expect(dark).toHaveLength(7);
  for (const reach of dark) {
    const port = orbitalPort(reach.id, 0);
    expect(dockingOptions(port), reach.id).toEqual(['arm-a']);
    const mesh = stationGeometry(port);
    mesh.computeBoundingBox();
    const { min, max } = mesh.boundingBox!;
    // Her collar meets the same rail as on a station, and the mast ends well below one.
    expect(min.y, reach.id).toBeCloseTo(21);
    expect(max.y, reach.id).toBeLessThan(200);
    expect(mesh.attributes.position.count, reach.id).toBeLessThan(20_000);
    expect(mesh.attributes.position.array.every(Number.isFinite)).toBe(true);
    expect(mesh.attributes.glow.array.some((v) => v > 0), 'a lamp to find it by').toBe(true);
    mesh.dispose();
  }
  for (const camp of beltReaches.filter((reach) => reach.camp)) expect(dockingOptions(orbitalPort(camp.id, 0)).length, camp.id).toBeGreaterThan(1);
});
