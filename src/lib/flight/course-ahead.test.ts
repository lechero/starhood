import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { burnAhead, burnAheadSteps, carryAt, predictCourse, predictCourseSteps } from './course-ahead';
import { availableDeltaV } from './fuel';
import { burnFrame, orbitOf, predictPath } from './hand-helm';
import { Propagator, subtract, type State } from './propagator';
import { FlightSimulation } from './simulation';

const norm = (v: Vec3) => Math.hypot(...v);
const look = new Propagator(sol, J2000);
const world = (id: string) => look.layout.indexOf(id);

function adrift(site: string) {
  const sim = new FlightSimulation(sol, site, J2000);
  expect(sim.castOff(null)).toBe(true);
  return sim;
}
// A state of a coast after some minutes, with a push along the orbit at once.
function pushed(sim: FlightSimulation, id: string, minutes: number, deltaV: number): State {
  const g = sim.gravity;
  const state = g.coast(structuredClone(sim.state), sim.state.elapsed + minutes * 60);
  g.seek(state.elapsed);
  const r = subtract(state.position, g.position(3 * world(id)));
  const v = subtract(state.velocity, g.velocity(3 * world(id), state.elapsed));
  const { prograde } = burnFrame(r, v);
  state.velocity = state.velocity.map((x, i) => x + deltaV * prograde[i]) as Vec3;
  return state;
}
// Out of the yard's orbit and past the Moon: one push, at the right minute.
const slingshot = (sim: FlightSimulation) => pushed(sim, 'earth', 128, 2.12);

describe('the way ahead past the world that holds her', () => {
  it('is the helm path alone while the orbit holds', () => {
    const sim = adrift('moon');
    const course = predictCourse(look, sim.state, world('moon'), sim.references);
    expect(course.legs).toHaveLength(1);
    expect(course.legs[0]).toEqual(predictPath(look, sim.state, world('moon'), sim.references));
    expect(course.flybys).toEqual([]);
  });

  it('goes on about Earth where it leaves the Moon, with no break between', () => {
    const sim = adrift('moon');
    const state = pushed(sim, 'moon', 0, 0.5);
    const { legs } = predictCourse(look, state, world('moon'), sim.references);
    expect(legs[0].end).toBe('escape');
    expect(legs[1].host).toBe(world('earth'));
    expect(legs[1].from).toBe(legs[0].times.at(-1));
    // Seen from Earth, the end of the one is the start of the other.
    const out = legs[0].points.at(-1)!.map((x, i) => x + legs[0].carry!.at(-1)![i]) as Vec3;
    expect(norm(subtract(out, legs[1].points[0]))).toBeLessThan(0.01);
  });

  it('bends past the Moon and says what the pass gives her', () => {
    const sim = adrift('earth');
    const { legs, flybys } = predictCourse(look, slingshot(sim), world('earth'), sim.references);
    expect(legs.slice(0, 3).map((leg) => leg.host)).toEqual(['earth', 'moon', 'earth'].map(world));
    const [pass] = flybys;
    expect(pass).toMatchObject({ leg: 1, host: world('moon'), parent: world('earth') });
    expect(pass.altitude).toBeGreaterThan(0);
    expect(pass.turn).toBeGreaterThan(20);
    expect(pass.gain).toBeCloseTo(pass.after - pass.before, 12);
    expect(pass.gain).toBeGreaterThan(0.2);
    expect(norm(pass.at) - 1737.4).toBeCloseTo(pass.altitude, 0);
    // What she gains shows in the orbit about Earth she comes out on.
    const mu = look.mu[world('earth')];
    const [before, after] = [legs[0].start, legs[2].start].map((fix) => orbitOf(fix.r, fix.v, mu, 6371));
    expect(after.period).toBeGreaterThan(before.period);
  });

  it('agrees with the pass she then flies', () => {
    const sim = adrift('earth');
    const start = slingshot(sim);
    const [pass] = predictCourse(look, start, world('earth'), sim.references).flybys;
    sim.setFlight(structuredClone(start), sim.fuel);
    sim.clock.paused = false;
    // The clock as the deck runs it, in uneven strides, to the moment of the low point.
    for (let n = 1; n <= 37; n++) {
      sim.clock.elapsed = start.elapsed + ((pass.elapsed - start.elapsed) * n) / 37;
      sim.sync();
    }
    sim.gravity.seek(sim.state.elapsed);
    const there = subtract(sim.state.position, sim.gravity.position(3 * world('moon')));
    expect(norm(subtract(there, pass.at))).toBeLessThan(25);
    expect(sim.reference.id).toBe('moon');
  });

  it('reads where a world is between two fixes of a leg', () => {
    const sim = adrift('moon');
    const leg = predictPath(look, sim.state, world('moon'), sim.references);
    const t = (leg.times[4] + leg.times[5]) / 2;
    look.seek(t);
    const there = subtract(look.position(3 * world('moon')), look.position(3 * world('earth')));
    expect(norm(subtract(carryAt(leg, t), there))).toBeLessThan(1);
    expect(carryAt(leg, leg.from)).toEqual(leg.carry![0]);
    expect(carryAt(leg, leg.times.at(-1)! + 1)).toEqual(leg.carry!.at(-1));
  });
});

describe('a burn looked at before it is lit', () => {
  const bow = (sim: FlightSimulation) => sim.attitude.forward.toArray() as Vec3;
  const from = (axis: 'prograde' | 'retrograde', g: number, seconds = 60) => {
    const sim = adrift('moon');
    return { sim, ahead: burnAhead(look, sim.state, sim.fuel, { axis, g }, seconds, sim.references, bow(sim)) };
  };

  it('raises the far side of a lunar orbit, and lets go of the Moon with enough', () => {
    const cruise = from('prograde', 0.2).ahead!;
    expect(cruise.course.legs[0].end).toBe('orbit');
    const high = cruise.course.legs[0].marks.find((mark) => mark.kind === 'apoapsis')!;
    expect(high.altitude).toBeGreaterThan(3500);
    const full = from('prograde', 1).ahead!;
    expect(full.course.legs[0].end).toBe('escape');
    expect(full.course.legs[1].host).toBe(world('earth'));
  });

  it('brings her down with a retrograde one, and counts the thrust and not the turn', () => {
    const { ahead } = from('retrograde', 1);
    expect(ahead!.course.legs[0].end).toBe('impact');
    // A minute at one g, though she comes half way round first.
    expect(ahead!.deltaV).toBeGreaterThan(0.58);
    expect(ahead!.deltaV).toBeLessThan(0.6);
  });

  it('comes out the same a step at a time, taken in turns on one cursor', () => {
    const sim = adrift('moon');
    const leaving = pushed(sim, 'moon', 0, 0.5);
    const burn = { axis: 'prograde', g: 1 } as const;
    const course = predictCourse(look, leaving, world('moon'), sim.references);
    const ahead = burnAhead(look, sim.state, sim.fuel, burn, 60, sim.references, bow(sim));
    const jobs = [
      predictCourseSteps(look, leaving, world('moon'), sim.references),
      burnAheadSteps(look, sim.state, sim.fuel, burn, 60, sim.references, bow(sim)),
    ] as const;
    const steps = [0, 0];
    const answers = jobs.map(() => undefined as unknown);
    for (let left = 2; left; ) {
      jobs.forEach((job, i) => {
        if (answers[i]) return;
        const step = job.next();
        // Someone else reads the sky in between.
        look.seek(86400 * (i + 1));
        steps[i]++;
        if (step.done) left -= (answers[i] = step.value) ? 1 : 0;
      });
    }
    expect(answers).toEqual([course, ahead]);
    // Fine enough to be put down at the end of any frame.
    expect(Math.min(...steps)).toBeGreaterThan(100);
  });

  it('burns another ship on her own mass, and no longer than her tank lasts', () => {
    const sim = adrift('moon');
    const burn = { axis: 'prograde', g: 1 } as const;
    const light = { dryKg: 2000, tankKg: 400, cargoKg: 0 };
    const held = (seconds: number, mass?: typeof light) =>
      burnAhead(look, sim.state, 1, burn, seconds, sim.references, bow(sim), undefined, mass)!.deltaV;
    // A kilogram of fuel, burned until it is gone.
    expect(held(600)).toBeCloseTo(availableDeltaV(1), 6);
    expect(held(600, light)).toBeCloseTo(availableDeltaV(1, light), 6);
    expect(held(600, light)).toBeGreaterThan(4 * held(600));
  });

  it('leaves the flight as it was, and is nothing without fuel', () => {
    const { sim } = from('prograde', 1);
    const before = structuredClone(sim.state);
    burnAhead(look, sim.state, sim.fuel, { axis: 'normal', g: 1 }, 60, sim.references, bow(sim));
    expect(sim.state).toEqual(before);
    expect(burnAhead(look, sim.state, 0, { axis: 'normal', g: 1 }, 60, sim.references, bow(sim))).toBeUndefined();
  });
});
