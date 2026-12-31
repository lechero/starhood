import { describe, expect, it } from 'vitest';
import { previewSky } from '../../engine/route-preview';
import { courseFrame, courseTracks, transitBearing, transitTilt } from '../../engine/ship-course';
import { availableDeltaV, propellant } from '../flight/fuel';
import { stationAt } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { livingSol } from '../world/system';
import { wagesPerDay } from './crew';
import { massOf, tick } from './game';
import { bestWindows, departure, jobTrip, localWork, SAFETY, shoreTime, type Departure, type Trip } from './job-route';
import { accept, board, firstOffers, lateShare, load, loadHours, payOf } from './jobs';
import { launchShuttle, shuttleOffers } from './shuttle';
import { DEC_2026, facts, lying, ok } from './test-kit';
import { DAY, HOUR, type Offer } from './types';

const moon = firstOffers.find(o => o.id === 'first-machinery')!;
const mars = firstOffers.find(o => o.id === 'first-propellant')!;
const port = () => lying('shackleton', 7, DEC_2026);
const solved = (row: Departure) => {
  if ('error' in row) throw new Error(row.error);
  return row.quote;
};

function checkChart(trip: Trip, row: Departure) {
  const { course } = solved(row);
  const sky = previewSky(course, trip.epoch, trip.game.name);
  expect(sky.destination?.port).toMatchObject({ id: course.target, slot: 0 });
  const path = courseTracks(course);
  for (const [w, h] of [[830, 610], [390, 310], [320, 180], [475, 255], [295, 188]]) {
    const eye = { azimuth: transitBearing(path, w, h), polar: transitTilt, distance: 1 };
    const f = courseFrame(sky, path, w, h, eye, 'Route', true);
    expect(sky.rotatingChart).toBe(false);
    expect(f.projected).toBe(true);
    expect(f.station).toMatchObject(f.place(path.route.at(-1)!));
    const worlds = f.planets.filter(p => p.primary);
    expect(worlds).toHaveLength(2);
    expect([...worlds, f.ship, f.station].every(m => f.visible(m, -m.r))).toBe(true);
    expect(path.bounds.every(p => f.visible(f.place(p)))).toBe(true);
  }
}

describe('Job Details · route preview', () => {
  it('frames one direct Highport–Shackleton crossing without signing, loading or changing the game', () => {
    const g = { ...lying('highport', 7, DEC_2026), fuel: 400 };
    const before = structuredClone(g);
    const trip = jobTrip(g, moon, null);
    expect(trip.checks).toEqual([{ at: loadHours(g, moon) * HOUR, drive: 1 }]);
    expect(trip.rotation).toBeUndefined();
    const row = departure(trip, trip.checks[0]);
    const q = solved(row);
    expect(q.course).toMatchObject({ origin: 'earth', target: 'moon', slot: 0 });
    expect(q.course.departure).toBeGreaterThanOrEqual(trip.ready);
    expect(q.flight / DAY).toBeCloseTo(1, 0);
    expect(q.late).toBe(0);
    checkChart(trip, row);
    expect(g).toEqual(before);
    const signed = ok(accept(g, moon));
    const aboard = ok(load(signed, moon.id));
    expect(trip.mass).toEqual(massOf(aboard));
    for (const state of [signed, aboard]) {
      const current = jobTrip(state, state.jobs[0], null);
      expect(current.free).toEqual(trip.free);
      expect(current.mass).toEqual(trip.mass);
      expect(current.ready).toEqual(trip.ready);
    }
  });

  it('solves the actual Moon berth, Phobos station, fuel budget and dated costs including wages while waiting', () => {
    const g = { ...port(), fuel: 400 };
    const trip = jobTrip(g, mars, 3);
    const now = departure(trip, trip.checks[0]);
    const later = departure(trip, trip.checks.find(c => c.at === trip.ready + 7 * DAY)!);
    const a = solved(now), b = solved(later);
    expect(a.course).toMatchObject({ origin: 'moon', target: 'mars', slot: 0, mass: trip.mass });
    const fix = stationAt(new Propagator(livingSol, trip.epoch), 'moon', trip.ready, [0, 0, 0], 3);
    expect(a.course.samples[0].position).toEqual(fix.state.position);
    expect(a.topUp).toBeGreaterThan(0);
    expect(availableDeltaV(g.fuel + a.topUp, trip.mass)).toBeGreaterThanOrEqual(a.course.deltaV);
    expect(a.course.fuelUsed).toEqual(propellant(a.course.startFuel, a.course.deltaV, trip.mass));
    expect(b.flight).toBeLessThan(a.flight);
    expect(b.course.arrival).toBeGreaterThan(a.course.arrival);
    expect(b.waiting).toBe(Math.round(b.wait / DAY * wagesPerDay(g)));
    expect(b.net).toBe(payOf(g, mars) - b.fuel - b.wages - b.provisions - b.waiting);
    checkChart(trip, later);
  });

  it('ranks only feasible windows, distinguishes speed from cost and applies signed late pay after a time skip', () => {
    const g = ok(accept(port(), { ...mars, days: 24 }));
    const trip = jobTrip(g, g.jobs[0]);
    const [slow, fast] = trip.checks.slice(0, 2).map(c => departure(trip, c));
    expect(solved(slow).late).toBeGreaterThan(0);
    expect(solved(fast).late).toBe(0);
    expect(bestWindows([slow, fast])).toEqual({ earliest: solved(fast), cheapest: solved(fast) });
    const skipped = tick(g, facts(3 * DAY, 'moon'));
    const after = jobTrip(skipped, skipped.jobs[0]);
    expect(after.deadline).toBe(trip.deadline);
    expect(after.ready).toBe(trip.ready + 3 * DAY);
    const late = departure(after, after.checks[1]);
    const q = solved(late);
    expect(q.late).toBeGreaterThan(0);
    expect(q.pay).toBe(Math.round(payOf(skipped, mars) * lateShare(g.jobs[0], q.course.arrival).share));
    const held = departure(jobTrip({ ...g, purse: 0 }, g.jobs[0]), trip.checks[1]);
    expect(solved(held).blocked).toMatch(/short/);
    expect(bestWindows([slow, late, held, { at: 0, drive: 1, error: 'No course' }])).toEqual({ earliest: undefined, cheapest: undefined });

    const light = jobTrip({ ...port(), crew: [], fuel: 0 }, mars);
    const pair = light.checks.slice(0, 2).map(c => departure(light, c));
    expect(bestWindows(pair)).toEqual({ earliest: solved(pair[1]), cheapest: solved(pair[0]) });
  });

  it('holds back loading, the return crossing and a safety margin, respecting all three reservations', () => {
    const game = lying('highport', 7, DEC_2026);
    const offer: Offer = { ...mars, id: 'later', first: false, from: 'highport', pods: 8 };
    const trip = jobTrip(game, offer, null);
    expect(trip.rotation).toBe(3 * DAY);
    expect(trip.free).toEqual({ pods: 12, cabins: 4, slots: 2 });
    const jobs = localWork(trip);
    const cargo = jobs.find(w => w.title === moon.title)!;
    expect(cargo.back).toBeGreaterThan(0);
    const later = departure(trip, trip.checks.find(c => c.at === trip.ready + 3 * DAY)!);
    expect(shoreTime(trip, later, jobs).work).toContain(cargo);
    const tooShort = shoreTime(trip, { ...later, at: trip.ready + SAFETY + cargo.out + cargo.back - 1 }, jobs);
    expect(tooShort.work).not.toContain(cargo);
    const full = jobTrip(game, { ...offer, pods: 20, heads: 4, party: 'survey' });
    expect(localWork(full).every(w => w.shuttle)).toBe(true);
    const signed = ok(accept(game, offer));
    expect(jobTrip(signed, signed.jobs[0]).rotation).toBeUndefined();
    const one = ok(accept(signed, { ...offer, id: 'one', pods: 0 }));
    const two = ok(accept(one, { ...offer, id: 'two', pods: 0 }));
    expect(jobTrip(two, two.jobs[0]).free.slots).toBe(0);
    expect(localWork(jobTrip(two, two.jobs[0])).filter(w => !w.shuttle)).toHaveLength(0);
  });

  it('checks remaining Wren offers and the clock again after a local run', () => {
    const g = port();
    const run = shuttleOffers(g)[0];
    const start = jobTrip(g, mars);
    expect(localWork(start).some(w => w.shuttle && w.title === run.load && w.route === run.route)).toBe(true);
    const out = ok(launchShuttle(g, run.id, g.at));
    expect(jobTrip(out, mars).ready).toBe(start.ready + run.seconds);
    const returned = tick(out, facts(run.seconds + 1, 'moon'));
    const choice = { id: mars.id, at: start.ready + DAY, drive: 1.5 };
    const next = jobTrip(returned, board(returned, 'shackleton').find(o => o.id === mars.id)!, 0, 1, choice);
    expect(next.preferred).toEqual(choice);
    expect(next.checks).toContainEqual({ at: choice.at, drive: choice.drive });
    expect(choice.at - next.ready - SAFETY).toBe(DAY - run.seconds - 1 - SAFETY);
    const missed = jobTrip({ ...returned, at: choice.at }, mars, 0, 1, choice);
    expect(missed.missed).toBe(true);
    expect(missed.preferred).toBeUndefined();
    expect(next.game.purse).toBeGreaterThan(g.purse);
    expect(next.ready).toBe(start.ready + run.seconds + 1);
    expect(localWork(next).some(w => w.shuttle && w.title === run.load && w.route === run.route)).toBe(false);
  });
});
