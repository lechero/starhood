import { beforeAll, describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { planCourse, stationAt, type Course } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { parseShipSave } from '../flight/ship-save';
import { terminals } from '../economy/traffic';
import {
  BERTHS,
  LENT_TANK_KG,
  berthAt,
  berthOn,
  lendShip,
  transferToTrip,
  tripToTransfer,
  type Transfer,
} from './bridge';
import { newCareer } from './career';
import { CYCLE_ANCHOR_JD } from './forces';
import { PORT_IDS, type PortId } from './ports';
import { livingSol } from './system';
import type { Trip } from './trading';

const EPOCH = CYCLE_ANCHOR_JD + 340;
const START = 3_600;
const gravity = new Propagator(livingSol, EPOCH);

/** Plan a berth-to-berth course the way Living Sol does, and keep it as a trip. */
function plan(from: PortId, to: PortId, drive: number): { course: Course; trip: Trip } {
  const a = berthAt(from);
  const b = berthAt(to);
  const course = planCourse(livingSol, {
    epoch: EPOCH,
    state: stationAt(gravity, a.body, START, [0, 0, 0], a.slot).state,
    origin: a.body,
    target: b.body,
    stationSlot: a.slot,
    destinationSlot: b.slot,
    drive,
    longCoast: false,
    fuel: LENT_TANK_KG,
  });
  const { longCoast, departure, cutoff, brake, arrival, outbound, inbound } = course;
  const trip = { from, to, at: START, drive, longCoast, departure, cutoff, brake, arrival, outbound, inbound };
  return { course, trip };
}

/** The trip as /ship's transfer, counted after `shipEpoch`. */
function toShip(trip: Trip, shipEpoch: number) {
  const transfer = tripToTransfer(trip, gravity, shipEpoch, LENT_TANK_KG);
  expect(transfer).not.toBeNull();
  return transfer!;
}

/** A trip within a millisecond, after a round trip through another epoch. */
function expectSameTrip(back: Trip | null, trip: Trip) {
  expect(back).not.toBeNull();
  const { at, departure, cutoff, brake, arrival, ...rest } = back!;
  const { at: at0, departure: d0, cutoff: c0, brake: b0, arrival: a0, ...want } = trip;
  expect(rest).toEqual(want);
  const times = [at - at0, departure - d0, cutoff - c0, brake - b0, arrival - a0];
  for (const drift of times) expect(Math.abs(drift)).toBeLessThan(1e-3);
}

describe('berths', () => {
  it('lists every port once, on its own body and slot', () => {
    expect(BERTHS.map((b) => b.port)).toEqual([...PORT_IDS]);
    expect(new Set(BERTHS.map((b) => b.body)).size).toBe(PORT_IDS.length);
    for (const b of BERTHS) {
      const terminal = terminals.find((t) => t.body === b.body)!;
      expect(b.slot).toBe(terminal.slot);
      expect(berthOn(b.body)).toBe(b);
    }
  });

  it('names the belt ports by their bodies, and nothing for a body without a port', () => {
    expect(berthOn('vesta')?.port).toBe('rheasilvia');
    expect(berthOn('pallas')?.port).toBe('pallas-freehold');
    expect(berthOn('jupiter')).toBeNull();
  });
});

describe('the lent ship on loan', () => {
  it('comes only with a commission', () => {
    const career = newCareer(Date.UTC(2026, 11, 20, 12), 'loan');
    expect(lendShip(career, EPOCH)).toBeNull();
  });

  it('waits at the navy home port, fuelled, with no course', () => {
    const career = newCareer(Date.UTC(2026, 11, 20, 12), 'loan');
    const mars = { ...career, commission: { navy: 'mars-commonwealth' as const, since: EPOCH, points: 0, paidTo: EPOCH } };
    expect(lendShip(mars, EPOCH + 1)).toEqual({
      navy: 'mars-commonwealth',
      since: EPOCH + 1,
      fuelKg: LENT_TANK_KG,
      dockedAt: 'phobos-yard',
      trip: null,
      epoch: EPOCH + 1,
      arrivalFuelKg: null,
    });
  });
});

describe('one trip, two shapes', () => {
  let moonToEarth: { course: Course; trip: Trip };
  let moonToVesta: { course: Course; trip: Trip };
  beforeAll(() => {
    moonToEarth = plan('shackleton', 'highport', 1);
    moonToVesta = plan('shackleton', 'rheasilvia', 3);
  });

  it('carries the same burns to /ship and back, across epochs', () => {
    const { trip } = moonToEarth;
    const shipEpoch = EPOCH - 0.25;
    const transfer = toShip(trip, shipEpoch);
    expect(transfer.origin).toBe('moon');
    expect(transfer.target).toBe('earth');
    expect(transfer.slot).toBe(berthAt('highport').slot);
    expect(transfer.departure - trip.departure).toBeCloseTo(0.25 * DAY, 3);
    expectSameTrip(transferToTrip(transfer, shipEpoch, EPOCH), trip);
  });

  it('starts from the berth itself, where the planner started', () => {
    const { course, trip } = moonToEarth;
    const transfer = toShip(trip, EPOCH);
    const last = transfer.wait.at(-1)!;
    expect(last.elapsed).toBe(course.departure);
    const departing = course.samples.find((p) => p.elapsed === course.departure)!;
    for (let i = 0; i < 3; i++) {
      expect(last.position[i]).toBeCloseTo(departing.position[i], 0);
      expect(last.velocity[i]).toBeCloseTo(departing.velocity[i], 6);
    }
  });

  it('is a course /ship can load from its own save', () => {
    const { trip } = moonToEarth;
    const shipEpoch = EPOCH - 0.25;
    const course = toShip(trip, shipEpoch);
    const save = {
      version: 1,
      epoch: shipEpoch,
      atMs: 0,
      elapsed: course.wait[0].elapsed,
      paused: false,
      rate: 1,
      refueled: false,
      course,
      draft: null,
    };
    expect(parseShipSave(JSON.stringify(save)).course).toEqual(course);
  });

  it('reaches a belt port, and comes back the same trip', () => {
    const { trip } = moonToVesta;
    const transfer = toShip(trip, EPOCH);
    expect(transfer.target).toBe('vesta');
    expect(transfer.slot).toBe(berthAt('rheasilvia').slot);
    expectSameTrip(transferToTrip(transfer, EPOCH, EPOCH), trip);
  });

  it('is no trip when /ship flies somewhere that is not a berth', () => {
    const transfer = toShip(moonToEarth.trip, EPOCH);
    const elsewhere = (change: Partial<Transfer>) => transferToTrip({ ...transfer, ...change }, EPOCH, EPOCH);
    expect(elsewhere({ target: 'jupiter' })).toBeNull();
    expect(elsewhere({ slot: (transfer.slot + 1) % 8 })).toBeNull();
    expect(elsewhere({ origin: 'earth' })).toBeNull();
  });

  it('is no transfer at a drive /ship has no setting for', () => {
    const trip = { ...moonToEarth.trip, drive: 1.2 };
    expect(tripToTransfer(trip, gravity, EPOCH, LENT_TANK_KG)).toBeNull();
  });
});
