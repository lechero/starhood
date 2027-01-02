import { expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { jdFromIso } from '../astro/time';
import { G } from '../flight/controls';
import { fuelAt } from '../flight/fuel';
import { norm, planCourse, stationAt, transferTimes, type Order } from '../flight/navigation';
import { Propagator, subtract } from '../flight/propagator';
import { parseShipSave, restoreShip, saveShip } from '../flight/ship-save';
import { FlightSimulation } from '../flight/simulation';
import { PORT_ACCEL, PORT_SECONDS } from '../flight/terminal';
import { thermalProfile, thermalStep } from './thermal';

const epoch = jdFromIso('2027-01-01T04:45:30Z');
const order: Order = {
  origin: 'moon', target: 'mars', stationSlot: 0, destinationSlot: 0,
  epoch, state: stationAt(new Propagator(sol, epoch), 'moon', 0, [0, 0, 0], 0).state,
  mass: { dryKg: 8000, cargoKg: 1450, tankKg: 12000, trim: 1.07 },
  drive: 1, constantDrive: true, longCoast: false, fuel: 12000,
};

it('trades propellant and infrared visibility for a faster loaded Phobos flight', () => {
  const normal = planCourse(sol, order);
  const fast = planCourse(sol, { ...order, drive: 3 });
  expect(fast.arrival).toBeLessThan(normal.arrival);
  expect(fast.fuelUsed).toBeGreaterThan(normal.fuelUsed);
  expect(fast.fuelUsed).toBeLessThan(order.fuel);
  expect(norm(fast.inbound) / G).toBeCloseTo(3);
  const signature = thermalProfile(fast, { rating: 1.5 });
  expect(signature.boost).toBe(true);
  expect(signature.peak).toBeGreaterThan(thermalProfile(fast, { rating: 3 }).peak);
  expect(signature.peak).toBeGreaterThan(thermalProfile(normal, { rating: 1.5 }).peak);
  expect(thermalProfile(fast, { rating: 1.5 }, fast.brake).heat).toBeLessThan(signature.cutoff);
  expect(thermalStep(0, PORT_SECONDS, 'cold', PORT_ACCEL / G, { rating: 1.5 })).toBeLessThan(0.001);
});

it('honours all three intervals and closes on the moving berth with matched velocity', () => {
  const timing = { burn: 6400, coast: 2180000, brake: 7600 };
  const flight = planCourse(sol, { ...order, timing, drive: 1.5 });
  const end = flight.samples.at(-1)!;
  const berth = stationAt(new Propagator(sol, epoch), 'mars', flight.arrival, [0, 0, 0], 0).state;
  expect(transferTimes(flight)).toEqual(timing);
  expect(norm(subtract(end.velocity, berth.velocity))).toBeLessThan(1e-8);
  expect(norm(subtract(end.position, berth.position))).toBeLessThan(0.001);
  expect(norm(flight.outbound)).toBeLessThan(1.5 * G);
  expect(norm(flight.inbound)).toBeLessThan(1.5 * G);
  expect(fuelAt(flight, flight.cutoff)).toBe(fuelAt(flight, flight.brake));
  expect(fuelAt(flight, flight.arrival)).toBeCloseTo(order.fuel - flight.fuelUsed);
});

it('refuses impossible, unsafe and unaffordable timings', () => {
  const timing = { burn: 6400, coast: 2180000, brake: 7600 };
  const fly = (changes: Partial<typeof timing>, fuel = order.fuel) =>
    planCourse(sol, { ...order, fuel, timing: { ...timing, ...changes } });
  expect(() => fly({ coast: 59 })).toThrow(/one minute/);
  expect(() => fly({ burn: PORT_SECONDS })).toThrow(/thrusters/);
  expect(() => fly({ brake: 450 })).toThrow(/Needs .* G/);
  expect(() => fly({}, 100)).toThrow(/fuel/);
});

it('executes and restores a custom throttle profile without re-solving or changing the fuel charge', () => {
  const ship = new FlightSimulation(sol, 'earth', epoch);
  const initial = planCourse(sol, { ...ship.order('moon', 1), constantDrive: true });
  const timing = transferTimes(initial);
  const tuned = planCourse(sol, {
    ...ship.order('moon', 2), constantDrive: true, destinationSlot: initial.slot,
    timing: { ...timing, burn: timing.burn + 30, coast: timing.coast - 30 },
  });
  expect(ship.execute(tuned)).toBe(true);
  ship.clock.elapsed = tuned.brake + 10;
  ship.sync();
  const loaded = restoreShip(parseShipSave(saveShip(ship, tuned, 1000)), 1000);
  expect(transferTimes(loaded.course!)).toEqual(transferTimes(tuned));
  expect(loaded.fuel).toBeCloseTo(ship.fuel, 6);
  expect(loaded.state).toEqual(ship.state);
});
