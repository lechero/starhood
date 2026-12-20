import { describe, expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { norm, planCourse } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { reserve } from '../lib/flight/route';
import { PULSE_RANGE } from '../lib/flight/sensors';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { mapHit, rendezvousPath, rendezvousRange } from './ship-rendezvous';
import { zoomCamera } from './ship-solar';
import { tacticalContacts, tacticalProjection } from './ship-tactical';

describe.each(['moon', 'mars'])('Vega rendezvous with %s', (target) => {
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

  it.each([true, false])('fits both tracks on the same dial without switching to Solar (linear=%s)', (linear) => {
    const range = rendezvousRange(c, linear);
    const dial = tacticalProjection(170, range, -1.3, Number(linear));
    expect(zoomCamera('tactical', range, Math.max(PULSE_RANGE, range))).toBe('tactical');
    expect(zoomCamera('tactical', Math.max(PULSE_RANGE, range) * 2, Math.max(PULSE_RANGE, range))).toBe('solar');
    expect(
      c.samples.every(
        (_, i) => dial.project(path.route(i)).r <= dial.radius && dial.project(path.target(i)).r <= dial.radius,
      ),
    ).toBe(true);
    expect(dial.project(path.berth).r).toBeGreaterThan(dial.inner);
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
    expect(find({ ...solved, planning: false }).id).toBeUndefined();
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
