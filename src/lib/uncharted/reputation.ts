import { captainOf, type Captain } from './captains';
import { fares } from './fares';
import { goodsNames } from './goods';
import { note } from './money';
import { manifestOf } from './shuttle-flight';
import { towns } from './towns';
import type { CaptainMemory, Game, GoodsId, Job, ShuttleTrip } from './types';

export const tradeCap = 3;
export const shuttleTrust = 1;
export const privatePremium = 15;
export const ranks = [
  { name: 'New contact', points: 0, rate: 0, perk: 'Standard prices' },
  { name: 'Familiar', points: 2, rate: 4, perk: '4% better prices' },
  { name: 'Trusted', points: 5, rate: 7, perk: '7% better prices and priority runs' },
  { name: 'Confidant', points: 8, rate: 10, perk: '10% better prices and private leads' },
] as const;

/** How well somebody knows us, by their trust: 0 for a new contact. */
export const rankOf = (points: number) => ranks.findLastIndex((r) => points >= r.points);

export const priorityTrust = ranks[2].points;
export const privateTrust = ranks[3].points;

export function standing(game: Game, captain: Captain) {
  const memory = game.contacts?.[captain.to];
  const points = memory?.trust ?? 0;
  const index = rankOf(points);
  const rank = ranks[index];
  const next = ranks[index + 1];
  const tradePoints = memory && memory.tradeUntil > game.at ? memory.tradePoints : 0;
  return { memory, rank, next, points, tradePoints, priority: points >= priorityTrust, privateLead: points >= privateTrust };
}

export function greeting(game: Game, captain: Captain) {
  const memory = game.contacts?.[captain.to];
  return memory ? game.name + '! ' + captain.welcomeBack + ' ' + memory.last : captain.greeting;
}

/** One bounded record per ship. A repeat visit or a new price quote cannot earn trust. */
function remember(game: Game, captain: Captain, last: string, gain: number,
  event: { pods: number; until: number } | 'delivery' | 'rescue', at = game.at) {
  const trade = typeof event === 'object' ? event : undefined;
  const { memory, rank, points, tradePoints } = standing(game, captain);
  const contact: CaptainMemory = {
    ...memory, last, at, trust: points + gain,
    deliveries: (memory?.deliveries ?? 0) + Number(event === 'delivery'),
    rescues: (memory?.rescues ?? 0) + Number(event === 'rescue'),
    pods: (memory?.pods ?? 0) + (trade?.pods ?? 0),
    tradeUntil: trade?.until ?? memory?.tradeUntil ?? 0,
    tradePoints: trade ? tradePoints + gain : tradePoints,
  };
  const next = { ...game, contacts: { ...game.contacts, [captain.to]: contact } };
  const now = standing(next, captain).rank;
  return now === rank ? next : note(next, now.name + ' aboard ' + captain.ship.name + ' · ' + now.perk + '.', captain.name);
}

export function rememberTrade(game: Game, captain: Captain, goods: GoodsId, pods: number, bought: boolean, until: number) {
  const quantity = (pods === 1 ? 'pod' : pods + ' pods') + ' of ' + goodsNames[goods].toLowerCase();
  const last = bought
    ? 'How did you get on with ' + (pods === 1 ? 'that ' : 'those ') + quantity + '?'
    : 'We put your ' + quantity + ' to good use.';
  const gain = Math.min(pods, tradeCap - standing(game, captain).tradePoints);
  return remember(game, captain, last, gain, { pods, until });
}

/** Old captain jobs embedded the issuing chart key in the posting ID. */
function issuedBy(job: Job) {
  return captainOf(job.issuer ?? /^fleet-\d+-(fleet\/.+)$/.exec(job.id)?.[1] ??
    /^dispatch-\d+-(fleet\/.+)-(?:cargo|passengers)-/.exec(job.id)?.[1]);
}

export function rememberDelivery(game: Game, job: Job, late: boolean) {
  const sender = issuedBy(job);
  const receiver = captainOf(job.recipient);
  const load = job.party ? fares[job.party].name.toLowerCase()
    : job.goods ? goodsNames[job.goods].toLowerCase() : 'shipment';
  const gain = late ? 1 : 3;
  let next = game;
  if (sender) {
    const where = receiver?.ship.name ?? towns[job.to].name;
    const message = late ? 'The ' + load + ' made it to ' + where + ' a little late.' : 'Thanks for getting the ' + load + ' to ' + where + ' on time.';
    next = remember(next, sender, message, gain, 'delivery');
  }
  if (receiver && receiver !== sender) {
    const origin = sender?.ship.name ?? towns[job.from].name;
    const message = late ? 'We were getting worried about that run from ' + origin + '.' : 'You came through for us with the ' + load + ' from ' + origin + '.';
    next = remember(next, receiver, message, gain, 'delivery');
  }
  return next;
}

export function rememberRescue(game: Game, captain: Captain) {
  return remember(game, captain, 'My crew still talks about the day you answered our distress call.', 3, 'rescue');
}

export function rememberShuttle(game: Game, trip: ShuttleTrip) {
  const captain = captainOf(manifestOf(trip).captain);
  if (!captain) return game;
  const cargo = trip.load.toLowerCase();
  const last = 'Your pilot made that run look easy. Thanks for moving ' + (cargo.startsWith('a ') || cargo.startsWith('somebody') ? '' : 'the ') + cargo + '.';
  // Finishing the last Wren can settle several earlier arrivals in one tick.
  return remember(game, captain, last, shuttleTrust, 'delivery', trip.until);
}
/** A part off our bench, the night they needed it. */
export const rememberMade = (game: Game, captain: Captain, part: string) => remember(game, captain, 'That ' + part + ' of yours still runs. We painted it.', 2, 'delivery');
