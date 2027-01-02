import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { jdFromIso } from '../astro/time';
import type { Body } from '../astro/types';
import { livingSol } from '../world/system';
import { farWorlds } from './far-worlds';
import { balanced, collinear, lagrangePoint, lagrangePoints, solarHome, voyageSol, worldBetween } from './lagrange';
import { norm, planCourse, stationAt, stationRadius } from './navigation';
import { Propagator, subtract } from './propagator';
import { flightSystem } from './ship-belt';
import { parseShipSave, restoreShip, saveShip } from './ship-save';
import { FlightSimulation } from './simulation';
import { designFor, designs, facilitiesFor, facilityKey, portWorlds, stationOf, stationWorlds } from './ship-stations';

const epoch = jdFromIso('2027-01-01T04:45:30Z');
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);

it('finds L1, L2 and L3 where the textbook has them', () => {
  // The Moon is 1.215% of the mass of both, Earth three millionths of the Sun's.
  expect(1 - collinear(1, 0.01215)).toBeCloseTo(0.1509, 3);
  expect(collinear(2, 0.01215) - 1).toBeCloseTo(0.1678, 3);
  expect(1 - collinear(1, 3.0035e-6)).toBeCloseTo(0.00997, 4);
  expect(collinear(2, 3.0035e-6) - 1).toBeCloseTo(0.01004, 4);
  // L3 lies a little nearer to Earth than the Moon does: by 7/12 of her share of the mass.
  expect(1 - collinear(3, 0.01215)).toBeCloseTo((7 / 12) * 0.01215, 4);
});

it('draws every point in its own colour in the lists, as on the chart', () => {
  const css = readFileSync('src/components/ship/ship.css', 'utf8');
  for (const { id, color } of lagrangePoints) {
    expect(css, id).toContain('.sd-planet[data-id=' + id + '] { --point: ' + color + '; }');
    // The buoy itself is drawn for every kind of point.
    expect(css, id).toContain("[data-id$='" + id.slice(-3) + "']");
  }
});

it('keeps every point in its place beside its world for years', () => {
  for (const days of [0, 13, 400, 3000]) {
    const g = new Propagator(voyageSol, epoch + days);
    for (const { id, world, point, body } of lagrangePoints) {
      const at = (name: string) => g.position(3 * g.layout.indexOf(name));
      const primary = at(body.parentId!);
      const here = subtract(at(id), primary);
      const there = subtract(at(world), primary);
      const angle = (Math.acos(Math.max(-1, Math.min(1, dot(here, there) / norm(here) / norm(there)))) * 180) / Math.PI;
      if (point < 3) {
        expect(angle, id).toBeLessThan(0.01);
        // L1 is on the near side of its world, L2 on the far side.
        expect(Math.sign(norm(here) - norm(there)), id).toBe(point === 1 ? -1 : 1);
      } else if (point === 3) {
        // On the far side of what they both circle, as near as the ellipse allows.
        expect(180 - angle, id).toBeLessThan(13);
      } else {
        // On an ellipse the angle swings by the ellipticity. It is 60 degrees on average.
        expect(Math.abs(angle - 60), id).toBeLessThan(13);
      }
    }
  }
});

it('leaves the system of every other page as it was', () => {
  expect(livingSol.bodies.some((b) => b.kind === 'lagrange')).toBe(false);
  expect(stationWorlds.some((id) => lagrangePoint(id))).toBe(false);
  const shared = voyageSol.bodies.slice(0, livingSol.bodies.length);
  // The five far worlds, and two planets whose rings they look at: far-worlds.ts.
  const more = new Set([...farWorlds.map((w) => w.id), 'saturn', 'uranus']);
  const same = (body: Body) => ({ ...body, massKg: 0, poleRaDec: 0, rotationHours: 0, rings: 0 });
  for (const [i, body] of livingSol.bodies.entries()) {
    if (more.has(body.id)) expect(same(shared[i])).toEqual(same(body));
    else expect(shared[i]).toEqual(body);
    // Every page asks this system where the stations are.
    expect(stationRadius(shared[i]), body.id).toBe(stationRadius(body));
  }
  const epoch = jdFromIso('2400-01-01T00:00:00Z'), here = new Propagator(voyageSol, epoch), there = new Propagator(livingSol, epoch);
  for (const id of stationWorlds) expect(stationAt(here, id, 5000, [0, 0, 0], 3), id).toEqual(stationAt(there, id, 5000, [0, 0, 0], 3));
  expect(flightSystem({ origin: 'earth', target: 'mars' })).not.toBe(voyageSol);
  expect(flightSystem({ origin: 'earth', target: 'earth-moon-l1' })).toBe(voyageSol);
});

it('gives each point a ring of eight stations, and each new design somewhere to stand', () => {
  const seen = new Set<string>();
  for (const { id, family } of lagrangePoints) {
    expect(portWorlds).toContain(id);
    const ports = facilitiesFor(id);
    expect(ports).toHaveLength(8);
    for (const port of ports) {
      expect(stationOf(facilityKey(port))).toEqual(port);
      expect(port.name.startsWith(family)).toBe(true);
      seen.add(designFor(port));
    }
    // More than one design at each, so that no two points look the same. Only the collider is one thing all the way round.
    if (id === 'earth-moon-l3') expect(ports.every((port) => designFor(port) === 'collider')).toBe(true);
    else expect(new Set(ports.map(designFor)).size, id).toBeGreaterThan(2);
  }
  for (const design of [
    'roadstead',
    'bunker',
    'freeyard',
    'torus',
    'deepwatch',
    'raft',
    'collider',
    'helios',
    'sunfarm',
    'shiplot',
    'mothballs',
    'hullworks',
  ]) {
    expect(designs).toHaveProperty(design);
    expect(seen).toContain(design);
  }
});

it('charts a point with its world and its sisters', () => {
  expect(balanced('earth-moon-l1')).toEqual(
    expect.arrayContaining(['earth', 'moon', 'earth-moon-l2', 'earth-moon-l5']),
  );
  expect(balanced('moon')).toContain('earth-moon-l4');
  expect(balanced('sun')).toEqual([]);
  expect(solarHome('earth-moon-l1')).toBe('earth');
  expect(solarHome('sun-earth-l2')).toBe('earth');
  expect(solarHome('sun-jupiter-l4')).toBe('sun-jupiter-l4');
  expect(worldBetween('earth-moon-l1', 'earth-moon-l2')).toBe('moon');
  expect(worldBetween('earth-moon-l1', 'earth-moon-l4')).toBeUndefined();
  // From behind Earth, she is in the way of the Moon and of all that lies beside it.
  expect(worldBetween('earth-moon-l3', 'moon')).toBe('earth');
  expect(worldBetween('earth-moon-l2', 'earth-moon-l3')).toBe('earth');
  expect(worldBetween('earth-moon-l3', 'earth-moon-l5')).toBeUndefined();
  expect(worldBetween('earth-moon-l3', 'earth')).toBeUndefined();
  expect(worldBetween('sun-earth-l1', 'sun-earth-l2')).toBe('earth');
});

const mass = { dryKg: 8000, cargoKg: 1450, tankKg: 12000, trim: 1.07 };
const order = (origin: string, target: string, destinationSlot = 2) => ({
  epoch,
  origin,
  target,
  mass,
  fuel: 12000,
  drive: 1,
  constantDrive: true,
  longCoast: false,
  stationSlot: 0,
  destinationSlot,
  state: stationAt(new Propagator(voyageSol, epoch), origin, 0, [0, 0, 0], 0).state,
});

it.each([
  ['earth', 'earth-moon-l1'],
  ['earth-moon-l5', 'moon'],
  ['earth', 'sun-earth-l2'],
  ['sun-mars-l5', 'mars'],
  ['earth', 'earth-moon-l3'],
  ['sun-earth-l1', 'earth'],
  ['venus', 'sun-venus-l4'],
])(
  'flies from %s to %s and ends at rest beside the berth',
  (origin, target) => {
    const ask = order(origin, target);
    const course = planCourse(flightSystem(ask), ask);
    const end = course.samples.at(-1)!;
    const berth = stationAt(new Propagator(voyageSol, epoch), target, course.arrival, [0, 0, 0], 2).state;
    expect(norm(subtract(end.position, berth.position))).toBeLessThan(0.001);
    expect(norm(subtract(end.velocity, berth.velocity))).toBeLessThan(1e-8);
    expect(course.fuelUsed).toBeLessThan(mass.tankKg);
  },
  30_000,
);

it('says what stands between L1 and L2', () => {
  const ask = order('earth-moon-l2', 'earth-moon-l1', 1);
  expect(() => planCourse(flightSystem(ask), ask)).toThrow('The Moon lies right between the two');
}, 30_000);

it('keeps a ship at her berth on the ring, and brings her back there after a reload', () => {
  const ship = new FlightSimulation(voyageSol, 'earth', epoch);
  const { body } = lagrangePoint('earth-moon-l1')!;
  ship.clock.paused = true;
  const course = planCourse(voyageSol, { ...ship.order(body.id, 1), constantDrive: true, destinationSlot: 3 });
  expect(ship.execute(course)).toBe(true);
  // Kept half way there, and again at the buoy.
  ship.clock.elapsed = course.flip;
  ship.sync();
  const resumed = restoreShip(
    parseShipSave(saveShip(ship, course, 1000)),
    1000,
    undefined,
    undefined,
    undefined,
    voyageSol,
  );
  expect(norm(subtract(resumed.state.position, ship.state.position))).toBeLessThan(0.001);
  ship.clock.elapsed = course.arrival + 3600;
  ship.sync();
  const from = (sim: FlightSimulation) => {
    sim.gravity.seek(sim.state.elapsed);
    return norm(subtract(sim.state.position, sim.gravity.position(3 * sim.gravity.layout.indexOf(body.id))));
  };
  expect(from(ship)).toBeCloseTo(stationRadius(body), 1);
  const back = restoreShip(
    parseShipSave(saveShip(ship, course, 1000)),
    1000,
    undefined,
    undefined,
    undefined,
    voyageSol,
  );
  expect(back.reference.id).toBe(body.id);
  expect(from(back)).toBeCloseTo(stationRadius(body), 1);
});
