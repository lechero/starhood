import { mooredAt, wayStation, wayStations, type WayStation } from './anchorages';
import { leg } from './legs';
import { siteOf } from './claims';
import { papersFor, rankOf } from './company';
import { book, note } from './money';
import { hullClasses, madeInto, uses, working, type HullId, type OldShip, type UseId } from './old-hulls';
import { netMost } from './far-lanes';
import { carries } from './lines';
import { isLiner } from './passengers';
import { firstPick } from './powers-standing';
import { riskFor, slots, trimOf } from './refits';
import { dateOf, towns, USUAL_JD } from './towns';
import { cr, DAY, daysOf, did, no, roll, type Did, type Game, type TownId } from './types';
import { keepSay, leaving } from './way-station';
import { left } from './readings';

// A captain with money to spare buys an old ship at a balance point, has her
// towed to a hull works, and says there what is to be made of her. From then on
// she earns by the day, as a ship with a crew of her own or as a platform that
// stays where it is. What she earned is worked out when it is collected, from
// one date to another, so nothing has to happen in between.

/** As many as one captain can keep papers on. */
export const SHIPS_MOST = 6;
/** How long the same ships are on offer. */
const MONTH = 30 * DAY;
/** What a dealer gives for a finished ship, of all she cost, and what a works gives for the steel, a unit of size. */
const RESALE = 0.55,
  SCRAP = 900;

const names = [
  'Marigold',
  'Second Breakfast',
  'Uncle Ned',
  'Patience',
  'Grey Mare',
  'Loose Change',
  'Bent Penny',
  'Saint Barbara',
  'Heavy Weather',
  'Long Division',
  'Cousin Roy',
  'Slow Burn',
  'Mostly Harriet',
  'Last Orders',
  'Plain Jane',
  'Tuesday',
  'Borrowed Time',
  'Old Faithful',
  'Fifth Wheel',
  'Sensible Shoes',
  'Half a Crown',
  'Rust in Peace',
  'Good Intentions',
  'Mind the Gap',
];
/** The names of those that only a company is shown. A list of its own, so that the other ships keep theirs. */
const namesBehind = [
  'Two Hats',
  'Sunday Best',
  'Long Story',
  'Paid in Full',
  'Nobody’s Fault',
  'Small Print',
  'Second Mortgage',
  'Tall Order',
  'Plan B',
  'Early Bird',
  'Wet Paint',
  'Quiet Word',
];
/** Ships that were named by people who would not see home for a year. */
const namesDeep = [
  'See You in Spring',
  'Long Lunch',
  'Nothing to Report',
  'Aunt Philippa',
  'Third Winter',
  'Warm Socks',
  'Are We There',
  'Late Post',
  'Cold Soup',
  'The Other Side',
  'Good Book',
  'No Rush',
];

/** What a partner of Selene is shown first. */
const namesKept = ['First Pick', 'Showroom', 'New Keys', 'Good Word', 'Kept Back', 'Plastic Seats'];

export interface ShipOffer {
  id: string;
  hull: HullId;
  name: string;
  sound: number;
  lore: string;
  price: number;
}
/** What lies for sale here this month. The bigger and the faster ones are shown to a captain with a company. */
export function shipsFor(game: Game, stop: WayStation): ShipOffer[] {
  const { dealer } = stop;
  if (!dealer) return [];
  const month = Math.floor(game.at / MONTH);
  const row = (ships: number, hulls: readonly HullId[], called: string[], key: string): ShipOffer[] => {
    const from = Math.floor(roll(game.seed, 'dealer' + key, stop.id) * called.length);
    const turn = Math.floor(roll(game.seed, 'row' + key, stop.id, month) * hulls.length);
    return Array.from({ length: ships }, (_, i) => {
      const r = (what: string) => roll(game.seed, 'ship' + key, stop.id, month, i, what);
      const hull = hulls[(i + turn) % hulls.length];
      const { price, lore } = hullClasses[hull];
      const sound = 35 + Math.round(r('sound') * 55);
      return {
        id: 'ship/' + stop.id + '/' + month + '/' + key + i,
        hull,
        // No two in a row, or in two months that follow, have the same name.
        name: called[(from + month * ships + i) % called.length],
        sound,
        lore: lore[Math.floor(r('lore') * lore.length)],
        price: Math.round((price * (0.55 + 0.006 * sound) * dealer.asks) / 10) * 10,
      };
    });
  };
  return [
    ...row(dealer.ships, dealer.hulls, names, ''),
    ...(game.company && dealer.also ? row(dealer.also.ships, dealer.also.hulls, namesBehind, 'x') : []),
    ...(game.company && dealer.deep && rankOf(game).n >= dealer.deep.rank ? row(dealer.deep.ships, dealer.deep.hulls, namesDeep, 'd') : []),
    // A partner of Selene is shown the one that was kept back. She has hardly been flown.
    ...(firstPick(game) ? row(1, dealer.hulls, namesKept, 's').map((offer) => ({ ...offer, sound: 96, lore: 'Kept back for you. She has hardly been flown, and the seats are still in plastic.', price: Math.round(hullClasses[offer.hull].price * 1.05 / 10) * 10 })) : []),
  ].filter((offer) => !game.taken.includes(offer.id));
}

/** The hull works, and how long a tow to each takes from here. */
export function tows(game: Game, stop: WayStation, hull: HullId) {
  const jd = dateOf(game) ?? USUAL_JD;
  return wayStations
    .filter((works) => works.works)
    .map((works) => {
      const days = Math.max(1, Math.ceil(leg(stop.id, works.id, jd, 0.05).days));
      return {
        works: works.id,
        name: works.name,
        days,
        fee: Math.round((40 + 8 * days * hullClasses[hull].size) / 5) * 5,
      };
    })
    .sort((a, b) => a.days - b.days);
}
export function buyShip(game: Game, stop: WayStation, fuelKg: number, id: string, works: string): Did {
  const offer = shipsFor(game, stop).find((o) => o.id === id);
  if (!offer) return no('She is sold, Captain.');
  const owned = game.oldShips ?? [];
  const papers = papersFor(game);
  if (owned.length >= papers)
    return no('You have papers for ' + papers + ' ships, and ' + (game.company ? 'more come as the company grows' : 'nobody gets more') + '. Sell one first.');
  const tow = tows(game, stop, offer.hull).find((t) => t.works === works);
  if (!tow) return no('Nobody tows her there.');
  const cost = offer.price + tow.fee;
  if (cost > leaving(game, stop, fuelKg).spare) return no(keepSay(game, stop, fuelKg));
  const next = book(game, 'Fleet', offer.name + ', ' + hullClasses[offer.hull].name + ', towed to ' + tow.name, -cost);
  return did(
    {
      ...next,
      taken: [...next.taken, id],
      oldShips: [
        ...owned,
        { id, hull: offer.hull, name: offer.name, sound: offer.sound, cost, works, due: game.at + tow.days * DAY },
      ],
    },
    offer.name + ' is ours, for ' + cr(cost) + ' with the tow. She is at ' + tow.name + ' in ' + daysOf(tow.days) + '.',
  );
}

/** What can be made of her at this works, with the price and the days. What is worn is put right on the way. */
export function plans(ship: Pick<OldShip, 'hull' | 'sound'>, stop: WayStation) {
  const { size, uses: able } = hullClasses[ship.hull];
  return able.map((id) => {
    const use = uses[id];
    return {
      id,
      ...use,
      price: Math.round(((use.price + 12 * (100 - ship.sound)) * size * (stop.works ?? 1)) / 10) * 10,
      days: Math.round(use.days * Math.sqrt(size)),
      earns: perDay({ hull: ship.hull, use: id }),
    };
  });
}
/** How a ship flies a line of ours, for a card. Nothing for a class that flies none. */
export function trimFacts(ship: Pick<OldShip, 'hull' | 'fit' | 'use'>) {
  const { trim: flies, uses: able } = hullClasses[ship.hull];
  if (!flies) return [];
  const trim = trimOf(ship), risk = riskFor(ship), times = (n: number) => '× ' + Math.round(100 * n) / 100;
  const berths = ship.use ? isLiner(ship) : !able.some((use) => use === 'freighter' || use === 'tanker');
  return [
    { name: 'Carries', text: carries(ship) + (berths ? ' berths' : ' pods') },
    ...(netMost(ship) ? [{ name: 'In her net', text: netMost(ship) + ' pods' }] : []),
    { name: 'Speed', text: times(trim.pace) },
    { name: 'Crew a day', text: cr(Math.round(trim.wage)) },
    { name: 'Fuel', text: times(trim.fuel) },
    { name: 'At a stop', text: times(trim.turn) },
    ...(risk < 1 ? [{ name: 'Raiders', text: risk ? 'one in ' + Math.round(1 / risk) : 'none' }] : []),
  ];
}
/** What she earns in a day. */
export const perDay = (ship: Pick<OldShip, 'hull' | 'use'>) =>
  ship.use ? Math.round(uses[ship.use].earns * hullClasses[ship.hull].size) : 0;

export type Stage = 'tow' | 'waiting' | 'works' | 'working';
export const stageOf = (game: Pick<Game, 'at'>, ship: OldShip): Stage =>
  working(game, ship) ? 'working' : ship.use ? 'works' : ship.due > game.at ? 'tow' : 'waiting';
/** The yard of a refit by its own name: what it is called is the same for every captain. */
const refitYard = (ship: OldShip) => { const at = ship.refit?.at ?? ''; return wayStation(at)?.name ?? towns[at as TownId]?.name ?? siteOf(at)?.name ?? 'our slip'; };
/** Where she is and what she does, in a line. */
export function shipWord(game: Pick<Game, 'at'>, ship: OldShip) {
  const works = wayStation(ship.works)!.name;
  const stage = stageOf(game, ship);
  if (stage === 'tow') return 'In tow to ' + works + ', ' + left(ship.due - game.at);
  if (stage === 'waiting') return 'Waits at ' + works + ' for your orders';
  if (stage === 'works' && ship.refit?.until === ship.ready)
    return 'In the yard at ' + refitYard(ship) + ' for ' + slots[ship.refit!.slot].steps[ship.refit!.level - 1].name.toLowerCase() + ', ' + left(ship.ready! - game.at);
  if (stage === 'works')
    return 'Being made into ' + madeInto(ship.use!) + ' at ' + works + ', ' + left(ship.ready! - game.at);
  return uses[ship.use!].name + ' · ' + cr(perDay(ship)) + ' a day';
}
const put = (game: Game, ship: OldShip): Game => ({
  ...game,
  oldShips: game.oldShips!.map((s) => (s.id === ship.id ? ship : s)),
});
const without = (game: Game, id: string): Game => ({ ...game, oldShips: game.oldShips!.filter((s) => s.id !== id) });
/** Those that lie at this works and wait to be told what they will be. */
export const waitingAt = (game: Game, stop: WayStation) =>
  (game.oldShips ?? []).filter((s) => s.works === stop.id && stageOf(game, s) === 'waiting');

export function rebuild(game: Game, stop: WayStation, fuelKg: number, id: string, use: UseId): Did {
  const ship = waitingAt(game, stop).find((s) => s.id === id);
  const plan = ship && plans(ship, stop).find((p) => p.id === use);
  if (!ship || !plan) return no('She is not here to be worked on.');
  if (plan.price > leaving(game, stop, fuelKg).spare) return no(keepSay(game, stop, fuelKg));
  const ready = game.at + plan.days * DAY;
  const next = book(game, 'Fleet', ship.name + ' made into ' + madeInto(use) + ', ' + stop.name, -plan.price);
  return did(
    put(next, { ...ship, use, ready, paid: ready, cost: ship.cost + plan.price }),
    'They have her in the slip. In ' +
      daysOf(plan.days) +
      ' ' +
      ship.name +
      ' is ' +
      madeInto(use) +
      ', and we need not wait for her.',
  );
}
export const scrapValue = (ship: OldShip) =>
  Math.round((SCRAP * hullClasses[ship.hull].size * (0.5 + 0.005 * ship.sound)) / 10) * 10;
export function scrap(game: Game, stop: WayStation, id: string): Did {
  const ship = waitingAt(game, stop).find((s) => s.id === id);
  if (!ship) return no('She is not here to be scrapped.');
  const value = scrapValue(ship);
  return did(
    note(
      book(without(game, id), 'Fleet', ship.name + ' scrapped at ' + stop.name, value),
      ship.name + ' went to the cutters at ' + stop.name + '.',
    ),
    ship.name + ' is scrap by tonight. ' + cr(value) + ' for the steel.',
  );
}

/** What every one of them has earned and we have not collected. */
export function fleetPay(game: Game) {
  const rows = (game.oldShips ?? []).flatMap((ship) => {
    // One that flies a line of ours earns by what she carries.
    if (!working(game, ship) || game.company?.lines.some((l) => l.ship === ship.id)) return [];
    const from = ship.paid ?? ship.ready!;
    const amount = Math.floor((perDay(ship) * (game.at - from)) / DAY);
    return amount > 0
      ? [{ id: ship.id, name: ship.name, cr: amount, days: Math.max(1, Math.round((game.at - from) / DAY)) }]
      : [];
  });
  return { rows, cr: rows.reduce((n, row) => n + row.cr, 0) };
}
/** Paid wherever there is somebody to pay it out: at a port, or at a way station. */
export function collectFleet(game: Game): Did {
  if (!game.inPort || !(game.call || mooredAt(game)))
    return no('The fleet pays out at a port or at a way station.');
  const due = fleetPay(game);
  if (!due.cr) return no('Nothing has come in since the last time.');
  let next = game;
  for (const row of due.rows) {
    next = book(next, 'Fleet', row.name + ', ' + daysOf(row.days), row.cr);
    next = put(next, { ...next.oldShips!.find((s) => s.id === row.id)!, paid: game.at });
  }
  const [first, ...others] = due.rows;
  return did(
    next,
    others.length
      ? due.rows.map((row) => row.name + ' ' + cr(row.cr)).join(', ') + '. ' + cr(due.cr) + ' for us.'
      : first.name + ' has earned us ' + cr(first.cr) + ' in ' + daysOf(first.days) + '.',
  );
}
/** A dealer takes a finished ship back, with what she earned until today. */
export const resale = (ship: OldShip) => Math.round((ship.cost * RESALE) / 10) * 10;
export function sellShip(game: Game, stop: WayStation, id: string): Did {
  const ship = game.oldShips?.find((s) => s.id === id);
  if (!stop.dealer) return no('Nobody at ' + stop.name + ' buys a ship.');
  if (!ship || !working(game, ship)) return no('They only take a ship that works.');
  if (game.company?.lines.some((l) => l.ship === id)) return no(ship.name + ' flies a line for us. Take her off it first.');
  const owing = fleetPay(game).rows.find((row) => row.id === id)?.cr ?? 0;
  const next = book(without(game, id), 'Fleet', ship.name + ' sold to ' + stop.dealer.name, resale(ship) + owing);
  return did(next, stop.dealer.name + ' has ' + ship.name + ', and we have ' + cr(resale(ship) + owing) + '.');
}

/** What of ours waits at a station: an experiment that has to be there, or a ship without an order. */
export const awaits = (game: Game, world: string): 'Lab' | 'Ship' | undefined => {
  if (game.trials?.some((t) => t.to === world)) return 'Lab';
  const stop = game.oldShips?.length ? wayStation(world) : undefined;
  return stop && waitingAt(game, stop).length ? 'Ship' : undefined;
};
