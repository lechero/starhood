import * as v from 'valibot';
import { hullsText, type RaidReport } from '../vessel/raid-report';
import { FACTION_IDS, FACTIONS } from '../world/factions';
import type { Fleet } from './ship-dispatch';
import { recordEntry } from './ship-economy';

// Bounty contracts: a local force reports raiders working a world, its flag
// posts a bounty, and the flagship may sign to find the crews and subdue
// them. A hunt keeps the voyage clock, as her craft do: she has to be at the
// world to sweep for them, and the sweep goes on while she mines, carries
// cargo or buys into a station there. A crew that is brought in lies low for
// a while, and then another takes up the haven. Every figure is game balance
// for the /ship save.

const HOUR = 3600;
const DAY = 86_400;
// A sweep of a world's orbits, and the same with a cutter's plot to start from.
export const SWEEP_SECONDS = 6 * HOUR;
export const SHARED_SWEEP_SECONDS = 4 * HOUR;
// How long a haven stays empty once its crews are brought in.
export const QUIET_SECONDS = 40 * DAY;
export const maxHunts = 4;

const seconds = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1e11));
const amount = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const text = v.pipe(v.string(), v.minLength(1), v.maxLength(64));
const quarry = v.object({
  id: text,
  name: text,
  hulls: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(8)),
  // Who brought her in: Aurora, or the ship of the fleet that did.
  by: v.optional(text),
});
export type Quarry = v.InferOutput<typeof quarry>;
const hunt = v.pipe(
  v.object({
    world: text,
    // The world by name, and the haven the crews lie up at.
    place: text,
    haven: v.optional(text),
    issuer: v.picklist(FACTION_IDS),
    reporter: text,
    // The terms as signed. They stand whatever the trade does afterwards.
    bounty: amount,
    signed: seconds,
    quarry: v.pipe(v.array(quarry), v.minLength(1), v.maxLength(8)),
    // The sweep in hand, between two times of the voyage clock. Once it is
    // through, the crews are fixed for as long as she stays.
    sweep: v.optional(v.object({ from: seconds, until: seconds })),
  }),
  v.check((h) => !h.sweep || h.sweep.until > h.sweep.from),
);
export type Hunt = v.InferOutput<typeof hunt>;
export const huntsSchema = v.object({
  open: v.pipe(
    v.array(hunt),
    v.maxLength(maxHunts),
    v.check((rows) => new Set(rows.map((row) => row.world)).size === rows.length),
  ),
  // Raiders brought in, each with the clock time her haven is worked again.
  quiet: v.record(text, seconds),
  done: amount,
  earned: amount,
});
export type Hunts = v.InferOutput<typeof huntsSchema>;
export const openHunts = (): Hunts => ({ open: [], quiet: {}, done: 0, earned: 0 });

export const huntAt = (hunts: Hunts, world: string) => hunts.open.find((row) => row.world === world);
/** A raider that was brought in and whose haven nobody has taken up yet. */
export const lyingLow = (hunts: Pick<Hunts, 'quiet'>, id: string, now: number) => (hunts.quiet[id] ?? 0) > now;
export const atLarge = (hunt: Hunt) => hunt.quarry.filter((ship) => !ship.by);
export const sweepSeconds = (cutters: number) => (cutters > 0 ? SHARED_SWEEP_SECONDS : SWEEP_SECONDS);

/** Why the contract a report offers cannot be signed. */
export function signIssue(hunts: Hunts, report: RaidReport): string | undefined {
  if (huntAt(hunts, report.world)) return 'This contract is in hand';
  if (!report.raiders.length) return 'No raider is at large there';
  if (hunts.open.length >= maxHunts) return 'Finish a contract in hand first';
}

export function signHunt(fleet: Fleet, report: RaidReport, now: number): Fleet {
  if (signIssue(fleet.hunts, report) || !Number.isFinite(now) || now < 0) return fleet;
  const signed: Hunt = {
    world: report.world,
    place: report.name,
    haven: report.haven,
    issuer: report.reporter.faction,
    reporter: report.reporter.name,
    bounty: report.bounty,
    signed: now,
    quarry: report.raiders.slice(0, 8).map(({ id, name, hulls }) => ({ id, name, hulls })),
  };
  return { ...fleet, hunts: { ...fleet.hunts, open: [...fleet.hunts.open, signed] } };
}

export function dropHunt(fleet: Fleet, world: string): Fleet {
  if (!huntAt(fleet.hunts, world)) return fleet;
  return { ...fleet, hunts: { ...fleet.hunts, open: fleet.hunts.open.filter((row) => row.world !== world) } };
}

// Where a hunt stands. She is `away` until she circles the world, has
// `arrived` until a sweep is ordered, and holds the crews `fixed` once it is through.
export type HuntStage = 'away' | 'arrived' | 'sweeping' | 'fixed';
export function huntStage(hunt: Hunt, here: string | undefined, now: number): HuntStage {
  if (here !== hunt.world) return 'away';
  if (!hunt.sweep) return 'arrived';
  return now < hunt.sweep.until ? 'sweeping' : 'fixed';
}
/** How far a sweep has come, from 0 to 1, and the seconds it has left. */
export function sweepFix(hunt: Hunt, now: number) {
  if (!hunt.sweep) return { progress: 0, left: 0 };
  const { from, until } = hunt.sweep;
  return {
    progress: Math.max(0, Math.min(1, (now - from) / (until - from))),
    left: Math.max(0, until - now),
  };
}

/** Why a sweep cannot be ordered. */
export function sweepIssue(hunt: Hunt | undefined, here: string | undefined, now: number): string | undefined {
  if (!hunt) return 'No contract is in hand there';
  const stage = huntStage(hunt, here, now);
  if (stage === 'away') return 'Aurora has to lie at ' + hunt.place;
  if (stage === 'sweeping') return 'A sweep is running';
  if (stage === 'fixed') return 'The crews are fixed';
}

export function beginSweep(fleet: Fleet, world: string, here: string | undefined, now: number, cutters = 0): Fleet {
  const hunt = huntAt(fleet.hunts, world);
  if (!hunt || sweepIssue(hunt, here, now) || !Number.isFinite(now) || now < 0) return fleet;
  const sweep = { from: now, until: now + sweepSeconds(cutters) };
  const open = fleet.hunts.open.map((row) => (row === hunt ? { ...row, sweep } : row));
  return { ...fleet, hunts: { ...fleet.hunts, open } };
}

/** A sweep and a fix are only good where they were made. Leaving the world gives them up. */
export function leaveHunts(fleet: Fleet, here: string | undefined): Fleet {
  if (!fleet.hunts.open.some((row) => row.sweep && row.world !== here)) return fleet;
  const open = fleet.hunts.open.map((row) => (row.sweep && row.world !== here ? { ...row, sweep: undefined } : row));
  return { ...fleet, hunts: { ...fleet.hunts, open } };
}

/** The crews broke off and went to ground. They have to be found again. */
export function loseFix(fleet: Fleet, world: string): Fleet {
  const hunt = huntAt(fleet.hunts, world);
  if (!hunt?.sweep) return fleet;
  const open = fleet.hunts.open.map((row) => (row === hunt ? { ...row, sweep: undefined } : row));
  return { ...fleet, hunts: { ...fleet.hunts, open } };
}

/** Raiders brought in at a world: the ones named, or every one a contract
 * there still has at large. Each lies low from now. A contract with none left
 * at large is done, and its bounty goes through the account. */
export function subdue(fleet: Fleet, world: string, ids: readonly string[] | 'all', now: number, by: string): Fleet {
  if (!Number.isFinite(now) || now < 0) return fleet;
  const hunt = huntAt(fleet.hunts, world);
  const taken = ids === 'all' ? (hunt ? atLarge(hunt).map((ship) => ship.id) : []) : ids;
  if (!taken.length) return fleet;
  const quiet = { ...fleet.hunts.quiet };
  for (const id of taken) quiet[id] = now + QUIET_SECONDS;
  // A haven that is worked again is struck off, so the record does not grow for ever.
  for (const [id, until] of Object.entries(quiet)) if (until <= now) delete quiet[id];
  if (!hunt) return { ...fleet, hunts: { ...fleet.hunts, quiet } };
  const marked: Hunt = {
    ...hunt,
    quarry: hunt.quarry.map((ship) => (!ship.by && taken.includes(ship.id) ? { ...ship, by } : ship)),
  };
  if (atLarge(marked).length) {
    const open = fleet.hunts.open.map((row) => (row === hunt ? marked : row));
    return { ...fleet, hunts: { ...fleet.hunts, open, quiet } };
  }
  const hulls = marked.quarry.reduce((n, ship) => n + ship.hulls, 0);
  const exchange = recordEntry(
    { ...fleet.exchange, rewards: fleet.exchange.rewards + marked.bounty },
    {
      kind: 'Bounty',
      text: 'Raiders subdued · ' + marked.place + ' · ' + hullsText(hulls) + ' · ' + FACTIONS[marked.issuer].name,
      change: marked.bounty,
    },
  );
  return {
    ...fleet,
    exchange,
    hunts: {
      open: fleet.hunts.open.filter((row) => row !== hunt),
      quiet,
      done: fleet.hunts.done + 1,
      earned: fleet.hunts.earned + marked.bounty,
    },
  };
}

/** The clock time the last haven of a world is worked again, if any lies empty. */
export function quietUntil(hunts: Hunts, ids: readonly string[], now: number) {
  const until = Math.max(0, ...ids.map((id) => hunts.quiet[id] ?? 0));
  return until > now ? until : undefined;
}
