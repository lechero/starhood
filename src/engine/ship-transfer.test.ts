import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { AU_KM, J2000 } from '../lib/astro/constants';
import { planCourse } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { assistCurve, assistTrial } from './ship-assist';
import { OrbitalPorts } from './ship-ports';
import { motionAt, referenceFrame, referenceName } from './ship-speed';
import { tacticalContacts, tacticalProjection } from './ship-tactical';
import { flightVector, orbitArc } from './ship-transfer';
import { shipOrbit } from './ship-transit';
import { orbitProjection, localFrame } from './ship-local';
import { NAV_LIMIT, TACTICAL_MAX, zoomStops } from './ship-zoom';

function setup() {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false);
  const ports = new OrbitalPorts(J2000);
  return { sim, snapshot: () => ports.snapshot(nav.snapshot()) };
}

it('keeps the selected lunar port and velocity frame independent of the inspected orbit', () => {
  const { sim, snapshot } = setup();
  const c = planCourse(sol, sim.order('moon', 1));
  expect(sim.execute(c)).toBe(true);
  for (const elapsed of [c.flip, (c.brake + c.arrival) / 2, c.arrival]) {
    sim.clock.elapsed = elapsed;
    sim.sync();
    const s = snapshot();
    const port = s.destination!;
    const selected = referenceFrame(s, 'station');
    for (const host of ['earth', 'moon']) {
      localFrame(s, 393, 540, 1, 0.6, host);
      expect(s.destination).toBe(port);
      expect(referenceName(s, selected)).toBe(port.port.name);
      expect(flightVector(s, selected).speed).toBeCloseTo(port.speed, 9);
    }
    if (elapsed === c.arrival) {
      expect(flightVector(s, selected).speed).toBeCloseTo(0, 7);
      expect(flightVector(s, 'moon').speed).toBeGreaterThan(1);
    }
  }
});

it.each([0, 0.82, 1.08])('preserves the locked contact at the shared stop with a tilt of %s', (tilt) => {
  const { sim, snapshot } = setup();
  expect(sim.execute(planCourse(sol, sim.order('moon', 1)))).toBe(true);
  const s = snapshot();
  for (const linear of [0, 1]) {
    const project = (reach: number) => tacticalProjection(165, reach, 1.4, linear, tilt);
    const locked = (km: number) => tacticalContacts(project(km), s).find((p) => p.locked)!;
    const before = locked(TACTICAL_MAX);
    const stops = zoomStops('transfer', 0);
    expect(locked(stops[0]).mark).toEqual(before.mark);
    let last = Infinity;
    for (const km of stops) {
      const after = locked(km);
      expect(after.body.id).toBe('moon');
      expect(after.p.r).toBeLessThan(last);
      expect(after.p.bearing).toBe(before.p.bearing);
      last = after.p.r;
    }
  }
});

it('keeps station and capital inspections on Tactical and transfer targets on Navigation', () => {
  const s = setup().snapshot();
  const dial = tacticalProjection(250, 3000000, 0.12, 0, 0.89);
  const tracks = tacticalContacts(dial, s);
  expect(tracks.filter((c) => c.kind === 'station').every((c) => c.id?.startsWith('station/earth/'))).toBe(true);
  expect(
    tracks
      .filter((c) => c.kind === 'ship')
      .map((c) => c.id)
      .sort(),
  ).toEqual([
    'fleet/avendahl',
    'fleet/battleship',
    'fleet/cruiser',
    'fleet/defender',
    'fleet/intrepid',
    'fleet/karuzara',
    'fleet/scout',
    'fleet/ton-emora',
    'fleet/vigil',
    'fleet/wayfarer',
  ]);
  const system = localFrame(s, 600, 600, 2, 0, 'earth');
  const transfer = localFrame(s, 600, 600, NAV_LIMIT, 0, 'earth');
  expect(system.planets.find((p) => p.body.id === 'moon')!.visible).toBe(true);
  expect(transfer.planets.find((p) => p.body.id === 'jupiter')!.visible).toBe(true);
  expect(tracks.find((p) => p.body.id === 'moon')?.id).toBe('moon');
});

it('anchors world trails and the log plot to live 3D bearings including altitude', () => {
  const s = setup().snapshot();
  for (const polar of [0, 0.8, Math.PI / 2, 2.4]) {
    const project = orbitProjection(300, 1.5 * AU_KM, 505000, 1.3, polar);
    const q = shipOrbit(1.3, polar, new Quaternion()).invert();
    for (const site of s.bodies) {
      const arc = orbitArc(site, s);
      const fix = subtract(site.position, s.state.position);
      expect(arc[0]).toEqual(fix);
      const p = project(fix);
      const radial = (km: number) => (km < 1010000 ? km : 1010000 * (1 + Math.log(km / 1010000)));
      const length = (300 * radial(Math.hypot(...fix))) / radial(1.5 * AU_KM);
      const expected = new Vector3(...fix).normalize().applyQuaternion(q).multiplyScalar(length);
      expect(p.x).toBeCloseTo(expected.x, 6);
      expect(p.y).toBeCloseTo(-expected.y, 6);
    }
  }
});

it.each([
  ['moon', 'earth'],
  ['mars', 'sun'],
])('plots the %s velocity in the same frame as the route', (target, frame) => {
  const { sim, snapshot } = setup();
  const c = planCourse(sol, sim.order(target, 1));
  expect(sim.execute(c)).toBe(true);
  sim.clock.elapsed = (c.cutoff + c.flip) / 2;
  sim.sync();
  const s = snapshot();
  const vector = flightVector(s);
  expect(vector.frame).toBe(frame);
  const m = motionAt(s, frame);
  expect(vector.speed).toBeCloseTo(m.speed);
  expect(vector.track).toBeCloseTo(Math.atan2(m.velocity[1], m.velocity[0]));
  const stopped = { ...s, state: { ...s.state, velocity: subtract(s.state.velocity, m.velocity) } };
  expect(flightVector(stopped).track).toBeNull();
});

it('compares unpowered passes without changing the saved flight or treating docked speed as excess speed', () => {
  const s = setup().snapshot();
  const before = JSON.stringify(s.state);
  const low = assistTrial(s, 'earth', 5, 800, false)!;
  const high = assistTrial(s, 'earth', 5, 3000, false)!;
  expect(low.turn).toBeGreaterThan(high.turn);
  expect(low.passes[0].change).toBeGreaterThan(0);
  expect(low.passes[1].change).toBeLessThan(0);
  expect(assistTrial(s, 'earth', 0, 800, false)).toBeNull();
  const live = assistTrial(s, 'mars', 5, 800, true)!;
  expect(live.turn).toBeGreaterThan(0);
  expect(JSON.stringify(s.state)).toBe(before);
  const [a, b] = low.passes.map((p) => assistCurve(low.turn, p.side));
  expect(Math.min(...a.map((p) => Math.hypot(p.x, p.y)))).toBeCloseTo(1);
  a.forEach((p, i) => {
    expect(b[i].x).toBeCloseTo(p.x);
    expect(b[i].y).toBeCloseTo(-p.y);
  });
});
