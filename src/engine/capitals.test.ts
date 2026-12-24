import { Box3, Mesh, Texture, Vector3, Raycaster } from 'three';
import { expect, it } from 'vitest';
import { arsenal, isArmed, portTiming, portsFor, salvoDuration } from './fleet-arsenal';
import { falconPose, slips } from './karuzara';
import {
  capitals,
  craft,
  details,
  fighters,
  fleetFor,
  fleetKey,
  fleetRuns,
  plies,
  shipOf,
  squadrons,
  unitOf,
} from './capitals';
import { armCount, platformArm, platformCore } from './capital-hulls';
import { canonGeometry } from './canon-hulls';
import { inspectionPose, makeCapital } from './capital-model';
import { frigateGeometry } from './frigates';

it('builds lit, bounded meshes and keeps the platform arms clear of one another', () => {
  const arm = platformArm();
  let triangles = 0;
  for (const mesh of [arm, platformCore(), canonGeometry('avendahl')]) {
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

it('builds the base to its budget, with window bands on everything set into the rock', () => {
  const dot = new Texture(),
    model = makeCapital(capitals.find((c) => c.hull === 'karuzara')!, dot);
  let triangles = 0;
  model.root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const g = node.geometry;
    triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  // Thirty-seven smooth Falcons stand in the hangar rows, built coarse.
  expect(triangles).toBeLessThan(650000);
  for (const name of [
    'Approach collars',
    'Antenna array',
    'Excavation galleries',
    'Repair slips',
    'Falcon hangar',
    'Hangar supports',
    'Jump bank 01',
  ]) {
    const { position, normal, glow, cell } = (model.root.getObjectByName(name) as Mesh).geometry.attributes;
    for (const a of [position, normal, glow, cell]) {
      expect(a.count).toBe(position.count);
      expect(a.array.every(Number.isFinite)).toBe(true);
    }
    // Negative glow marks a window wall. Its cells count the panes.
    expect(glow.array.some((v) => v < 0)).toBe(true);
    expect(cell.array.some((v) => v > 4)).toBe(true);
  }
  // The yard works stay over the slips, clear of the tallest hull in them.
  const explorer = new Box3().setFromObject(model.root.getObjectByName('Explorer berth')!, true);
  const yard = (model.root.getObjectByName('Repair slips') as Mesh).geometry.attributes.position;
  for (let i = 0; i < yard.count; i++) {
    const x = yard.getX(i),
      y = yard.getY(i),
      z = yard.getZ(i);
    if (x > explorer.min.x && x < explorer.max.x && y > explorer.min.y && y < explorer.max.y)
      expect(z < explorer.min.z || z > explorer.max.z).toBe(true);
  }
  model.dispose();
  dot.dispose();
});

it.each(['vigil', 'wayfarer'] as const)('builds the %s frigate lit, mirrored and to its budget', (id) => {
  const full = frigateGeometry(id),
    half = frigateGeometry(id, 0.5);
  const { position, normal, color, glow, cell } = full.attributes;
  for (const a of [position, normal, color, glow, cell]) {
    expect(a.count).toBe(position.count);
    expect(a.array.every(Number.isFinite)).toBe(true);
  }
  expect(full.index!.array.every((i) => i < position.count)).toBe(true);
  expect(full.index!.count / 3).toBeLessThan(80000);
  // Running lights, and decks of windows whose cells count the panes.
  expect(glow.array.some((v) => v > 1)).toBe(true);
  expect(glow.array.some((v) => v < 0)).toBe(true);
  expect(cell.array.some((v) => v > 20)).toBe(true);
  // The copy for the repair slips is lighter and exactly as large.
  expect(half.index!.count).toBeLessThan(full.index!.count * 0.65);
  full.computeBoundingBox();
  half.computeBoundingBox();
  const a = full.boundingBox!,
    b = half.boundingBox!;
  expect(a.max.x - a.min.x).toBeCloseTo(b.max.x - b.min.x, 5);
  // Drive exits lie on the stern plane and the hull is the same on both sides.
  expect(a.min.x).toBeCloseTo(-200, 5);
  expect(a.min.y).toBeCloseTo(-a.max.y, 5);
  expect(b.min.y).toBeCloseTo(-b.max.y, 5);
  full.dispose();
  half.dispose();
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

it.each(craft)('shows $name on its own and preserves physical sizes in the lineup', (ship) => {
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
  for (const item of [...craft, { name: 'Petrel', span: 42 }]) {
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

it.each([...fighters, ...capitals].filter((c) => isArmed(c.hull)))(
  'starts each $name shot at a clear muzzle and stows the range',
  (ship) => {
    if (!isArmed(ship.hull)) throw Error('No range for this ship');
    const dot = new Texture(),
      model = makeCapital(ship, dot);
    const hulls = model.root.children.filter((c) => c instanceof Mesh);
    expect(model.root.getObjectByName('Weapons range')).toBeUndefined();
    model.update('Weapons', 0, true, 'idle', 0.75);
    model.root.updateMatrixWorld(true);
    const range = model.root.getObjectByName('Weapons range')!;
    expect(range.visible).toBe(true);
    const up = new Vector3(0, 0, 1);
    const ports = portsFor(ship.hull);
    expect(ports.length).toBeGreaterThanOrEqual(2);
    for (const [i, { angle, order }] of ports.entries()) {
      const origin = range.getObjectByName('Firing port ' + (i + 1))!.getWorldPosition(new Vector3());
      const dir = new Vector3(1, 0, 0).applyAxisAngle(up, angle);
      const ray = new Raycaster(origin, dir, 0.04);
      expect(ray.intersectObjects(hulls, false)).toHaveLength(0);
      ray.set(origin, dir.negate());
      expect(ray.intersectObjects(hulls, false)[0]?.distance).toBeLessThan(4);
      const profile = arsenal[ship.hull];
      const end = portTiming(profile, order, salvoDuration);
      expect(end.fired).toBe(end.count);
      expect(end.fired).toBeGreaterThan(0);
      expect(end.age).toBeGreaterThanOrEqual(end.travel + 0.46);
      expect(portTiming(profile, order, 0).fired).toBe(0);
    }
    model.update('Weapons', 0, true, 'idle', salvoDuration);
    expect(range.visible).toBe(false);
    model.update('Weapons', 0, true, 'idle', 0.75);
    expect(range.visible).toBe(true);
    model.update('Hull', 0, false);
    expect(range.visible).toBe(false);
    model.dispose();
    dot.dispose();
  },
);

it('keeps a squadron at the Moon from the classes of the fleet, each ship under a name of her own', () => {
  const lunar = fleetFor('moon');
  expect(lunar).toEqual(squadrons);
  expect(lunar.length).toBeGreaterThanOrEqual(4);
  for (const ship of lunar) {
    const lead = capitals.find((one) => one.hull === ship.hull)!;
    // A sister is her leader's hull at her leader's length, so one model serves them both.
    expect(lead.unit).toBeUndefined();
    expect([ship.span, ship.faction]).toEqual([lead.span, lead.faction]);
    expect(ship.unit).toBeTruthy();
    expect(ship.name).not.toBe(lead.name);
    expect(fleetKey(ship)).toBe('fleet/' + ship.unit);
    expect(shipOf(fleetKey(ship))).toBe(ship);
  }
  // A class leader keeps the key she always had, and Earth keeps every ship she had.
  for (const ship of capitals) {
    expect(fleetKey(ship)).toBe('fleet/' + ship.hull);
    expect(shipOf(fleetKey(ship))).toBe(ship);
  }
  expect(fleetFor('earth')).toEqual(capitals.filter((ship) => ship.id === 'earth'));
  const all = [...capitals, ...squadrons, ...fleetRuns];
  expect(new Set(all.map(unitOf)).size).toBe(all.length);
  expect(new Set(all.map((ship) => ship.name)).size).toBe(all.length);
});

it('never lays two ships of one class at one world, where a chart tells its hulls apart by class', () => {
  const worlds = new Set([...capitals, ...squadrons].map((ship) => ship.id));
  expect(worlds).toContain('moon');
  for (const id of worlds) {
    const hulls = fleetFor(id).map((ship) => ship.hull);
    expect(new Set(hulls).size, id).toBe(hulls.length);
  }
});

it('gives every ship on a run a station of her own at each end, clear of the orbits held there', () => {
  expect(fleetRuns.length).toBeGreaterThanOrEqual(3);
  const stations = fleetRuns.flatMap((ship) => [
    { ship, host: ship.id, orbit: ship.orbit, phase: ship.phase },
    { ship, host: ship.run.to, orbit: ship.run.orbit, phase: ship.run.phase },
  ]);
  for (const ship of fleetRuns) {
    expect([ship.id, ship.run.to].sort()).toEqual(['earth', 'moon']);
    expect(capitals.some((lead) => lead.hull === ship.hull && !lead.unit)).toBe(true);
    // She holds no orbit for long, so no ring's roster lists her. Her chart key still finds her.
    expect(fleetFor(ship.id)).not.toContain(ship);
    expect(fleetFor(ship.run.to)).not.toContain(ship);
    expect(shipOf(fleetKey(ship))).toBe(ship);
    expect(plies(ship)).toBe(true);
    expect(ship.run.dwell[0]).toBeLessThanOrEqual(ship.run.dwell[1]);
    expect(ship.run.drive).toBeGreaterThan(0);
  }
  // Outbound and inbound traffic at once: a run starts from each world.
  expect(new Set(fleetRuns.map((ship) => ship.id))).toEqual(new Set(['earth', 'moon']));
  for (const at of stations) {
    for (const held of fleetFor(at.host))
      expect(Math.abs(held.orbit - at.orbit), at.ship.name + ' and ' + held.name).toBeGreaterThan(0.03);
    // A station is one of two points half a turn apart. Two ships sharing an orbit never share one.
    for (const other of stations) {
      if (other.ship === at.ship || other.host !== at.host || other.orbit !== at.orbit) continue;
      const turn = (((at.phase - other.phase) % Math.PI) + Math.PI) % Math.PI;
      expect(Math.min(turn, Math.PI - turn), at.ship.name + ' and ' + other.ship.name).toBeGreaterThan(0.5);
    }
  }
});
