import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { jdFromIso } from '../astro/time';
import { thermalProfile } from '../uncharted/thermal';
import { G } from './controls';
import { burnDeltaV, fuelAt } from './fuel';
import { norm, planCourse, sampleCourse, stationAt, type Course } from './navigation';
import { elapsedAt, playhead, playback } from './playback';
import { Propagator, subtract } from './propagator';
import { parseShipSave, restoreShip, saveShip } from './ship-save';
import { driveAt, FlightSimulation, phaseAt } from './simulation';
import { coursePose } from './steering';
import { thrustAt } from './terminal';

const epoch = jdFromIso('2026-12-31T04:08:00Z');
const launch = () => new FlightSimulation(sol, 'earth', epoch);
const order = (ship: FlightSimulation) => ({ ...ship.order('mars', 1), constantDrive: true, destinationSlot: 0 });
const nodes = [
  { at: 0.33, g: 0.5, angle: 80, seconds: 180 },
  { at: 0.5, g: 0.3, angle: 0, seconds: 60 },
  { at: 0.75, g: 1, angle: 180, seconds: 60 },
];

function checkArrival(c: Course) {
  const end = c.samples.at(-1)!;
  const berth = stationAt(new Propagator(sol, epoch), c.target, c.arrival, [0, 0, 0], 0).state;
  expect(norm(subtract(end.velocity, berth.velocity))).toBeLessThan(1e-8);
  expect(norm(subtract(end.position, berth.position))).toBeLessThan(0.001);
  expect(burnDeltaV(c, c.arrival)).toBeCloseTo(c.deltaV, 8);
  expect(fuelAt(c, c.arrival)).toBeCloseTo(c.startFuel - c.fuelUsed, 6);
}

it('leaves the selected side of the orbit and joins both halves across a powered midpoint', () => {
  const ship = launch();
  const o = order(ship);
  const c = planCourse(sol, { ...o, plan: { nodes } });
  expect(c.window).toBeGreaterThan(0);
  expect(c.departure).toBeCloseTo(o.parkingPeriod! * c.window! / 8, 6);
  const fixed = planCourse(sol, { ...o, plan: { nodes, window: c.window } });
  expect(fixed.deltaV).toBeCloseTo(c.deltaV, 6);
  expect(c.burns).toHaveLength(3);
  for (const [i, burn] of c.burns!.entries()) {
    const t = (burn.start + burn.end) / 2;
    expect(phaseAt(c, t)).toBe('accelerating');
    expect(phaseAt(c, burn.end)).toBe('coasting');
    expect(driveAt(c, t)).toBeCloseTo(nodes[i].g);
    expect(driveAt(c, burn.end)).toBe(0);
    expect(c.samples.some(p => Math.abs(p.elapsed - burn.start) < 1e-6)).toBe(true);
    expect(c.samples.some(p => Math.abs(p.elapsed - burn.end) < 1e-6)).toBe(true);
    const dv = subtract(sampleCourse(c, burn.end).velocity, sampleCourse(c, burn.start).velocity);
    expect(norm(subtract(dv, burn.thrust.map(x => x * nodes[i].seconds) as typeof dv))).toBeLessThan(0.005);
    expect(burnDeltaV(c, burn.end) - burnDeltaV(c, burn.start)).toBeCloseTo(nodes[i].g * G * nodes[i].seconds, 7);
    expect(thermalProfile(c, { rating: 1 }, burn.end).heat).toBeGreaterThan(thermalProfile(c, { rating: 1 }, burn.start).heat);
    expect(elapsedAt(c, playhead(c, t) * playback(c).total)).toBeCloseTo(t, 5);
    const bow = new Vector3(1, 0, 0).applyQuaternion(coursePose(c, t, new Quaternion()));
    expect(bow.dot(new Vector3(...burn.thrust).normalize())).toBeCloseTo(1, 6);
  }
  checkArrival(c);
});

it('flies through the moving Moon without a free impulse and restores a mid-burn save', () => {
  const ship = launch();
  const c = planCourse(sol, { ...order(ship), plan: { assist: true, nodes, brake: 9000 } });
  const pass = c.flyby!;
  expect(pass.body).toBe('moon');
  expect(pass.turn).toBeGreaterThan(0);
  expect(pass.altitude).toBeGreaterThan(100);
  const gravity = new Propagator(sol, epoch);
  const i = gravity.layout.indexOf('moon');
  const distance = (t: number) => {
    gravity.seek(t);
    return norm(subtract(sampleCourse(c, t).position, gravity.position(3 * i))) - gravity.layout.nodes[i].body.radiusKm;
  };
  expect(distance(pass.closest)).toBeCloseTo(pass.altitude, 5);
  for (const dt of [-1200, 1200]) {
    expect(distance(pass.closest + dt)).toBeGreaterThan(pass.altitude);
    expect(norm(thrustAt(c, pass.closest + dt))).toBe(0);
  }
  expect(c.burns).toHaveLength(4);
  expect(c.arrival - c.brake).toBeCloseTo(9000);
  expect(norm(c.inbound)).toBeLessThan(G);
  expect(ship.execute(c)).toBe(true);
  ship.clock.elapsed = c.burns![2].start + 10;
  ship.sync();
  const saved = parseShipSave(saveShip(ship, c, 1000));
  const resumed = restoreShip(saved, 1000);
  expect(resumed.state).toEqual(ship.state);
  expect(resumed.fuel).toBeCloseTo(ship.fuel, 7);
  expect(resumed.course!.flyby).toEqual(pass);
  checkArrival(resumed.course!);
});

it('can swing past Earth from a lunar berth on the way to Mars', () => {
  const gravity = new Propagator(sol, epoch);
  const c = planCourse(sol, {
    epoch, origin: 'moon', target: 'mars', stationSlot: 0, destinationSlot: 0,
    state: stationAt(gravity, 'moon', 0, [0, 0, 0], 0).state, constantDrive: true, longCoast: false,
    fuel: 12000, drive: 1, plan: { nodes: [], assist: true },
  });
  expect(c.flyby!.body).toBe('earth');
  expect(c.flyby!.turn).toBeGreaterThan(1);
  checkArrival(c);
});

it('moves either burn boundary independently, then retimes the transfer to a moving berth', () => {
  const o = order(launch());
  const initial = planCourse(sol, { ...o, plan: { nodes } });
  const plan = { window: initial.window, nodes };
  const burn = Math.ceil(initial.cutoff - initial.departure) + 600;
  const brake = Math.ceil(initial.arrival - initial.brake) + 600;
  const longer = planCourse(sol, { ...o, plan: { ...plan, burn } });
  expect(longer.cutoff - longer.departure).toBeCloseTo(burn);
  expect(longer.arrival).toBeCloseTo(initial.arrival);
  expect(norm(longer.outbound)).toBeLessThan(G);
  expect(norm(longer.inbound)).toBeCloseTo(G, 8);
  checkArrival(longer);
  const duration = Math.round((initial.arrival - initial.departure) * .95);
  const pinned = { ...plan, duration, burn, brake };
  expect(() => planCourse(sol, { ...o, plan: pinned })).toThrow(/Needs .* G/);
  const faster = planCourse(sol, { ...o, drive: 1.5, plan: pinned });
  expect(faster.arrival - faster.departure).toBeCloseTo(duration);
  expect(faster.cutoff - faster.departure).toBeCloseTo(burn);
  expect(faster.arrival - faster.brake).toBeCloseTo(brake);
  expect(faster.fuelUsed).toBeGreaterThan(initial.fuelUsed);
  checkArrival(faster);
  expect(() => planCourse(sol, { ...o, plan: { ...plan, burn: 240 } })).toThrow();
  expect(() => planCourse(sol, { ...o, plan: { ...plan, duration, assist: true } })).toThrow(/flyby/);
  expect(() => planCourse(sol, { ...o, plan: { ...plan, duration: Infinity } })).toThrow();
}, 30000);

it('blocks unsupported flybys, overlapping impulses, short braking, overthrust and empty tanks', () => {
  const o = order(launch());
  const c = planCourse(sol, { ...o, plan: { nodes } });
  const plan = { window: c.window, nodes };
  expect(() => planCourse(sol, { ...o, target: 'moon', plan: { ...plan, assist: true } })).toThrow(/flyby/);
  expect(() => planCourse(sol, { ...o, plan: { ...plan, nodes: [nodes[0], nodes[0]] } })).toThrow();
  expect(() => planCourse(sol, { ...o, plan: { ...plan, brake: 3600 } })).toThrow(/Braking needs/);
  expect(() => planCourse(sol, { ...o, plan: { ...plan, nodes: [{ ...nodes[0], g: 2 }] } })).toThrow(/G limit/);
  expect(() => planCourse(sol, { ...o, fuel: 10, plan })).toThrow(/fuel/);
});
