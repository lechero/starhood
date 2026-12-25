import * as v from 'valibot';
import { recipeIds, type Material, type WorkId } from '../flight/ship-industry';
import { formationIds, stations, type FormationId, type Station } from './formations';
import { encounterIds, OPERATION_SHIPS, postingKinds, POSTINGS, WORKS_MOST, type PostingKind } from './postings';
import {
  chapterIds,
  claimIds,
  claims,
  FORCE,
  forceIds,
  HOUR,
  raidStrengths,
  squadron,
  STORES,
  zoneIds,
  zones,
  type ClaimId,
  type ForceId,
  type ZoneId,
} from './script';

// What the story remembers, how it is saved, and what it is told and asks for.
// The rules that move it are in story.ts, fleet.ts and operations.ts.

// ── The save ────────────────────────────────────────────────────────────
const seconds = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1e11));
const count = (max: number) => v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(max));
const claimId = v.picklist(claimIds);
const forceId = v.picklist(forceIds);
const zoneId = v.picklist(zoneIds);
const distinct = <T>(list: readonly T[]) => new Set(list).size === list.length;
const claimState = v.object({
  condition: count(100),
  supplied: v.boolean(),
  // The retainer is paid up to here, and the damage mended up to here.
  paid: seconds,
  mended: seconds,
  // What the task force has built up there. It raises the retainer.
  works: v.optional(count(WORKS_MOST), 0),
});
const raid = v.object({
  strength: v.picklist(raidStrengths),
  // Which raid of the story this is. It names the ships.
  count: count(9999),
  claim: claimId,
  called: seconds,
  until: seconds,
  engaged: v.optional(v.boolean()),
  // How they are to be met, and how far down they come in.
  plan: v.optional(v.picklist(['meet', 'wait'])),
  hurt: v.optional(count(90)),
});
// Where a ship is, or is bound: her orbit at the Moon, her station on Aurora,
// a post at Ceres, or away on an operation.
const place = v.variant('kind', [
  v.object({ kind: v.literal('moon') }),
  v.object({ kind: v.literal('form') }),
  v.object({ kind: v.literal('guard'), claim: claimId }),
  v.object({ kind: v.literal('patrol') }),
  v.object({ kind: v.literal('away'), op: count(1e6) }),
]);
const shipState = v.object({
  id: forceId,
  // What is left of her, in percent, and mended up to here.
  hull: count(100),
  mended: seconds,
  // Her place in the formation. It is kept for her while she is detached.
  station: v.picklist(stations),
  duty: place,
  // The run she is making to it.
  leg: v.optional(v.object({ from: place, at: seconds, due: seconds })),
});
const posting = v.object({ n: count(1e6), kind: v.picklist(postingKinds), claim: claimId, until: seconds });
const operation = v.object({
  n: count(1e6),
  kind: v.picklist(postingKinds),
  claim: claimId,
  ships: v.pipe(v.array(forceId), v.minLength(1), v.maxLength(OPERATION_SHIPS), v.check(distinct)),
  began: seconds,
  due: seconds,
  // When her captain signals, and how long the signal stands once it is read.
  hail: seconds,
  until: v.optional(seconds),
  choice: v.optional(v.picklist(['bold', 'steady'])),
});
const tones = ['info', 'good', 'warn', 'alarm'] as const;
const state = v.object({
  version: v.literal(2),
  // Decides where the incursion lies. Taken from the flight it began on.
  seed: v.pipe(v.number(), v.finite()),
  began: seconds,
  chapter: v.picklist(chapterIds),
  entered: seconds,
  briefed: v.boolean(),
  done: v.pipe(v.array(v.pipe(v.string(), v.maxLength(16))), v.maxLength(32)),
  formation: v.picklist(formationIds),
  // One more than the force, for a ship on her way back to the Moon.
  ships: v.pipe(v.array(shipState), v.maxLength(forceIds.length)),
  stores: count(STORES),
  loading: v.optional(seconds),
  loaded: v.boolean(),
  claims: v.object({ ahuna: claimState, occator: claimState, ernutet: claimState }),
  raid: v.optional(raid),
  nextRaid: v.optional(seconds),
  // What operations have won or lost against a raid that is not set yet: how
  // far down it comes in, and how many hours later.
  ahead: v.object({ hurt: count(90), delay: v.pipe(v.number(), v.finite(), v.minValue(-48), v.maxValue(240)) }),
  raids: v.object({ met: count(9999), won: count(9999), lost: count(9999) }),
  postings: v.pipe(v.array(posting), v.maxLength(POSTINGS)),
  nextPosting: v.optional(seconds),
  operations: v.pipe(v.array(operation), v.maxLength(FORCE)),
  posted: count(1e6),
  tally: v.object({ run: count(1e6), made: count(1e6) }),
  // The passage to Ceres: when she got under way, what she has met, and what
  // is waiting for an answer.
  passage: v.optional(
    v.object({
      since: seconds,
      met: v.pipe(v.array(v.picklist(encounterIds)), v.check(distinct)),
      open: v.optional(v.object({ id: v.picklist(encounterIds), called: seconds, until: seconds })),
    }),
  ),
  // What the wreck or the sensor logs of the Hollow Crown raid gave up.
  clue: v.optional(v.picklist(['taken', 'seen'])),
  // Counters of the flight as the story found them, so only what is done
  // since counts.
  marks: v.object({
    landed: count(1e9),
    haul: count(1e9),
    built: v.record(v.picklist(recipeIds), count(1e6)),
  }),
  probes: v.pipe(v.array(v.object({ zone: zoneId, launched: seconds, arrive: seconds })), v.maxLength(zoneIds.length)),
  searched: v.pipe(v.array(zoneId), v.check(distinct)),
  ruled: v.pipe(v.array(zoneId), v.check(distinct)),
  launched: count(9999),
  found: v.optional(v.object({ zone: zoneId, at: seconds })),
  serial: count(1e9),
  log: v.pipe(
    v.array(
      v.object({ n: count(1e9), at: seconds, text: v.pipe(v.string(), v.maxLength(240)), tone: v.picklist(tones) }),
    ),
    v.maxLength(30),
  ),
});

// The first story kept only a list of the ships that had joined, and the one
// on guard. They come back whole, in a screen, with that one on patrol.
function migrate(saved: unknown): unknown {
  if (typeof saved !== 'object' || !saved || (saved as { version?: unknown }).version !== 1) return saved;
  const { force, guard, ...old } = saved as Record<string, unknown>;
  if (!Array.isArray(force)) return saved;
  return {
    ...old,
    version: 2,
    formation: 'screen',
    ships: force.map((id, i) => ({
      id,
      hull: 100,
      mended: old.began,
      station: stations[i],
      duty: { kind: id === guard ? 'patrol' : 'form' },
    })),
    ahead: { hurt: 0, delay: 0 },
    postings: [],
    operations: [],
    posted: 0,
    tally: { run: 0, made: 0 },
  };
}

export const storySchema = v.pipe(
  v.unknown(),
  v.transform(migrate),
  state,
  v.check((s) => distinct(s.ships.map((ship) => ship.id))),
  v.check((s) => distinct(s.ships.filter((ship) => ship.duty.kind !== 'moon').map((ship) => ship.station))),
  // A ship is away exactly when an operation has her, and only one can.
  v.check((s) => {
    const sent = s.operations.flatMap((op) => op.ships.map((id) => id + '/' + op.n));
    const away = s.ships.flatMap(({ id, duty }) => (duty.kind === 'away' ? [id + '/' + duty.op] : []));
    return sent.length === away.length && sent.every((key) => away.includes(key));
  }),
  v.check((s) => !s.found || s.chapter === 'contact'),
);
export type Story = v.InferOutput<typeof state>;
export type StoryShip = Story['ships'][number];
export type Place = StoryShip['duty'];
export type Operation = Story['operations'][number];
export type Tone = (typeof tones)[number];

// ── The flight ──────────────────────────────────────────────────────────
/** What the story reads of the flight. The session fills it in. */
export interface StoryFacts {
  epoch: number;
  // The voyage clock, in seconds.
  now: number;
  // The world she circles, and whether she lies at a berth there. Under way
  // between worlds she has neither.
  world?: string;
  berthed: boolean;
  // Her rig or one of her craft is working Ceres.
  gathering: boolean;
  // Ore her own craft and rig have brought aboard, and jobs her bays have
  // finished, over the whole flight.
  landed: number;
  built: Partial<Record<WorkId, number>>;
  // Nothing more of the kind can be ordered, so the story does not ask for it.
  capped: { weapons: boolean; refit: boolean; craft: boolean };
  pickets: number;
  drones: number;
  // From Aurora to each search zone, in km.
  ranges: Record<ZoneId, number>;
  // From Aurora to each ship of the lunar squadron while she is at the Moon, in km.
  lunar?: Partial<Record<ForceId, number>>;
  // Where things lie round the Sun, for the search chart.
  chart?: StoryChart;
  // A battle is being fought. No deadline falls during one.
  fighting: boolean;
}

// A place round the Sun: how far out, in AU, and its heliocentric longitude in radians.
export type Fix = { au: number; bearing: number };
export interface StoryChart {
  aurora: Fix;
  worlds: { id: string; name: string; au: number; bearing: number }[];
  zones: Record<ZoneId, Fix>;
}

/** What the story asks of the flight in return. */
export type StoryEffect =
  | { kind: 'credits'; amount: number; text: string }
  | { kind: 'stock'; material: Material; kg: number }
  // A warning has come in: the clock should not run away with it.
  | { kind: 'slow' }
  // A recon drone has left the rack.
  | { kind: 'drone' };
export interface Turn {
  story: Story;
  effects: StoryEffect[];
}

// Where a ship can be sent by a plain order.
export type Duty = { kind: 'form' } | { kind: 'guard'; claim: ClaimId } | { kind: 'patrol' };
export type StoryAction =
  | { kind: 'brief' }
  | { kind: 'load' }
  | { kind: 'signal'; ship: ForceId }
  | { kind: 'release'; ship: ForceId }
  | { kind: 'formation'; formation: FormationId }
  | { kind: 'station'; ship: ForceId; station: Station }
  | { kind: 'duty'; ship: ForceId; duty: Duty }
  | { kind: 'supply'; claim: ClaimId }
  | { kind: 'send'; posting: number; ships: ForceId[] }
  // `to` is the signal that is answered: an operation's number, or the passage.
  | { kind: 'answer'; to: SignalId; answer: string }
  | { kind: 'launch'; zone: ZoneId }
  | { kind: 'plan'; plan: 'meet' | 'wait' }
  | { kind: 'engage' }
  | { kind: 'disengage' }
  // With what was left of each ship at the end, in percent of a whole one.
  | { kind: 'battle'; result: 'won' | 'lost'; hulls?: Partial<Record<ForceId, number>> };
export type SignalId = 'passage' | number;

// ── Small helpers ───────────────────────────────────────────────────────
export const claimOf = (id: ClaimId) => claims.find((claim) => claim.id === id)!;
export const zoneOf = (id: ZoneId) => zones.find((zone) => zone.id === id)!;
export const shipOf = (id: ForceId) => squadron.find((ship) => ship.id === id)!;
export const list = (names: string[]) =>
  names.length < 2 ? (names[0] ?? '') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
export const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
export type { PostingKind };

export function say(s: Story, at: number, text: string, tone: Tone = 'info'): Story {
  const serial = s.serial + 1;
  return { ...s, serial, log: [{ n: serial, at, text, tone }, ...s.log].slice(0, 30) };
}

/** A stretch of voyage time in words: minutes, hours, or days and hours. */
export function span(s: number) {
  if (s < HOUR) return Math.max(1, Math.round(s / 60)) + ' min';
  const h = Math.round(s / HOUR);
  if (h < 48) return h + ' h';
  const days = Math.floor(h / 24);
  return days + ' d ' + (h % 24) + ' h';
}
