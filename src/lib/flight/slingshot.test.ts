import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { G } from './controls';
import { predictCourse } from './course-ahead';
import { availableDeltaV } from './fuel';
import { burnFrame } from './hand-helm';
import { Propagator, subtract, type State } from './propagator';
import { FlightSimulation } from './simulation';
import {
  DarkCoast,
  correctSteps,
  departSteps,
  nearestSteps,
  passOf,
  swingWorlds,
  type PassWish,
  type SwingAnswer,
  type SwingPlan,
} from './slingshot';
import { atOnce } from './steps';

const look = new Propagator(sol, J2000);
const world = (id: string) => look.layout.indexOf(id);
const [earth, moon] = ['earth', 'moon'].map(world);

// Aurora cast off from the yard, on the clock as the deck runs it.
function adrift(site = 'earth') {
  const sim = new FlightSimulation(sol, site, J2000);
  expect(sim.castOff(null)).toBe(true);
  sim.clock.paused = false;
  return sim;
}
const bow = (sim: FlightSimulation) => sim.attitude.forward.toArray() as Vec3;
const craft = (sim: FlightSimulation) => ({ fuel: sim.fuel, bow: bow(sim) });
const wish = (more: Partial<PassWish> = {}): PassWish => ({ world: moon, side: 'behind', altitude: 10_000, ...more });
const depart = (sim: FlightSimulation, asked: PassWish, last?: SwingPlan) =>
  atOnce(departSteps(look, new DarkCoast(look, sim.state), craft(sim), sim.state.elapsed, asked, sim.references, last));
const planned = (answer: SwingAnswer) => {
  if ('reason' in answer) throw new Error(answer.reason);
  return answer;
};
// The clock in strides no longer than `stride`, up to a moment.
function run(sim: FlightSimulation, until: number, stride: number) {
  while (sim.clock.elapsed < until - 1e-9) {
    sim.clock.elapsed = Math.min(until, sim.clock.elapsed + stride);
    sim.sync();
  }
}
/** Fly a plan as the captain does: light the drive, watch what is spent, and let go. */
function flown(sim: FlightSimulation, plan: SwingPlan, late = 0) {
  run(sim, plan.start, 41.7);
  const full = availableDeltaV(sim.fuel);
  const left = () => plan.seconds + late - (full - availableDeltaV(sim.fuel)) / (plan.burn.g * G);
  sim.setBurn(plan.burn);
  while (left() > 1e-6) run(sim, sim.clock.elapsed + Math.min(1 / 6, Math.max(1e-4, left())), 1);
  sim.setBurn();
  look.seek(sim.state.elapsed);
  const host = look.orbitalHost(sim.state.position, sim.references) ?? 0;
  return passOf(predictCourse(look, sim.state, host, sim.references), moon);
}
const correct = (sim: FlightSimulation, asked: PassWish, pass: number) =>
  atOnce(correctSteps(look, { ...craft(sim), state: sim.state }, asked, sim.references, pass));

describe('a slingshot out of the orbit she is on', () => {
  it('finds a pass of the Moon from the yard, and the burn flown by hand gives it', () => {
    const sim = adrift();
    const before = structuredClone(sim.state);
    const plan = planned(depart(sim, wish()));
    expect(sim.state).toEqual(before);
    expect(plan).toMatchObject({ kind: 'depart', reached: true, lap: 0, burn: { axis: 'prograde', g: 1 } });
    expect(plan.start).toBeGreaterThan(sim.state.elapsed);
    expect(plan.deltaV).toBeCloseTo(plan.seconds * G, 6);
    expect(plan.deltaV).toBeGreaterThan(2);
    expect(plan.deltaV).toBeLessThan(2.3);
    expect(Math.abs(plan.pass.altitude - 10_000)).toBeLessThan(100);
    expect(plan.pass.turn).toBeGreaterThan(30);
    expect(plan.pass.gain).toBeGreaterThan(0.3);
    expect(plan.course.legs.slice(0, 3).map((leg) => leg.host)).toEqual([earth, moon, earth]);
    const real = flown(sim, plan)!;
    expect(Math.abs(real.altitude - plan.pass.altitude)).toBeLessThan(400);
    expect(real.gain).toBeCloseTo(plan.pass.gain!, 1);
  });

  it('gains behind the Moon and loses ahead of it, and bends less farther out', () => {
    const sim = adrift();
    const behind = planned(depart(sim, wish({ altitude: 20_000 })));
    const ahead = planned(depart(sim, wish({ altitude: 20_000, side: 'ahead' })));
    const wide = planned(depart(sim, wish({ altitude: 40_000 })));
    expect(behind.pass.gain).toBeGreaterThan(0);
    expect(ahead.pass.gain).toBeLessThan(0);
    for (const plan of [behind, ahead]) expect(Math.abs(plan.pass.altitude - 20_000)).toBeLessThan(200);
    expect(wide.pass.turn).toBeLessThan(behind.pass.turn!);
  });

  it('waits for the Moon to come to her plane where a low pass needs it', () => {
    const sim = adrift();
    const low = planned(depart(sim, wish({ altitude: 1000 })));
    expect(low.lap).toBeGreaterThan(3);
    expect(low.reached).toBe(true);
    // Held to the next time round, it comes as near as it can and says so.
    const soon = planned(depart(sim, wish({ altitude: 1000, lap: 0 })));
    expect(soon).toMatchObject({ lap: 0, reached: false });
    expect(soon.pass.altitude).toBeGreaterThan(1500);
    expect(soon.offPlane).toBeGreaterThan(low.offPlane);
  });

  it('gets there sooner on a longer burn, and leaves later on a later time round', () => {
    const sim = adrift();
    const slow = planned(depart(sim, wish({ altitude: 30_000, lap: 0, haste: 0.1 })));
    const fast = planned(depart(sim, wish({ altitude: 30_000, lap: 0, haste: 0.6 })));
    const later = planned(depart(sim, wish({ altitude: 30_000, lap: 2, haste: 0.1 })));
    expect(fast.seconds).toBeGreaterThan(slow.seconds + 10);
    expect(fast.pass.elapsed - fast.start).toBeLessThan(slow.pass.elapsed - slow.start - 86_400);
    expect((later.start - slow.start) / slow.every).toBeCloseTo(2, 1);
  });

  it('keeps the time round and the burn when only the pass is moved', () => {
    const sim = adrift();
    const plan = planned(depart(sim, wish({ altitude: 12_000 })));
    const moved = planned(depart(sim, wish({ altitude: 16_000 }), plan));
    expect(moved).toMatchObject({ lap: plan.lap, haste: plan.haste, reached: true });
    expect(Math.abs(moved.start - plan.start)).toBeLessThan(600);
  });

  it('never plans to strike the Moon, whatever is asked', () => {
    const plan = planned(depart(adrift(), wish({ altitude: -900 })));
    expect(plan.pass.hits).toBe(false);
    expect(plan.pass.altitude).toBeGreaterThan(60);
  });

  it('burns no harder than the plant can give, and longer for it', () => {
    const sim = adrift();
    const under = (most: number) =>
      atOnce(departSteps(look, new DarkCoast(look, sim.state), { ...craft(sim), most }, 0, wish(), sim.references));
    const plan = planned(under(0.2));
    expect(plan.burn.g).toBe(0.2);
    expect(plan.seconds).toBeGreaterThan(900);
    expect(plan.reached).toBe(true);
    expect(under(0.02)).toEqual({ reason: 'The drive cannot give the thrust for it just now' });
  });

  it('says why there is none', () => {
    const sim = adrift();
    const dry = atOnce(
      departSteps(look, new DarkCoast(look, sim.state), { fuel: 40, bow: bow(sim) }, 0, wish(), sim.references),
    );
    expect(dry).toEqual({ reason: expect.stringMatching(/^The way to the Moon takes 2\.\d km\/s\. Her tank holds 1\.0$/) });
    // Already on her way out for good.
    const state = structuredClone(sim.state);
    look.seek(0);
    const r = subtract(state.position, look.position(3 * earth));
    const v = subtract(state.velocity, look.velocity(3 * earth, 0));
    state.velocity = state.velocity.map((x, i) => x + 4 * burnFrame(r, v).prograde[i]) as Vec3;
    const leaving = atOnce(departSteps(look, new DarkCoast(look, state), craft(sim), 0, wish(), sim.references));
    expect(leaving).toEqual({ reason: expect.stringMatching(/^She is leaving Earth|^She does not stay about Earth/) });
  });

  it('is worked out in steps too short to hold up a frame', () => {
    const sim = adrift();
    const work = departSteps(look, new DarkCoast(look, sim.state), craft(sim), 0, wish(), sim.references);
    // What a step costs is counted in moves of the ephemeris, which do not depend on the machine.
    const { layout } = look;
    const move = layout.updatePositions;
    let moves = 0;
    let most = 0;
    layout.updatePositions = function (jd) {
      moves++;
      return move.call(this, jd);
    };
    try {
      for (let step = work.next(); !step.done; step = work.next()) {
        most = Math.max(most, moves);
        moves = 0;
      }
    } finally {
      layout.updatePositions = move;
    }
    // A step of a flight takes some ten.
    expect(most).toBeLessThan(160);
  });
});

describe('a touch on the way to a pass', () => {
  it('brings back a burn that was let go of late', () => {
    const sim = adrift();
    const plan = planned(depart(sim, wish()));
    const off = flown(sim, plan, 1.5);
    expect(Math.abs((off?.altitude ?? 0) - 10_000)).toBeGreaterThan(1000);
    let pass = off?.elapsed ?? plan.pass.elapsed;
    let real = off;
    for (let n = 0; n < 2; n++) {
      run(sim, sim.clock.elapsed + 3 * 3600, 900);
      const touch = planned(correct(sim, wish(), pass));
      expect(touch.kind).toBe('correct');
      expect(touch.deltaV).toBeLessThan(0.08);
      real = flown(sim, { ...touch, start: sim.clock.elapsed });
      pass = real!.elapsed;
    }
    expect(Math.abs(real!.altitude - 10_000)).toBeLessThan(900);
    expect(real!.gain).toBeGreaterThan(0.3);
  });

  it('lifts a course that comes down on the Moon to a pass of it', () => {
    const sim = adrift();
    // A course aimed at the Moon itself: the pass of a plan, brought in below the ground.
    const plan = planned(depart(sim, wish({ altitude: 1000 })));
    flown(sim, plan);
    run(sim, sim.clock.elapsed + 12 * 3600, 900);
    const course = predictCourse(look, sim.state, earth, sim.references);
    const start = sim.state;
    look.seek(start.elapsed);
    const frame = burnFrame(
      subtract(start.position, look.position(3 * earth)),
      subtract(start.velocity, look.velocity(3 * earth, start.elapsed)),
    );
    const doomed = Object.values(frame)
      .flatMap((way) => [-12, -6, 6, 12].map((push): State => ({
        ...structuredClone(start),
        velocity: start.velocity.map((x, i) => x + (push / 1000) * way[i]) as Vec3,
      })))
      .find((state) => passOf(predictCourse(look, state, earth, sim.references), moon)?.hits)!;
    expect(doomed).toBeDefined();
    const pass = passOf(course, moon)!;
    const near = atOnce(nearestSteps(look, structuredClone(doomed), moon, doomed.elapsed + 86_400, doomed.elapsed + 10 * 86_400))!;
    expect(near.altitude).toBeLessThan(0);
    sim.setFlight(structuredClone(doomed), sim.fuel);
    const touch = planned(correct(sim, wish({ altitude: 3000 }), pass.elapsed));
    expect(touch.pass.hits).toBe(false);
    expect(Math.abs(touch.pass.altitude - 3000)).toBeLessThan(400);
    const real = flown(sim, touch)!;
    expect(real.hits).toBe(false);
    expect(Math.abs(real.altitude - 3000)).toBeLessThan(500);
  });
});

describe('the worlds a pass can be planned of', () => {
  it('is the Moon from Earth, none from the Moon, and about the Sun only one she meets', () => {
    const sim = adrift();
    expect(swingWorlds(look, earth, sim.references)).toEqual([moon]);
    expect(swingWorlds(look, moon, sim.references)).toEqual([]);
    expect(swingWorlds(look, 0, sim.references)).toEqual([]);
    const course = { legs: [{ host: 0 }, { host: world('venus') }], flybys: [] } as never;
    expect(swingWorlds(look, 0, sim.references, course)).toEqual([world('venus')]);
  });
});
