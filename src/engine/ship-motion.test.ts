import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { planCourse, type Course } from '../lib/flight/navigation';
import { advanceCourse, playback, secondsAt } from '../lib/flight/playback';
import { shipStep } from '../lib/flight/ship-playback';
import { FlightSimulation, orient } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { gasDemand, outlets } from './ship-effects';
import { OrbitalPorts } from './ship-ports';
import { CameraHandoff, hullPose, shipMotion, shipOrbit, turnProfile } from './ship-transit';

const origin = new FlightSimulation(sol, 'earth', J2000);
const moon = planCourse(sol, origin.order('moon', 1));
const parked = new Navigation(origin, () => {}, false).snapshot();
const idle = shipMotion(parked, null, null);

it('holds the yard centreline through the entire slip, then turns clear on the solved thrusters', () => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const c = planCourse(sol, { ...ship.order('moon', 1), constantDrive: true });
  expect(ship.execute(c)).toBe(true);
  const nav = new Navigation(ship, () => {}, false);
  const ports = new OrbitalPorts(J2000);
  for (const leaving of [true, false]) {
    const frame = leaving ? c.ports!.release! : c.ports!.capture!;
    const out = new Vector3(...frame.outward);
    const prev = new Quaternion();
    for (let i = 0; i <= 200; i++) {
      const delta = leaving ? i : 200 - i;
      ship.clock.elapsed = leaving ? c.departure + delta : c.arrival - delta;
      ship.sync();
      const s = ports.snapshot(nav.snapshot(), () => (leaving ? 'slip-2' : 'cradle'));
      const pose = s.motion.pose;
      const nose = new Vector3(1, 0, 0).applyQuaternion(pose);
      if (delta <= 137) {
        expect(nose.dot(out)).toBeCloseTo(1, 6);
        expect(s.motion.dockFit).toBe(1);
        // Even on an inclined orbit the ship backs straight down the lane.
        if (s.local) {
          const offset = new Vector3(...s.local.offset).multiplyScalar(1000);
          expect(offset.cross(out).length()).toBeLessThan(80);
        }
      }
      if (s.motion.jets) expect(new Vector3(...s.motion.jets).applyQuaternion(pose).dot(out)).toBeCloseTo(-1, 6);
      if (i) expect(pose.angleTo(prev)).toBeLessThan(0.08);
      prev.copy(pose);
    }
  }
});

it('keeps the deck facing north through westbound burns and steep climbs', () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI + 0.001, -1.7]) {
    for (const pitch of [-1.56, -0.8, 0, 0.8, 1.56]) {
      const pose = hullPose(yaw, pitch, new Quaternion());
      const bow = new Vector3(1, 0, 0).applyQuaternion(pose);
      const port = new Vector3(0, 1, 0).applyQuaternion(pose);
      expect(bow.z).toBeCloseTo(Math.sin(pitch), 8);
      expect(Math.atan2(bow.y, bow.x)).toBeCloseTo(yaw, 8);
      expect(port.z).toBeCloseTo(0, 8);
      expect(bow.cross(port).z).toBeGreaterThan(0);
    }
  }
});

it('carries a polar flip through the singularity without a half-turn jump on the map', () => {
  // Coast east at 1 km/s in the route frame up to a due-west brake.
  const c: Course = {
    ...moon,
    outbound: [1, 0, 0],
    inbound: [-1, 0, 0],
    samples: moon.samples.map((p) => ({ ...p, position: [p.elapsed, 0, 0], velocity: [1, 0, 0] })),
    earthPath: moon.earthPath.map(() => [0, 0, 0]),
  };
  const sim = new FlightSimulation(sol, 'earth', J2000);
  let previous = 0;
  for (let i = 0; i <= 120; i++) {
    const t = c.flip + ((c.brake - c.flip) * i) / 120;
    orient(sim.attitude, c, t);
    const s = {
      ...parked,
      preview: 'flipping' as const,
      heading: sim.attitude.heading,
      angles: sim.attitude.angles(),
      state: { ...parked.state, elapsed: t },
    };
    const motion = shipMotion(s, c, null);
    expect(Math.abs(motion.heading - previous)).toBeLessThan(0.04);
    previous = motion.heading;
  }
  expect(Math.abs(previous)).toBeCloseTo(Math.PI);
});

it('uses opposed fore and aft jets for rotation, reversible pairs for arrest and parallel jets to translate', () => {
  const firing = (yawTorque = 0, pitchTorque = 0, translation = 0) =>
    outlets.filter((n) => gasDemand({ ...idle, yawTorque, pitchTorque, translation }, n) > 0);
  expect(firing()).toHaveLength(0);
  for (const sign of [-1, 1]) {
    const yaw = firing(sign);
    expect(yaw).toHaveLength(2);
    expect(yaw.every((n) => !n.vertical && n.side === -n.end * sign)).toBe(true);
    const pitch = firing(0, sign);
    expect(pitch).toHaveLength(4);
    expect(pitch.every((n) => n.vertical && n.side === -n.end * sign)).toBe(true);
    expect(pitch.reduce((sum, n) => sum + n.position[1], 0)).toBe(0);
  }
  const push = firing(0, 0, 1);
  expect(push).toHaveLength(2);
  expect(push.every((n) => !n.vertical && n.side === 1)).toBe(true);
});

it('retargets an interrupted camera move from the displayed frame and honors reduced motion', () => {
  const move = new CameraHandoff();
  const start = shipOrbit(Math.PI - 0.14, 0.8, new Quaternion());
  const target = shipOrbit(-Math.PI + 0.14, 0.8, new Quaternion());
  const view = target.clone();
  move.begin(start, 0.8);
  expect(move.apply(view, 0.4, false)).toBe(true);
  expect(view.angleTo(start)).toBeCloseTo(0.14);
  const mid = view.clone();
  move.begin(view, 0.5);
  view.identity();
  expect(move.apply(view, 1 / 60, false)).toBe(true);
  expect(view.angleTo(mid)).toBeLessThan(0.015);
  view.copy(target);
  expect(move.apply(view, 0.1, true)).toBe(false);
  expect(view.angleTo(target)).toBeLessThan(1e-6);
  expect(move.apply(view, 0.1, false)).toBe(false);
});

it('spins up, rotates freely and arrests with the opposite jets', () => {
  expect(turnProfile(0).fraction).toBe(0);
  expect(turnProfile(0.16).torque).toBeCloseTo(1);
  expect(turnProfile(0.5)).toEqual({ fraction: 0.5, torque: 0 });
  expect(turnProfile(0.84).torque).toBeCloseTo(-1);
  expect(turnProfile(1).fraction).toBe(1);
});

it.each(['moon', 'mars', 'venus', 'legacy'])('rehearses a smooth departure, turn and capture at %s', (target) => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const c = target === 'legacy' ? moon : planCourse(sol, { ...ship.order(target, 1), constantDrive: true });
  expect(ship.execute(c)).toBe(true);
  const nav = new Navigation(ship, () => {}, false);
  const ports = new OrbitalPorts(J2000);
  const q = new Quaternion();
  const prev = new Quaternion();
  let largest = 0,
    minTorque = 0,
    maxTorque = 0;
  const pushing = new Set<string>();
  let trimmed = false;
  for (let i = 0; i < 4500; i++) {
    ship.sync();
    const s = ports.snapshot(nav.snapshot());
    q.copy(s.motion.pose);
    if (i) largest = Math.max(largest, prev.angleTo(q));
    prev.copy(q);
    if (s.motion.translation > 0.9) pushing.add(s.phase);
    if (s.motion.jets) {
      expect(s.motion.drive).toBe(0);
      if (s.motion.translation > 0.1) {
        const world = new Vector3(...s.motion.jets).applyQuaternion(q);
        const thrust =
          s.phase === 'accelerating'
            ? (c.ports?.release?.outward ?? c.outbound)
            : (c.ports?.capture?.outward ?? c.inbound);
        expect(world.normalize().dot(new Vector3(...thrust).normalize())).toBeCloseTo(-1, 7);
      }
    }
    if (
      s.phase === 'coasting' &&
      s.state.elapsed > c.cutoff + 0.16 * (c.flip - c.cutoff) &&
      Math.hypot(s.motion.yawTorque, s.motion.pitchTorque) > 0.005
    )
      trimmed = true;
    if (s.motion.drive > 0.1 && c.portArcs) {
      const thrust = s.phase === 'accelerating' ? c.outbound : c.inbound;
      expect(new Vector3(1, 0, 0).applyQuaternion(q).dot(new Vector3(...thrust).normalize())).toBeCloseTo(1, 7);
    }
    if (s.phase === 'flipping') {
      minTorque = Math.min(minTorque, s.motion.yawTorque);
      maxTorque = Math.max(maxTorque, s.motion.yawTorque);
      expect(s.motion.drive).toBe(0);
    }
    const t = s.state.elapsed;
    if (t === c.arrival) {
      expect(s.motion.drive).toBe(0);
      expect(s.motion.translation).toBe(0);
      expect(s.motion.dockFit).toBe(1);
      const tangent = new Vector3(...s.local!.tangent).normalize();
      expect(new Vector3(1, 0, 0).applyQuaternion(q).dot(tangent)).toBeCloseTo(1, 8);
      break;
    }
    ship.clock.elapsed = advanceCourse(c, t, shipStep(c, t, 1 / 60, true));
  }
  expect(ship.phase).toBe('arrived');
  expect(trimmed).toBe(true);
  expect(pushing).toEqual(new Set(['accelerating', 'braking']));
  expect(minTorque).toBeLessThan(0);
  expect(maxTorque).toBeGreaterThan(0);
  expect(largest).toBeLessThan(0.05);
});

it.each([false, true])(
  'preserves all frame time crossing launch, flip and docking boundaries (cinematic=%s)',
  (cinematic) => {
    const start = moon.samples[0].elapsed;
    const total = playback(moon).total;
    const launch = secondsAt(moon, moon.departure);
    let t = start,
      clock = 0;
    for (let i = 0; i < 2500 && t < moon.arrival; i++) {
      const dt = ((i % 3) + 1) / 60;
      const prev = t;
      clock += dt;
      t = advanceCourse(moon, t, shipStep(moon, t, dt, cinematic));
      expect(t).toBeGreaterThan(prev);
      const skip = advanceCourse(moon, start, shipStep(moon, start, clock, cinematic));
      expect(secondsAt(moon, t)).toBeCloseTo(secondsAt(moon, skip), 5);
      if (clock < launch) expect(secondsAt(moon, t)).toBeCloseTo(clock);
    }
    expect(t).toBe(moon.arrival);
    expect(clock).toBeGreaterThanOrEqual(total - 0.00001);
    if (!cinematic) expect(clock).toBeLessThan(total + 0.051);
  },
);
