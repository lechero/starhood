import { describe, expect, it } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { norm, planCourse, sampleCourse } from '../lib/flight/navigation';
import { elapsedAt, playback, playhead } from '../lib/flight/playback';
import { Propagator, subtract, type State } from '../lib/flight/propagator';
import { driveAt, FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { comparisonIds, motionAt, relativeMotion, speedProfile, speedScale, thrustEffect } from './ship-speed';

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

describe.each(['moon', 'mars'])('2D speed profile to %s', (target) => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const course = planCourse(sol, ship.order(target, 1));
  const chart = speedProfile(course, J2000);
  const clock = playback(course);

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
