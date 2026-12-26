import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { clipLine } from './helm-chart';
import { courseInk, courseLines } from './helm-course';
import { ShipSession } from './ship-session';
import { livingSol } from '../lib/world/system';
import { Propagator, subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { burnFrame } from '../lib/flight/hand-helm';
import { predictCourse } from '../lib/flight/course-ahead';
import { J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';

const box = { left: 0, right: 100, top: 0, bottom: 100 };
describe('a line followed no farther than the chart', () => {
  it('keeps a line that lies within it', () => {
    const points = [{ x: 10, y: 10 }, { x: 50, y: 10 }, { x: 50, y: 90 }];
    expect(clipLine(points, box)).toEqual([{ from: 0, points }]);
  });
  it('cuts one at the edges, and knows how far along each part begins', () => {
    const runs = clipLine([{ x: -1e7, y: 50 }, { x: 1e7, y: 50 }, { x: 1e7, y: 60 }, { x: 40, y: 60 }], box);
    expect(runs).toHaveLength(2);
    expect(runs[0].from).toBeCloseTo(1e7, 3);
    expect(runs[0].points[0].x).toBeCloseTo(0, 3);
    expect(runs[0].points.at(-1)!.x).toBeCloseTo(100, 3);
    expect(runs[1].points.at(-1)).toEqual({ x: 40, y: 60 });
  });
  it('drops one that passes it by', () => {
    expect(clipLine([{ x: -50, y: -10 }, { x: 200, y: -10 }], box)).toEqual([]);
  });
});

const look = new Propagator(livingSol, J2000);
const index = (id: string) => look.layout.indexOf(id);
const norm = (v: Vec3) => Math.hypot(...v);
// Aurora adrift on the station orbit of a world, some minutes on, with a push along it.
function adrift(site: string, minutes = 0, push = 0) {
  const sim = new FlightSimulation(livingSol, site, J2000);
  sim.castOff(null);
  const g = sim.gravity;
  const state = g.coast(structuredClone(sim.state), minutes * 60);
  g.seek(state.elapsed);
  const r = subtract(state.position, g.position(3 * index(site)));
  const v = subtract(state.velocity, g.velocity(3 * index(site), state.elapsed));
  const { prograde } = burnFrame(r, v);
  state.velocity = state.velocity.map((x, i) => x + push * prograde[i]) as Vec3;
  return { sim, state };
}
const course = (site: string, minutes: number, push: number) => {
  const { sim, state } = adrift(site, minutes, push);
  return predictCourse(look, state, index(site), sim.references);
};

describe('the way ahead made ready for a chart', () => {
  it('joins the path out of the Moon to the one round Earth, seen from Earth', () => {
    const ink = courseInk(look.layout, course('moon', 0, 0.5));
    expect(ink.trace?.host).toBe('earth');
    expect(ink.legs[0].own.host).toBe('earth');
    expect(ink.legs[0].carried).toBeUndefined();
    expect(norm(subtract(ink.trace!.points.at(-1)!, ink.legs[0].own.points[0]))).toBeLessThan(0.01);
    // The Moon is marked where she lets go of it.
    expect(ink.ghosts).toHaveLength(1);
    expect(ink.ghosts[0]).toMatchObject({ leg: 0, host: 'earth', name: 'Moon', why: 'leave' });
  });

  it('keeps a pass both about the Moon and as Earth sees it', () => {
    const ink = courseInk(look.layout, course('earth', 128, 2.12));
    const [pass, after] = ink.legs;
    expect(pass.own.host).toBe('moon');
    expect(pass.carried?.host).toBe('earth');
    expect(norm(subtract(pass.carried!.points.at(-1)!, after.own.points[0]))).toBeLessThan(0.01);
    const ghost = ink.ghosts.find((item) => item.why === 'pass')!;
    const low = pass.marks.find((mark) => mark.elapsed === pass.flyby!.elapsed)!;
    expect(ghost.elapsed).toBe(pass.flyby!.elapsed);
    expect(norm(subtract(low.carried!, ghost.at))).toBeCloseTo(norm(low.at), 6);
    const [line, round] = courseLines(ink, 0);
    expect(line.tone).toBe('gain');
    expect(line.text).toMatch(/^Past the Moon at [\d,]+ km in \d\.\d d$/);
    expect(line.detail).toMatch(/^turns \d+° · gains 0\.\d\d km\/s$/);
    expect(round.text).toBe('Round Earth');
  });
});

describe('the helm at the Moon', () => {
  function atMoon() {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
    onTestFinished(() => clock.mockRestore());
    const session = new ShipSession(() => {}, J2000);
    session.castOff();
    const { state } = adrift('moon');
    session.ship.setFlight(state, session.ship.fuel);
    return { session, clock };
  }

  it('draws where a burn would take her with the clock held and the drive dark', () => {
    const { session } = atMoon();
    session.ship.clock.paused = true;
    const before = structuredClone(session.ship.state);
    expect(session.helmInk()!.whatIf).toBeUndefined();
    const up = session.helmInk(undefined, 0, undefined, true, { axis: 'prograde', g: 0.2 })!.whatIf!;
    expect(up).toMatchObject({ host: 'moon', end: 'orbit', note: 'held 1 min · 118 m/s' });
    expect(up.text).toMatch(/^High point /);
    const down = session.helmInk(undefined, 0, undefined, true, { axis: 'retrograde', g: 1 })!.whatIf!;
    expect(down).toMatchObject({ end: 'impact', text: 'Falls to the Moon' });
    const out = session.helmInk(undefined, 0, undefined, true, { axis: 'prograde', g: 1 })!.whatIf!;
    expect(out).toMatchObject({ end: 'escape', text: 'Leaves for Earth' });
    expect(session.ship.state).toEqual(before);
    expect(session.ship.freeFlight?.burn).toBeUndefined();
  });

  it('plots with a share of each frame while she burns, and all of it once it is cut', () => {
    const { session, clock } = atMoon();
    // Every step of a flight ahead takes a twentieth of a ms, and nothing else any.
    let ms = 0;
    clock.mockImplementation(() => ms);
    const step = Propagator.prototype.step;
    const steps = vi.spyOn(Propagator.prototype, 'step').mockImplementation(function (this: Propagator, ...given) {
      if (this !== session.ship.gravity) ms += 0.05;
      return step.apply(this, given);
    });
    onTestFinished(() => steps.mockRestore());
    let frames = 0;
    const frame = () => {
      ms = ++frames * (1000 / 60);
      const from = ms;
      session.advance(1 / 60);
      const { whatIf } = session.helmInk()!;
      return { took: ms - from, path: session.helmPicture()!.path, whatIf };
    };
    frame();
    session.burn({ axis: 'prograde', g: 1 });
    const first = frame();
    // It is not known yet where the burn leads, and nothing is said of it.
    expect(first.whatIf).toBeUndefined();
    const flown = Array.from({ length: 300 }, frame);
    expect(Math.max(...flown.map(({ took }) => took))).toBeLessThan(3.6);
    // Five seconds of it: the path and the outcome are both kept up.
    expect(new Set(flown.map(({ path }) => path)).size).toBeGreaterThan(10);
    expect(new Set(flown.map(({ whatIf }) => whatIf)).size).toBeGreaterThan(8);
    expect(flown.slice(30).every(({ whatIf }) => whatIf)).toBe(true);
    expect(session.ship.state.elapsed - flown.at(-1)!.path.from).toBeLessThan(1);
    // Cut in the middle of a plot, what is drawn is where she is.
    session.burn();
    const cut = session.ship.state.elapsed;
    expect(frame().path.from).toBe(cut);
  });

  it('draws the course she is on once the drive is cut, and not one from a moment before', () => {
    const { session, clock } = atMoon();
    session.burn({ axis: 'prograde', g: 1 });
    for (let n = 0; n < 60 * 30; n++) session.advance(1 / 30);
    clock.mockReturnValue(1000);
    session.helmPicture();
    // Cut and held within the tenth of a second a burning path is kept for.
    clock.mockReturnValue(1050);
    session.advance(1 / 30);
    session.burn();
    session.ship.clock.paused = true;
    const { path, ahead } = session.helmPicture()!;
    expect(path.from).toBe(session.ship.state.elapsed);
    expect(path.end).toBe('escape');
    expect(ahead.legs[0].name).toBe('Earth');
    expect(session.helmReach(1)).toBeGreaterThan(300_000);
    expect(session.helmReach(9)).toBeUndefined();
  });
});
