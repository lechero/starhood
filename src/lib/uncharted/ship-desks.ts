import { benchItem, metalKg } from './bench';
import { captainOf } from './captains';
import { aPart, askHere } from './fab-bench';
import { hires, mateAt, officers, people, stationNames } from './crew';
import { cutOut } from './faces';
import { engineerSays } from './engine-desk';
import { alerts } from './company';
import { companyWord, pressing } from './company-views';
import { freePods } from './goods';
import { humCard } from './hum';
import { mooredAt } from './anchorages';
import { forHere, payOf } from './jobs';
import { warnings } from './outposts';
import { runsOf } from './shuttle-roster';
import { nextOrder } from './story';
import { towns } from './towns';
import { berths, cr, type Game, type Mate, type Station } from './types';
import { sheet } from './upgrades';
import { spoken, tonnes } from './readings';

// The ship has desks as a station has counters: a room, somebody who works
// there, and what they look after. This file is who and what. ShipDesk.tsx
// draws it, and CrewPods.tsx puts the same people on the inner ring.

/** One page of a desk. The page tells which desk it lies on. */
export type PageId = 'helm' | 'tactical' | 'ship' | 'bench' | 'ledger' | 'hold' | 'jobs' | 'earn' | 'belt' | 'crew' | 'log' | 'news' | 'near' | 'way' | 'company' | 'lines' | 'bases' | 'powers';
export type DeskId = 'helm' | 'tactical' | 'engineer' | 'operations' | 'crew' | 'near' | 'company';
/** The places of the inner ring. Navigation is Pip's, and opens the list of destinations. */
export const seatIds = ['helm', 'navigation', 'tactical', 'engineer', 'operations', 'crew'] as const satisfies readonly (Exclude<DeskId, 'near' | 'company'> | 'navigation')[];
export type SeatId = (typeof seatIds)[number];

export const pagesOf: Record<DeskId, readonly PageId[]> = {
  helm: ['helm'],
  tactical: ['tactical'],
  engineer: ['ship', 'bench'],
  operations: ['ledger', 'hold', 'jobs', 'earn', 'belt'],
  crew: ['crew', 'log', 'news'],
  near: ['near', 'way'],
  company: ['company', 'lines', 'bases', 'powers'],
};
export const deskOf = (page: PageId) => (Object.keys(pagesOf) as DeskId[]).find((desk) => pagesOf[desk].includes(page))!;
export const deskNames: Record<DeskId, string> = {
  helm: 'Helm', tactical: 'Tactical', engineer: 'Engineering', operations: 'Operations', crew: 'Crew quarters', near: 'Nearby', company: 'Company',
};

const bridge = (room: string) => '/uncharted/bridges/' + room + '.webp';
/** The room behind each desk. The belt is worked from the mining deck. */
export const roomAt = (page: PageId) => bridge(page === 'belt' ? 'mining' : ({
  helm: 'scout', tactical: 'watch', engineer: 'tender', operations: 'salvage', crew: 'garden', near: 'command', company: 'citadel',
} satisfies Record<DeskId, string>)[deskOf(page)]);

/** The room as a pod of the ring. */
export const podAt = (seat: SeatId) => '/uncharted/desks/' + seat + '.webp';
/** The pictures of the desks: a pod for each seat, and everybody who can serve aboard cut out in two sizes. */
export const deskPictures = (): string[] => [...seatIds.map(podAt), ...[...officers, ...hires].flatMap(({ id }) => [cutOut(id), cutOut(id, true)])];

/** Whose work a page is. A hire who came aboard for it does it in place of the officer. */
const workOf: Partial<Record<PageId, readonly Station[]>> = {
  helm: ['helm'], tactical: ['tactical'], ship: ['engineer'], bench: ['engineer'],
  ledger: ['operations'], hold: ['operations'], jobs: ['operations'], way: ['operations'],
  company: ['operations'], lines: ['operations'], bases: ['operations'], powers: ['operations'],
  earn: ['pilot', 'operations'], belt: ['prospector', 'operations'],
};

export const PIP = 'pip';
export interface Speaker {
  /** Nobody, where the desk is empty. */
  id?: string;
  name: string;
  role: string;
  skill?: number;
}
const speaker = (mate: Mate): Speaker => ({ id: mate.id, name: mate.name, role: stationNames[mate.station], skill: mate.skill });

/** Who answers at a desk, on the page that is open. */
export function speakerAt(game: Pick<Game, 'crew'>, page: PageId): Speaker {
  const work = workOf[page];
  if (work) {
    const mate = work.map((station) => mateAt(game, station)).find(Boolean);
    return mate ? speaker(mate) : { name: 'Nobody here', role: stationNames[work.at(-1)!] };
  }
  if (page !== 'crew') return { id: PIP, name: 'Pip', role: 'Advisor' };
  const mate = mateAt(game, 'steward') ?? game.crew[0];
  return mate ? speaker(mate) : { name: 'Nobody here', role: 'All desks' };
}
/** Everybody else in the room: at home in the crew quarters, and nowhere else. */
export const companyAt = (game: Pick<Game, 'crew'>, page: PageId) =>
  page === 'crew' ? game.crew.map((mate) => mate.id).filter((id) => id !== speakerAt(game, page).id).slice(0, 3) : [];

/** Who is seen in a pod of the inner ring: the one at the desk, and two of the crew in their quarters. */
export function facesAt(game: Pick<Game, 'crew'>, seat: SeatId): string[] {
  if (seat === 'navigation') return [PIP];
  if (seat !== 'crew') {
    const mate = mateAt(game, seat);
    return mate ? [mate.id] : [];
  }
  // Those who have no other pod first.
  const own = game.crew.filter((mate) => (berths as readonly Station[]).includes(mate.station));
  return [...own, ...game.crew.filter((mate) => !own.includes(mate))].slice(0, 2).map((mate) => mate.id);
}
/** What a seat is for, said with the name of who sits there. */
export function seatTitle(game: Pick<Game, 'crew'>, seat: SeatId): string {
  if (seat === 'navigation') return 'Navigation · Pip · Plot a course';
  if (seat === 'crew') return 'Crew quarters · ' + (game.crew.length || 'Nobody') + ' aboard · Story and news';
  const does: Record<Exclude<SeatId, 'navigation' | 'crew'>, string> = {
    helm: 'Fuel, course and the stick', tactical: 'Hull, guns and heat', engineer: 'Ship, engine room and bench', operations: 'Purse, hold and jobs',
  };
  return deskNames[seat] + ' · ' + (mateAt(game, seat)?.name ?? 'Empty desk') + ' · ' + does[seat];
}

/** Half the hull is gone. That waits for nobody. */
export const holed = (game: Game) => game.hull < sheet(game).hullPoints / 2;
/** A desk with something that will not wait: the pod on the ring carries the same lamp as a counter's. */
export const waitsAt = (game: Game, seat: SeatId): boolean => seat === 'engineer' ? holed(game) || !!humCard(game)
  : seat === 'operations' ? forHere(game).length > 0 || warnings(game).length > 0 || pressing(alerts(game)).length > 0
  : seat === 'crew' && (!!game.short || !!game.dose);

/** What only the deck knows, for somebody to speak about. */
export interface Sight {
  now: number;
  fuelKg: number;
  /** The world on the other end of a course under way, and the seconds left. */
  bound?: { to: string; left: number };
  /** The second she burns, where that is settled or on the table. */
  burn?: number;
  /** The port she will lie in next, or the ship she will lie beside, and the seconds until then. */
  ahead?: { to: string; left: number };
  /** A rush call nobody has answered yet: who waits, and the seconds left. */
  rush?: { who: string; left: number };
  /** Another captain is calling. */
  calling?: boolean;
  ships?: number;
  leads?: number;
}

/** A count with its noun: 1 job, 2 jobs. */
export const many = (n: number, one: string, more = one + 's') => n + ' ' + (n === 1 ? one : more);

/** What they have to say about the page that is open. With nothing to report they say something of their own. */
export function deskWord(game: Game, page: PageId, sight: Sight): string {
  const { id } = speakerAt(game, page);
  // Nobody can report from an empty desk. The figures on the page still do.
  if (!id) return 'This desk is empty, Captain. Somebody in the bar of a port may want it.';
  const own = () => people[id]?.watch ?? people[id]?.says ?? 'All is well, Captain.';
  const s = sheet(game);
  switch (page) {
    case 'helm':
      if (sight.bound) return 'We’re on course for ' + sight.bound.to + ', ' + spoken(sight.bound.left) + ' to go.';
      if (sight.fuelKg < 0.25 * s.tankKg) return 'We’re down to ' + tonnes(sight.fuelKg, 'down') + ' of fuel, Captain. Let’s fill up before we go anywhere.';
      return own();
    case 'tactical':
      if (game.hull < s.hullPoints / 2) return 'I wouldn’t pick a fight with the hull like this. Let’s mend it first.';
      if (!game.bench.belts && !game.bench.decoys) return 'We have no decoys and no spare ammo. The bench can make both.';
      return own();
    case 'ship':
      if (game.busy) return game.busy.what + '. ' + spoken(game.busy.until - sight.now) + ' to go, Captain.';
      if (humCard(game)) return engineerSays(game);
      if (game.hull < s.hullPoints) return 'The hull is at ' + game.hull + ' of ' + s.hullPoints + '. ' + (game.bench.patches ? 'I have a plate ready to weld on.' : 'A yard can make it whole.');
      return own();
    case 'bench': {
      const work = game.bench.queue[0];
      if (work) return 'The bench is at work: ' + benchItem(game, work.item).toLowerCase() + ', ' + spoken(work.until - sight.now) + ' to go.';
      const ask = askHere(game);
      if (ask) return captainOf(ask.by)?.ship.name + ' wants ' + aPart(ask.part) + ' from our bench. Shall I?';
      return metalKg(game) < 1 ? 'The bunker has no metal. Give me a pod of it and I’ll make what we need.' : 'The bench is free. What shall I make?';
    }
    case 'ledger':
      if (Math.round(game.owed) > game.purse) return 'We owe the crew ' + cr(game.owed) + ', and the purse doesn’t cover it. We need a paying job.';
      return Math.round(game.owed) ? 'We owe the crew ' + cr(game.owed) + ' in wages. We settle that in port.' : 'We have ' + cr(game.purse) + ' in the purse, Captain.';
    case 'hold': {
      const free = freePods(game);
      if (free <= 0) return 'The hold is full. Let’s sell or deliver something.';
      return free === s.pods ? 'All ' + s.pods + ' pods are empty, Captain. Empty pods earn nothing.' : free + ' of ' + s.pods + ' pods are free. There’s room for a good buy.';
    }
    case 'jobs': {
      const here = forHere(game).length;
      if (here) return (here === 1 ? 'One of our jobs ends here. Hand it over' : here + ' of our jobs end here. Hand them over') + ' and we get paid.';
      if (!game.jobs.length) return 'No jobs in hand. We can hold three at a time.';
      return many(game.jobs.length, 'job') + ' in hand, worth ' + cr(game.jobs.reduce((sum, job) => sum + payOf(game, job), 0)) + (game.jobs.length > 1 ? ' together.' : '.');
    }
    case 'earn': {
      const out = runsOf(game), booked = game.plan?.length ?? 0;
      if (sight.rush) return sight.rush.who + ' needs a boat in a hurry, and pays double. The call ends in ' + spoken(sight.rush.left) + '.';
      if (out.length) return many(out.length, 'boat') + (out.length === 1 ? ' is out, back in ' : ' are out, the first back in ') + spoken(Math.min(...out.map((run) => run.until)) - sight.now) + '.' +
        (booked ? ' ' + many(booked, 'more run') + ' booked behind ' + (out.length === 1 ? 'it' : 'them') + '.' : '');
      if (sight.burn) return 'We burn in ' + spoken(sight.burn - sight.now) + '. The boats can earn until then, Captain.';
      if (sight.ahead) return booked ? many(booked, 'run') + ' booked for when we reach ' + sight.ahead.to + '. The boats go as soon as we’re there.'
        : sight.ahead.to + ' is ' + spoken(sight.ahead.left) + ' off. Book now, and the boats leave as we arrive.';
      return 'A shuttle in its cradle earns nothing. Let’s send one out.';
    }
    case 'belt':
      if (warnings(game).length) return 'Jumpers are on their way to our ground, Captain.';
      return game.deeds.length ? 'We hold ' + many(game.deeds.length, 'claim') + ' out here.' : 'Let’s find a rock that is worth the drill.';
    case 'crew':
      if (game.short) return 'We’re on short rations, Captain. Everybody feels it.';
      if (game.dose) return 'Jupiter gave us all a dose, Captain. It wears off at the next port that isn’t here.';
      return own();
    case 'log': {
      const order = nextOrder(game);
      if (order) return 'Our next step: ' + order.text + (/[.!?]$/.test(order.text) ? '' : '.');
      return 'The story is behind us, Captain. The flight is your own.';
    }
    case 'news':
      return sight.leads ? many(sight.leads, 'lead') + ' worth a look, Captain.' : 'I’ve heard nothing new. Bars and other captains are where the talk is.';
    case 'near':
      if (sight.calling) return 'A captain is calling us. Shall I put them through?';
      if (game.call) return 'We’re berthed at ' + towns[game.call.town].name + '. The lock is open, Captain.';
      return sight.ships ? many(sight.ships, 'ship') + ' share' + (sight.ships === 1 ? 's' : '') + ' this orbit with us.' : 'Here’s what lies within reach, Captain.';
    case 'way':
      return mooredAt(game)?.word ?? 'We’ve cast off, Captain.';
    case 'company':
    case 'lines':
    case 'bases':
    case 'powers':
      return companyWord(game, page);
  }
}
