import { describe, expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { availableDeltaV, burnDeltaV, fuelAt } from '../lib/flight/fuel';
import { norm, planCourse, sampleCourse } from '../lib/flight/navigation';
import { elapsedAt, playback, playhead } from '../lib/flight/playback';
import { Propagator, subtract, type State } from '../lib/flight/propagator';
import { driveAt, FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { OrbitalPorts } from './ship-ports';
import {
  arrowFrame,
  comparisonIds,
  compassDegrees,
  motionAt,
  referenceFrame,
  relativeMotion,
  speedProfile,
  speedReading,
  speedScale,
  thrustEffect,
  velocityAngles,
} from './ship-speed';

it('does not assign a false ecliptic track at rest or at the pole', () => {
  expect(velocityAngles([0, 0, 0])).toEqual({ track: null, elevation: null });
  expect(velocityAngles([0, 0, -1])).toEqual({ track: null, elevation: -Math.PI / 2 });
  expect(velocityAngles([0, 1, 1])).toEqual({ track: Math.PI / 2, elevation: Math.PI / 4 });
  expect(speedReading(-0.0025)).toEqual({ value: '2.50', unit: 'm/s' });
  expect(speedReading(1.1455)).toEqual({ value: '1.15', unit: 'km/s' });
});

it('separates range rate and sideways motion using the relative 3D vector', () => {
  const state: State = { position: [10, 0, 0], velocity: [-3, 0, 4], elapsed: 0, impact: null };
  const motion = relativeMotion(state, [0, 0, 0], [0, 0, 0]);
  expect(motion).toMatchObject({ range: 10, speed: 5, radial: -3, transverse: 4 });
  expect(relativeMotion({ ...state, velocity: [17, -1, 7] }, [0, 0, 0], [20, -1, 3])).toEqual(motion);
  expect(relativeMotion(state, [20, 0, 0], [0, 0, 0]).radial).toBe(3);
  expect(relativeMotion(state, state.position, state.velocity)).toMatchObject({
    range: 0,
    speed: 0,
    radial: 0,
    transverse: 0,
  });
});

it('can show acceleration and deceleration during the same burn in different frames', () => {
  expect(thrustEffect([2, 0, 0], [0.009, 0, 0])).toBeCloseTo(9);
  expect(thrustEffect([-2, 0, 0], [0.009, 0, 0])).toBeCloseTo(-9);
  expect(thrustEffect([0, 2, 0], [0.009, 0, 0])).toBe(0);
});

it('shows orbital speed and zero range rate beside the solar and lunar speeds', () => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const nav = new Navigation(ship, () => {}, false);
  const jd = ship.gravity.layout.jd;
  const s = nav.snapshot();
  expect(motionAt(s, 'earth').speed).toBeCloseTo(
    Math.sqrt(ship.gravity.mu[ship.gravity.layout.indexOf('earth')] / ship.launchRadius),
    5,
  );
  expect(motionAt(s, 'earth').radial).toBeCloseTo(0, 6);
  expect(motionAt(s, 'moon').speed).toBeCloseTo(s.relativeSpeed, 6);
  expect(motionAt(s, 'sun').speed).toBeCloseTo(s.speed, 6);
  expect(comparisonIds(s, 'sun')).toEqual(['earth', 'moon', 'sun']);
  expect(comparisonIds(s, 'mars')).toEqual(['earth', 'moon', 'sun', 'mars']);
  expect(ship.gravity.layout.jd).toBe(jd);
});

it('measures the chart’s arrow against the world the chart is drawn about, so it turns smoothly for the whole run', () => {
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false);
  const ports = new OrbitalPorts(J2000);
  const snapshot = () => ports.snapshot(nav.snapshot());
  const course = planCourse(sol, sim.order('moon', 1));
  // Lying at her berth the arrow is the berth's, as the readout is: she has no way on, and none is drawn.
  const parked = snapshot();
  expect(arrowFrame(parked, undefined, 'earth')).toBe('departure');
  expect(motionAt(parked, arrowFrame(parked, undefined, 'earth')).speed).toBe(0);
  expect(sim.execute(course, true)).toBe(true);
  const turn = (a: number, b: number) =>
    Math.abs(((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI);
  const steps = 240;
  const worst = { earth: 0, station: 0 };
  const swept = { earth: 0, station: 0 };
  let before: { earth: number; station: number } | undefined;
  let first: { earth: number; station: number } | undefined;
  for (let i = 0; i <= steps; i++) {
    sim.clock.elapsed = course.cutoff + ((course.brake - course.cutoff) * i) / steps;
    sim.sync();
    const state = snapshot();
    // The pilot's own frame under way is the station she is bound for.
    expect(referenceFrame(state)).toBe('station');
    // The chart's arrow takes the chart's world, whichever of the two it is drawn about.
    expect(arrowFrame(state, undefined, 'earth')).toBe('earth');
    expect(arrowFrame(state, undefined, 'moon')).toBe('moon');
    // A frame the pilot chose stands, and so does a chart of nowhere she can be measured from.
    expect(arrowFrame(state, 'sun', 'earth')).toBe('sun');
    expect(arrowFrame(state, 'station', 'earth')).toBe('station');
    expect(arrowFrame(state, 'departure', 'earth')).toBe('departure');
    expect(arrowFrame(state, undefined, 'aurora')).toBe('station');
    const track = (frame: string) => {
      const [x, y] = motionAt(state, frame).velocity;
      return Math.atan2(y, x);
    };
    const now = { earth: track('earth'), station: track('station') };
    if (before)
      for (const frame of ['earth', 'station'] as const) {
        const by = turn(before[frame], now[frame]);
        worst[frame] = Math.max(worst[frame], by);
        swept[frame] += by;
      }
    first ??= now;
    before = now;
  }
  // Against Earth her track bends one way through the coast, a few degrees at the most between looks:
  // the curve of the course on Earth's chart, and next to nothing else.
  expect(swept.earth).toBeLessThan(0.7);
  expect(worst.earth).toBeLessThan(0.1);
  expect(turn(first!.earth, before!.earth)).toBeGreaterThan(swept.earth * 0.98);
  // Against the station she is bound for it swings with every lap the station makes of the Moon:
  // most of a full turn in all, there and back, which is what the arrow used to show.
  expect(swept.station).toBeGreaterThan(5);
  expect(turn(first!.station, before!.station)).toBeLessThan(swept.station / 2);
  // Arrived, the frame is her station's again, where she lies still.
  sim.clock.elapsed = course.arrival;
  sim.sync();
  const arrived = snapshot();
  expect(arrived.phase).toBe('arrived');
  expect(arrowFrame(arrived, undefined, 'moon')).toBe('station');
  expect(motionAt(arrived, 'station').speed).toBeCloseTo(0, 6);
});

describe.each(['moon', 'mars'])('2D speed profile to %s', (target) => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const course = planCourse(sol, ship.order(target, 1));
  const chart = speedProfile(course, J2000);
  const clock = playback(course);

  it('uses the moving station in both live flight and the profile, including after docking', () => {
    const sim = new FlightSimulation(sol, 'earth', J2000);
    const nav = new Navigation(sim, () => {}, false);
    const ports = new OrbitalPorts(J2000);
    const snapshot = () => ports.snapshot(nav.snapshot());
    const parked = snapshot();
    expect(referenceFrame(parked, 'station')).toBe('departure');
    expect(motionAt(parked, 'departure').speed).toBe(0);
    expect(motionAt(parked, 'earth').speed).toBeCloseTo(5.39, 2);
    expect(sim.execute(course, true)).toBe(true);
    for (const t of [0, course.departure, course.cutoff, course.flip, course.brake, course.arrival]) {
      sim.clock.elapsed = t;
      sim.sync();
      const state = snapshot();
      expect(referenceFrame(state)).toBe('station');
      expect(referenceFrame(state, 'sun')).toBe('sun');
      for (const frame of ['departure', 'station', target]) {
        const live = motionAt(state, frame);
        const point = chart.series[frame].find((p) => p.fraction === playhead(course, t))!;
        expect(point.speed).toBeCloseTo(live.speed, 7);
        expect(point.change).toBeCloseTo(norm(subtract(live.velocity, chart.initial[frame])), 7);
      }
    }
    for (const dt of [0, 1600, 47000]) {
      sim.clock.elapsed = course.arrival + dt;
      sim.sync();
      const docked = snapshot();
      expect(motionAt(docked, 'station').speed).toBeCloseTo(0, 8);
      expect(motionAt(docked, 'station').range).toBeCloseTo(0, 7);
      expect(motionAt(docked, target).speed).toBeCloseTo(course.orbitSpeed, 6);
      expect(motionAt(docked, target).radial).toBeCloseTo(0, 6);
      if (target === 'moon') expect(motionAt(docked, target).speed).toBeCloseTo(1.15, 2);
    }
  });

  it('keeps burn cost independent of the frame, direction, time warp and coast motion', () => {
    const tank = availableDeltaV(course.startFuel, course.mass);
    for (const t of [0, course.departure, course.cutoff, course.flip, course.brake, course.arrival]) {
      const spent = burnDeltaV(course, t);
      expect(spent).toBeCloseTo(tank - availableDeltaV(fuelAt(course, t), course.mass), 8);
      for (const frame of ['station', 'earth', 'sun']) {
        expect(chart.series[frame].find((p) => p.fraction === playhead(course, t))!.spent).toBe(spent);
      }
    }
    expect(burnDeltaV(course, course.brake)).toBe(burnDeltaV(course, course.cutoff));
    expect(burnDeltaV(course, course.arrival + 80000)).toBeCloseTo(course.deltaV, 8);
    expect(chart.series.station.at(-1)!.change).not.toBeCloseTo(course.deltaV, 3);
  });

  it('bounds unresolved station orbits without hiding individual lunar cycles', () => {
    const bands = chart.series.station.filter((p) => p.band);
    expect(bands.length > 0).toBe(target === 'mars');
    for (const p of bands) {
      for (const key of ['speed', 'change'] as const) {
        const [low, high] = p.band![key];
        expect(p[key]).toBeGreaterThanOrEqual(low - 1e-8);
        expect(p[key]).toBeLessThanOrEqual(high + 1e-8);
        expect(high).toBeLessThanOrEqual(speedScale(chart, ['station'], key === 'change'));
      }
    }
  });

  it('aligns the engine strip and every speed trace with the preview clock', () => {
    for (const phase of chart.phases) {
      const midpoint = elapsedAt(course, (clock.total * (phase.start + phase.end)) / 2);
      expect(phase.g).toBeCloseTo(driveAt(course, midpoint), 8);
      expect(chart.series[target].some((p) => p.fraction === phase.start)).toBe(true);
    }
    expect(chart.phases.filter((p) => p.g > 0).map((p) => p.name)).toEqual(['Depart', 'Brake']);
    expect(chart.phases.at(-1)?.end).toBe(1);
    expect(chart.series.sun.at(-1)?.fraction).toBe(1);
    expect(chart.series[target].at(-1)?.speed).toBeCloseTo(course.orbitSpeed, 4);
  });

  it('matches the full system ephemeris at burn, coast, flip and docking without advancing flight', () => {
    const gravity = new Propagator(sol, J2000);
    for (const t of [course.departure, course.cutoff, course.flip, course.brake, course.arrival]) {
      for (const id of ['earth', 'moon', 'sun', target]) {
        const v = gravity.velocity(3 * gravity.layout.indexOf(id), t);
        const point = chart.series[id].find((p) => p.fraction === playhead(course, t))!;
        expect(point.speed).toBeCloseTo(norm(subtract(sampleCourse(course, t).velocity, v)), 7);
      }
    }
    expect(ship.state.elapsed).toBe(0);
    expect(ship.gravity.layout.jd).toBe(J2000);
    const all = speedScale(chart, ['sun', 'earth', target]);
    expect(all).toBeGreaterThanOrEqual(Math.max(...chart.series[target].map((p) => p.speed)));
    expect(speedScale(chart, [target])).toBeLessThanOrEqual(all);
  });
});

it('uses the same clockwise compass for the chart, bow and track readouts', () => {
  for (const [x, y, expected] of [[0, 1, 0], [1, 0, 90], [0, -1, 180], [-1, 0, 270], [-1, 1, 315]]) {
    const { track } = velocityAngles([x, y, 0]);
    expect(compassDegrees(track!)).toBe(expected);
  }
});
