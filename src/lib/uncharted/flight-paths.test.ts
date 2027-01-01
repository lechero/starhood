import { beforeAll, describe, expect, it } from 'vitest';
import { beltSite, flightSystem } from '../flight/ship-belt';
import { planCourse, stationAt, type Course, type Order, type Result } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { livingSol } from '../world/system';
import { candidates, distinct, findPaths, hopDrives, hopSays, pipSays, pipsPick, type Change, type FlightPath, type Question } from './flight-paths';
import { massOf, newGame } from './game';
import { cr, DAY, type Game } from './types';

const jd = 2_461_423.5;
const game: Game = { ...newGame(1), upgrades: { drive: 3 as const }, at: 0, fuel: 12_000 };
/** Her berth at Mars, and the planner behind Pip's questions. */
function trip(to: string, fuel = 12_000) {
  const slot = beltSite('mars')?.slot ?? 0;
  const base = {
    epoch: jd, state: stationAt(new Propagator(livingSol, jd), 'mars', 0, [0, 0, 0], slot).state, origin: 'mars', target: to,
    longCoast: false, fuel, mass: massOf(game), stationSlot: slot, constantDrive: true, destinationSlot: beltSite(to)?.slot,
  };
  return (change: Change): Result => {
    const order = { ...base, ...change } as Order;
    try {
      return { course: planCourse(flightSystem(order), order) };
    } catch (error) {
      return { error: (error as Error).message, needed: (error as { needed?: number }).needed };
    }
  };
}
const flown = (fly: (change: Change) => Result, question: Question) => {
  let found: FlightPath[] = [];
  const queue: (() => void)[] = [];
  const asked: Change[] = [];
  const stop = findPaths(question, (change, done) => {
    asked.push(change);
    queue.push(() => done(fly(change)));
    return () => {};
  }, (paths) => { found = paths; });
  const first = found;
  while (queue.length) queue.shift()!();
  stop();
  return { first, found, asked };
};
const of = (paths: FlightPath[], kind: FlightPath['kind']) => paths.find((path) => path.kind === kind)!;

describe('the ways Pip finds from Mars to Ceres on a full tank', () => {
  let course: Course, paths: FlightPath[], first: FlightPath[];
  beforeAll(() => {
    const fly = trip('ceres');
    const standard = fly({ drive: 1, delay: 0 });
    if ('error' in standard) throw new Error(standard.error);
    course = standard.course;
    ({ found: paths, first } = flown(fly, { game, course, epoch: jd, waits: true }));
  }, 60_000);

  it('names them before they are flown, and hands over only flights she can make', () => {
    expect(first.length).toBeGreaterThan(2);
    expect(first.every((path) => !path.course)).toBe(true);
    for (const { course: flight, quote } of paths) {
      expect(flight!.target).toBe('ceres');
      expect(quote!.fuelUsed).toBeLessThan(course.startFuel);
      expect(quote!.blocked).toBeUndefined();
    }
  });
  it('gets there sooner for more fuel, and later for less', () => {
    const [standard, fast, saver] = (['standard', 'fast', 'saver'] as const).map((kind) => of(paths, kind).quote!);
    expect(fast.arrival).toBeLessThan(standard.arrival - 4 * DAY);
    expect(fast.fuelUsed).toBeGreaterThan(standard.fuelUsed);
    expect(saver.fuelUsed).toBeLessThan(standard.fuelUsed * 0.6);
    expect(saver.arrival).toBeGreaterThan(standard.arrival);
  });
  it('calls a flight the cheapest only where the planner agrees', () => {
    const least = Math.min(...paths.map(({ quote }) => quote!.cost!));
    const cheap = of(paths, 'cheap');
    if (cheap) expect(cheap.quote!.cost).toBe(least);
    const pick = of(paths, pipsPick(paths)!);
    expect(pick.exposed).toBe(0);
    expect(pick.quote!.cost).toBe(least);
    expect(pipSays(pick, paths)).toContain(cr(least));
  });
  it('tells what each brings, and that the soft push glows beyond the patrols', () => {
    for (const path of paths) expect(pipSays(path, paths)).not.toMatch(/undefined|NaN/);
    expect(pipSays(of(paths, 'fast'), paths)).toMatch(/days sooner/);
    expect(pipSays(of(paths, 'saver'), paths)).toMatch(/save \d\.\d\st.*days later.*beyond the patrols/);
    expect(pipSays(first[0], first)).toMatch(/in my head/);
  });
  it('leaves out what comes too late for the job, and says so of the usual one', () => {
    const due = of(paths, 'standard').quote!.arrival - 2 * DAY;
    const asked = candidates({ game, course, epoch: jd, due, waits: true });
    expect(asked.saver === undefined || asked.saver.plan!.duration! < (due - course.departure)).toBe(true);
    expect(asked.fast).toBeDefined();
    expect(asked.window).toBeUndefined();
    const late = { ...of(paths, 'standard'), quote: { ...of(paths, 'standard').quote!, late: true } };
    expect(pipSays(late, paths)).toMatch(/Too late for our delivery\.$/);
    expect(pipsPick([late])).toBeUndefined();
  });
});

it('offers the pull of the world next door only where there is one, and flies past it', () => {
  const fly = trip('earth');
  const standard = fly({ drive: 1, delay: 0 });
  if ('error' in standard) throw new Error(standard.error);
  const { found } = flown(fly, { game, course: standard.course, epoch: jd, waits: false });
  const sling = of(found, 'sling');
  if (sling) expect(sling.course!.flyby?.body).toBe('moon');
  expect(of(found, 'window')).toBeUndefined();
}, 60_000);

it('gives a flight that runs short a little longer, and drops it when that does not help', () => {
  const fly = trip('ceres');
  const standard = fly({ drive: 1, delay: 0 });
  if ('error' in standard) throw new Error(standard.error);
  const question = { game, course: standard.course, epoch: jd, waits: false };
  const { found, asked } = flown((change) => (change.plan ? { error: 'Insufficient fuel.', needed: 300 } : standard), question);
  expect(found.map((path) => path.kind)).toEqual(['standard']);
  const fast = candidates(question).fast!;
  const tries = asked.filter((change) => change.drive === fast.drive && change.plan?.duration && change.plan.duration >= fast.plan!.duration! && change.plan.duration < fast.plan!.duration! * 1.27);
  expect(tries.length).toBeGreaterThanOrEqual(4);
}, 60_000);

it('shows one flight once, and none she may not make', () => {
  const quote = { arrival: 30 * DAY, departure: 0, seconds: 30 * DAY, wait: 0, fuelUsed: 8_000, cost: 900 } as FlightPath['quote'];
  const path = (kind: FlightPath['kind'], more: object = {}): FlightPath => ({ kind, change: { drive: 1, delay: 0 }, exposed: 0, quote: { ...quote!, ...more } });
  expect(distinct([path('standard'), path('fast', { seconds: 30.5 * DAY })]).map((p) => p.kind)).toEqual(['standard']);
  expect(distinct([path('standard'), path('saver', { seconds: 60 * DAY, fuelUsed: 3_000, blocked: 'No stores.' })]).map((p) => p.kind)).toEqual(['standard']);
  expect(distinct([path('standard'), path('cheap', { seconds: 50 * DAY, fuelUsed: 5_000, cost: 950 })]).map((p) => p.kind)).toEqual(['standard']);
  expect(distinct([path('standard'), path('sling')]).map((p) => p.kind)).toEqual(['standard', 'sling']);
});

it('compares the whole Gs she is rated for on a hop, and her limit', () => {
  expect(hopDrives([1])).toEqual([1]);
  expect(hopDrives([1, 1.5, 2, 2.5])).toEqual([1, 2, 2.5]);
  expect(hopDrives([1, 1.5, 2, 2.5, 3])).toEqual([1, 2, 3]);
  const hops = [{ drive: 1, seconds: 1558, fuelKg: 600 }, { drive: 3, seconds: 904, fuelKg: 1_100 }];
  expect(hopSays(hops[0], hops)).toMatch(/easy 1 G/);
  expect(hopSays(hops[1], hops)).toBe('11 minutes sooner at 3 G, for 0.5\u00a0t more.');
});
