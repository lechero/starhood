import type { Captain } from './captains';
import { captainOf } from './captains';
import { note } from './money';
import { WINDOW_DAYS } from './jobs';
import { isShuttle } from './ship';
import { bookingOf, localRuns, settleShuttle, takeOff, type Run } from './shuttle';
import { dropOf, endsOf, linkedSeconds, linkSaves } from './shuttle-flight';
import { BURN_MARGIN, MAX_PLAN, runsOf, shuttleSeconds } from './shuttle-roster';
import { homePort, tradeQuote } from './shipboard';
import { townOn, towns } from './towns';
import { cr, DAY, dayOf, did, no, type Did, type Game, type GoodsId, type PlannedRun, type TownId } from './types';

// The flight plan of the shuttles. A captain books runs before she is there,
// or while every boat is out, and the plan flies them by itself: each run
// takes the boat and the pilot who have it home first. Where a burn is set,
// nothing leaves that is not back in its cradle a quarter of an hour before.
//
// Runs link. A boat that unloads where the next load waits goes straight on
// with it, and is spared half a round trip. The plan pulls such a run forward
// by itself, so what counts is which runs are booked, and not in what order.

export interface PlannedFlight {
  run: PlannedRun; cradle: number; pilot?: string; since: number; until: number;
  /** It begins where the boat has just unloaded. */
  linked?: boolean;
  /** The boat does not come home from it. This is when she would have. */
  onward?: number;
  /** How many seconds sooner the boat is home for the link. */
  sooner?: number;
}
export type Miss = 'burn' | 'late' | 'boat' | 'push';
export interface PlannedMiss { run: PlannedRun; why: Miss }
export interface FlightPlan { flights: PlannedFlight[]; misses: PlannedMiss[] }

const opens = (run: PlannedRun) => run.posted * DAY * (run.slot.startsWith('lift/') ? WINDOW_DAYS : 1);
/** A rush call goes before everything that is booked. */
const isRush = (run: PlannedRun) => run.slot.includes('/rush');
const inOrder = (before: readonly PlannedRun[], runs: readonly PlannedRun[]) =>
  [...runs.filter(isRush), ...before, ...runs.filter((run) => !isRush(run))];
export const netOf = (run: Pick<PlannedRun, 'gross' | 'fuel'>) => run.gross - run.fuel;
export const planFor = (game: Pick<Game, 'plan'>, town?: TownId) => (game.plan ?? []).filter((run) => run.town === town);

/** Where and when a boat in the air has unloaded, and who flies her. */
interface Drop { place: string; at: number; pilot?: string; home: number; flight?: PlannedFlight }
interface Boat { cradle: number; lark: boolean; free: number; drop?: Drop }
/** Every boat and every pilot with the second they are free, those in flight among them. */
function hands(game: Game, from: number) {
  const runs = runsOf(game);
  const dropped = (cradle: number): Drop | undefined => {
    const trip = runs.find((r) => r.cradle === cradle && !r.onward);
    const at = trip?.manifest && dropOf(trip);
    return at !== undefined && at >= from ? { place: endsOf({ manifest: trip!.manifest! })[1], at, pilot: trip!.pilot, home: trip!.until } : undefined;
  };
  const ready = (until: number[]) => Math.max(from, ...until);
  const boats = game.craft.flatMap((craft, cradle): Boat[] => isShuttle(craft.kind) && !craft.away
    ? [{ cradle, lark: craft.kind === 'lark', free: ready(runs.filter((r) => r.cradle === cradle).map((r) => r.until)), drop: dropped(cradle) }] : []);
  const pilots = game.crew.filter((mate) => mate.station === 'pilot').sort((a, b) => b.skill - a.skill).map((mate) => mate.id);
  const mining = game.craft.filter((craft) => craft.away);
  const people = [...pilots, undefined].filter((id) => !mining.some((craft) => craft.away!.pilot === id))
    .slice(0, Math.max(0, 1 + pilots.length - mining.length))
    .map((id) => ({ id, free: ready(runs.filter((r) => r.pilot === id).map((r) => r.until)) }));
  return { boats, people };
}

/** Who flies what, and when. `burn` is the second she leaves: all of them are home before it. */
export function flightPlan(game: Game, plan: readonly PlannedRun[], from = game.at, burn = game.leaves): FlightPlan {
  const linked = schedule(game, plan, from, burn, true);
  if (!linked.misses.length || !linked.flights.some((flight) => flight.linked)) return linked;
  // A run pulled forward must not cost another its place.
  const plain = schedule(game, plan, from, burn, false);
  return plain.misses.length <= linked.misses.length ? plain : linked;
}
function schedule(game: Game, plan: readonly PlannedRun[], from: number, burn: number | undefined, pull: boolean): FlightPlan {
  const { boats, people } = hands(game, Math.max(from, game.busy?.until ?? 0));
  const flights: PlannedFlight[] = [], misses: PlannedMiss[] = [];
  const queue = [...plan];
  const follows = (run: PlannedRun, boat: Boat) => !!boat.drop && !game.busy && endsOf(run)[0] === boat.drop.place &&
    !(boat.lark && run.manifest.pods) && opens(run) <= boat.drop.at && boat.drop.at < run.by;
  /** Straight on from where the boat unloads, with the pilot who sits in her. */
  function onward(run: PlannedRun, boat: Boat) {
    const { at, pilot, home } = boat.drop!;
    const round = shuttleSeconds(game, boat.cradle, pilot, run.hours);
    const until = at + linkedSeconds(round);
    return { boat, pilot, since: at, until, linked: true, sooner: home + round - until };
  }
  while (queue.length) {
    let run = queue[0];
    // What ends where this one begins goes before it. A rush call waits for nothing.
    if (pull && !isRush(run) && !boats.some((boat) => follows(run, boat))) {
      const [start, end] = endsOf(run);
      run = queue.find((other) => endsOf(other)[1] === start && endsOf(other)[0] !== end && opens(other) <= from) ?? run;
    }
    let best: { boat: Boat; pilot?: string; since: number; until: number; linked?: boolean; sooner?: number } | undefined;
    for (const boat of boats) {
      if (boat.lark && run.manifest.pods) continue;
      if (follows(run, boat)) {
        const next = onward(run, boat);
        if (!best || next.until < best.until) best = next;
      }
      for (const mate of people) {
        const since = Math.max(boat.free, mate.free, opens(run));
        const until = since + shuttleSeconds(game, boat.cradle, mate.id, run.hours);
        if (!best || until < best.until || (until === best.until && boat.lark && !best.boat.lark)) best = { boat, pilot: mate.id, since, until };
      }
    }
    // The boat that would fly it has a load waiting where she unloads: that one first.
    const first = pull && best && !best.linked ? queue.find((other) => follows(other, best!.boat)) : undefined;
    const taken = first ?? run;
    if (first) best = onward(first, best!.boat);
    queue.splice(queue.indexOf(taken), 1);
    if (!best) misses.push({ run: taken, why: 'boat' });
    else if (best.since >= taken.by) misses.push({ run: taken, why: 'late' });
    else if (burn !== undefined && best.until + BURN_MARGIN > burn) {
      misses.push({ run: taken, why: 'burn' });
    } else {
      const { boat, pilot, since, until, linked, sooner } = best;
      const flight: PlannedFlight = { run: taken, cradle: boat.cradle, pilot, since, until, ...(linked ? { linked, sooner } : {}) };
      if (linked && boat.drop!.flight) Object.assign(boat.drop!.flight, { onward: boat.drop!.flight.until, until: since });
      boat.free = until;
      for (const mate of people) if (mate.id === pilot) mate.free = until;
      boat.drop = { place: endsOf(taken)[1], at: dropOf(flight), pilot, home: until, flight };
      flights.push(flight);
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
  // Nobody can book a call that has not come in yet.
  ahead ? localRuns(atArrival(game, ahead), captainOf(ahead.alongside)).filter((run) => (run.lift?.rush ?? 0) <= game.at) : localRuns(game, alongside);

const placed = (game: Game, ahead?: Ahead) => ahead ? atArrival(game, ahead) : game;
const townHere = (game: Game, ahead?: Ahead, alongside?: Captain) =>
  ahead?.town ?? (alongside ? homePort(alongside) : game.call?.town);

/** When a run would be back if it were booked now, behind everything that is booked already. */
export function fits(game: Game, run: Run, ahead?: Ahead, burn = ahead ? undefined : game.leaves) {
  const there = placed(game, ahead);
  const booking = bookingOf(run), before = planFor(game, run.town);
  const { flights, misses } = flightPlan(there, inOrder(before, [booking]), there.at, burn);
  // It must not take the place of a run that is booked already.
  const miss = misses.find((m) => m.run === booking)?.why ??
    (misses.length > (misses.length && flightPlan(there, before, there.at, burn).misses.length) ? 'push' : undefined);
  const flight = flights.find((f) => f.run === booking);
  /** How much sooner the boat is home because this run links with the one before it or after it. */
  const sooner = flight && (flight.sooner ?? flights.find((f) => f.linked && f.cradle === flight.cradle && f.since === flight.until)?.sooner);
  return { flight, miss, sooner };
}

/** Write runs in the plan. What can leave this minute does, whether the clock runs or not. */
function booked(game: Game, runs: PlannedRun[], ahead?: Ahead, alongside?: Captain): Game {
  const next = { ...game, plan: inOrder(game.plan ?? [], runs) };
  return ahead ? next : settleShuttle(flyPlan(next, { here: townHere(game, undefined, alongside) }, game.at));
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
  push: 'It would push a booked run past the burn.',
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
  const offers = runsIn(game, ahead, alongside).map((run) => ({ run, left: run.left }));
  const picked: PlannedRun[] = [];
  const plan = (more: readonly PlannedRun[]) => flightPlan(there, inOrder(before, more), there.at, burn);
  let now = plan([]);
  const missed = now.misses.length;
  while (picked.length < room) {
    // A run that begins where a boat unloads takes her half the time.
    const open = new Set(now.flights.filter((flight) => !flight.onward).map((flight) => endsOf(flight.run)[1]));
    const rate = ({ run }: (typeof offers)[number]) => run.net / (run.hours * (open.has(endsOf(bookingOf(run))[0]) ? 1 - linkSaves : 1));
    let next: PlannedRun | undefined;
    for (const offer of offers.filter((o) => o.left > 0).sort((a, b) => rate(b) - rate(a))) {
      const booking = bookingOf(offer.run), then = plan([...picked, booking]);
      if (then.misses.length > missed) continue;
      offer.left--;
      next = booking;
      now = then;
      break;
    }
    if (!next) break;
    picked.push(next);
  }
  return picked;
}
/** All that Pip would book round one crossing: here before the burn, and where she is bound. */
export interface Trip { burn?: number; alongside?: Captain; ahead?: Ahead }
function trip(game: Game, { burn, alongside, ahead }: Trip) {
  const here = burn === undefined ? [] : bestPlan(game, undefined, alongside, burn);
  const away = here.length ? booked(game, here, undefined, alongside) : game;
  const there = ahead ? bestPlan(away, ahead) : [];
  return { runs: [...here, ...there], game: there.length ? booked(away, there, ahead) : away };
}
export const tripRuns = (game: Game, plan: Trip) => trip(game, plan).runs;
export const bookTrip = (game: Game, plan: Trip): Did => {
  const { runs, game: next } = trip(game, plan);
  return runs.length ? did(next) : no('Nothing more fits.');
};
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
  if (!game.plan?.length) return without(game, 'plan');
  let next = game;
  const keep = (gone: (run: PlannedRun) => boolean, why: string) => {
    const lost = next.plan!.filter(gone);
    if (lost.length) next = given({ ...next, plan: next.plan!.filter((run) => !gone(run)) }, lost, why);
  };
  if (only) keep((run) => towns[run.town].world !== only, here ? 'she is at ' + towns[here].name + '.' : 'she is bound for ' + (townOn(only)?.name ?? 'another place') + '.');
  keep((run) => run.by <= from, 'the offer ended.');
  if (here && !next.meeting && !next.busy) {
    const { flights } = flightPlan(next, planFor(next, here), from);
    for (const { run, cradle, pilot, since, until, linked, onward } of flights) {
      if (since > next.at) continue;
      next = { ...next, plan: next.plan!.filter((other) => other !== run) };
      const captain = run.order && captainOf(run.manifest.captain);
      if (captain && (tradeQuote(next, captain, run.order!.split('/').at(-1) as GoodsId)?.left ?? 0) < run.manifest.pods) {
        next = given(next, [run], captain.name + ' has no such order any more.');
        // Another run may have counted on this one.
        return flyPlan(next, { here }, from);
      }
      next = takeOff(next, run, { cradle, pilot, since, seconds: (onward ?? until) - since, linked });
      // The captain's own shore boat flies it, and the port's launch brings them home.
      if (next.call) next = { ...next, call: { ...next.call, portLaunch: true } };
      next = note(next, next.craft[cradle].name + (linked ? ' flies on · ' : ' is away · ') + run.route + ' · +' + cr(netOf(run)) + ' after fuel');
    }
  }
  return next.plan!.length ? next : without(next, 'plan');
}

/** The burn she waits for, as the deck tells it. */
export const waitsFor = (game: Game, leaves?: number): Game =>
  leaves === game.leaves ? game : leaves === undefined ? without(game, 'leaves') : { ...game, leaves };
