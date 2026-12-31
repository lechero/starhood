import { note } from './money';
import { ranks } from './reputation';
import { DAY, HOUR, cr, type Game, type Job, type Partner, type VisitorMemory } from './types';
import { backOnRun, stationNamed, townAt, visitorBerths, visitorHulls, visitorOf, visitsAt, type Visit } from './visitors';

// Who among the docked captains knows us, and who flies with us. Kept apart
// from the Lounge so the job rules can settle with them without a circle.

/** Captains the save keeps. The ones we know least go first. */
export const KNOWN_MOST = 60;

export function visitorStanding(game: Pick<Game, 'visitors'>, id: string) {
  const memory = game.visitors?.[id];
  const points = memory?.trust ?? 0;
  const index = ranks.findLastIndex((r) => points >= r.points);
  return { memory, points, index, rank: ranks[index], next: ranks[index + 1] as (typeof ranks)[number] | undefined };
}

/** Write down what a captain remembers from now on. */
export function remember(game: Game, id: string, change: (memory: VisitorMemory) => Partial<VisitorMemory>): Game {
  const before = game.visitors?.[id] ?? { trust: 0, at: game.at, runs: 0, contracts: 0 };
  const memory: VisitorMemory = { ...before, at: Math.max(0, game.at), ...change(before) };
  memory.trust = Math.max(0, memory.trust);
  const visitors = { ...game.visitors, [id]: memory };
  const names = Object.keys(visitors);
  if (names.length > KNOWN_MOST) {
    const [least] = names.filter((n) => n !== id).sort((a, b) => visitors[a].trust - visitors[b].trust || visitors[a].at - visitors[b].at);
    delete visitors[least];
  }
  const next = { ...game, visitors };
  const was = visitorStanding(game, id), now = visitorStanding(next, id);
  const who = visitorOf(id);
  return who && now.index > was.index ? note(next, now.rank.name + ' with Captain ' + who.name + ' of ' + who.ship + '.', who.name) : next;
}

export const jointJob = (game: Pick<Game, 'jobs'>) => game.jobs.find((job) => job.joint);

/** Several ships or captains in a sentence. */
export const listed = (names: readonly string[]) => names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : (names[0] ?? '');

// ── Docked beside us ───────────────────────────────────────────────────

/** `sailing`: a partner on our contract, still at the berth. `unpaid`: at the far end, waiting for the hand-over. */
export interface Guest extends Visit { withUs?: 'sailing' | 'unpaid' }

/** How long partners stay at the far end once they are paid. */
export const SHORE_DAYS = 3;
const isPartner = (job: Job | undefined, id: string) => !!job?.joint?.partners.some((p) => p.id === id);
/** The partners of this contract lie beside us at the far end. */
const beside = (game: Game, job: Job | undefined) =>
  !!job && game.call?.town === job.to && !!game.moored?.ships.some((s) => isPartner(job, s.id));

/** Their own berth is taken for as long as they stay. Whoever was due there waits outside. */
const seat = (due: Guest[], ours: Guest[]) => ours.length
  ? [...due.filter((v) => !ours.some((o) => o.berth === v.berth)), ...ours]
    .sort((a, b) => visitorBerths.indexOf(a.berth) - visitorBerths.indexOf(b.berth))
  : due;

/** The timetable, with the partners we brought here in place of whoever was due at their berths. */
function atBerths(game: Game, station: string, at: number): Guest[] {
  const { moored } = game;
  const unpaid = beside(game, jointJob(game));
  // Nobody is in two places: they are off their run until they are back on it.
  const due = visitsAt(station, at).filter((v) => !moored?.ships.some((s) => s.id === v.visitor.id && (unpaid || at < s.docks)));
  if (moored?.station !== station || (at >= moored.until && !unpaid)) return due;
  const until = unpaid ? Math.max(moored.until, at + DAY) : moored.until;
  return seat(due, moored.ships.flatMap(({ id, to, docks }) => {
    const visitor = visitorOf(id);
    if (!visitor) return [];
    const { berth } = visitor;
    // The timetable counts its stays from about nothing. These are numbered far below it.
    const call = -1000 - Math.floor(moored.since / HOUR);
    return [{ visitor, station, berth, since: moored.since, until, other: to, left: moored.since, docks: Math.max(docks, until), call, landed: true }];
  }));
}

/** When they leave the far end, and where each of them picks up the timetable again. */
function seeOff(game: Game, station: string, since: number, ids: readonly string[]): Game {
  const until = game.at + SHORE_DAYS * DAY;
  const ships = ids.flatMap((id) => {
    const back = backOnRun(id, townAt(station), until);
    return back ? [{ id, to: back.station, docks: back.since }] : [];
  });
  return { ...game, moored: ships.length ? { station, since, until, ships } : undefined };
}

/** We have docked where the contract ends, and its partners have not yet. */
export function partnersDue(game: Game, station: string | undefined): boolean {
  const job = jointJob(game);
  return !!job && !!station && game.call?.town === job.to && stationNamed(station)?.town === job.to && !beside(game, job);
}
/** They came the whole way beside us, so they dock at the same station. */
export function moorPartners(game: Game, station: string | undefined): Game {
  if (station && partnersDue(game, station)) {
    const { partners } = jointJob(game)!.joint!;
    const next = seeOff(game, station, game.at, partners.map((p) => p.id));
    return note(next, listed(partners.map((p) => p.ship)) + ' docked beside us.', 'Pip');
  }
  // Everybody is home again.
  if (game.moored && !jointJob(game) && game.moored.ships.every((s) => s.docks <= game.at)) return { ...game, moored: undefined };
  return game;
}
/** The lines are off. Partners who lay at a berth here come along. */
export function partnersCastOff(game: Game): Game {
  const job = jointJob(game);
  if (!job || !game.call) return game;
  const together = game.call.since <= job.taken || beside(game, job);
  const { moored } = game;
  const ships = moored?.ships.filter((s) => !isPartner(job, s.id)) ?? [];
  const next = moored ? { ...game, moored: ships.length ? { ...moored, ships } : undefined } : game;
  return together ? note(next, listed(job.joint!.partners.map((p) => p.ship)) + ' cast off with us.', 'Pip') : next;
}

/** Whoever is bound to us now, and what that does to the berths. */
export function company(game: Game) {
  const job = jointJob(game);
  const partners = job?.joint?.partners ?? [];
  // They wait at the berth until the call they signed on is over.
  const waiting = !!job && !!game.call && game.call.since <= job.taken;
  return {
    partners, waiting,
    guests(station: string, at: number): Guest[] {
      const docked = atBerths(game, station, at);
      if (beside(game, job)) return docked.map((v) => (isPartner(job, v.visitor.id) ? { ...v, withUs: 'unpaid' } : v));
      const others = docked.filter((v) => !isPartner(job, v.visitor.id));
      if (!waiting || job!.joint!.station !== station) return others;
      return seat(others, atBerths(game, station, job!.taken).filter((v) => isPartner(job, v.visitor.id)).map((v) => ({ ...v, withUs: 'sailing' })));
    },
  };
}

/** The ships that cover us on the way: the partner with the guns, and whoever flies beside them. */
export function partnerCover(game: Pick<Game, 'jobs' | 'inPort'>) {
  const partners = !game.inPort && jointJob(game)?.joint?.partners;
  if (!partners) return;
  const lead = partners.find((p) => p.guns >= 3);
  if (!lead) return;
  const wing = partners.find((p) => p !== lead) ?? lead;
  return { lead: lead.ship, wing: wing.ship, captain: lead.name, faction: 'Joint contract' };
}

/** The partners as the view draws them, in their own hulls and paint, from cast-off to the far berth. */
export function partnerHulls(game: Pick<Game, 'jobs' | 'inPort'>) {
  const partners = !game.inPort && jointJob(game)?.joint?.partners;
  if (!partners) return;
  const hulls = partners.flatMap((p) => {
    const who = visitorOf(p.id);
    return who ? [{ name: who.ship, hull: visitorHulls[who.berth].hull, paint: who.paint }] : [];
  });
  return hulls.length ? { lead: hulls[0].name, wing: hulls.at(-1)!.name, hulls } : undefined;
}

const TRUST_ON_TIME = 3;
const TRUST_LATE = 1;
const TRUST_LET_DOWN = -2;

/** A delivery is a promise kept to whoever passed it on, and to everybody who flew it with us. */
export function settlePartners(game: Game, job: Job, late: boolean): Game {
  const trust = late ? TRUST_LATE : TRUST_ON_TIME;
  let next = game;
  if (job.passedOn) next = remember(next, job.passedOn, (m) => ({ trust: m.trust + trust, runs: m.runs + 1 }));
  for (const p of job.joint?.partners ?? []) next = remember(next, p.id, (m) => ({ trust: m.trust + trust, contracts: m.contracts + 1 }));
  return released(next, job);
}
/** Giving one back lets them down. */
export function letDown(game: Game, job: Job): Game {
  const ids = [job.passedOn, ...(job.joint?.partners ?? []).map((p) => p.id)].filter((id) => id !== undefined);
  return released(ids.reduce((next, id) => remember(next, id, (m) => ({ trust: m.trust + TRUST_LET_DOWN })), game), job);
}
/** The contract is over. At the far end the partners rest a few days from now. */
function released(game: Game, job: Job): Game {
  const { moored } = game;
  return moored && beside(game, job) ? seeOff(game, moored.station, moored.since, moored.ships.map((s) => s.id)) : game;
}

/** What each of them takes home, for the receipt. */
export const sharesSay = (partners: readonly Pick<Partner, 'ship' | 'share'>[]) =>
  listed(partners.map((p, i) => p.ship + (i ? ' ' : ' collects ') + cr(p.share)));
export const sharesOf = (partners: Pick<Partner, 'share'>[]) => partners.reduce((n, p) => n + p.share, 0);
