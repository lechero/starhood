import { addRumour, fresh } from './bar';
import { callers, captainOf } from './captains';
import { fares } from './fares';
import { goodsNames } from './goods';
import { acceptAboard, headRate, jobHold, payOf, podRate } from './jobs';
import { loungeSay } from './lounge-words';
import { note, pay } from './money';
import { company, remember, visitorStanding, type Guest } from './partners';
import { homePort } from './shipboard';
import { towns, typicalDays } from './towns';
import { cr, daysOf, did, no, pick, roll, type Did, type FareId, type Game, type Offer, type RumourKind } from './types';
import { cargoOf, dueAt, flagOf, stationNamed, townAt, type Side, type Visit } from './visitors';

// The Lounge: where the captains at the berths pass the time. Each of them can
// be stood a drink, asked for news, relieved of a run they cannot make, or
// asked along on a joint contract (`joint.ts`).

export type { Guest };
export const DRINK = 20;

/**
 * Everybody at the berths, as the Lounge, the pier and the chart show them.
 * Partners of a joint contract keep their berth until we cast off, whatever
 * the timetable says. At the far end they dock beside us, wait for their
 * shares and stay a few days before they fly home.
 */
export function guestsAt(game: Game, station: string, at = game.at): Guest[] {
  return company(game).guests(station, at);
}
/** Who docks here next, without the captains who are away with us or still on their way home. */
export const dueNext = (game: Game, station: string) => {
  const { partners } = company(game);
  return dueAt(station, game.at).filter(({ visitor, since }) => !partners.some((p) => p.id === visitor.id) &&
    !game.moored?.ships.some((s) => s.id === visitor.id && since < s.docks - 1));
};
/** The same count, for the charts. */
export const dockedAt = (game: Game, station: string, at = game.at) => guestsAt(game, station, at).length;

const here = (game: Game, station: string, id: string): Guest | undefined =>
  game.call?.town === stationNamed(station)?.town ? guestsAt(game, station).find((g) => g.visitor.id === id) : undefined;
const GONE = 'They have cast off.';

/** Stand a captain a drink: a point of trust, once in a stay. */
export function drink(game: Game, station: string, id: string): Did {
  const guest = here(game, station, id);
  if (!guest) return no(GONE);
  const { visitor, call } = guest;
  if (game.visitors?.[id]?.drink === call) return no('One is enough. They have a ship to fly.');
  const paid = pay(game, 'Bar', 'A drink with ' + visitor.name, DRINK);
  if ('no' in paid) return paid;
  return did(remember(paid.game, id, (m) => ({ drink: call, trust: m.trust + 1 })), loungeSay(visitor, 'drink', call));
}

/** What each kind of captain hears about first. */
const ears: Record<Side, RumourKind[]> = {
  government: ['raider', 'job', 'claim'],
  corporation: ['price', 'job', 'crew'],
  independent: ['claim', 'price', 'raider', 'crew'],
};
export const newsHeard = (game: Game, guest: Guest) => game.visitors?.[guest.visitor.id]?.news === guest.call;
/** One true thing, once in a stay, and free. It goes with what has been heard at the bar. */
export function news(game: Game, station: string, id: string): Did {
  const guest = here(game, station, id);
  if (!guest) return no(GONE);
  const { visitor, call } = guest;
  if (newsHeard(game, guest)) return no('That is all they know. Ask again when they are next in port.');
  const town = townAt(station);
  const kinds = ears[flagOf(visitor.flag).side];
  const told = kinds.flatMap((kind) => fresh(game, town, kind).slice(0, 2));
  if (!told.length) return no('They know nothing you have not heard.');
  const rumour = { ...pick(told, game.seed, id, call, 'news'), source: visitor.ship };
  return did(
    remember({ ...game, rumours: addRumour(game, rumour) }, id, () => ({ news: call })),
    loungeSay(visitor, 'news', call) + ' ' + rumour.text,
  );
}

// ── A run they cannot make ─────────────────────────────────────────────

/** Why a captain gives a run away. With the first two the ship stays where she is, and joins nobody. */
export const troubles = ['coil', 'crew', 'orders', 'racks', 'client'] as const;
export type Trouble = (typeof troubles)[number];
const grounds: readonly Trouble[] = ['coil', 'crew'], elsewhere: readonly Trouble[] = ['orders', 'racks', 'client'];
const relayShare: Record<Visit['berth'], number> = { trader: 0.6, lighter: 0.65, courier: 0.6, cutter: 0.4 };
/** What is wrong aboard on this stay, or nothing. */
export function troubleOf({ visitor, berth, call, landed, station, other }: Visit): Trouble | undefined {
  // Whoever has just crossed with us is fit to fly, and has no run waiting.
  if (landed) return;
  // A run within one orbit goes to a captain who lives there, and nobody lives in the orbits of the far ports.
  const town = townAt(station);
  if (town === townAt(other) && !callers.some((c) => homePort(c) === town)) return;
  // One in four of them is something wrong with the ship herself.
  if (roll(visitor.id, call, 'trouble') < relayShare[berth]) return pick(roll(visitor.id, call, 'ship') < 0.25 ? grounds : elsewhere, visitor.id, call, 'which');
}
export const grounded = (visit: Visit) => {
  const trouble = troubleOf(visit);
  return !!trouble && grounds.includes(trouble);
};

/** What the captain keeps of the pay for finding it, by standing. */
const cuts = [0.25, 0.18, 0.12, 0.06];
/** A run somebody else has started the clock on pays this much over the usual rate. */
const RUSH = 1.4;
const round10 = (n: number) => Math.max(10, Math.round(n / 10) * 10);

export interface Relay { offer: Offer; trouble: Trouble; cut: number; whole: number }
/**
 * The run a captain would pass on, on the client's own terms. It is late
 * already, so it pays over the usual rate and allows fewer days. A lighter's
 * goes to a ship in this orbit and is handed over alongside.
 */
export function relayOf(game: Game, visit: Visit): Relay | undefined {
  const { visitor, call } = visit;
  const trouble = troubleOf(visit);
  if (!trouble || game.visitors?.[visitor.id]?.relay === call) return;
  const from = townAt(visit.station), to = townAt(visit.other);
  const seed = [visitor.id, call, 'relay'] as const;
  const { index } = visitorStanding(game, visitor.id);
  const cut = cuts[index];
  const id = ['relay', visitor.id, call].join('-');
  const flag = flagOf(visitor.flag);
  const common = {
    id, from, to, passedOn: visitor.id,
    client: flag.side === 'independent' ? 'Capt. ' + visitor.name + ' · ' + visitor.ship : flag.name,
  };
  const cargo = cargoOf(visit);
  if (from === to) {
    const receiver = pick(callers.filter((c) => homePort(c) === from), ...seed, 'ship');
    const pods = cargo ? Math.min(8, cargo.pods) : 0;
    const party: FareId | undefined = cargo ? undefined : 'officer';
    const heads = party ? 1 : 0;
    const whole = round10((250 + 34 * pods + 120 * heads) * 1.15);
    return {
      trouble, cut, whole,
      offer: {
        ...common, recipient: receiver.to, goods: cargo?.goods, pods, party, heads, days: 2, pay: round10(whole * (1 - cut)),
        title: (cargo ? goodsNames[cargo.goods] : fares.officer.name) + ' for ' + receiver.ship.name,
      },
    };
  }
  const days = typicalDays(from, to, game, visit.since);
  const party: FareId | undefined = cargo ? undefined : pick(['officer', 'clerk'] as const, ...seed, 'party');
  const heads = party ? fares[party].heads[0] : 0;
  const pods = cargo ? Math.min(14, cargo.pods) : 0;
  const whole = round10((pods * podRate(days) + (party ? heads * headRate(fares[party], days) : 0)) * RUSH);
  return {
    trouble, cut, whole,
    offer: {
      ...common, goods: cargo?.goods, pods, party, heads, days: Math.ceil(days * 1.2 + 1.5), pay: round10(whole * (1 - cut)),
      title: (cargo ? goodsNames[cargo.goods] : fares[party!].name) + ' for ' + towns[to].name,
    },
  };
}
export const relayHold = (game: Game, relay: Relay) =>
  game.busy && game.busy.until > game.at ? 'Finish the work under way first.' : jobHold(game, relay.offer);

/** Take a run over. It comes across the pier at once, and the clock starts now. */
export function takeOver(game: Game, station: string, id: string): Did {
  const guest = here(game, station, id);
  if (!guest) return no(GONE);
  const relay = relayOf(game, guest);
  if (!relay) return no('There is nothing left to take over.');
  const hold = relayHold(game, relay);
  if (hold) return no(hold);
  const taken = acceptAboard(game, relay.offer);
  if ('no' in taken) return taken;
  const { visitor, call } = guest;
  const receiver = captainOf(relay.offer.recipient);
  const words = loungeSay(visitor, 'handover', call) + ' ' + relay.offer.title + ', ' + cr(payOf(game, relay.offer)) + ', in ' + daysOf(relay.offer.days) + '. ' +
    (receiver ? 'Hard dock with ' + receiver.ship.name + ' to hand it over.' : 'Hand it over at the job board there.');
  return did(note(remember(taken.game, id, () => ({ relay: call })), 'Took over ' + relay.offer.title + ' from ' + visitor.ship + '.', visitor.name), words);
}
