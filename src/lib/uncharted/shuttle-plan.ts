import type { Captain } from './captains';
import { captainOf } from './captains';
import { note } from './money';
import { WINDOW_DAYS } from './jobs';
import { isShuttle } from './ship';
import { bookingOf, localRuns, takeOff, type Run } from './shuttle';
import { BURN_MARGIN, MAX_PLAN, runsOf, shuttleSeconds } from './shuttle-roster';
import { homePort, tradeQuote } from './shipboard';
import { townOn, towns } from './towns';
import { cr, DAY, dayOf, did, no, type Did, type Game, type GoodsId, type PlannedRun, type TownId } from './types';

// The flight plan of the shuttles. A captain books runs before she is there,
// or while every boat is out, and the plan flies them by itself: each run
// takes the boat and the pilot who have it home first. Where a burn is set,
// nothing leaves that is not back in its cradle a quarter of an hour before.

export interface PlannedFlight { run: PlannedRun; cradle: number; pilot?: string; since: number; until: number }
export type Miss = 'burn' | 'late' | 'boat';
export interface PlannedMiss { run: PlannedRun; why: Miss }
export interface FlightPlan { flights: PlannedFlight[]; misses: PlannedMiss[] }

const opens = (run: PlannedRun) => run.posted * DAY * (run.slot.startsWith('lift/') ? WINDOW_DAYS : 1);
export const netOf = (run: Pick<PlannedRun, 'gross' | 'fuel'>) => run.gross - run.fuel;
export const planFor = (game: Pick<Game, 'plan'>, town?: TownId) => (game.plan ?? []).filter((run) => run.town === town);

/** Every boat and every pilot with the second they are free, those in flight among them. */
function hands(game: Game, from: number) {
  const runs = runsOf(game);
  const ready = (until: number[]) => Math.max(from, ...until);
  const boats = game.craft.flatMap((craft, cradle) => isShuttle(craft.kind) && !craft.away
    ? [{ cradle, lark: craft.kind === 'lark', free: ready(runs.filter((r) => r.cradle === cradle).map((r) => r.until)) }] : []);
  const pilots = game.crew.filter((mate) => mate.station === 'pilot').sort((a, b) => b.skill - a.skill).map((mate) => mate.id);
  const mining = game.craft.filter((craft) => craft.away);
  const people = [...pilots, undefined].filter((id) => !mining.some((craft) => craft.away!.pilot === id))
    .slice(0, Math.max(0, 1 + pilots.length - mining.length))
    .map((id) => ({ id, free: ready(runs.filter((r) => r.pilot === id).map((r) => r.until)) }));
  return { boats, people };
}

/** Who flies what, and when. `burn` is the second she leaves: all of them are home before it. */
export function flightPlan(game: Game, plan: readonly PlannedRun[], from = game.at, burn = game.leaves): FlightPlan {
  const { boats, people } = hands(game, Math.max(from, game.busy?.until ?? 0));
  const flights: PlannedFlight[] = [], misses: PlannedMiss[] = [];
  for (const run of plan) {
    let best: { boat: (typeof boats)[number]; mate: (typeof people)[number]; since: number; until: number } | undefined;
    for (const boat of boats) {
      if (boat.lark && run.manifest.pods) continue;
      for (const mate of people) {
        const since = Math.max(boat.free, mate.free, opens(run));
        const until = since + shuttleSeconds(game, boat.cradle, mate.id, run.hours);
        if (!best || until < best.until || (until === best.until && boat.lark && !best.boat.lark)) best = { boat, mate, since, until };
      }
    }
    if (!best) misses.push({ run, why: 'boat' });
    else if (best.since >= run.by) misses.push({ run, why: 'late' });
    else if (burn !== undefined && best.until + BURN_MARGIN > burn) misses.push({ run, why: 'burn' });
    else {
      best.boat.free = best.mate.free = best.until;
      flights.push({ run, cradle: best.boat.cradle, pilot: best.mate.id, since: best.since, until: best.until });
    }
  }
  return { flights, misses };
}

/** Where the plan is made for: a port, or a captain's ship, and when she is there. */
export interface Ahead { town: TownId; at: number; alongside?: string }
/** The save as it will stand on arrival, as far as the local board cares. */
export function atArrival(game: Game, ahead: Ahead): Game {
  const day = dayOf(ahead.at);
  return {
    ...game, at: ahead.at, world: towns[ahead.town].world, inPort: !ahead.alongside, leaves: undefined,
    busy: undefined, meeting: undefined, hail: undefined,
    call: ahead.alongside ? undefined : { town: ahead.town, since: ahead.at, berthPaid: false, rounds: 0 },
    shuttle: { day, served: game.shuttle?.day === day ? game.shuttle.served : [], runs: [], receipts: [] },
  };
}

/** The work in reach: here and now, or on arrival. */
export const runsIn = (game: Game, ahead?: Ahead, alongside?: Captain): Run[] =>
  ahead ? localRuns(atArrival(game, ahead), captainOf(ahead.alongside)) : localRuns(game, alongside);

const placed = (game: Game, ahead?: Ahead) => ahead ? atArrival(game, ahead) : game;
const townHere = (game: Game, ahead?: Ahead, alongside?: Captain) =>
  ahead?.town ?? (alongside ? homePort(alongside) : game.call?.town);

/** When a run would be back if it were booked now, behind everything that is booked already. */
export function fits(game: Game, run: Run, ahead?: Ahead, burn = ahead ? undefined : game.leaves) {
  const there = placed(game, ahead);
  const booking = bookingOf(run);
  const { flights, misses } = flightPlan(there, [...planFor(game, run.town), booking], there.at, burn);
  return { flight: flights.find((f) => f.run === booking), miss: misses.find((m) => m.run === booking)?.why };
}

/** Write runs in the plan. What can leave this minute does, whether the clock runs or not. */
function booked(game: Game, runs: PlannedRun[], ahead?: Ahead, alongside?: Captain): Game {
  const next = { ...game, plan: [...game.plan ?? [], ...runs] };
  return ahead ? next : flyPlan(next, { here: townHere(game, undefined, alongside) }, game.at);
}
/** Book one run. It leaves by itself as soon as a boat and a pilot are free, or when she is there. */
export function bookRun(game: Game, id: string, ahead?: Ahead, alongside?: Captain): Did {
  if (!game.craft.some((craft) => isShuttle(craft.kind))) return no('Buy a shuttle at Highport, Shackleton or Phobos Yard to fly local runs.');
  if ((game.plan?.length ?? 0) >= MAX_PLAN) return no(MAX_PLAN + ' runs are booked. Fly one or give one back first.');
  const run = runsIn(game, ahead, alongside).find((offer) => offer.id === id);
  if (!run) return no('That run has changed. Check the latest board.');
  const { miss } = fits(game, run, ahead);
  if (miss) return no(missSay[miss]);
  return did(booked(game, [bookingOf(run)], ahead, alongside));
}
export const missSay: Record<Miss, string> = {
  burn: 'It would not be back before the burn.',
  late: 'Every boat is busy until after the offer ends.',
  boat: 'None of our boats can take it. Freight needs a Wren.',
};

/** Give a booked run back. Nobody minds before it is flown. */
export function giveBack(game: Game, index: number): Game {
  const plan = game.plan?.filter((_, i) => i !== index);
  return plan?.length ? { ...game, plan } : without(game, 'plan');
}
function without<K extends 'plan' | 'leaves'>(game: Game, key: K): Game {
  if (!(key in game)) return game;
  const { [key]: _, ...rest } = game;
  return rest as Game;
}

/** What Pip would book: the best pay for an hour first, until the boats or the window are full. */
export function bestPlan(game: Game, ahead?: Ahead, alongside?: Captain, burn = ahead ? undefined : game.leaves): PlannedRun[] {
  const town = townHere(game, ahead, alongside);
  if (!town) return [];
  const there = placed(game, ahead);
  const before = planFor(game, town);
  const room = MAX_PLAN - (game.plan?.length ?? 0);
  const offers = runsIn(game, ahead, alongside).sort((a, b) => b.net / b.hours - a.net / a.hours);
  const picked: PlannedRun[] = [];
  for (const run of offers) {
    for (let n = 0; n < run.left && picked.length < room; n++) {
      const booking = bookingOf(run);
      if (flightPlan(there, [...before, ...picked, booking], there.at, burn).misses.some((m) => m.run === booking)) break;
      picked.push(booking);
    }
  }
  return picked;
}
export const bookBest = (game: Game, ahead?: Ahead, alongside?: Captain, burn?: number): Did => {
  const picked = bestPlan(game, ahead, alongside, burn);
  return picked.length ? did(booked(game, picked, ahead, alongside)) : no('Nothing more fits.');
};

/** Where she is and where she is bound, as the plan cares. */
export interface PlanFacts {
  /** The port she lies at, or the home port of the ship she lies beside. */
  here?: TownId;
  /** The world she has just reached, or the one a crossing under way ends at. Work anywhere else is given back. */
  only?: string;
}
const given = (game: Game, gone: readonly PlannedRun[], why: string) => gone.length
  ? note(game, (gone.length === 1 ? 'The booked run ' + gone[0].route : gone.length + ' booked runs at ' + towns[gone[0].town].name) + ' went back: ' + why)
  : game;

/** Drop what can no longer be flown, and send what can leave now. `from` is when the clock last looked. */
export function flyPlan(game: Game, { here, only }: PlanFacts, from: number): Game {
  if (!game.plan?.length) return game;
  let next = game;
  const keep = (gone: (run: PlannedRun) => boolean, why: string) => {
    const lost = next.plan!.filter(gone);
    if (lost.length) next = given({ ...next, plan: next.plan!.filter((run) => !gone(run)) }, lost, why);
  };
  if (only) keep((run) => towns[run.town].world !== only, here ? 'she is at ' + towns[here].name + '.' : 'she is bound for ' + (townOn(only)?.name ?? 'another place') + '.');
  keep((run) => run.by <= from, 'the offer ended.');
  if (here && !next.meeting && !next.busy) {
    const { flights } = flightPlan(next, planFor(next, here), from);
    for (const { run, cradle, pilot, since, until } of flights) {
      if (since > next.at) continue;
      next = { ...next, plan: next.plan!.filter((other) => other !== run) };
      const captain = run.order && captainOf(run.manifest.captain);
      if (captain && (tradeQuote(next, captain, run.order!.split('/').at(-1) as GoodsId)?.left ?? 0) < run.manifest.pods) {
        next = given(next, [run], captain.name + ' has no such order any more.');
        continue;
      }
      next = takeOff(next, run, { cradle, pilot, since, seconds: until - since });
      // The captain's own shore boat flies it, and the port's launch brings them home.
      if (next.call) next = { ...next, call: { ...next.call, portLaunch: true } };
      next = note(next, next.craft[cradle].name + ' is away · ' + run.route + ' · +' + cr(netOf(run)) + ' after fuel');
    }
  }
  return next.plan!.length ? next : without(next, 'plan');
}

/** The burn she waits for, as the deck tells it. */
export const waitsFor = (game: Game, leaves?: number): Game =>
  leaves === game.leaves ? game : leaves === undefined ? without(game, 'leaves') : { ...game, leaves };
