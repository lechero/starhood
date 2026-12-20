import { Quaternion, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { sol } from '../data/sol';
import { AU_KM, J2000 } from '../lib/astro/constants';
import { planCourse } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { assistCurve, assistTrial, defaultAssist } from './ship-assist';
import { OrbitalPorts } from './ship-ports';
import { motionAt } from './ship-speed';
import { tacticalContacts, tacticalProjection } from './ship-tactical';
import { flightVector, orbitArc } from './ship-transfer';
import { shipOrbit } from './ship-transit';
import { NAV_FIT } from './ship-zoom';

function setup() {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false);
  const ports = new OrbitalPorts(J2000);
  return { sim, snapshot: () => ports.snapshot(nav.snapshot()) };
}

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
  ).toEqual(['fleet/avendahl', 'fleet/karuzara', 'fleet/ton-emora', 'fleet/vigil', 'fleet/wayfarer']);
  const bodies = tacticalContacts(dial, s, false, { tracks: true, assist: { ...defaultAssist, body: 'jupiter' } });
  expect(bodies.every((c) => c.kind === 'body')).toBe(true);
  expect(bodies.find((c) => c.body.id === 'jupiter')!.edge).toBeDefined();
  expect(bodies.find((c) => c.body.id === 'moon')!.id).toBe('moon');
});

it('anchors world trails and the log plot to live 3D bearings including altitude', () => {
  const s = setup().snapshot();
  for (const polar of [0, 0.8, Math.PI / 2, 2.4]) {
    const dial = tacticalProjection(300, NAV_FIT, 1.3, 0, polar, 1);
    const q = shipOrbit(1.3, polar, new Quaternion()).invert();
    for (const site of s.bodies) {
      const arc = orbitArc(site, s);
      const fix = subtract(site.position, s.state.position);
      expect(arc[0]).toEqual(fix);
      const p = dial.project(fix);
      const expected = new Vector3(...fix).normalize().applyQuaternion(q).multiplyScalar(p.r);
      expect(p.x).toBeCloseTo(expected.x, 6);
      expect(p.y).toBeCloseTo(-expected.y, 6);
    }
    expect(dial.toPixels(NAV_FIT)).toBeCloseTo(dial.radius);
    expect(dial.toPixels(AU_KM)).toBeLessThan(dial.radius);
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
