import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { planCourse } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { atWorld } from './ship-local';
import { OrbitalPorts } from './ship-ports';
import { bearing, bearingDial, navigationContacts, openContacts, proximityContacts } from './ship-navigation';
import { shipOrbit } from './ship-transit';

it('projects Tactical bearings through the free camera, including below the ecliptic', () => {
  expect([Math.PI / 2, 0, -Math.PI / 2, Math.PI].map(bearing)).toEqual(['000°', '090°', '180°', '270°']);
  for (const polar of [0, 0.83, Math.PI / 2, 2.4]) {
    for (const azimuth of [0, 0.41, -2, 7]) {
      const dial = bearingDial(950, 620, azimuth, polar);
      const q = shipOrbit(azimuth, polar, new Quaternion()).invert();
      for (const yaw of [-1, 0, 1, 2, 3]) {
        const v = new Vector3(Math.cos(yaw), Math.sin(yaw), 0).applyQuaternion(q);
        const point = dial.point(yaw, 1);
        expect(point.x).toBeCloseTo(v.x, 8);
        expect(point.y).toBeCloseTo(-v.y, 8);
      }
    }
  }
});

it('keeps unsolved transfers off the dial hit list', () => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const s = new OrbitalPorts(J2000).snapshot(new Navigation(ship, () => {}, false).snapshot());
  const contacts = navigationContacts(s);
  expect(contacts.filter((c) => c.selectable)).toHaveLength(8);
  expect(contacts[0].id).toBe('earth');
  expect(contacts[0].range).toBeCloseTo(ship.launchRadius);
  expect(
    navigationContacts({ ...s, planning: true, options: { moon: { error: 'No fuel' } } }).some((c) => c.selectable),
  ).toBe(false);
});

it('reserves the close dial for the actual neighbours and the selected course', () => {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const s = new OrbitalPorts(J2000).snapshot(new Navigation(sim, () => {}, false).snapshot());
  const close = proximityContacts(s);
  const ports = close.filter((c) => c.id.startsWith('station-'));
  expect(ports).toHaveLength(2);
  expect(ports[0].range).toBeLessThan(ports[1].range);
  expect(ports.every((p) => p.name.startsWith('Meridian') && !p.selectable)).toBe(true);
  expect(close.some((c) => c.id === 'earth')).toBe(true);
  expect(close.some((c) => c.id === 'mars')).toBe(false);
  expect(proximityContacts({ ...s, orbit: null, local: null }).some((p) => p.id.startsWith('station-'))).toBe(false);
});

// Aurora on her way from Earth, `part` of the way through the flight.
function underWay(world: string, part: number) {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const course = planCourse(sim.gravity.layout.system, sim.order(world, 1));
  sim.execute(course);
  sim.clock.elapsed = course.departure + part * (course.arrival - course.departure);
  sim.clock.paused = true;
  sim.sync();
  return new OrbitalPorts(J2000).snapshot(new Navigation(sim, () => {}, false).snapshot());
}

it('has her at a world only inside the station fit, whatever world she is reckoned from', () => {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const docked = new OrbitalPorts(J2000).snapshot(new Navigation(sim, () => {}, false).snapshot());
  expect(['earth', 'moon'].map((id) => atWorld(docked, id))).toEqual([true, false]);
  const between = underWay('moon', 0.5);
  expect(between.reference).toBe('earth');
  expect(['earth', 'moon'].map((id) => atWorld(between, id))).toEqual([false, false]);
  expect(['earth', 'moon'].map((id) => atWorld(underWay('moon', 1), id))).toEqual([false, true]);
});

it('gives the dial in open space to both ends of the voyage, the Sun and the nearest planets', () => {
  for (const world of ['moon', 'mars'])
    for (const part of [0.1, 0.5, 0.9]) {
      const s = underWay(world, part);
      const all = navigationContacts(s);
      const marks = openContacts(s, 5);
      const ids = marks.map((c) => c.id);
      expect(ids[0]).toBe(world);
      expect(ids).toEqual(expect.arrayContaining(['earth', 'sun']));
      expect(new Set(ids).size).toBe(ids.length);
      // Each on her true bearing at her true distance, and no ship among them.
      for (const { id, yaw, range } of marks) expect(all).toContainEqual(expect.objectContaining({ id, yaw, range }));

      const planets = marks.filter((c) => c.minor);
      expect(planets.length).toBeGreaterThan(2);
      expect(planets.length).toBeLessThanOrEqual(5);
      expect(planets.map((c) => c.range)).toEqual(planets.map((c) => c.range).sort((a, b) => a - b));
      for (const planet of planets)
        for (const other of marks)
          if (other !== planet) expect(Math.cos(planet.yaw - other.yaw)).toBeLessThan(Math.cos((7.9 * Math.PI) / 180));
      // A small screen has fewer of them, and never loses the ends of the voyage.
      const few = openContacts(s, 2);
      expect(few.filter((c) => c.minor)).toEqual(planets.slice(0, 2));
      expect(few.map((c) => c.id)).toEqual(expect.arrayContaining([world, 'earth', 'sun']));
    }
});

it('marks Aurora in open space only while another ship is followed', () => {
  const s = underWay('moon', 0.5);
  expect(openContacts(s, 5).some((c) => c.id === 'flagship' || c.name === 'Aurora')).toBe(false);

  const [x, y, z] = s.state.position;
  const consort = { ...s, state: { ...s.state, position: [x + 3, y - 4, z] as typeof s.state.position }, course: null };
  const [aurora, ...worlds] = openContacts(consort, 5, s);
  expect(aurora).toMatchObject({ id: 'flagship', name: 'Aurora', selectable: true });
  expect(aurora.range).toBeCloseTo(5, 4);
  const [dx, dy] = subtract(s.state.position, consort.state.position);
  expect(aurora.yaw).toBeCloseTo(Math.atan2(dy, dx));
  // The voyage is Aurora's, so its ends stay on the dial of a ship in company.
  expect(worlds.map((c) => c.id)).toEqual(expect.arrayContaining(['moon', 'earth', 'sun']));
});
