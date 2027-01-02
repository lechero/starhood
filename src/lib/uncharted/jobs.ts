import type { Passage } from '../../engine/ship-ports';
import { rememberDelivery, standing } from './reputation';
import { ownerForClient } from './owners';
import { creditOwnerJob } from './procurement';
import { captainOf } from './captains';
import { credit, heads, jobBonus, loadingPace, startingCrew, wagesPerDay } from './crew';
import { fares, type Fare } from './fares';
import { farFare, farPay } from './far-ports';
import { freePods, goodsNames, stow } from './goods';
import { fuelCost, portDues } from './harbour';
import { book, note, short } from './money';
import { letDown, settlePartners, sharesSay } from './partners';
import { isShuttle, magpie } from './ship';
import { flying } from './shuttle-roster';
import { chapterOf } from './story';
import { sheet } from './upgrades';
import {
  daysOf,
  cr, did, no, roll, pick, dayOf, DAY, HOUR,
  type Did, type FareId, type Game, type GoodsId, type Job, type Offer, type TownId,
} from './types';
import { towns, typicalBurn, typicalDays } from './towns';
import { answer, fareSay, say } from './words';
import { spoken, tonnes } from './readings';
import { deepPorts } from './deep-jobs';
import { storesHold } from './larder';

// Jobs you carry yourself: accept, load your own hold, fly your own ship,
// hand over at the right port, and be paid once. Each step changes the save
// and removes what it used, so nothing can be done twice.

export const MAX_JOBS = 3;
/** At this many hull points a yard holds her at the berth: the same number the raiders leave her with. */
const HULL_HELD = 10;
/** The board is drawn afresh every three days, the same for the same save. */
export const WINDOW_DAYS = 3;

/** The first assignments: ordinary jobs that are on the board until taken, so the first hour never depends on luck. */
export const firstOffers: Offer[] = [
  { id: 'first-survey', first: true, title: 'Survey team to the Moon', client: 'Selene Combine', from: 'highport', to: 'shackleton', pay: 800, days: 3, pods: 0, party: 'survey', heads: 4 },
  { id: 'first-machinery', first: true, title: 'Machinery for the slips', client: 'Selene Combine', from: 'highport', to: 'shackleton', pay: 1_000, days: 4, goods: 'machinery', pods: 12, heads: 0 },
  { id: 'first-propellant', first: true, title: 'Propellant for Phobos', client: 'Mars Commonwealth', from: 'shackleton', to: 'phobos-yard', pay: 2_250, days: 40, goods: 'propellant', pods: 18, heads: 0 },
  { id: 'first-engineers', first: true, title: 'Two engineers and their crates', client: 'Meridian Lines', from: 'shackleton', to: 'phobos-yard', pay: 2_150, days: 40, goods: 'machinery', pods: 10, party: 'engineers', heads: 2 },
  { id: 'first-food', first: true, title: 'Food for the belt, and the tomatoes have right of way', client: 'Occator Water Company', from: 'phobos-yard', to: 'occator', pay: 2_600, days: 52, goods: 'food', pods: 20, heads: 0 },
];

const clients: Record<TownId, string[]> = {
  highport: ['Earth Accord', 'Meridian Lines', 'Selene Combine'],
  shackleton: ['Selene Combine', 'Mars Commonwealth', 'Meridian Lines'],
  'phobos-yard': ['Mars Commonwealth', 'Occator Water Company', 'Ironvale'],
  occator: ['Occator Water Company', 'Mars Commonwealth', 'a prospectors’ cooperative'],
  ishtar: ['The Ishtar co-operative', 'Meridian Lines', 'Earth Accord'],
  terminator: ['Earth Accord', 'Meridian Lines', 'Selene Combine'],
  rheasilvia: ['Halden Ore', 'Occator Water Company', 'Ironvale Security'],
  'psyche-deep': ['Halden Ore', 'Ironvale Security', 'a prospectors’ cooperative'],
  'pallas-freehold': ['a captain who gives no name', 'a breakers’ crew', 'a prospectors’ cooperative'],
  callisto: ['Jovian League', 'The crews of Io', 'Longline Deep Space'],
  titan: ['Titan Assembly', 'The ferrymen', 'Jovian League'],
  titania: ['Longline Deep Space', 'Titan Assembly', 'The canyon survey'],
  triton: ['Longline Deep Space', 'The crew of a long ship', 'The geyser watch'],
  pluto: ['The Far Wardens', 'Longline Deep Space', 'Somebody at the listening post'],
};
/**
 * What a pod pays for a crossing of so many days. A short hop pays by the
 * day, so a day trip to the Moon is not paid like a month to Mars. A long
 * crossing pays 45 cr and 2.5 cr a day: about what the extra days cost her,
 * so a slow month pays its way and no more.
 */
export const podRate = (days: number) => Math.min(20 + 3.75 * days, 45 + 2.5 * days);
/** Days a fare pays in full. After that a head pays a quarter of the daily rate. */
export const FARE_FULL_DAYS = 30;
/** What one head of a party pays for a crossing of so many days. */
export const headRate = (fare: Pick<Fare, 'boarding' | 'perDay'>, days: number) =>
  fare.boarding + fare.perDay * Math.min(days, FARE_FULL_DAYS) + (fare.perDay / 4) * Math.max(0, days - FARE_FULL_DAYS);
export const allowed = (days: number) => Math.ceil(days * 1.45 + 2.5);
const round50 = (n: number) => Math.max(50, Math.round(n / 50) * 50);

/** A cargo for one of the ports this board posts for: its own lanes, or the ports named. */
function cargoOffer(game: Game, from: TownId, window: number, n: number | string, ports: TownId[] = towns[from].lanes): Offer | undefined {
  const pairs: [GoodsId, TownId][] = [];
  for (const goods of towns[from].sells)
    for (const to of ports) if (to !== from && towns[to].wants.includes(goods)) pairs.push([goods, to]);
  if (!pairs.length) return undefined;
  const seed = [game.seed, 'cargo', from, window, n] as const;
  const [goods, to] = pick(pairs, ...seed, 'pair');
  const days = typicalDays(from, to, game, window * WINDOW_DAYS * DAY);
  const pods = 6 + Math.floor(roll(...seed, 'pods') * (Math.min(sheet(game).pods, 30) - 5));
  return {
    id: ['cargo', from, window, n].join('-'),
    title: goodsNames[goods] + ' for ' + towns[to].name,
    client: pick(clients[from], ...seed, 'client'),
    from, to, goods, pods, heads: 0,
    pay: round50(pods * podRate(days) * farPay(from, to) * (0.9 + 0.25 * roll(...seed, 'pay'))),
    days: allowed(days),
  };
}
function fareOffer(game: Game, from: TownId, window: number, n: number | string, ports: TownId[] = towns[from].lanes): Offer | undefined {
  const kinds = (Object.keys(fares) as FareId[]).filter((id) => fares[id].found.includes(from));
  if (!kinds.length || !ports.length) return undefined;
  const seed = [game.seed, 'fare', from, window, n] as const;
  const fare = fares[pick(kinds, ...seed, 'kind')];
  const to = pick(ports, ...seed, 'to');
  const days = typicalDays(from, to, game, window * WINDOW_DAYS * DAY);
  const count = fare.heads[0] + Math.floor(roll(...seed, 'heads') * (fare.heads[1] - fare.heads[0] + 1));
  return {
    id: ['fare', from, window, n].join('-'),
    title: fare.name + ' for ' + towns[to].name,
    client: fare.name,
    from, to, pods: 0, party: fare.id, heads: count,
    pay: round50(count * headRate(fare, days) * farFare(from, to)),
    days: allowed(days),
  };
}

/** What it takes in fuel, stores and berth to reach the nearest port from here. */
function fareHome(game: Game, town: TownId) {
  const to = [...towns[town].lanes].sort((a, b) => typicalDays(town, a, game) - typicalDays(town, b, game))[0];
  const days = typicalDays(town, to, game);
  const fuelKg = typicalBurn(town, to, game) * magpie.tankKg;
  const fuel = fuelCost(town, fuelKg);
  const stores = heads(game) * (days + 1) * towns[town].provisionsPerHeadDay;
  // A hull the yard will not let go is mended out of the advance too, where somebody can mend it.
  const mend = game.hull <= HULL_HELD && towns[town].places.includes('yard') ? (HULL_HELD + 5 - game.hull) * 9 : 0;
  // What must be paid before she may cast off at all, however full her tanks are.
  const due = portDues(game) + mend;
  return { to, days, due, fuelKg, cost: Math.ceil((fuel + stores + mend + towns[town].berthFee + towns[to].berthFee + game.owed) / 50) * 50 };
}
// A longer crossing costs the opening crew more days of wages and stores.
// Pay those extra days once, independent of the player's hires or refits.
const crew = startingCrew();
function dated(game: Game, offer: Offer, at: number): Offer {
  const usual = typicalDays(offer.from, offer.to);
  const days = typicalDays(offer.from, offer.to, game, at);
  if (days <= usual * 1.05) return offer;
  const daily = wagesPerDay({ crew }) + (1 + crew.length + offer.heads) * towns[offer.from].provisionsPerHeadDay;
  return { ...offer, pay: round50(offer.pay + (days - usual) * daily), days: Math.max(offer.days, allowed(days)) };
}

/** The board at a port today. A reload does not change it. */
export function board(game: Game, town: TownId, fuelKg = game.fuel ?? Infinity): Offer[] {
  const window = Math.floor(dayOf(game.at) / WINDOW_DAYS);
  const offers: Offer[] = firstOffers.filter((o) => o.from === town).map((o) => dated(game, o, window * WINDOW_DAYS * DAY));
  const cargo = 2 + Math.floor(roll(game.seed, 'board', town, window, 'c') * 2);
  for (let n = 0; n < cargo; n++) {
    const offer = cargoOffer(game, town, window, n);
    if (offer) offers.push(offer);
  }
  const passengers = 1 + Math.floor(roll(game.seed, 'board', town, window, 'f') * 2);
  for (let n = 0; n < passengers; n++) {
    const offer = fareOffer(game, town, window, n);
    if (offer) offers.push(offer);
  }
  // One more posting for a port further out, where this port has a lane to one.
  const far = towns[town].far;
  if (far?.length) {
    const offer = cargoOffer(game, town, window, 'far', far) ?? fareOffer(game, town, window, 'far', far);
    if (offer) offers.push(offer);
  }
  // And one or two for the ports beyond the belt, where she can go that far.
  const deep = deepPorts(game, town);
  if (deep.length) offers.push(...[cargoOffer(game, town, window, 'deep', deep), fareOffer(game, town, window, 'deep', deep)].filter((offer) => !!offer));
  // Never stranded: a purse that cannot pay what holds her here, or can neither fill empty tanks,
  // always finds one job paid in advance.
  const home = fareHome(game, town);
  const dry = game.purse < home.cost && fuelKg < home.fuelKg * 1.1;
  if (dry || game.purse < home.due) {
    const goods = towns[town].sells[0];
    offers.unshift({
      id: ['advance', town, window].join('-'),
      title: goodsNames[goods] + ' for ' + towns[home.to].name + ', paid in advance',
      client: 'The shipping office',
      // A light load where the hold is part full: the job has to fit beside what she already carries.
      from: town, to: home.to, goods, pods: Math.max(1, Math.min(10, jobSpace(game).pods)), heads: 0,
      pay: home.cost + 300, advance: home.cost, days: allowed(home.days) + 4,
    });
  }
  return offers.filter((o) => !game.taken.includes(o.id) && !game.jobs.some((j) => j.id === o.id));
}

export const usedCabins = (game: Pick<Game, 'cabins'>) => game.cabins.reduce((n, p) => n + p.heads, 0);
export const freeCabins = (game: Game) => sheet(game).cabins - usedCabins(game);

/** Space available to new contracts. Signing reserves space before loading. */
export function jobSpace(game: Game) {
  let pods = freePods(game);
  let cabins = freeCabins(game);
  for (const job of game.jobs) {
    if (job.loaded) continue;
    pods -= job.pods;
    cabins -= job.heads;
  }
  return { pods, cabins };
}

/** The one reason a job cannot be taken, or nothing. */
export function jobHold(game: Game, offer: Offer) {
  if (offer.priority) {
    const issuer = captainOf(offer.issuer);
    if (!issuer || !standing(game, issuer).priority) return 'Earn Trusted standing with this captain first.';
  }
  if (game.jobs.length >= MAX_JOBS) return 'Three jobs are in hand. Hand one over first.';
  const { pods, cabins } = jobSpace(game);
  if (offer.pods > pods)
    return 'Hold too small: it needs ' + offer.pods + ' free pods and you have ' + Math.max(0, pods) + '.';
  if (offer.heads > cabins)
    return 'No cabin free: it needs ' + offer.heads + ' and you have ' + Math.max(0, cabins) + '.';
  const days = typicalDays(offer.from, offer.to, game);
  const far = storesHold(game, days, offer.from);
  if (far) return 'Too far for her provisions: about ' + far;
  // The posting reckons with her class as built. A crossing that burns more than her tank holds waits for another month.
  const burn = typicalBurn(offer.from, offer.to, game) * magpie.tankKg;
  if (burn > sheet(game).tankKg)
    return 'Too far for her tanks this month: about ' + tonnes(burn, 'up') + ' of fuel, and she carries ' + tonnes(sheet(game).tankKg) + '.';
}

/** What a place asks for fuel and stores: a port, or a way station. */
export type Rates = Pick<(typeof towns)[TownId], 'fuelPerTonne' | 'provisionsPerHeadDay'>;
export function expensesAt(rates: Rates, days: number, kilos: number, dailyWages: number, people: number) {
  const fuel = Math.round(kilos * rates.fuelPerTonne / 1000);
  const wages = Math.round(dailyWages * days);
  const provisions = Math.round(people * days * rates.provisionsPerHeadDay);
  return { fuel, wages, provisions };
}
export const passageExpenses = (from: TownId, days: number, kilos: number, dailyWages: number, people: number) =>
  expensesAt(towns[from], days, kilos, dailyWages, people);

/** What a job costs to carry and what it leaves, so nobody needs a calculator. */
export function estimate(game: Game, offer: Offer) {
  const days = typicalDays(offer.from, offer.to, game);
  const kilos = typicalBurn(offer.from, offer.to, game) * magpie.tankKg;
  const { fuel, wages, provisions } = passageExpenses(offer.from, days, kilos, wagesPerDay(game), heads(game) + offer.heads);
  const pay = payOf(game, offer);
  return { days, fuel, wages, provisions, pay, leaves: pay - fuel - wages - provisions };
}
/** The pay with what her people add to it. */
export const payOf = (game: Game, offer: Offer) => Math.round(offer.pay * (1 + jobBonus(game, !!offer.party)));

/** A cash advance comes first when stranded. Otherwise share a crossing
 * with cargo already aboard or the chapter's route, then compare earnings. */
export function suggestedJob(game: Game, postings: Offer[]) {
  const aboard = game.jobs.find((job) => job.loaded);
  const world = aboard ? towns[aboard.to].world : chapterOf(game)?.orders.find((o) => o.go === 'course')?.to;
  const rank = (job: Offer) => job.advance ? 2 : towns[job.to].world === world ? 1 : 0;
  return postings.filter((o) => !jobHold(game, o))
    .map((job) => ({ job, quote: estimate(game, job) }))
    .sort((a, b) => rank(b.job) - rank(a.job) || b.quote.leaves - a.quote.leaves)[0];
}

export function accept(game: Game, offer: Offer): Did {
  if (game.jobs.some((j) => j.id === offer.id) || game.taken.includes(offer.id)) return no('That job is taken.');
  const hold = jobHold(game, offer);
  if (hold) return no(hold);
  const missing = short(game, offer.bond ?? 0);
  if (missing) return no('The bond is ' + cr(offer.bond!) + ', and you are ' + cr(missing) + ' short.');
  let next: Game = {
    ...game,
    jobs: [...game.jobs, { ...offer, taken: game.at, loaded: false }],
    taken: [...game.taken.filter((id) => id.startsWith('first-') || id.includes('-' + Math.floor(dayOf(game.at) / WINDOW_DAYS) + '-')), offer.id],
  };
  if (offer.advance) next = book(next, 'Freight', say.booking('advance', { job: offer.title }), offer.advance);
  if (offer.bond) next = book(next, 'Freight', 'Bond for ' + offer.title, -offer.bond);
  return did(next, answer(game, game.call?.town, 'jobs', 'taken', 'Taken: ' + offer.title + '. Load it here before you cast off.'));
}

/** Hours it takes to bring a job aboard. */
export const loadHours = (game: Game, job: Pick<Offer, 'pods' | 'heads'>) =>
  Math.max(0.5, Math.round((job.pods * 0.15 + (job.heads ? 1 : 0)) * loadingPace(game) * 10) / 10);

export function load(game: Game, id: string): Did {
  const job = game.jobs.find((j) => j.id === id);
  if (!job) return no('No such job in hand.');
  if (job.loaded) return no('It is aboard already.');
  if (game.call?.town !== job.from) return no('It is loaded at ' + towns[job.from].name + '.');
  return putAboard(game, job);
}

/** The jobs she signed for that still stand on this dock. */
export const onDock = (game: Game) => game.jobs.filter((j) => !j.loaded && j.from === game.call?.town);
/** Hours it takes to bring all of that aboard, one after the other. */
export const dockHours = (game: Game) => Math.round(onDock(game).reduce((n, j) => n + loadHours(game, j), 0) * 10) / 10;
/** Bring everything on this dock aboard with one signature. The hours are the same as one by one. */
export function loadAll(game: Game): Did {
  const waiting = onDock(game);
  if (!waiting.length) return no('Nothing of ours is left on this dock.');
  let next = game;
  for (const job of waiting) {
    const aboard = putAboard(next, job);
    if ('no' in aboard) return aboard;
    next = aboard.game;
  }
  const sum = (of: 'pods' | 'heads') => waiting.reduce((n, j) => n + j[of], 0);
  const what = waiting.length === 1 ? inShort(waiting[0].title) : waiting.length === 2 ? 'both jobs' : waiting.length + ' jobs';
  return did({ ...next, busy: { ...next.busy!, what: 'Loading ' + what } },
    answer(game, game.call?.town, 'jobs', 'loaded', loadWords(dockHours(game), sum('pods'), sum('heads'))));
}
/** A title without its aside, for a line that has something else to say. */
export const inShort = (title: string) => title.split(', and ')[0];
const loadWords = (hours: number, pods: number, heads: number) =>
  'Loading takes ' + spoken(hours * HOUR) + '. ' + [pods && pods + ' pods', heads && heads + ' passengers'].filter(Boolean).join(' and ') + ' aboard.';

/** Captain contracts transfer across the collar as soon as both parties sign. */
export function acceptAboard(game: Game, offer: Offer): Did {
  const signed = accept(game, offer);
  if ('no' in signed) return signed;
  return putAboard(signed.game, signed.game.jobs.at(-1)!);
}

function putAboard(game: Game, job: Job): Did {
  const { id } = job;
  if (job.pods > freePods(game)) return no('The hold has room for ' + freePods(game) + ' pods and this needs ' + job.pods + '.');
  if (job.heads > freeCabins(game)) return no('Only ' + freeCabins(game) + ' cabins are free and this party is ' + job.heads + '.');
  if (job.heads && !game.craft.some((c, i) => !c.away && !flying(game, i) && isShuttle(c.kind)))
    return no('Passengers come aboard by shuttle, and the shuttle is away.');
  const hours = loadHours(game, job);
  const until = Math.max(game.busy?.until ?? 0, game.at) + hours * HOUR;
  let next: Game = {
    ...game,
    jobs: game.jobs.map((j) => (j.id === id ? { ...j, loaded: true } : j)),
    hold: job.goods && job.pods ? stow(game.hold, job.goods, job.pods, 0, id) : game.hold,
    cabins: job.party && job.heads ? [...game.cabins, { job: id, kind: job.party, heads: job.heads }] : game.cabins,
    busy: { until, what: 'Loading ' + inShort(job.title) },
  };
  if (job.party) next = note(next, fareSay(next, job.party, 'aboard', id));
  return did(next, answer(game, game.call?.town, 'jobs', 'loaded', loadWords(hours, job.pods, job.heads)));
}

/** What is left of the pay after the days it is late: 2% a day, never under half. */
export function lateShare(job: Job, at: number) {
  const late = Math.max(0, Math.ceil((at - job.taken) / DAY - job.days));
  return { late, share: Math.max(0.5, 1 - 0.02 * late) };
}
/** Whether a party's one wish was met, as the game can check it. */
export function wishMet(game: Game, job: Job) {
  switch (job.party) {
    case 'survey':
      return freePods(game) >= 2;
    case 'clerk':
      return lateShare(job, game.at).late === 0;
    case 'family':
      return !job.fought;
    case 'officer':
      return !job.called;
    case 'nameless':
      return !game.call?.berthPaid;
    case 'engineers':
      return game.hold.some((lot) => lot.job === job.id);
    default:
      return false;
  }
}
export function settlement(game: Game, job: Job) {
  const { late, share } = lateShare(job, game.at);
  const base = Math.round(payOf(game, job) * share);
  const fare = job.party ? fares[job.party] : undefined;
  const tip = fare?.tip && wishMet(game, job) ? Math.round(base * fare.tip) : 0;
  const { advance = 0, bond = 0 } = job;
  return { late, share, base, tip, advance, bond, total: base + tip - advance + bond };
}

/** What we carry for this very port. It can be handed over while all hands are on something else. */
export const forHere = (game: Game) => game.jobs.filter((j) => j.loaded && !j.recipient && !!game.call && j.to === game.call.town);

/** Settlement for a captain needs the live, locked passage. Being in
 * the right region or holding station astern does not deliver a job. */
export function handOver(game: Game, id: string, passage?: Passage): Did {
  const job = game.jobs.find((j) => j.id === id);
  if (!job) return no('No such job in hand.');
  if (!job.loaded) return no('It was never loaded. It is still at ' + towns[job.from].name + '.');
  const recipient = captainOf(job.recipient);
  if (job.recipient !== undefined) {
    if (!recipient) return no('The receiving ship is unavailable.');
    if (game.call || game.inPort || game.world !== recipient.ship.id ||
        passage?.state !== 'keeping' || !passage.hardDock || passage.to !== recipient.to)
      return no('Hard dock with ' + recipient.ship.name + ' to deliver to Captain ' + recipient.name + '.');
    if (game.busy && game.busy.until > game.at) return no('Finish loading first.');
    const pods = game.hold.filter((lot) => lot.job === id && lot.goods === job.goods).reduce((n, lot) => n + lot.pods, 0);
    const heads = game.cabins.filter((fare) => fare.job === id && fare.kind === job.party).reduce((n, fare) => n + fare.heads, 0);
    if (pods !== job.pods || heads !== job.heads) return no('The manifest does not match what you have aboard.');
  } else if (game.call?.town !== job.to) return no('It is for ' + towns[job.to].name + '.');
  const sum = settlement(game, job);
  const fare = job.party ? fares[job.party] : undefined;
  let next = book(game, job.party && !job.pods ? 'Fare' : 'Freight', sum.late ? say.booking('deliveredLate', { job: job.title, late: daysOf(sum.late) }) : say.booking('delivered', { job: job.title }), sum.total);
  next = {
    ...next,
    jobs: next.jobs.filter((j) => j.id !== id),
    hold: next.hold.filter((lot) => lot.job !== id),
    cabins: next.cabins.filter((p) => p.job !== id),
  };
  if (fare) next = note(next, fareSay(next, job.party!, sum.tip ? 'pleased' : 'sour', id));
  next = credit(next, 'operations', sum.base);
  if (fare) next = credit(next, 'steward', 1);
  next = rememberDelivery(next, job, !!sum.late);
  next = settlePartners(next, job, !!sum.late);
  const sponsor = !job.issuer && !job.recipient && !sum.late && ownerForClient(job.client);
  if (sponsor) next = creditOwnerJob(next, sponsor);
  if (recipient) {
    const words = (job.heads ? 'Everyone is aboard' + (job.pods ? ' with their crates' : '') : 'Cargo received') +
      '. We’ve paid ' + cr(sum.total) + (sum.tip ? ', including a ' + cr(sum.tip) + ' bonus' : '') +
      (sum.late ? ' after the late fee' : '') + '.';
    return did(note(next, job.title + ' delivered to ' + recipient.ship.name + ' for ' + cr(sum.total) + '.', recipient.name), words);
  }
  return did(
    next,
    answer(game, game.call?.town, 'jobs', sum.late ? 'late' : sum.tip ? 'tipped' : 'paid', 'Paid ' + cr(sum.total) + (sum.tip ? ', ' + cr(sum.tip) + ' of it a tip' : '') +
      (sum.late ? '. ' + daysOf(sum.late) + ' late: ' + Math.round(sum.share * 100) + '% of the pay' : '') +
      (sum.advance ? '. The advance of ' + cr(sum.advance) + ' is taken off' : '') + (sum.bond ? '. The bond of ' + cr(sum.bond) + ' is in it' : '') + '.' +
      (job.joint ? ' ' + sharesSay(job.joint.partners) + '.' : '') +
      (sponsor ? ' +1 trust with ' + job.client + '.' : '')),
  );
}

/** Hand over everything that is for this port with one signature. Each job is booked on its own, as one by one. */
export function handOverAll(game: Game): Did {
  const due = forHere(game);
  if (!due.length) return no('Nothing aboard is for this port.');
  let next = game;
  for (const job of due) {
    const paid = handOver(next, job.id);
    if ('no' in paid) return paid;
    next = paid.game;
  }
  const sums = due.map((job) => settlement(game, job));
  const tips = sums.reduce((n, sum) => n + sum.tip, 0);
  const late = sums.filter((sum) => sum.late).length;
  return did(next, answer(game, game.call?.town, 'jobs', late ? 'late' : tips ? 'tipped' : 'paid',
    'Paid ' + cr(next.purse - game.purse) + ' for ' + (due.length === 2 ? 'both jobs' : due.length + ' jobs') + (tips ? ', ' + cr(tips) + ' of it in tips' : '') +
    (late ? '. ' + (late === 1 ? 'One was' : late + ' were') + ' late' : '') + '.'));
}
/** Two of them, or more, in the words of a key: “Load both”, “Hand over all 3”. */
export const together = (n: number) => (n === 2 ? 'both' : 'all ' + n);

/** Give a job back. At the port it came from, goods and money go back once. Anywhere else it pays nothing. */
export function cancel(game: Game, id: string): Did {
  const job = game.jobs.find((j) => j.id === id);
  if (!job) return no('No such job in hand.');
  if (!game.call) return no('A job is given back at a port.');
  const missing = short(game, job.advance ?? 0);
  if (missing) return no('The advance of ' + cr(job.advance!) + ' goes back first, and you are ' + cr(missing) + ' short.');
  let next: Game = {
    ...game,
    jobs: game.jobs.filter((j) => j.id !== id),
    hold: game.hold.filter((lot) => lot.job !== id),
    cabins: game.cabins.filter((p) => p.job !== id),
    taken: job.first && game.call.town === job.from ? game.taken.filter((x) => x !== id) : game.taken,
  };
  if (job.advance) next = book(next, 'Freight', say.booking('advanceBack', { job: job.title }), -job.advance);
  if (job.joint || job.passedOn) {
    // Somebody gave us their word on this one, so it is not simply given back.
    next = letDown(next, job);
    return did(note(next, job.title + ' given up.'), (job.bond ? 'The bond of ' + cr(job.bond) + ' is lost' : 'It pays nothing') +
      (job.joint ? ', and your partners go their own way.' : ', and the captain who gave it to you will hear of it.'));
  }
  return did(next, answer(game, game.call.town, 'jobs', game.call.town === job.from ? 'givenBack' : 'dropped', game.call.town === job.from ? 'Given back. Nothing is owed either way.' : 'The agent takes it off your hands. It pays nothing.'));
}

/** The next step of each job in hand, for the board aboard. */
export function nextStep(game: Game, job: Job) {
  if (!job.loaded) return game.call?.town === job.from ? 'Load it at the job board' : 'Load at ' + towns[job.from].name;
  if (!job.recipient && game.call?.town === job.to) return 'Hand over at the job board';
  const left = Math.ceil(job.days - (game.at - job.taken) / DAY);
  const step = job.recipient ? 'Hard dock with ' + (captainOf(job.recipient)?.ship.name ?? 'the receiving ship') : 'Carry to ' + towns[job.to].name;
  return step + (left >= 0 ? ' · ' + daysOf(left) + ' left' : ' · ' + daysOf(-left) + ' late');
}
