import { AU_KM } from '../astro/constants';
import { LOW_DRIVES } from '../flight/controls';
import { propellant } from '../flight/fuel';
import { companion, type BurnPlan } from '../flight/maneuvers';
import { MAX_DELAY, norm, type Course, type Result } from '../flight/navigation';
import { ratesAt } from './anchorages';
import { heads, wagesPerDay } from './crew';
import { expensesAt } from './jobs';
import { windowQuote, type Quote } from './launch-windows';
import { leg as crossing, paced } from './legs';
import { PATROLLED_AU } from './raiders';
import { exposedSeconds, thermalProfile } from './thermal';
import { townOn } from './towns';
import { cr, DAY, type Game } from './types';
import { sheet } from './upgrades';

// The ways Pip finds to fly one trip. An estimate runs through hundreds of
// departure days, lengths and engine settings in a moment: where both worlds
// will be, how fast each of them goes, and what the burns weigh. The best of
// each kind then goes to the planner, which steers it through the gravity of
// every world and out of the turning orbit she is berthed on. Only what the
// planner has flown is shown.

export type PathKind = 'standard' | 'fast' | 'cheap' | 'saver' | 'window' | 'sling';
export interface Change {
  drive: number;
  /** Seconds to stay at the berth first. */
  delay: number;
  plan?: BurnPlan;
}
export interface FlightPath {
  kind: PathKind;
  change: Change;
  /** Nothing while the planner is at it. */
  course?: Course;
  quote?: Quote;
  /** Seconds with a hot engine past the patrols, where raiders look for one. */
  exposed: number;
}
export interface Question {
  game: Game;
  /** The flight plotted now: where she starts, what she weighs, where she goes. */
  course: Course;
  epoch: number;
  /** When a job has to be there, in voyage seconds. */
  due?: number;
  /** Whether she may stay at the berth for a better day. */
  waits: boolean;
}

/** The estimate leaves out the climb from the berth and the way down. */
const WELLS = 1.06;
/** Of the fuel aboard. The fastest flight leaves her this much to dock and to change her mind. */
const SPEND = 0.92;
/** Days to look ahead for a better one, in voyage days from now. */
const waitingDays = Array.from({ length: 20 }, (_, i) => 3 * (i + 1)).filter((day) => day * DAY <= MAX_DELAY);
const lengths = [0.55, 0.65, 0.75, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.3];

function estimator({ game, course, epoch, due }: Question) {
  const { origin, target, samples, startFuel, mass } = course;
  const now = samples[0].elapsed;
  const jd = epoch + now / DAY;
  const rates = ratesAt(game, origin);
  const wages = wagesPerDay(game), people = heads(game);
  const usual = crossing(origin, target, jd).days * DAY;
  const limit = (sheet(game).provisionsDays / (townOn(target) ? 1 : 2)) * DAY;
  const fuel = (seconds: number, drive: number, delay: number) => {
    const deltaV = paced(origin, target, jd + delay / DAY, seconds, drive);
    return deltaV === undefined ? Infinity : propellant(startFuel, deltaV * WELLS, mass, drive);
  };
  const cost = (seconds: number, drive: number) => {
    const kg = fuel(seconds, drive, 0);
    if (!rates || !Number.isFinite(kg)) return kg;
    const e = expensesAt(rates, seconds / DAY, kg, wages, people);
    return e.fuel + e.wages + e.provisions;
  };
  const inTime = (seconds: number, delay: number) =>
    seconds < limit && (due === undefined || now + delay + seconds < due - DAY / 2);
  return { usual, fuel, cost, inTime, budget: startFuel * SPEND };
}

/** What to ask the planner, by kind. */
export function candidates(question: Question): Partial<Record<PathKind, Change>> {
  const { game, course, waits } = question;
  const { usual, fuel, cost, inTime, budget } = estimator(question);
  const rated = sheet(game).drives;
  // A long burn shows from afar. Past the patrols Pip keeps them short, unless fuel is all that counts.
  const far = [course.samples[0], course.samples.at(-1)!].some(({ position }) => norm(position) > PATROLLED_AU * AU_KM);
  const low = [...LOW_DRIVES];
  const quiet = far ? rated : [...low, ...rated];
  const flight = (seconds: number, drive: number): Change =>
    ({ drive, delay: 0, plan: { nodes: [], duration: Math.round(seconds) } });

  const quickest = (drives: number[]) => {
    let found: { seconds: number; drive: number } | undefined;
    for (const drive of drives) {
      let short = 0, long = usual * 3;
      if (fuel(long, drive, 0) > budget) continue;
      for (let i = 0; i < 14; i++) {
        const seconds = (short + long) / 2;
        if (fuel(seconds, drive, 0) > budget) short = seconds;
        else long = seconds;
      }
      if (!found || long < found.seconds * 0.98) found = { seconds: long, drive };
    }
    return found && inTime(found.seconds, 0) ? found : undefined;
  };
  const fast = quickest(quiet) ?? quickest(low);

  const best = (measure: (seconds: number, drive: number) => number, drives: number[]) => {
    let found: { seconds: number; drive: number; value: number } | undefined;
    for (const k of lengths) for (const drive of drives) {
      const seconds = usual * k;
      if (!inTime(seconds, 0) || fuel(seconds, drive, 0) > budget) continue;
      const value = measure(seconds, drive);
      if (!found || value < found.value) found = { seconds, drive, value };
    }
    return found;
  };
  const cheap = best(cost, quiet) ?? best(cost, low);
  const saver = best((seconds, drive) => fuel(seconds, drive, 0), low);
  // Both worlds go round the Sun. A wait is offered where their places then save her a good part of the fuel.
  const direct = fuel(usual, 1, 0);
  const better = waits ? waitingDays.map((day) => ({ day, kg: fuel(usual, 1, day * DAY) }))
    .filter(({ day, kg }) => kg < direct * 0.88 && inTime(usual, day * DAY))
    .sort((a, b) => a.kg - b.kg)[0] : undefined;
  return {
    standard: { drive: 1, delay: 0 },
    fast: fast && flight(fast.seconds, fast.drive),
    cheap: cheap && flight(cheap.seconds, cheap.drive),
    saver: saver && flight(saver.seconds, saver.drive),
    window: better && { ...flight(usual, 1), delay: better.day * DAY },
    sling: course.ports?.release?.rate && companion(course.origin, course.target) ? { drive: 1, delay: 0, plan: { nodes: [], assist: true } } : undefined,
  };
}

const order: PathKind[] = ['standard', 'fast', 'cheap', 'saver', 'window', 'sling'];
const near = (a: number, b: number, part: number) => Math.abs(a - b) <= part * Math.max(a, b);
/** Two kinds can come to one flight. */
function same(a: Quote, b: Quote) {
  return near(a.seconds, b.seconds, 0.04) && near(a.fuelUsed, b.fuelUsed, 0.06) && Math.abs(a.wait - b.wait) < DAY;
}

/** What a flight comes to in money, where she pays for it at a port. */
const price = ({ quote }: FlightPath) => quote!.cost ?? quote!.fuelUsed;
/** Whether no other flight costs less. Only the ones flown count: an estimate named them, and the planner has the last word. */
const least = (path: FlightPath, paths: readonly FlightPath[]) => paths.every((other) => !other.quote || price(other) >= price(path));

/** The flights found so far, without repeats or any she could not fly. */
export function distinct(paths: readonly FlightPath[]) {
  const kept: FlightPath[] = [];
  for (const path of paths) {
    const { quote } = path;
    if (quote && path.kind === 'cheap' && !least(path, paths.filter((other) => !other.quote?.blocked))) continue;
    // Past another world is a way of its own, whatever it comes to.
    if (quote && (quote.blocked || (path.kind !== 'sling' && kept.some((other) => other.quote && same(quote, other.quote))))) continue;
    kept.push(path);
  }
  return kept;
}

/** The one Pip would fly: on time for the job, and the cheapest of those. */
export function pipsPick(paths: readonly FlightPath[]) {
  const open = paths.filter(({ quote }) => quote && !quote.blocked);
  const timely = open.filter(({ quote }) => !quote!.late);
  const quiet = timely.filter(({ exposed }) => !exposed);
  const sure = quiet.length ? quiet : timely;
  return sure.sort((a, b) => price(a) - price(b) || a.quote!.arrival - b.quote!.arrival)[0]?.kind;
}

/** Have the planner fly every kind. `publish` is called with each one that lands. Returns a way to stop. */
export function findPaths(question: Question, fly: (change: Change, done: (result: Result) => void) => () => void, publish: (paths: FlightPath[]) => void) {
  const { game, course, due } = question;
  const asked = candidates(question);
  const rating = sheet(game).drives.at(-1)!;
  const found = new Map<PathKind, FlightPath>();
  const stops = new Map<PathKind, () => void>();
  const tell = () => { publish(distinct(order.flatMap((kind) => found.get(kind) ?? []))); };
  const ask = (kind: PathKind, change: Change, tries: number) => {
    found.set(kind, { kind, change, exposed: 0 });
    stops.set(kind, fly(change, (result) => {
      if ('course' in result) {
        const exposed = result.course.drive < 1
          ? exposedSeconds(result.course, thermalProfile(result.course, rating).visible, PATROLLED_AU) : 0;
        found.set(kind, { kind, change, course: result.course, quote: windowQuote(game, course, result.course, due), exposed });
      } else if (result.needed !== undefined && tries && change.plan?.duration) {
        // The climb took more than the estimate had it: give her a little longer.
        return ask(kind, { ...change, plan: { ...change.plan, duration: Math.round(change.plan.duration * 1.08) } }, tries - 1);
      } else found.delete(kind);
      tell();
    }));
  };
  for (const kind of order) if (asked[kind]) ask(kind, asked[kind], 3);
  tell();
  return () => { for (const stop of stops.values()) stop(); };
}

const tonnes = (kg: number) => (kg / 1000).toFixed(1) + ' t';
const days = (seconds: number) => {
  const n = Math.round(seconds / DAY);
  return n >= 2 ? n + ' days' : Math.max(1, Math.round(seconds / 3600)) + ' h';
};
/** What a path brings beside the usual run, in Pip's words. */
export function pipSays(path: FlightPath, paths: readonly FlightPath[]) {
  const { kind, course, quote, exposed } = path;
  if (!course || !quote) return 'I’m flying this one in my head, Captain.';
  const usual = paths.find((other) => other.kind === 'standard')?.quote;
  const sooner = usual ? usual.arrival - quote.arrival : 0;
  const saved = usual ? usual.fuelUsed - quote.fuelUsed : 0;
  const left = tonnes(course.startFuel - quote.fuelUsed) + ' left in the tank.';
  const than = (word: string) => (Math.abs(sooner) < 3600 ? '' : days(Math.abs(sooner)) + (sooner > 0 ? ' sooner' : ' later') + word);
  const say = () => {
    switch (kind) {
      case 'standard':
        return quote.wait > 900 ? 'A short push, a long coast. We leave in ' + days(quote.wait) + ', when our orbit points the right way.' : 'A short push, a long coast, then the brakes.';
      case 'fast':
        return 'As fast as our fuel allows' + (than('') && ': ' + than('')) + ', ' + left;
      case 'cheap':
        return 'Fuel, food and wages come to ' + cr(quote.cost ?? 0) + ', the least of all' + (than('') && ', and ' + than('')) + '.';
      case 'saver':
        return 'A soft push and a longer coast' + (saved > 0 ? ' save ' + tonnes(saved) : '') + (than('') && ', ' + than('')) + '.';
      case 'window':
        return 'Wait ' + days(quote.wait) + ': the worlds stand better then' + (saved > 0 ? ', and we save ' + tonnes(saved) : '') + '.';
      case 'sling': {
        const by = course.flyby;
        return (by ? 'Past ' + (by.body === 'moon' ? 'the Moon' : 'Earth') + ', whose pull turns us ' + by.turn.toFixed(0) + '°' : 'Past the world next door') +
          (usual && Math.abs(saved) >= 50 ? ', for ' + tonnes(Math.abs(saved)) + (saved > 0 ? ' less fuel' : ' more fuel') : '') + '.';
      }
    }
  };
  if (quote.blocked) return quote.blocked;
  if (quote.late) return say() + ' Too late for our delivery.';
  const bargain = kind !== 'cheap' && quote.cost && paths.length > 1 && paths.every((other) => other.quote) && least(path, paths)
    ? ' At ' + cr(quote.cost) + ' all told, the cheapest too.' : '';
  return say() + bargain + (exposed > 1800 ? ' Our engine glows for ' + days(exposed) + ' beyond the patrols.' : '');
}

/** The thrusts worth comparing on a hop round one world: each whole G she is rated for, and her limit. */
export const hopDrives = (rated: readonly number[]) => rated.filter((g, i) => Number.isInteger(g) || i === rated.length - 1);
export interface Hop {
  drive: number;
  seconds: number;
  fuelKg: number;
}
/** What the harder push of a hop brings beside the gentlest. */
export function hopSays(hop: Hop, hops: readonly Hop[]) {
  const easy = hops[0];
  if (hop === easy) return 'An easy ' + hop.drive + ' G. Nobody spills their tea.';
  const sooner = Math.round((easy.seconds - hop.seconds) / 60);
  return (sooner > 0 ? sooner + ' min sooner' : 'No sooner') + ' at ' + hop.drive + ' G, for ' + tonnes(Math.max(0, hop.fuelKg - easy.fuelKg)) + ' more.';
}
