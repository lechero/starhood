import type { CourseAsk, GameFacts } from '../flight/deck-profile';
import { runsOf } from './shuttle-roster';
import { book, note } from './money';
import { partnerCover } from './partners';
import { unixMsFromJd } from '../astro/time';
import { towns, USUAL_JD } from './towns';
import { DAY, HOUR, cr, did, no, type Did, type Game, type TownId } from './types';

/** A sailing is identified by its lane and the opening of its departure window.
 * Only an executed crossing has an arrival. Its fee is already in the ledger. */
export interface Sailing {
  from: TownId;
  to: TownId;
  depart: number;
}
export interface Reservation extends Sailing {
  arrival?: number;
}
export const musterLead = 2 * HOUR;
export const launchWindow = HOUR;
export const convoyDrive = 1;

const watches = [
  { captain: 'Ada Kito', lead: 'Northlight', wing: 'Bellbird' },
  { captain: 'León Vale', lead: 'Lantern', wing: 'Lookout' },
  { captain: 'Nina Okafor', lead: 'Gannet', wing: 'Sanderling' },
  { captain: 'Ivo Sen', lead: 'Nightjar', wing: 'Skylark' },
  { captain: 'Tala Ortiz', lead: 'Red Kite', wing: 'Osprey' },
  { captain: 'Samira Bako', lead: 'Starling', wing: 'Swift' },
  { captain: 'Bruno Lee', lead: 'Snowcap', wing: 'Avalanche' },
  { captain: 'Ruth Lin', lead: 'Fair Wind', wing: 'Breakwater' },
];

export function escort(s: Sailing) {
  const town = towns[s.from];
  const lane = town.lanes.indexOf(s.to);
  const watch = watches[(2 * lane + 1 + Math.floor(s.depart / (7 * DAY))) % watches.length];
  const faction = town.owner === 'Nobody' ? 'Free captains' : town.owner;
  return { ...watch, faction, fee: 60 + 20 * (lane + 1), name: watch.lead + ' convoy' };
}

/** The next two sailings on each regular freight lane. Occasional distant
 * postings have no scheduled escort. Fixed slots survive work and reloads. */
export function departures(from: TownId, now: number, destination?: TownId): Sailing[] {
  const period = 7 * DAY;
  return towns[from].lanes.flatMap((to, i) => {
    if (destination && destination !== to) return [];
    const first = (18 + 12 * i) * HOUR;
    const depart = first + Math.max(0, Math.floor((now - first - launchWindow) / period) + 1) * period;
    return [{ from, to, depart }, { from, to, depart: depart + period }];
  }).sort((a, b) => towns[a.to].name.localeCompare(towns[b.to].name) || a.depart - b.depart);
}

export const sameSailing = (a: Sailing | undefined, b: Sailing) =>
  a?.from === b.from && a.to === b.to && a.depart === b.depart;
export const accepting = (s: Sailing, at: number) => at < s.depart - musterLead;
export const launching = (s: Sailing, at: number) => at >= s.depart && at < s.depart + launchWindow;
export const inFormation = (game: Game) => game.convoy?.arrival !== undefined ? game.convoy : undefined;
/** The guns that fly beside us: a booked escort, or a partner's cutter on a joint contract. */
export function cover(game: Game): Pick<ReturnType<typeof escort>, 'captain' | 'lead' | 'wing' | 'faction'> | undefined {
  const sailing = inFormation(game);
  return sailing ? escort(sailing) : partnerCover(game);
}

export function bookingHold(game: Game, s: Sailing) {
  if (game.convoy) return 'Withdraw your current reservation first.';
  if (!game.inPort || game.call?.town !== s.from) return 'Book at the departure station.';
  if (!accepting(s, game.at) || !departures(s.from, game.at, s.to).some(d => sameSailing(s, d))) return 'Booking closed.';
  if (Math.max(game.busy?.until ?? 0, ...runsOf(game).map(run => run.until)) >= s.depart + launchWindow)
    return 'Current work runs past departure.';
  if (game.purse < escort(s).fee) return 'You need ' + cr(escort(s).fee) + ' for passage.';
}

export function joinConvoy(game: Game, s: Sailing): Did {
  const hold = bookingHold(game, s);
  if (hold) return no(hold);
  const { from, to, depart } = s;
  const text = 'Reserved passage to ' + towns[to].name + ' with ' + escort(s).lead + '. Fee due at departure.';
  return did(note({ ...game, convoy: { from, to, depart } }, text), text);
}

export function withdrawConvoy(game: Game, s: Sailing): Did {
  if (!sameSailing(game.convoy, s) || inFormation(game)) return no('No reservation for this departure.');
  const text = 'Withdrew from the ' + escort(s).name + '. No fee charged.';
  return did(note({ ...game, convoy: undefined }, text), text);
}

export function convoyStop(game: Game) {
  const s = game.convoy;
  if (!s || s.arrival !== undefined) return;
  if (accepting(s, game.at)) return { until: s.depart - musterLead, label: 'Convoy muster' };
  if (game.at < s.depart) return { until: s.depart, label: 'Convoy departure' };
  return { until: s.depart + launchWindow, label: 'Convoy leaves' };
}

export const matchesLane = (s: Sailing, from: string, to: string) =>
  towns[s.from].world === from && towns[s.to].world === to;

export function convoyHold(game: Game, ask: CourseAsk) {
  const s = game.convoy;
  if (!s || s.arrival !== undefined || !matchesLane(s, ask.from, ask.to)) return;
  if (!launching(s, ask.start ?? game.at)) return 'Outside the convoy departure window. Wait or withdraw to fly solo.';
  if (ask.drive !== convoyDrive) return 'Use 1 g for the convoy, or withdraw to fly solo.';
  if (game.purse < Math.round(game.owed) + escort(s).fee) return 'Set aside ' + cr(escort(s).fee) + ' for the escort after wages.';
}

function convoyFlight(s: Sailing, facts: GameFacts) {
  const flight = facts.transfer;
  return flight && !facts.withShip && matchesLane(s, flight.origin, flight.target) &&
    flight.drive === convoyDrive && launching(s, flight.start) ? flight : undefined;
}

export function convoyDue(game: Game, facts: GameFacts) {
  const s = game.convoy;
  if (!s) return false;
  const flight = convoyFlight(s, facts);
  if (s.arrival !== undefined) return flight?.arrival !== s.arrival || facts.phase === 'parked';
  return !!flight || facts.elapsed >= convoyStop(game)!.until;
}

/** Called on the live clock only. The first course sample is the captain's
 * order time, even when the helm must wait in orbit before the first burn. */
export function trackConvoy(game: Game, facts: GameFacts): Game {
  const s = game.convoy;
  if (!s) return game;
  const flight = convoyFlight(s, facts);
  const guard = escort(s);
  const release = (text: string) => note({ ...game, convoy: undefined }, guard.lead + ' · ' + text, 'Pip');
  if (s.arrival !== undefined) {
    if (facts.phase === 'arrived' && facts.world === towns[s.to].world)
      return release('At ' + towns[s.to].name + '. Escort duty complete.');
    if (flight?.arrival !== s.arrival || facts.phase === 'parked')
      return release('We left the convoy course. Protection ended.');
    return game;
  }
  if (flight && game.call?.town === s.from && facts.phase !== 'arrived') {
    if (game.purse < Math.round(game.owed) + guard.fee) return release('No funds for passage. Flying solo.');
    const paid = book(game, 'Escort', guard.name + ' to ' + towns[s.to].name, -guard.fee);
    return note({ ...paid, convoy: { ...s, arrival: flight.arrival } }, guard.lead + ' and ' + guard.wing + ' on station.', 'Pip');
  }
  if (game.at >= s.depart + launchWindow) return release('Missed the rendezvous. No fee charged. Fly solo or book another convoy.');
  return game;
}

export function convoyTime(game: Game, at: number) {
  const date = new Date(Math.round(unixMsFromJd(game.epoch ?? USUAL_JD) / 1000 + at) * 1000);
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
}

export function convoyReminder(game: Game) {
  const s = game.convoy;
  if (!s || s.arrival !== undefined) return;
  const name = escort(s).lead;
  const at = (t: number) => convoyTime(game, t) + ' UTC';
  if (accepting(s, game.at)) return 'Return to ' + towns[s.from].name + ' by ' + at(s.depart - musterLead) + ' for muster with ' + name + '.';
  if (game.at < s.depart) return 'Muster now with ' + name + '. Be aboard at ' + towns[s.from].name + ' for departure at ' + at(s.depart) + '.';
  return 'Depart now with ' + name + '. Execute the 1 g course to ' + towns[s.to].name + ' before ' + at(s.depart + launchWindow) + '.';
}
