import { note } from './money';
import { ranks } from './reputation';
import type { Game, Job, Partner, VisitorMemory } from './types';
import { visitorHulls, visitorOf, visitsAt, type Visit, visitorBerths } from './visitors';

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

/** Whoever is bound to us now, and what that does to the berths. */
export function company(game: Game) {
  const job = jointJob(game);
  const partners = job?.joint?.partners ?? [];
  // They wait at the berth until the call they signed on is over.
  const waiting = !!job && !!game.call && game.call.since <= job.taken;
  return {
    partners, waiting,
    guests(station: string, at: number): (Visit & { withUs?: boolean })[] {
      const away = new Set(partners.map((p) => p.id));
      const others = visitsAt(station, at).filter((v) => !away.has(v.visitor.id));
      if (!waiting || job!.joint!.station !== station) return others;
      const ours = visitsAt(station, job!.taken).filter((v) => away.has(v.visitor.id)).map((v) => ({ ...v, withUs: true }));
      // Whoever was due at a berth a partner still lies at waits outside.
      return [...others.filter((v) => !ours.some((o) => o.berth === v.berth)), ...ours]
        .sort((a, b) => visitorBerths.indexOf(a.berth) - visitorBerths.indexOf(b.berth));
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
  return next;
}
/** Giving one back lets them down. */
export function letDown(game: Game, job: Job): Game {
  const ids = [job.passedOn, ...(job.joint?.partners ?? []).map((p) => p.id)].filter((id) => id !== undefined);
  return ids.reduce((next, id) => remember(next, id, (m) => ({ trust: m.trust + TRUST_LET_DOWN })), game);
}

export const sharesOf = (partners: Pick<Partner, 'share'>[]) => partners.reduce((n, p) => n + p.share, 0);
