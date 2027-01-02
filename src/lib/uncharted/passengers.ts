import { enterFor, lineOf, putLine, tell } from './company-books';
import type { Guests, Line } from './company-types';
import type { OldShip } from './old-hulls';
import { gotOff } from './powers-signed';
import { carried, fareShare } from './powers-standing';
import { daysOf, DAY, type Game, type TownId } from './types';

// People who would rather be somewhere else. They gather at every port, a few
// a day, and a liner of ours that calls takes as many as she has berths for to
// the next port of her line. They pay by the distance, when they get there.

/** How many a day want to leave a port. Who comes there and who stays is nobody's business. */
export const travellers: Partial<Record<TownId, number>> = {
  highport: 4,
  'phobos-yard': 2,
  shackleton: 1.5,
  occator: 1.4,
  ishtar: 1,
  terminator: 0.6,
  rheasilvia: 0.8,
  'psyche-deep': 0.6,
  'pallas-freehold': 0.6,
  callisto: 1,
  titan: 0.8,
  titania: 0.3,
  triton: 0.25,
  pluto: 0.1,
};
/** A port that is not in the list yet. */
const FEW = 0.5;
/** After so many days of waiting they have found another way, or a job. */
export const PATIENCE = 60;
/** A ticket: a berth, and so much for every day a Mule would take. A fast ship sells the same ticket more often. */
const BERTH = 20, A_DAY = 2.5;

export const perDayFrom = (town: TownId) => travellers[town] ?? FEW;
export const fareFor = (muleDays: number) => Math.round(BERTH + A_DAY * muleDays);
export const isLiner = (ship: Pick<OldShip, 'use'>) => ship.use === 'liner';

// For each port the save keeps one moment: when the hall would have been empty.
/** People in the departure hall of a port. Where no liner of ours has called, it is full. */
export const inHall = (game: Pick<Game, 'company'>, town: TownId, t: number, patience = PATIENCE) =>
  Math.floor(perDayFrom(town) * Math.max(0, Math.min(patience, (t - (game.company?.halls?.[town] ?? -Infinity)) / DAY)) + 1e-6);

/** Those who come aboard at a port, for a trip of so many days. Who sleeps on the way waits longer for a berth, and pays less for it. */
export function board(game: Game, line: Line, town: TownId, berths: number, muleDays: number, t: number, { patience = PATIENCE, fare = 1 }: { patience?: number; fare?: number } = {}): { game: Game; guests?: Guests } {
  const there = inHall(game, town, t, patience), n = Math.min(Math.floor(berths), there);
  if (n < 1) return { game };
  const halls = { ...game.company!.halls, [town]: Math.round(t - ((there - n) / perDayFrom(town)) * DAY) };
  return { game: { ...game, company: { ...game.company!, halls } }, guests: { n, fare: Math.round(fare * fareFor(muleDays) * fareShare(game)) } };
}
/** They get off and pay. */
export function land(game: Game, id: string, t: number): Game {
  const line = lineOf(game, id), guests = line?.guests;
  if (!line || !guests) return game;
  const paid = enterFor(putLine(game, { ...line, guests: undefined }), id, 'fares', guests.n * guests.fare, t);
  return gotOff(carried(paid, line.from, line.to, guests.n), line.to as TownId, guests.n, t, id);
}
/** Raiders go through the cabins, and who was robbed on our ship pays less for the trip. */
export function robbed(game: Game, ship: OldShip, share: number, t: number): Game {
  const line = lineOf(game, ship.id), guests = line?.guests;
  if (!line || !guests) return game;
  const fare = Math.round(guests.fare * (1 - share));
  return tell(enterFor(putLine(game, { ...line, guests: { ...guests, fare } }), ship.id, 'lost', -guests.n * (guests.fare - fare), t),
    'Raiders went through the cabins of ' + ship.name + '. Nobody is hurt, and everybody wants some of the fare back.', t, ship.id);
}
export const people = (n: number) => (n === 1 ? '1 passenger' : n + ' passengers');
/** What waits at a port, for the page where a line is put together. */
export function hallWord(game: Game, town: TownId, t = game.at) {
  const n = inHall(game, town, t), rate = perDayFrom(town);
  return (n ? people(n) + ' in the hall today' : 'Nobody in the hall today') + ', and ' + (rate >= 1 ? 'about ' + Math.round(rate) + ' more a day' : 'one more every ' + daysOf(Math.round(1 / rate))) + '.';
}
