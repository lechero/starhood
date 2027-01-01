import { buyParts } from './bases';
import { ceresStep, doStep, payday, phobosYardAdvice, pipStop, type Step } from './belt-advice';
import { buyClaim } from './claims';
import { addWork, collectPay } from './outposts';
import { stoodIn } from './game';
import { buy, freePods, ownPods, sell, stow, wantsHere } from './goods';
import { buyFuel, buyProvisions, crossingSupplies, departureBill, fuelQuote, payBerth, payCrew, settleBill } from './harbour';
import type { ShoreAdvice } from './highport';
import { accept, board, handOver, load } from './jobs';
import { file } from './prospecting';
import { isRock } from './rocks';
import { RIG, rooms } from './rooms';
import { begin, byLegs, captains, cross, idle, settle, takeJobs, wait, type Ship } from './sim';
import { advanceStory, readCard, unread } from './story';
import { towns } from './towns';
import { DAY, type Did, type Game, type GoodsId, type PlaceId, type RoomId } from './types';
import { fitDrill, upgrade } from './yard';

// A captain who does what Pip says and nothing else, from the berth at Phobos
// Yard to the first room inside a rock, and on to the first payday. The tests fly it over many saves: if a
// step of the guide cannot be done, or leaves her broke, this captain is the
// one who gets stuck. The page does not load it.

export interface Walk extends Ship {
  /** The second she berthed at Ceres. */
  landed: number;
  /** The last thing Pip said before nothing more could be done. */
  stuck?: string;
}
const next = (ship: Ship, did: Did, what: string): Ship | string => ('no' in did ? what + ': ' + did.no : { ...ship, game: advanceStory(did.game) });
const PURSE = 1_900;

/** At Phobos Yard with the propellant from the Moon aboard, as the story leaves her there. */
export function landAtPhobos(seed: number, purse = PURSE): Ship {
  const ship = begin(seed, undefined, 'phobos-yard');
  const freight = board(begin(seed, undefined, 'shackleton').game, 'shackleton').find((o) => o.id === 'first-propellant')!;
  const game: Game = {
    ...ship.game, purse, taken: [freight.id], jobs: [{ ...freight, taken: 0, loaded: true }], hold: stow([], 'propellant', freight.pods, 0, freight.id),
    story: { ...ship.game.story!, chapter: 4, read: 4 }, tally: { ...ship.game.tally, casts: 2, visited: ['highport', 'shackleton', 'phobos-yard'] },
  };
  return { ...ship, game, fuel: 3_500 };
}

function harbour(ship: Ship, text: string, to?: 'occator'): Ship | string {
  const { game, fuel } = ship;
  const bill = to && departureBill(game, to, fuel);
  if (bill) {
    const settled = next(ship, settleBill(game, bill), 'Bill');
    return typeof settled === 'string' ? settled : { ...settled, fuel: fuel + bill.kg };
  }
  if (!game.call!.berthPaid) return next(ship, payBerth(game), 'Berth');
  if (/wages/i.test(text)) return next(ship, payCrew(game), 'Wages');
  return 'Harbour: ' + text;
}
/** Do at a counter what Pip says there. */
function counter(from: Ship, place: PlaceId, advice: { text: string; pick?: string }): Ship | string {
  const ship = { ...from, game: stoodIn(from.game, place) };
  const { game } = ship;
  const town = game.call!.town;
  const pick = advice.pick;
  if (place === 'harbour') return harbour(ship, advice.text, town === 'phobos-yard' ? 'occator' : undefined);
  if (place === 'jobs') {
    const job = game.jobs.find((j) => j.id === pick);
    if (job) return next(ship, job.to === town ? handOver(game, job.id) : load(game, job.id), 'Job');
    const offer = board(game, town, ship.fuel).find((o) => o.id === pick);
    if (offer) return next(ship, accept(game, offer), 'Accept');
    // Pip has nothing better than paid work: a run home and back, as any captain would.
    return 'Work: ' + advice.text;
  }
  if (place === 'exchange') {
    const goods = pick as GoodsId;
    if (wantsHere(town, goods) && ownPods(game, goods)) return next(ship, sell(game, town, goods, ownPods(game, goods)), 'Sell');
    return next(ship, buy(game, town, goods, Math.min(8, freePods(game))), 'Buy');
  }
  if (place === 'claims' && game.deeds.some((d) => d.site === pick)) return next(ship, addWork(game, pick!, 'tug'), 'Tug');
  if (place === 'claims') return pick ? next(ship, isRock(pick) ? file(game, pick) : buyClaim(game, pick), 'Claims') : ship;
  if (place === 'yard') {
    if (pick === 'hold') return next(ship, upgrade(game, town, 'hold'), 'Refit');
    if (pick === 'craft') return next(ship, fitDrill(game, town, 0), 'Drill');
    const what = pick!.slice('parts-'.length);
    return next(ship, buyParts(game, what === 'rig' ? RIG : rooms[what as RoomId].kit), 'Parts');
  }
  return place + ': ' + advice.text;
}
/** Do aboard what the Belt board says, or wait for what is under way. */
function aboard(ship: Ship, step: Step): Ship | string {
  if (step.company && !step.company.move) return 'Takes a choice: ' + step.text;
  if (step.move || step.company) return next(ship, doStep(ship.game, step), step.move ?? step.company!.label);
  const stop = pipStop(ship.game);
  return stop ? wait(ship, stop.until - ship.game.at + 1) : 'Nothing to wait for: ' + step.text;
}
const read = (ship: Ship): Ship => {
  let game = ship.game;
  while (unread(game)) game = readCard(game);
  return { ...ship, game };
};
/** Follow the advice from counter to counter until Pip sends her aboard, or nothing more is said. */
function shore(ship: Ship, say: (game: Game, place: PlaceId | undefined, fuel: number) => ShoreAdvice | undefined): Ship | string {
  let at = ship;
  let place: PlaceId | undefined;
  for (let guard = 0; guard < 80; guard++) {
    at = read(idle(at));
    const advice = say(at.game, place, at.fuel);
    if (!advice || advice.course || advice.door === 'aboard') return at;
    if (advice.door) {
      if (advice.door === place) return 'In circles: ' + advice.text;
      place = advice.door;
      continue;
    }
    if (!place) return advice.text;
    const after = counter(at, place, advice);
    if (typeof after === 'string') return after;
    at = { ...after, trail: [...after.trail, advice.text] };
  }
  return 'Never done: ' + at.trail.at(-1);
}

/** From the first room to the tug, and the first money nobody had to be there for. */
export function followToPayday(walk: Walk): Walk {
  let ship: Ship = walk;
  let runs = 0;
  for (let guard = 0; guard < 300; guard++) {
    ship = read(idle(ship));
    if (payday(ship.game)) {
      const paid = next(ship, collectPay(ship.game), 'Payday');
      return typeof paid === 'string' ? { ...ship, landed: walk.landed, stuck: paid } : { ...paid, landed: walk.landed };
    }
    const step = ceresStep(ship.game);
    // Nothing left to sell for the tug: Pip sends her off for a job.
    const after = !step ? (runs++ < 4 ? roundTrip(ship) ?? 'No run to be had' : 'Pip has nothing to say on her own account') : step.at === 'aboard' ? aboard(ship, step) : counter(ship, step.at, step);
    if (typeof after === 'string') return { ...ship, landed: walk.landed, stuck: after };
    ship = step ? { ...after, trail: [...after.trail, step.text] } : after;
  }
  return { ...ship, landed: walk.landed, stuck: 'Never done: ' + ship.trail.at(-1) };
}
const taken = (done: Did) => { if ('no' in done) throw new Error(done.no); return done.game; };
/** To Mars and back with freight, as soon as the ground has paid for the tanks. `waited` is the days that took. */
export function flyOff(from: Ship): (Ship & { waited: number }) | undefined {
  let ship = from;
  for (let guard = 0; guard < 120; guard++) {
    ship = read(idle(ship));
    if (payday(ship.game)) ship = { ...ship, game: taken(collectPay(ship.game)) };
    const away = roundTrip(ship);
    if (away) return { ...away, waited: (ship.game.at - from.game.at) / DAY };
    const step = ceresStep(ship.game);
    const after = !step ? wait(ship, DAY) : step.at === 'aboard' ? aboard(ship, step) : counter(ship, step.at, step);
    ship = typeof after === 'string' ? wait(ship, DAY) : after;
  }
}

/** On from the first payday: what Pip says at Ceres until he says nothing, then freight to Mars and back, and again, until so many tugs fly for her. `trips` is how often she flew. */
export function followToTugs(walk: Walk, tugs: number, most = 12): Walk & { trips: number } {
  let ship: Ship = walk;
  let trips = 0;
  const end = (stuck?: string) => ({ ...ship, landed: walk.landed, trips, stuck });
  for (let guard = 0; guard < 900; guard++) {
    ship = read(idle(ship));
    if (ship.game.deeds.filter((d) => d.outpost?.tug).length >= tugs) return end();
    if (payday(ship.game)) ship = { ...ship, game: taken(collectPay(ship.game)) };
    const step = ceresStep(ship.game);
    if (step) {
      const after = step.at === 'aboard' ? aboard(ship, step) : counter(ship, step.at, step);
      if (typeof after === 'string') return end(after);
      ship = { ...after, trail: [...after.trail, step.text] };
      continue;
    }
    if (trips >= most) return end('Still short after ' + trips + ' trips');
    const away = flyOff(ship);
    if (!away) return end('Never leaves');
    trips++;
    ship = away;
  }
  return end('Never done: ' + ship.trail.at(-1));
}

export function followToFirstRoom(seed: number, purse = PURSE): Walk {
  const stocked = shore(landAtPhobos(seed, purse), (game, place, fuel) => phobosYardAdvice(game, place, fuel, () => board(game, 'phobos-yard', fuel)));
  if (typeof stocked === 'string') return { ...landAtPhobos(seed, purse), landed: 0, stuck: stocked };
  const flight = byLegs(stocked.game, 'mars', 'ceres', stocked.fuel, 1);
  if (typeof flight === 'string') return { ...stocked, landed: 0, stuck: flight };
  const flown = cross(stocked, captains.careful, 'occator', flight);
  if (flown.no) return { ...stocked, landed: 0, stuck: flown.no };
  let ship = flown.ship;
  const landed = ship.game.at;
  let runs = 0;
  for (let guard = 0; guard < 600; guard++) {
    ship = read(idle(ship));
    if (ship.game.story!.chapter > 7) return { ...ship, landed };
    const step = ceresStep(ship.game);
    if (!step) return { ...ship, landed, stuck: 'Pip has nothing to say in chapter ' + ship.game.story!.chapter };
    let after = step.at === 'aboard' ? aboard(ship, step) : counter(ship, step.at, step);
    if (typeof after === 'string' && after.startsWith('Work: ') && runs++ < 6) {
      // Out of money with nothing to dig: a freight run to Mars and back, as Pip says.
      after = roundTrip(ship) ?? after;
    }
    if (typeof after === 'string') return { ...ship, landed, stuck: after };
    ship = { ...after, trail: [...after.trail, step.text] };
  }
  return { ...ship, landed, stuck: 'Never done: ' + ship.trail.at(-1) };
}
function roundTrip(ship: Ship): Ship | undefined {
  let at = ship;
  for (const to of ['phobos-yard', 'occator'] as const) {
    const from = at.game.call!.town;
    at = takeJobs(at, captains.careful, to);
    if (!at.game.call!.berthPaid) {
      const paid = payBerth(at.game);
      if ('no' in paid) return;
      at = { ...at, game: paid.game };
    }
    const { kg } = fuelQuote(at.game, from, at.fuel);
    const fuelled = buyFuel(at.game, from, kg);
    if (!('no' in fuelled)) at = { ...at, game: fuelled.game, fuel: at.fuel + kg };
    const fed = buyProvisions(at.game, from, crossingSupplies(at.game, from, to).stores);
    if (!('no' in fed)) at = { ...at, game: fed.game };
    const flight = byLegs(at.game, towns[from].world, towns[to].world, at.fuel, 1);
    if (typeof flight === 'string') return;
    const flown = cross(at, captains.careful, to, flight);
    if (flown.no) return;
    at = settle(flown.ship, captains.careful);
  }
  return at;
}
