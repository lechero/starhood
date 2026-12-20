import { describe, expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { norm, planCourse } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { reserve } from '../lib/flight/route';
import { PULSE_RANGE } from '../lib/flight/sensors';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { mapHit, rendezvousPath } from './ship-rendezvous';
import { zoomRange, orbitZoom, orbitReach } from './ship-zoom';
import { orbitScale, localFrame } from './ship-local';
import { routeExtent } from './ship-tracks';
import { OrbitalPorts } from './ship-ports';
import { tacticalContacts, tacticalProjection } from './ship-tactical';

describe.each(['moon', 'mars'])('Aurora rendezvous with %s', (target) => {
  const origin = new FlightSimulation(sol, 'earth', J2000);
  const c = planCourse(sol, origin.order(target, 1));
  const start = new Navigation(origin, () => {}, false, target).snapshot();
  const path = rendezvousPath(start, c);

  it('starts on the live geometry and predicts the correct berth and fuel after braking', () => {
    const current = start.bodies.find((site) => site.body.id === target)!;
    expect(norm(path.route(0))).toBeCloseTo(0);
    expect(norm(subtract(path.target(0), subtract(current.position, start.state.position)))).toBeCloseTo(0);
    expect(norm(subtract(path.future, path.target(0)))).toBeGreaterThan(1000);
    const ship = new FlightSimulation(sol, 'earth', J2000);
    expect(ship.execute(c)).toBe(true);
    ship.clock.elapsed = c.arrival;
    ship.sync();
    expect(ship.phase).toBe('arrived');
    expect(ship.fuel).toBeCloseTo(reserve(c));
    expect(norm(subtract(subtract(path.berth, path.future), ship.relativePosition()))).toBeCloseTo(0, 3);
    const arrival = new Navigation(ship, () => {}, false).snapshot();
    expect(norm(rendezvousPath(arrival, c).berth)).toBeCloseTo(0, 3);
  });

  it.each(['earth', target])('fits the entire route relative to %s on one Navigation chart', (id) => {
    const status = new OrbitalPorts(J2000).snapshot(start);
    const extent = routeExtent(c, id);
    const scale = orbitScale(status, id, extent);
    const fit = orbitZoom(scale, extent);
    expect(fit).toBeLessThan(zoomRange('navigation').max);
    expect(orbitReach(scale, fit)).toBeCloseTo(extent, 4);
    const chart = localFrame(status, 393, 540, fit, 1.3, id, 0.82, scale);
    const host = id === 'earth' ? c.earthPath : c.targetPath;
    for (const [i, sample] of c.samples.entries()) {
      for (const point of [sample.position, c.targetPath[i]]) {
        const p = chart.project(subtract(point, host[i]));
        expect(Math.hypot(p.x, p.y)).toBeLessThan(chart.radius);
      }
    }
  });

  it('only enables solved destinations and rotates off-scale bearings with the dial', () => {
    const dial = tacticalProjection(165, PULSE_RANGE, 0.9, 0);
    const find = (s: typeof start) => tacticalContacts(dial, s).find((contact) => contact.body.id === target)!;
    const planning = { ...start, planning: true };
    expect(find(planning).id).toBeUndefined();
    expect(find({ ...planning, options: { [target]: { error: 'Out of fuel' } } }).id).toBeUndefined();
    const solved = { ...planning, options: { [target]: { course: c } } };
    const contact = find(solved);
    expect(contact.id).toBe(target);
    expect(find({ ...solved, preview: 'coasting' }).id).toBeUndefined();
    expect(find({ ...solved, planning: false, phase: 'coasting' }).id).toBeUndefined();
    expect(find(start).id).toBe(target);
    expect(find({ ...solved, reference: target }).id).toBeUndefined();
    expect(contact.visible).toBe(target === 'moon');
    if (target === 'mars') {
      const point = dial.project(path.target(0));
      expect(Math.hypot(contact.edge!.x, contact.edge!.y)).toBeCloseTo(dial.radius);
      expect(Math.atan2(contact.edge!.y, contact.edge!.x)).toBeCloseTo(Math.atan2(point.y, point.x));
    }
  });
});

it('resolves small planetary markers and label taps even when their touch padding overlaps', () => {
  const hits = [
    { id: 'mars', x: 103, y: 42, w: 12, h: 12 },
    { id: 'moon', x: 90, y: 54, w: 46, h: 16 },
  ];
  expect(mapHit(hits, 103, 42)?.id).toBe('mars');
  expect(mapHit(hits, 103, 54)?.id).toBe('moon');
  expect(mapHit(hits, 116, 31)?.id).toBe('mars');
  expect(mapHit(hits, 0, 0)).toBeUndefined();
});

it('retains the Moon, home world and station neighbours on a tight scope, even without a flight plan', () => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const s = new OrbitalPorts(J2000).snapshot(new Navigation(ship, () => {}, false).snapshot());
  for (const angle of [0, 0.73, -1.7])
    for (const tilt of [0, 0.82, 1.08, 2.4])
      for (const linear of [0, 1]) {
        const dial = tacticalProjection(200, 3500, angle, linear, tilt);
        const contacts = tacticalContacts(dial, s);
        const moon = contacts.find((c) => c.body.id === 'moon')!;
        const home = contacts.find((c) => c.body.id === 'earth')!;
        expect(moon.id).toBe('moon');
        expect(home.id).toBeUndefined();
        expect(contacts.filter((c) => c.kind === 'station')).toHaveLength(2);
        for (const c of [moon, home, ...contacts.filter((c) => c.kind === 'station')]) {
          expect(c.p.km).toBeGreaterThan(dial.reach);
          expect(c.edge).toEqual(dial.point(c.p.bearing, dial.radius));
          expect(Math.hypot(c.mark.x, c.mark.y / dial.flatten)).toBeCloseTo(dial.radius);
        }
        const blocked = tacticalContacts(dial, { ...s, planning: true, options: { moon: { error: 'No fuel' } } }).find(
          (c) => c.body.id === 'moon',
        )!;
        expect(blocked.edge).toEqual(moon.edge);
        expect(blocked.id).toBeUndefined();
      }
});

it('separates inner contacts from the hull and keeps the off-scale destination during a preview', () => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const s = new Navigation(ship, () => {}, false, 'mars').snapshot();
  const c = planCourse(sol, ship.order('mars', 1));
  const dial = tacticalProjection(165, 3000000, 0.6, 1);
  const contacts = tacticalContacts(dial, { ...s, course: c, preview: 'coasting', planning: true });
  const earth = contacts.find((c) => c.body.id === 'earth')!;
  expect(earth.inner).toBe(true);
  expect(Math.hypot(earth.mark.x, earth.mark.y)).toBeGreaterThan(dial.inner);
  expect(earth.p.km).toBeCloseTo(ship.launchRadius);
  const mars = contacts.find((c) => c.body.id === 'mars')!;
  expect(mars.edge).toBeDefined();
  expect(mars.locked).toBe(true);
  expect(contacts.every((c) => !c.id)).toBe(true);
});

it('prioritizes nearby rim contacts and allows a full set of distant bearings', () => {
  const s = new Navigation(new FlightSimulation(sol, 'earth', J2000), () => {}, false).snapshot();
  const dial = tacticalProjection(164, 80000, 0, 1);
  const close = tacticalContacts(dial, s).filter((c) => c.edge);
  expect(close.some((c) => c.body.id === 'moon')).toBe(true);
  expect(close.some((c) => c.body.id === 'neptune')).toBe(false);
  const full = tacticalContacts(dial, s, true).filter((c) => c.edge);
  expect(full.some((c) => c.body.id === 'neptune')).toBe(true);
  expect(full.length).toBeGreaterThan(close.length);
});
