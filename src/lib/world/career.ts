// A career in the living Sol: one free captain, their ships, their money and
// their standing with each power, and the clock of their Sol. The clock keeps
// running while nobody plays, so coming back finds Sol further along.
import * as v from 'valibot';

import { openYards } from './shipbuilding';
import { createMarkets, terminals } from '../economy/traffic';
import { jdFromUnixMs } from '../astro/time';
import { FLEET_LIMIT, HULLS } from './fleet';
import {
  FACTION_IDS,
  type Allegiance,
  type FactionId,
  type Relations,
  STANCES,
  clampStanding,
  initialRelations,
} from './factions';
import { emptyFreight, TradeSchema, validTrade, tankKg, type TradeSave } from './trading';
import { ContractBookSchema, type ContractBook } from './contracts';
import { lockerSchema, type Locker } from '../fitting/locker';
import { OldRefitsSchema, YardWorkSchema, mendParts, type YardWork } from './refits';
import { GuideSchema, newGuide, type Guide } from './guide';
import { ChoiceSchema, type Choice } from './encounters';
import { CommissionSchema, type Commission } from './service';
import { ShipLoanSchema, type ShipLoan } from './bridge';
import { PORT_IDS, type PortId } from './ports';

export const CAREER_VERSION = 3;
/** The page a career is played on, and where sign-in comes back to. */
export const CAREER_PAGE = '/living';

/**
 * Simulated seconds per real second while you watch. Sol's clock never stops
 * and never runs backwards: you can only hurry it.
 */
export const CAREER_RATES = [1, 60, 3_600, 21_600, 86_400, 604_800] as const;
/** An hour a second: the Moon visibly moves, and a minute on the page is two and a half days. */
export const DEFAULT_CAREER_RATE = 2;
/** Simulated seconds per real second while nobody watches: Sol keeps real time. */
export const AWAY_RATE = 1;

export const STARTER_PORT: PortId = 'shackleton';
export const STARTER_CREDITS = 5_000;
export const SHIP_CLASSES = HULLS;
export type ShipClass = (typeof SHIP_CLASSES)[number];

export interface CareerClock {
  /** Sol's date, Julian days, as of `atMs`. */
  jd: number;
  /** Real time the date was read, Unix ms. */
  atMs: number;
  /** Into CAREER_RATES: how fast Sol runs while you watch. */
  rateIndex: number;
}

export interface OwnedShip {
  id: string;
  name: string;
  class: ShipClass;
  /** Top acceleration in g: the same 1–3 g torch drive as every other ship. */
  drive: number;
  fuelKg: number;
  /** Where the ship is docked, or null in flight. */
  dockedAt: PortId | null;
  allegiance: Allegiance;
}

export interface LogEntry {
  jd: number;
  text: string;
}

export interface Career {
  version: typeof CAREER_VERSION;
  id: string;
  createdAtMs: number;
  captain: { name: string };
  clock: CareerClock;
  credits: number;
  ships: OwnedShip[];
  standing: Record<FactionId, number>;
  relations: Relations;
  log: LogEntry[];
  /** Absent on the original docked careers until the exchange opens. */
  trade?: TradeSave;
  /** Jobs taken and done. Absent until the captain signs the first one. */
  contracts?: ContractBook;
  /** Parts in store, and what the captain's ship has in place of her standard ones. Absent until the first part. */
  locker?: Locker;
  /** The yard's work on the captain's ship, while it lasts. */
  yard?: YardWork;
  /** The captain's guide through a first career. Absent on careers from before it. */
  guide?: Guide;
  /** A navy commission, while the captain holds one. */
  commission?: Commission;
  /** What the captain does when raiders strike, customs stops them or a picket hails them. Fight when absent. */
  choice?: Choice;
  /** The lent ship, while a navy lends her to the captain. */
  loan?: ShipLoan;
}

export const LOG_LIMIT = 200;

/** Everyone starts neutral with a new captain, except the raider crews, who prey on everyone. */
const startingStanding = () =>
  Object.fromEntries(FACTION_IDS.map((id) => [id, id === 'raiders' ? -60 : 0])) as Record<FactionId, number>;

/** A new career: a free captain with a paid-off courier at Shackleton Port, owing nothing to anyone. */
export function newCareer(nowMs: number, id: string = crypto.randomUUID()): Career {
  const jd = jdFromUnixMs(nowMs);
  return {
    version: CAREER_VERSION,
    id,
    createdAtMs: nowMs,
    captain: { name: 'Free captain' },
    clock: { jd, atMs: nowMs, rateIndex: DEFAULT_CAREER_RATE },
    credits: STARTER_CREDITS,
    ships: [
      {
        id: 'ship-1',
        name: 'Long Odds',
        class: 'Courier',
        drive: 3,
        fuelKg: tankKg,
        dockedAt: STARTER_PORT,
        allegiance: { faction: 'independents', transponder: true },
      },
    ],
    standing: startingStanding(),
    relations: initialRelations(),
    log: [{ jd, text: 'Took delivery of the courier Long Odds at Shackleton Port, paid off and fuelled.' }],
    guide: newGuide(),
  };
}

export function addLog(career: Career, jd: number, text: string): Career {
  return { ...career, log: [...career.log, { jd, text }].slice(-LOG_LIMIT) };
}

/** Sol's date at a real moment, given how the clock was left. */
export function worldJd(clock: CareerClock, nowMs: number) {
  return clock.jd + (Math.max(0, nowMs - clock.atMs) / 1000) * (AWAY_RATE / 86_400);
}

/**
 * Pick up a saved career: Sol has run on while nobody played. Returns the
 * career with its clock brought up to now, and how many days went by.
 */
export function resumeCareer(career: Career, nowMs: number): { career: Career; awayDays: number } {
  const jd = worldJd(career.clock, nowMs);
  const awayDays = jd - career.clock.jd;
  let next: Career = { ...career, clock: { ...career.clock, jd, atMs: Math.max(nowMs, career.clock.atMs) } };
  if (awayDays >= 1) next = addLog(next, jd, `Sol ran on while you were away: ${formatDays(awayDays)} went by.`);
  return { career: next, awayDays };
}

/** Record where the clock stands now. */
export function setClock(career: Career, clock: Partial<CareerClock>): Career {
  return { ...career, clock: { ...career.clock, ...clock } };
}

export function adjustStanding(career: Career, faction: FactionId, delta: number): Career {
  return { ...career, standing: { ...career.standing, [faction]: clampStanding(career.standing[faction] + delta) } };
}

export function formatDays(days: number) {
  if (days < 1) return `${Math.max(1, Math.round(days * 24))} h`;
  if (days < 10) return `${days.toFixed(1)} days`;
  return `${Math.round(days)} days`;
}

// ── Validation ────────────────────────────────────────────────────────────
// A save comes back from the network, so it is checked field by field
// before anything trusts it: on the server before storing, in the browser
// before playing.

const finite = v.pipe(v.number(), v.finite());
const text = (max: number) => v.pipe(v.string(), v.maxLength(max));
const factionId = v.picklist(FACTION_IDS);
const portId = v.picklist(PORT_IDS);
const standingValue = v.pipe(finite, v.minValue(-100), v.maxValue(100));

const ShipSchema = v.object({
  id: text(40),
  name: text(60),
  class: v.picklist(SHIP_CLASSES),
  drive: v.pipe(finite, v.minValue(1), v.maxValue(3)),
  fuelKg: v.pipe(finite, v.minValue(0)),
  dockedAt: v.nullable(portId),
  allegiance: v.object({ faction: factionId, transponder: v.boolean() }),
});

export const CareerSchema = v.object({
  version: v.literal(CAREER_VERSION),
  id: text(64),
  createdAtMs: finite,
  captain: v.object({ name: text(60) }),
  clock: v.object({
    jd: v.pipe(finite, v.minValue(2_400_000), v.maxValue(2_600_000)),
    atMs: finite,
    rateIndex: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(CAREER_RATES.length - 1)),
  }),
  credits: v.pipe(finite, v.minValue(-1e9), v.maxValue(1e12)),
  ships: v.pipe(v.array(ShipSchema), v.minLength(1), v.maxLength(FLEET_LIMIT)),
  standing: v.object(
    Object.fromEntries(FACTION_IDS.map((id) => [id, standingValue])) as Record<FactionId, typeof standingValue>,
  ),
  relations: v.pipe(
    v.record(
      v.pipe(v.string(), v.maxLength(80)),
      v.object({ stance: v.picklist(STANCES), tension: v.pipe(finite, v.minValue(0), v.maxValue(100)) }),
    ),
    v.check((table) => Object.keys(table).length <= 100, 'too many relations'),
  ),
  trade: v.optional(TradeSchema),
  contracts: v.optional(ContractBookSchema),
  locker: v.optional(lockerSchema),
  yard: v.optional(YardWorkSchema),
  /** Only read: `parseCareer` turns these into parts. */
  fitted: v.optional(OldRefitsSchema),
  guide: v.optional(GuideSchema),
  commission: v.optional(CommissionSchema),
  choice: v.optional(ChoiceSchema),
  loan: v.optional(ShipLoanSchema),
  log: v.pipe(v.array(v.object({ jd: finite, text: text(240) })), v.maxLength(LOG_LIMIT)),
});

export type ParsedCareer = v.InferOutput<typeof CareerSchema>;

export function parseCareer(value: unknown): { ok: true; career: Career } | { ok: false; error: string } {
  // V1 stored the courier's single hold and voyage on the market. Move
  // both intact, then validate the entire upgraded save before using it.
  if (value && typeof value === 'object' && 'version' in value && value.version === 1) {
    const legacy = value as { ships?: { id: string }[]; trade?: { cargo?: unknown; trip?: unknown } };
    const old = legacy.trade;
    value = {
      ...legacy,
      version: 2,
      trade:
        old !== undefined
          ? { ...old, fleet: [{ ...emptyFreight(legacy.ships?.[0]?.id ?? ''), cargo: old?.cargo, trip: old?.trip }] }
          : undefined,
    };
  }
  // V2 stored rows in terminal order. Only append bins newly imported
  // by a yard, retaining stocks, inbound freight and active orders.
  if (value && typeof value === 'object' && 'version' in value && value.version === 2) {
    const legacy = value as { trade?: { stocks?: unknown } };
    const trade = legacy.trade;
    const defaults = createMarkets();
    const stocks = Array.isArray(trade?.stocks)
      ? trade.stocks.map((row, i) => {
          const extra = terminals[i]?.yardImports?.length;
          return extra && Array.isArray(row) && row.length === defaults[i].length - extra
            ? [...row, ...defaults[i].slice(-extra).map((b) => b.stock)]
            : row;
        })
      : undefined;
    value = {
      ...legacy,
      version: CAREER_VERSION,
      trade: trade === undefined ? undefined : { ...trade, stocks, yards: openYards() },
    };
  }
  // S1 kept the navy's loan as `vega`, after the ship /ship flew then. It is
  // the same loan, renamed when /ship moved to Aurora (#54). The schema drops
  // keys it does not know, so move it before an officer loses their ship.
  if (value && typeof value === 'object' && 'vega' in value) {
    const { vega, ...rest } = value as { vega?: unknown; loan?: unknown };
    value = rest.loan === undefined && vega !== undefined ? { ...rest, loan: vega } : rest;
  }
  const result = v.safeParse(CareerSchema, value);
  if (!result.success) {
    const issue = result.issues[0];
    const path = issue.path?.map((p) => String(p.key)).join('.') ?? '';
    return { ok: false, error: `${path ? `${path}: ` : ''}${issue.message}` };
  }
  const { fitted, ...rest } = result.output;
  const saved = rest as Career;
  if (!validTrade(saved)) return { ok: false, error: 'Inconsistent market, cargo or voyage.' };
  const { career, notes } = mendParts(saved, fitted);
  return { ok: true, career: notes.reduce((next, note) => addLog(next, next.clock.jd, note), career) };
}
