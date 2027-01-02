import { expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { livingSol } from '../world/system';
import { AU_KM } from '../astro/constants';
import { jdFromIso } from '../astro/time';
import { G, LOW_DRIVES } from '../flight/controls';
import { unchartedGame } from './profile';
import { byLegs } from './sim';
import { fuelAt } from '../flight/fuel';
import { norm, planCourse, stationAt, transferTimes, type Course } from '../flight/navigation';
import { elapsedAt, secondsAt } from '../flight/playback';
import { Propagator, subtract } from '../flight/propagator';
import { parseShipSave, restoreShip, saveShip } from '../flight/ship-save';
import { driveAt, FlightSimulation } from '../flight/simulation';
import { PATROLLED_AU, drawMeeting, thermalDistance } from './raiders';
import { exposedSeconds, thermalProfile } from './thermal';
import { newGame } from './game';
import { DAY } from './types';

const epoch = jdFromIso('2027-01-01T04:45:30Z');
const berth = (world: string, time: number) =>
  stationAt(new Propagator(sol, epoch), world, time, [0, 0, 0], 0).state;
const order = {
  origin: 'moon', target: 'mars', stationSlot: 0, destinationSlot: 0, epoch,
  state: berth('moon', 0), mass: { dryKg: 8000, cargoKg: 1450, tankKg: 12000, trim: 1.07 },
  drive: 1, constantDrive: true, longCoast: false, fuel: 12000,
};

it('uses less fuel and less coast with longer, detectable burns and matches the actual moving berth', () => {
  const standard = planCourse(sol, order);
  const low = planCourse(sol, { ...order, drive: .05 });
  const a = transferTimes(standard), b = transferTimes(low);
  expect(low.fuelUsed).toBeLessThan(standard.fuelUsed);
  expect(b.burn).toBeGreaterThan(a.burn);
  expect(b.brake).toBeGreaterThan(a.brake);
  expect(b.coast).toBeLessThan(a.coast);
  expect(norm(low.outbound) / G).toBeCloseTo(.05);
  expect(norm(low.inbound) / G).toBeCloseTo(.05);
  expect(fuelAt(low, low.cutoff)).toBe(fuelAt(low, low.brake));
  expect(fuelAt(low, low.arrival)).toBeCloseTo(low.startFuel - low.fuelUsed);
  const end = low.samples.at(-1)!, station = berth('mars', low.arrival);
  expect(norm(subtract(end.velocity, station.velocity))).toBeLessThan(1e-8);
  expect(norm(subtract(end.position, station.position))).toBeLessThan(.001);
  const hot = thermalProfile(low, { rating: 1.5 });
  expect(hot.visibleSeconds).toBeGreaterThan(thermalProfile(standard, { rating: 1.5 }).visibleSeconds);
  expect(hot.coast).toBeLessThan(.001);
  expect(exposedSeconds(low, hot.visible, PATROLLED_AU)).toBe(0);
  const screenBurn = (c: Course) => secondsAt(c, c.cutoff) - secondsAt(c, c.departure);
  expect(screenBurn(low)).toBeGreaterThan(screenBurn(standard));
  for (const t of [low.departure, low.cutoff, low.flip, low.brake, low.arrival])
    expect(elapsedAt(low, secondsAt(low, t))).toBeCloseTo(t, 5);
  expect(() => planCourse(sol, { ...order, drive: .04 })).toThrow(/setting/);
  expect(() => planCourse(sol, { ...order, drive: .05, constantDrive: false })).toThrow(/setting/);
});

it('offers economy settings before plotting and carries their savings into the trading simulation', () => {
  const game = newGame(1);
  const fly = (drive: number) => {
    const estimate = byLegs(game, 'moon', 'mars', 12000, drive);
    if (typeof estimate === 'string') throw new Error(estimate);
    return estimate;
  };
  const normal = fly(1);
  for (const drive of LOW_DRIVES) {
    expect(unchartedGame.drives(game)).toContain(drive);
    expect(unchartedGame.drives(game, true)).not.toContain(drive);
    const low = fly(drive);
    expect(low.days).toBeGreaterThan(normal.days);
    expect(low.fuelKg).toBeLessThan(normal.fuelKg);
  }
});

it('finds a nearby lunar capture when the nominal arrival misses every safe release', () => {
  const jd = jdFromIso('2027-01-01T05:10:08Z');
  const ship = new FlightSimulation(livingSol, 'earth', jd);
  const c = planCourse(sol, { ...ship.order('moon', .05), fuel: 12000, constantDrive: true, destinationSlot: 0 });
  const station = stationAt(new Propagator(sol, jd), 'moon', c.arrival, [0, 0, 0], 0).state;
  const end = c.samples.at(-1)!;
  expect(c.slot).toBe(0);
  expect(c.brake).toBeGreaterThan(c.cutoff);
  expect(norm(c.inbound)).toBeLessThanOrEqual(.05 * G + 1e-10);
  expect(norm(subtract(end.velocity, station.velocity))).toBeLessThan(1e-8);
  expect(norm(subtract(end.position, station.position))).toBeLessThan(.001);
}, 60000);

it('keeps low-thrust injection, unpowered pass and boost intact through save and restore', () => {
  const ship = new FlightSimulation(sol, 'earth', jdFromIso('2026-12-31T05:10:08Z'));
  const c = planCourse(sol, { ...ship.order('mars', .05), constantDrive: true,
    destinationSlot: 0, plan: { assist: true, nodes: [] } });
  const pass = c.flyby!, boost = c.burns![0];
  expect(c.cutoff).toBeLessThan(pass.closest);
  expect(driveAt(c, pass.closest)).toBe(0);
  expect(boost.start).toBeGreaterThan(pass.closest);
  expect(driveAt(c, boost.start + 1)).toBeCloseTo(.05);
  expect(ship.execute(c)).toBe(true);
  ship.clock.elapsed = boost.start + 100;
  ship.sync();
  const resumed = restoreShip(parseShipSave(saveShip(ship, c, 1000)), 1000);
  expect(resumed.course!.flyby).toEqual(pass);
  expect(resumed.course!.drive).toBe(.05);
  expect(resumed.fuel).toBeCloseTo(ship.fuel, 7);
  expect(resumed.state).toEqual(ship.state);
}, 60000);

it('adds infrared risk only for the hot time beyond patrols and respects the crossing boundary', () => {
  const hot = {
    departure: 0, cutoff: DAY, brake: 2 * DAY, arrival: 3 * DAY, outbound: [.05 * G, 0, 0], inbound: [-.05 * G, 0, 0],
    samples: [1.8, 2, 2, 2].map((r, i) => ({ elapsed: i * DAY, position: [r * AU_KM, 0, 0] })),
  } as Course;
  expect(thermalDistance(hot, { rating: 1 }, DAY)).toBeCloseTo(.02);
  expect(thermalDistance(hot, { rating: 1 }, 2 * DAY)).toBeLessThan(.002);
  const base = { ...newGame(1), at: DAY, inPort: false, raids: { day: 0, met: 0, au: 2 } };
  let seen = false;
  for (let seed = 0; seed < 1000; seed++) {
    const game = { ...base, seed };
    if (drawMeeting(game, 2, false, hot).meeting) {
      expect(drawMeeting(game, 2).meeting).toBeUndefined();
      expect(drawMeeting(game, 1.55, false, hot).meeting).toBeUndefined();
      seen = true;
      break;
    }
  }
  expect(seen).toBe(true);
});
