import { afterEach, describe, expect, it, vi } from 'vitest';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { type Order, type Result, planCourse } from '../lib/flight/navigation';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';

class Planner {
  static instances: Planner[] = [];
  onmessage!: (event: { data: Result }) => void;
  onerror!: () => void;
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

/** Two cores leave one worker, which solves the routes in turn. */
function launch(hardwareConcurrency: number | undefined = 2) {
  vi.stubGlobal('Worker', Planner);
  vi.stubGlobal('navigator', { hardwareConcurrency });
  const sim = new FlightSimulation(sol, 'earth', J2000);
  const nav = new Navigation(sim, () => {});
  return { sim, nav };
}

afterEach(() => {
  vi.unstubAllGlobals();
  Planner.instances.length = 0;
});

describe('a transfer her tank is too small for', () => {
  const refusal = { error: 'Insufficient fuel. Need 214.0 km/s Δv, have 213.9.', needed: 213.95 };
  const working = () => Planner.instances.filter((planner) => !planner.terminate.mock.calls.length);
  /** A game's helm, set to the 3 G of her last flight, with only the flight picked to solve. */
  function helm(eases = true) {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    const sim = new FlightSimulation(sol, 'earth', J2000);
    const nav = new Navigation(sim, () => {}, false, 'moon', true);
    nav.compareAll(false);
    nav.eases = eases;
    nav.plan('moon', 3);
    return nav;
  }

  it('is asked for again at 1 G, and says which setting it was eased from', () => {
    const nav = helm();
    expect(working()[0].order.drive).toBe(3);
    working()[0].onmessage({ data: refusal });
    // No refusal reaches the deck while there is 1 G to try.
    expect(nav.snapshot()).toMatchObject({ planning: true, course: null, error: '', drive: 1, easedFrom: 3 });
    expect(working().map((planner) => planner.order.drive)).toEqual([1]);
    working()[0].finish();
    expect(nav.course).toMatchObject({ target: 'moon', drive: 1 });
    expect(nav.snapshot()).toMatchObject({ error: '', drive: 1, easedFrom: 3 });
    expect(working()).toHaveLength(0);
  });

  it('leaves the setting as the captain had it when the plan is dropped, or her load or fuel changes', () => {
    const nav = helm();
    working()[0].onmessage({ data: refusal });
    nav.replan();
    expect(working().map((planner) => planner.order.drive)).toEqual([3]);
    expect(nav.snapshot().easedFrom).toBeUndefined();
    working()[0].onmessage({ data: refusal });
    nav.discard();
    expect(nav.snapshot()).toMatchObject({ planning: false, drive: 3, easedFrom: undefined });
  });

  it('is refused once 1 G takes more than she carries, with the Δv it needs', () => {
    const nav = helm();
    for (const drive of [3, 1]) {
      expect(working().map((planner) => planner.order.drive)).toEqual([drive]);
      working()[0].onmessage({ data: refusal });
    }
    expect(working()).toHaveLength(0);
    expect(nav.snapshot()).toMatchObject({ course: null, error: refusal.error, needed: 213.95, drive: 1 });
    // Any other trouble is told at once: a gentler engine would not help.
    nav.plan('mars', 3);
    working()[0].onmessage({ data: { error: 'No clear course.' } });
    expect(nav.snapshot()).toMatchObject({ error: 'No clear course.', needed: undefined, drive: 3 });
  });

  it('stays at the setting chosen on a deck without a game', () => {
    const nav = helm(false);
    working()[0].onmessage({ data: refusal });
    expect(working()).toHaveLength(0);
    expect(nav.snapshot()).toMatchObject({ error: refusal.error, drive: 3, easedFrom: undefined });
  });

  it('is eased for that world alone: the others keep the captain’s setting in the list', () => {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    const nav = new Navigation(new FlightSimulation(sol, 'earth', J2000), () => {}, false, 'moon', true);
    nav.eases = true;
    nav.plan('moon', 3);
    const asked: string[] = [];
    for (let busy, n = 0; (busy = working()[0]) && n < 60; n++) {
      const { target, drive } = busy.order;
      asked.push(target + ' ' + drive);
      busy.onmessage({ data: target === 'mars' && drive === 3 ? refusal : target === 'moon' ? { course: planCourse(sol, busy.order) } : { error: 'No clear course.' } });
    }
    expect(asked.filter((ask) => ask.startsWith('mars'))).toEqual(['mars 3', 'mars 1']);
    expect(asked.filter((ask) => ask.startsWith('moon'))).toEqual(['moon 3']);
    expect(nav.course).toMatchObject({ target: 'moon', drive: 3 });
    expect(nav.snapshot().easedFrom).toBeUndefined();
  });
});

describe('another way to fly the same trip', () => {
  function plotted() {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    const sim = new FlightSimulation(sol, 'earth', J2000);
    const nav = new Navigation(sim, () => {}, false, 'moon', true);
    nav.compareAll(false);
    nav.plan('moon', 1);
    Planner.instances.at(-1)!.finish();
    return { sim, nav };
  }

  it('is flown beside the plot, and becomes the plot only when it is taken', () => {
    const { nav } = plotted();
    const before = nav.course!;
    const plan = { nodes: [], duration: Math.round((before.arrival - before.departure) * 1.2) };
    let found: Result | undefined;
    nav.fly(before, { drive: 1, plan, delay: 0 }, (result) => { found = result; });
    const worker = Planner.instances.at(-1)!;
    expect(worker.order).toMatchObject({ target: 'moon', destinationSlot: before.slot, drive: 1, plan });
    worker.finish();
    if (!found || 'error' in found) throw new Error('No flight');
    expect(found.course.fuelUsed).toBeLessThan(before.fuelUsed);
    expect(nav.course).toBe(before);
    expect(nav.adopt(found.course)).toBe(true);
    expect(nav.course).toBe(found.course);
    expect(nav.snapshot().solvingBurns).toBe(false);
  });

  it('is refused once she has other fuel or goes elsewhere', () => {
    const { sim, nav } = plotted();
    const before = nav.course!;
    const other = { ...before, arrival: before.arrival + 60 };
    expect(nav.adopt({ ...other, slot: before.slot + 1 })).toBe(false);
    expect(nav.adopt({ ...other, target: 'mars' })).toBe(false);
    expect(nav.adopt({ ...other, startFuel: before.startFuel - 1 })).toBe(false);
    expect(nav.course).toBe(before);
    expect(nav.adopt(other)).toBe(true);
    expect(sim.phase).toBe('parked');
  });
});

describe('the flights to compare with', () => {
  const busy = () => Planner.instances.filter((planner) => !planner.terminate.mock.calls.length);

  it('solves only the flight picked until somebody looks at the others', () => {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', { hardwareConcurrency: 8 });
    const sim = new FlightSimulation(sol, 'earth', J2000);
    const nav = new Navigation(sim, () => {}, false, 'moon', true);
    nav.compareAll(false);
    nav.plan('moon', 1);
    expect(busy().map((planner) => planner.order.target)).toEqual(['moon']);
    // Another pick does not wait for the first one to land.
    nav.plan('mars', 1);
    expect(busy().map((planner) => planner.order.target)).toEqual(['moon', 'mars']);
    busy()[1].finish();
    expect(nav.course?.target).toBe('mars');
    expect(busy()).toHaveLength(1);
    // Her load changed: that one again, and no other.
    nav.replan();
    expect(busy().map((planner) => planner.order.target)).toEqual(['mars']);
    busy()[0].finish();
    expect(busy()).toHaveLength(0);
    expect(Object.keys(nav.snapshot().options)).toEqual(['mars']);

    // A chart opens: four side by side, each at another world, and Mars is not solved twice.
    nav.compareAll(true);
    const worlds = busy().map((planner) => planner.order.target);
    expect(new Set(worlds).size).toBe(4);
    expect(worlds).not.toContain('mars');
    // It closes: each hands in what it has and goes home.
    nav.compareAll(false);
    for (const planner of busy()) planner.finish();
    expect(busy()).toHaveLength(0);
    expect(Object.keys(nav.snapshot().options)).toHaveLength(5);
    nav.stopWorker();
  });

  it('sends a phone half the planners', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    launch(8);
    expect(Planner.instances).toHaveLength(2);
  });

  it('gives up on the flight picked alone when a planner fails', () => {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', { hardwareConcurrency: 8 });
    const nav = new Navigation(new FlightSimulation(sol, 'earth', J2000), () => {}, false, 'moon', true);
    nav.compareAll(false);
    nav.plan('moon', 1);
    Planner.instances[0].onerror();
    expect(Object.keys(nav.snapshot().options)).toEqual(['moon']);
    nav.compareAll(true);
    expect(busy()).toHaveLength(4);
    nav.stopWorker();
  });
});

describe('navigation orders', () => {
  it('schedules a checked slot without advancing time, keeps it while editing, and rejects stale choices', () => {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    const sim = new FlightSimulation(sol, 'earth', J2000);
    const nav = new Navigation(sim, () => {}, true, 'moon', true);
    Planner.instances[0].finish();
    const first = nav.course!;
    expect(nav.windowOrder(first)?.destinationSlot).toBe(first.slot);
    nav.schedule(first, 86400);
    expect(nav.execute()).toBe(false);
    Planner.instances.at(-1)!.finish();
    const later = nav.course!;
    const warm = Planner.instances.at(-1)!;
    expect(warm.terminate).not.toHaveBeenCalled();
    expect(later.departure).toBeGreaterThanOrEqual(86400);
    expect(later.schedule?.delay).toBe(86400);
    expect(sim.state.elapsed).toBe(0);
    nav.schedule(first, 3600);
    expect(nav.snapshot().solvingBurns).toBe(false);
    nav.tune(1.5);
    expect(Planner.instances.at(-1)).toBe(warm);
    expect(Planner.instances.at(-1)!.order.delay).toBe(86400);
    Planner.instances.at(-1)!.finish();
    nav.schedule(nav.course!, 0);
    Planner.instances.at(-1)!.finish();
    expect(nav.course?.schedule).toBeUndefined();
    expect(sim.clock.elapsed).toBe(0);
    nav.stopWorker();
    expect(warm.terminate).toHaveBeenCalledOnce();
  });

  it('locks launch while dragging and only submits the final maneuver configuration', () => {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    const sim = new FlightSimulation(sol, 'earth', J2000);
    const nav = new Navigation(sim, () => {}, true, 'moon', true);
    Planner.instances[0].finish();
    const prior = nav.course;
    vi.useFakeTimers();
    try {
      const count = Planner.instances.length;
      nav.tune(1, undefined, { nodes: [], window: 0 });
      nav.tune(1, undefined, { nodes: [], window: 3 });
      expect(nav.execute()).toBe(false);
      expect(nav.snapshot().solvingBurns).toBe(true);
      expect(Planner.instances).toHaveLength(count);
      vi.advanceTimersByTime(110);
      const job = Planner.instances.at(-1)!;
      expect(Planner.instances).toHaveLength(count + 1);
      expect(job.order.plan?.window).toBe(3);
      expect(job.order.destinationSlot).toBe(prior?.slot);
      job.onmessage({ data: { error: 'Unsafe exit' } });
      expect(nav.course).toBe(prior);
      expect(nav.execute()).toBe(false);
      nav.tune(1, undefined, { nodes: [] });
      nav.keepLastCourse();
      vi.advanceTimersByTime(110);
      expect(Planner.instances).toHaveLength(count + 1);
      expect(nav.snapshot().solvingBurns).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('only flies the latest matched burn plan and preserves the last course through rejected edits', () => {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', { hardwareConcurrency: 2 });
    const sim = new FlightSimulation(sol, 'earth', J2000);
    const nav = new Navigation(sim, () => {}, true, 'moon', true);
    Planner.instances[0].finish();
    const first = nav.course!;
    const before = structuredClone(sim.state);
    nav.tune(2);
    const stale = Planner.instances.at(-1)!;
    nav.tune(3);
    const latest = Planner.instances.at(-1)!;
    expect(stale.terminate).toHaveBeenCalledOnce();
    stale.onmessage({ data: { course: first } });
    expect(nav.execute()).toBe(false);
    expect(latest.order.destinationSlot).toBe(first.slot);
    latest.finish();
    const valid = nav.course;
    expect(valid?.drive).toBe(3);
    nav.tune(1, { burn: 1, coast: 1, brake: 1 });
    Planner.instances.at(-1)!.onmessage({ data: { error: 'too short' } });
    expect(nav.snapshot().tuning?.error).toBe('too short');
    expect(nav.course).toBe(valid);
    expect(nav.execute()).toBe(false);
    expect(sim.state).toEqual(before);
    nav.keepLastCourse();
    nav.scrub(0.5);
    expect(nav.snapshot().preview).toBe('coasting');
    nav.scrub(0);
    expect(nav.execute()).toBe(true);
    expect(sim.course).toBe(valid);
  });

  it('prepares other burn plans on spare workers and then applies one without solving it again', async () => {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', { hardwareConcurrency: 8 });
    const nav = new Navigation(new FlightSimulation(sol, 'earth', J2000), () => {}, true, 'moon', true);
    for (let busy; (busy = Planner.instances.find((w) => !w.terminate.mock.calls.length));) busy.finish();
    const plans = [{ nodes: [], share: 0.25 }, { nodes: [], share: 0.5 }];
    let rows: unknown[] = [];
    const count = Planner.instances.length;
    nav.compare(nav.course!, plans, (found) => { rows = found; });
    const ahead = Planner.instances.slice(count);
    expect(ahead.map(({ order }) => order.plan?.share)).toEqual([0.25, 0.5]);
    ahead[1].finish();
    expect(rows[0]).toBeUndefined();
    expect(rows[1]).toHaveProperty('course');
    nav.tune(nav.course!.drive, undefined, plans[1]);
    await Promise.resolve();
    expect(nav.snapshot().solvingBurns).toBe(false);
    expect(nav.course?.plan?.share).toBe(0.5);
    expect(Planner.instances).toHaveLength(count + 2);
    nav.stopWorker();
    for (const { terminate } of Planner.instances) expect(terminate).toHaveBeenCalledOnce();
  });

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

  it('inspects individual sidebar moments without entering playback or advancing the live clock', () => {
    const { nav, sim } = launch();
    Planner.instances[0].finish();
    const before = structuredClone(sim.state);
    const jd = sim.gravity.layout.jd;
    const course = nav.course!;
    expect(nav.snapshot(undefined, undefined, course.brake).preview).toBe('braking');
    expect(nav.snapshot(undefined, undefined, course.arrival).preview).toBe('arrived');
    expect(nav.snapshot(undefined, undefined, course.samples[0].elapsed).preview).toBeTruthy();
    expect(nav.forecasting).toBe(false);
    expect(nav.snapshot().preview).toBeNull();
    expect(sim.gravity.layout.jd).toBe(jd);
    expect(sim.state).toEqual(before);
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

describe('parallel planning', () => {
  const blocked = { data: { error: 'No clear route' } };
  const targets = () => Planner.instances.map(({ order }) => order.target);
  const sites = ['moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];

  it.each([
    [1, 1],
    [2, 1],
    [4, 2],
    [6, 4],
    [16, 4],
  ])('leaves room for the page on %i cores', (cores, workers) => {
    launch(cores);
    expect(Planner.instances).toHaveLength(workers);
  });

  it('assumes a small device when the browser hides its cores', () => {
    vi.stubGlobal('Worker', Planner);
    vi.stubGlobal('navigator', {});
    new Navigation(new FlightSimulation(sol, 'earth', J2000), () => {});
    expect(Planner.instances).toHaveLength(2);
  });

  it('starts with the selected target and solves every route exactly once', () => {
    const { nav } = launch(8);
    expect(targets()[0]).toBe('moon');
    const solved: string[] = [];
    // Finish the newest order first, so results arrive out of order.
    for (let running; (running = Planner.instances.filter((w) => !w.terminate.mock.calls.length)).length; ) {
      const worker = running.at(-1)!;
      solved.push(worker.order.target);
      worker.onmessage(blocked);
    }
    expect(solved.toSorted()).toEqual(sites.toSorted());
    expect(Object.keys(nav.snapshot().options).toSorted()).toEqual(sites.toSorted());
    expect(Planner.instances).toHaveLength(4);
    for (const { terminate } of Planner.instances) expect(terminate).toHaveBeenCalledOnce();
  });

  it('gives the next free worker a newly selected target, whichever worker that is', () => {
    const { nav } = launch(8);
    expect(targets()).not.toContain('neptune');
    nav.plan('neptune', 1);
    expect(Planner.instances).toHaveLength(4);
    Planner.instances[2].onmessage(blocked);
    expect(targets()[2]).toBe('neptune');
    Planner.instances[1].onmessage(blocked);
    expect(targets().filter((id) => id === 'neptune')).toHaveLength(1);
  });

  it('stops the whole set and ignores its late results when the drive changes', () => {
    const { nav } = launch(8);
    const old = [...Planner.instances];
    nav.plan('moon', 2);
    for (const worker of old) {
      expect(worker.terminate).toHaveBeenCalledOnce();
      worker.onmessage(blocked);
      worker.onerror();
    }
    expect(nav.snapshot().options).toEqual({});
    expect(Planner.instances).toHaveLength(8);
    expect(Planner.instances.slice(4).every(({ order }) => order.drive === 2)).toBe(true);
  });

  it('loses only one row to a failed worker, and settles the rest when none are left', () => {
    const { nav } = launch(8);
    const [first, second, ...others] = Planner.instances;
    const lost = second.order.target;
    second.onerror();
    expect(Object.keys(nav.snapshot().options)).toEqual([lost]);
    first.finish();
    expect(nav.course?.target).toBe('moon');
    expect(first.order.target).not.toBe('moon');
    for (const worker of [first, ...others]) worker.onerror();
    const { options } = nav.snapshot();
    expect(Object.keys(options).toSorted()).toEqual(sites.toSorted());
    expect(nav.course?.target).toBe('moon');
    expect(Object.values(options).filter((result) => 'error' in result)).toHaveLength(7);
  });

  it('settles every route when workers cannot start', () => {
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          throw new Error('Blocked');
        }
      },
    );
    vi.stubGlobal('navigator', { hardwareConcurrency: 8 });
    const nav = new Navigation(new FlightSimulation(sol, 'earth', J2000), () => {});
    expect(nav.snapshot().error).toContain('Planner unavailable');
    expect(Object.keys(nav.snapshot().options)).toHaveLength(sites.length);
  });
});
