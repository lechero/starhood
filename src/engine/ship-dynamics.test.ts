import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { planCourse, sampleCourse, type Course } from '../lib/flight/navigation';
import { advanceCourse } from '../lib/flight/playback';
import { shipStep, cinematicTiming } from '../lib/flight/ship-playback';
import { Propagator } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { coursePose, courseTurn, steeringDemand } from '../lib/flight/steering';
import { parseShipSave, restoreShip, saveShip } from '../lib/flight/ship-save';
import { thrustAt, PORT_SECONDS } from '../lib/flight/terminal';
import { Navigation } from './guidance';
import { flightDynamics } from './ship-dynamics';
import { gasDemand, outlets } from './ship-effects';
import { OrbitalPorts } from './ship-ports';
import { motionAt } from './ship-speed';

const v = (x: number[]) => new Vector3().fromArray(x);
const bow = (pose: Quaternion) => new Vector3(1, 0, 0).applyQuaternion(pose);
const moon = planCourse(sol, { ...new FlightSimulation(sol, 'earth', J2000).order('moon', 1), constantDrive: true });

it('carries the exact 3D turn over a pole and recovers bank without moving the thrust axis', () => {
  const polar: Course = {
    ...moon,
    origin: 'mars',
    outbound: [1, 0, 0],
    inbound: [-1, 0, 0.01],
    gravityPath: undefined,
    samples: moon.samples.map((p) => ({ elapsed: p.elapsed, position: [p.elapsed, 0, 0], velocity: [1, 0, 0] })),
  };
  let last = coursePose(polar, polar.flip, new Quaternion());
  for (let i = 1; i <= 240; i++) {
    const t = polar.flip + ((polar.brake - polar.flip) * i) / 120;
    const pose = coursePose(polar, t, new Quaternion());
    expect(last.angleTo(pose)).toBeLessThan(0.04);
    expect(Math.abs(bow(pose).y)).toBeLessThan(1e-10);
    if (i === 60) expect(bow(pose).z).toBeGreaterThan(0.999);
    if (i >= 120) expect(bow(pose).dot(v(polar.inbound).normalize())).toBeCloseTo(1, 10);
    last = pose;
  }
  expect(steeringDemand(polar, polar.flip + 30, last).length()).toBe(0);
});

it.each(['moon', 'mars', 'venus'])(
  'reconciles sampled motion, gravity, thrust and moving references on the %s run',
  (target) => {
    const ship = new FlightSimulation(sol, 'earth', J2000);
    const c = target === 'moon' ? moon : planCourse(sol, { ...ship.order(target, 1), constantDrive: true });
    const gravity = new Propagator(sol, J2000);
    const ports = new OrbitalPorts(J2000);
    const nav = new Navigation(ship, () => {}, false);
    expect(ship.execute(c)).toBe(true);
    const at = (t: number) => {
      ship.clock.elapsed = t;
      ship.sync();
      return ports.snapshot(nav.snapshot());
    };
    const checkpoints = [
      c.departure + 50,
      c.departure + 160,
      c.departure + PORT_SECONDS + 3,
      c.cutoff - 5,
      c.cutoff + 20,
      c.flip + 10,
      c.flip + 30,
      c.brake - 8,
      c.brake + 3,
      (c.brake + c.arrival - PORT_SECONDS) / 2,
      c.arrival - 150,
      c.arrival - 40,
    ];
    for (const t of checkpoints) {
      const s = at(t);
      expect(s.motion.pose.angleTo(ship.attitude.orientation)).toBeLessThan(1e-6);
      const command = thrustAt(c, t);
      const active = !!(s.motion.drive || s.motion.jets);
      expect(active).toBe(Math.hypot(...command) > 0);
      if (s.motion.drive) expect(bow(s.motion.pose).angleTo(v(command))).toBeLessThan(1e-6);
      if (s.motion.jets)
        expect(v(s.motion.jets).applyQuaternion(s.motion.pose).negate().angleTo(v(command))).toBeLessThan(1e-6);
      const a = gravity.accelerationAt(s.state.position, t);
      const before = at(t - 0.5),
        after = at(t + 0.5);
      const measured = v(after.state.velocity).sub(v(before.state.velocity));
      expect(measured.distanceTo(v(a).add(v(command))) * 1000).toBeLessThan(0.0005);
      for (const frame of ['station', 'departure', target, 'sun']) {
        const d = flightDynamics(s, frame, gravity);
        // At ignition the track itself can turn several degrees per
        // second. Project the measured vector change on the instant track.
        const dv = v(motionAt(after, frame).velocity).sub(v(motionAt(before, frame).velocity));
        expect(dv.distanceTo(v(d.total)) * 1000).toBeLessThan(0.001);
        expect(dv.dot(v(d.relative.velocity).normalize()) * 1000).toBeCloseTo(d.rate, 3);
        if (frame === 'station' && t === c.brake + 3) expect(d.engine!).toBeLessThan(0);
      }
      if (s.motion.jets && (t === c.departure + 50 || t === c.arrival - 40)) {
        const arm = new Vector3(0, 1, 0).applyQuaternion(s.motion.pose);
        expect(arm.dot(v(s.local!.offset).normalize())).toBeGreaterThan(0.999);
      }
    }
    // No false metre-scale jumps from subtracting two heliocentric
    // positions evaluated at slightly different, rounded Julian dates.
    for (const direction of [1, -1]) {
      const contact = direction > 0 ? c.departure : c.arrival;
      let previous = Infinity;
      for (const dt of [1, 0.5, 0.2, 0.1, 0.05, 0.01, 0]) {
        const gap = at(contact + direction * dt).local!.range * 1000;
        expect(gap).toBeLessThan(previous);
        expect(Math.abs(gap - 0.1 * dt * dt)).toBeLessThan(0.001);
        previous = gap;
      }
    }
    for (const time of [c.arrival, c.arrival + 3600]) {
      const dock = at(time);
      const matched = flightDynamics(dock, 'station', gravity);
      expect(matched.relative.speed).toBeLessThan(1e-8);
      expect(matched.rate).toBeCloseTo(0, 7);
      expect(matched.angle).toBeNull();
      expect(motionAt(dock, target).speed).toBeCloseTo(c.orbitSpeed, 6);
      expect(dock.motion.pose.angleTo(ship.attitude.orientation)).toBeLessThan(1e-5);
    }
  },
);

it('keeps the delayed launch at its berth and reconstructs lateral burns when restored', () => {
  const ship = new FlightSimulation(sol, 'earth', 2461401);
  const c = planCourse(sol, { ...ship.order('moon', 1), constantDrive: true });
  expect(c.departure).toBeGreaterThan(0);
  const yard = ship.stateAt(c.departure, ship.gravity);
  const release = sampleCourse(c, c.departure);
  expect(v(release.position).distanceTo(v(yard.position))).toBeLessThan(0.000001);
  expect(v(release.velocity).distanceTo(v(yard.velocity))).toBeLessThan(1e-7);
  expect(ship.execute(c)).toBe(true);
  ship.clock.paused = true;
  for (const t of [c.departure + 90, c.flip + 20, c.arrival - 125]) {
    ship.clock.elapsed = t;
    ship.sync();
    const copy = restoreShip(parseShipSave(saveShip(ship, c, 123)), 123);
    expect(copy.state).toEqual(ship.state);
    expect(copy.fuel).toBeCloseTo(ship.fuel);
    expect(copy.attitude.orientation.angleTo(ship.attitude.orientation)).toBeLessThan(1e-6);
    expect(thrustAt(copy.course!, t)).toEqual(thrustAt(c, t));
  }
});

it('fires opposite torque couples across the flip without net RCS translation', () => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const nav = new Navigation(ship, () => {}, false);
  const ports = new OrbitalPorts(J2000);
  ship.execute(moon);
  const turn = courseTurn(moon);
  for (const u of [0.16, 0.5, 0.84]) {
    ship.clock.elapsed = moon.flip + u * (moon.brake - moon.flip);
    ship.sync();
    const { motion } = ports.snapshot(nav.snapshot());
    const force = new Vector3(),
      moment = new Vector3();
    for (const n of outlets) {
      const f = new Vector3().setComponent(n.axial ? 0 : n.vertical ? 2 : 1, -n.side * gasDemand(motion, n));
      force.add(f);
      moment.add(v(n.position).cross(f));
    }
    expect(force.length()).toBeLessThan(1e-8);
    if (u === 0.5) expect(moment.length()).toBe(0);
    else expect(Math.sign(moment.applyQuaternion(motion.pose).dot(turn.axis))).toBe(Math.sign(0.5 - u));
  }
});

it('holds cinematic ignition and cutoff at the RCS handoffs even when a frame spans the whole burn', () => {
  const { burn, turn, release, flip, capture } = cinematicTiming;
  const advance = (t: number, dt: number) => advanceCourse(moon, t, shipStep(moon, t, dt, true));
  expect(advance(moon.departure, release + turn)).toBeCloseTo(moon.departure + PORT_SECONDS, 5);
  expect(advance(moon.departure, release + turn + burn)).toBeCloseTo(moon.cutoff, 5);
  expect(advance(moon.flip, flip + burn)).toBeCloseTo(moon.arrival - PORT_SECONDS, 5);
  expect(advance(moon.flip, flip + burn + turn + capture)).toBeCloseTo(moon.arrival, 5);
  for (const fps of [24, 60, 120]) {
    let t = moon.flip;
    for (let i = 0; i < fps * (flip + burn); i++) t = advance(t, 1 / fps);
    expect(t).toBeCloseTo(moon.arrival - PORT_SECONDS, 4);
  }
});
