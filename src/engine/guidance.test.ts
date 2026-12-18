import { afterEach, describe, expect, it, vi } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { type Order, type Result, planCourse } from '../lib/flight/navigation';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';

class Planner {
  static instances: Planner[] = [];
  onmessage!: (event: { data: Result }) => void;
  order!: Order;
  terminate = vi.fn();
  constructor() {
    Planner.instances.push(this);
  }
  postMessage(order: Order) {
    this.order = order;
  }
  finish() {
    this.onmessage({ data: { course: planCourse(sol, this.order) } });
  }
}

function launch() {
  vi.stubGlobal('Worker', Planner);
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const nav = new Navigation(sim, () => {});
  return { sim, nav };
}

afterEach(() => {
  vi.unstubAllGlobals();
  Planner.instances.length = 0;
});

describe('navigation orders', () => {
  it('ignores a late result after changing the drive and prioritizes the selected target', () => {
    const { nav } = launch();
    const [old] = Planner.instances;
    nav.plan('mars', 2);
    const current = Planner.instances[1];
    expect(old.terminate).toHaveBeenCalledOnce();
    old.finish();
    expect(nav.course).toBeNull();
    nav.plan('venus', 2);
    current.finish();
    expect(current.order.target).toBe('venus');
    current.finish();
    expect(nav.course).toMatchObject({ target: 'venus', drive: 2 });
    nav.plan('mars', 2);
    expect(nav.course).toMatchObject({ target: 'mars', drive: 2 });
  });

  it('previews the flip and arrival without changing the execution state or clock', () => {
    const { nav, sim } = launch();
    Planner.instances[0].finish();
    const before = structuredClone(sim.state);
    const jd = sim.gravity.layout.jd;
    nav.scrub(0.5);
    expect(nav.snapshot()).toMatchObject({ preview: 'coasting', burn: 0, paused: true });
    const course = nav.course!;
    nav.scrub((course.flip + course.brake) / 2 / course.arrival);
    expect(nav.snapshot()).toMatchObject({ preview: 'flipping', burn: 0 });
    nav.scrub(1);
    expect(nav.snapshot().altitude).toBeCloseTo(nav.course!.altitude, 3);
    expect(sim.gravity.layout.jd).toBe(jd);
    nav.execute();
    expect(sim.state).toEqual(before);
    expect(sim.clock.paused).toBe(false);
    expect(nav.snapshot().preview).toBeNull();
  });

  it('pauses, resumes and replays previews independently of the fleet', () => {
    const { nav, sim } = launch();
    Planner.instances[0].finish();
    const before = structuredClone(sim.state);
    const fuel = sim.fuel;
    nav.togglePreview();
    nav.advancePreview(4);
    const stopped = nav.snapshot().state.elapsed;
    expect(nav.snapshot()).toMatchObject({ preview: 'coasting', previewPlaying: true, paused: true });
    nav.togglePreview();
    nav.advancePreview(2);
    expect(nav.snapshot().state.elapsed).toBe(stopped);
    nav.togglePreview();
    nav.advancePreview(1);
    expect(nav.snapshot().state.elapsed).toBeGreaterThan(stopped);
    nav.advancePreview(30);
    expect(nav.snapshot()).toMatchObject({ preview: 'arrived', previewPlaying: false });
    nav.togglePreview();
    nav.advancePreview(1);
    expect(nav.snapshot().preview).toBe('accelerating');
    nav.scrub(0.5);
    expect(nav.previewPlaying).toBe(false);
    nav.togglePreview();
    nav.plan('venus', 2);
    expect(nav.snapshot()).toMatchObject({ preview: null, previewPlaying: false });
    expect(sim.clock.elapsed).toBe(0);
    expect(sim.state).toEqual(before);
    expect(sim.fuel).toBe(fuel);
  });

  it('preserves a paused order through a failed replan and cancellation', () => {
    const { nav, sim } = launch();
    Planner.instances[0].finish();
    nav.execute();
    sim.clock.advance(0.1);
    const prior = sim.course;
    nav.plan('mars', 1);
    expect(sim.clock.paused).toBe(true);
    Planner.instances[1].onmessage({ data: { error: 'No clear route' } });
    expect(nav.snapshot().error).toBe('No clear route');
    nav.execute();
    expect(sim.clock.paused).toBe(true);
    nav.discard();
    expect(nav.course).toBe(prior);
    expect(nav.target).toBe('moon');
  });
});
