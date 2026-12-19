// The claims war. Halden and Occator fight over the belt's richest claims in
// campaigns: a hundred and twenty days of offensives along three fronts, then
// a truce. Each front has a hold, Halden's share of it out of a hundred. At
// the close, whoever holds more of the three has won the campaign, and the
// fronts stay where the fighting left them until the next one.
//
// The calendar is fixed: campaigns open and close on the same dates for every
// captain, so the incidents (which read only the timetables) can run hotter
// while one is on. The fronts are not: a captain who fights in the war moves
// them, so like the raid log the war log is worked out from the captain's
// deeds, in time order, from the first campaign.
import * as v from 'valibot';

import { CYCLE_ANCHOR_JD, ForceSchedule, SQUADRONS, type Squadron } from './forces';
import { type PortId } from './ports';
import { pick, random } from './random';
import { squadronStrength } from './raids';

export const SIDES = ['halden', 'occator'] as const;
export type Side = (typeof SIDES)[number];
export const isSide = (id: string): id is Side => (SIDES as readonly string[]).includes(id);
export const enemyOf = (side: Side): Side => (side === 'halden' ? 'occator' : 'halden');

export const FRONT_IDS = ['vesta', 'psyche', 'ceres'] as const;
export type FrontId = (typeof FRONT_IDS)[number];

export interface Front {
  id: FrontId;
  name: string;
  /** Where a ship goes to fight for it. */
  port: PortId;
  /** Halden's hold before the first campaign, and where the front drifts back to when nobody pushes. */
  start: number;
}

export const FRONTS: Record<FrontId, Front> = {
  vesta: { id: 'vesta', name: 'the Vesta shoals', port: 'rheasilvia', start: 70 },
  psyche: { id: 'psyche', name: 'the Psyche field', port: 'psyche-deep', start: 50 },
  ceres: { id: 'ceres', name: 'the Ceres reach', port: 'occator', start: 30 },
};

/** Who holds a front: past these marks a side holds it; between them it is contested. */
export const HELD = 65;
export const LOST = 35;
export const holderOf = (hold: number): Side | null => (hold >= HELD ? 'halden' : hold <= LOST ? 'occator' : null);

/** The first campaign opened on 1 December 2026. */
export const WAR_START_JD = CYCLE_ANCHOR_JD + 334;
export const CAMPAIGN_DAYS = 120;
const TRUCE_DAYS = [60, 120] as const;
const STEP_DAYS = 3;
/** How far a front drifts back toward its usual hold each step, and the random part. */
const DRIFT = 0.02;
const NOISE = 1.5;
/**
 * Each side tries an offensive this often a step; it moves a front this far
 * before the defence. Occator, the smaller company, attacks more often:
 * Halden's claims patrol keeps station at Psyche and Occator has nobody there.
 */
const OFFENSIVE_ODDS: Record<Side, number> = { halden: 0.3, occator: 0.4 };
const PUSH = [4, 11] as const;
/** A front the other side has ships at by timetable is harder to push into. */
const DEFENDED = 0.5;
/** Offensives this big, or that change who holds a front, make the news. */
const NEWS_PUSH = 8;

export interface Campaign {
  index: number;
  open: number;
  close: number;
  /** A name for the news: the years it ran. */
  name: string;
}

/** What a captain did for a side: a push on a front, at a date. */
export interface Deed {
  campaign: number;
  side: Side;
  front: FrontId;
  jd: number;
  push: number;
}

export const DeedSchema = v.object({
  campaign: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(1000)),
  side: v.picklist(SIDES),
  front: v.picklist(FRONT_IDS),
  jd: v.pipe(v.number(), v.finite(), v.minValue(2_400_000), v.maxValue(2_600_000)),
  push: v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(50)),
});
export const DEED_LIMIT = 80;

export type WarEventKind = 'opened' | 'offensive' | 'taken' | 'deed' | 'closed';

export interface WarEvent {
  kind: WarEventKind;
  campaign: number;
  jd: number;
  /** The side that pushed, took a front, or won. Null for a close in stalemate. */
  side: Side | null;
  front: FrontId | null;
  /** Halden's hold of the front afterwards; for a close, Halden's hold of all three. */
  hold: number;
  push: number;
}

// ── The calendar ─────────────────────────────────────────────────────────

const yearOf = (jd: number) => new Date((jd - 2440587.5) * 86_400_000).getUTCFullYear();

const calendar: Campaign[] = [];

/** The campaign with this index: the calendar never depends on what anyone did. */
export function campaign(index: number): Campaign {
  while (calendar.length <= index) {
    const k = calendar.length;
    const prev = calendar[k - 1];
    const open = prev
      ? prev.close + TRUCE_DAYS[0] + Math.floor(random(`truce:${k - 1}`)() * (TRUCE_DAYS[1] - TRUCE_DAYS[0] + 1))
      : WAR_START_JD;
    const close = open + CAMPAIGN_DAYS;
    const [a, b] = [yearOf(open), yearOf(close)];
    calendar.push({ index: k, open, close, name: a === b ? `${a}` : `${a}–${String(b).slice(2)}` });
  }
  return calendar[index];
}

/** The campaign on at `jd`, if one is. */
export function campaignAt(jd: number): Campaign | null {
  const c = lastOpened(jd);
  return c && jd < c.close ? c : null;
}

/** The latest campaign opened by `jd`, on or over. */
export function lastOpened(jd: number): Campaign | null {
  if (jd < WAR_START_JD) return null;
  let k = 0;
  while (campaign(k + 1).open <= jd) k++;
  return campaign(k);
}

export const nextCampaign = (jd: number) => {
  const last = lastOpened(jd);
  return last ? campaign(last.index + 1) : campaign(0);
};

// ── The fronts ───────────────────────────────────────────────────────────

const SIDE_SQUADRONS: Record<Side, Squadron[]> = {
  halden: SQUADRONS.filter((s) => s.faction === 'halden'),
  occator: SQUADRONS.filter((s) => s.faction === 'occator'),
};

type Holds = Record<FrontId, number>;
const clamp = (h: number) => Math.max(0, Math.min(100, h));

/**
 * The war as it stands for one captain. Keep one and `reset` it when the
 * captain's deeds change; it remembers what it has worked out.
 */
export class WarLog {
  readonly events: WarEvent[] = [];
  private holds: Holds = startHolds();
  /** Halden's hold of each front after every step, from the first. */
  private readonly steps: Holds[] = [];
  private step = 0;
  private deeds: Deed[];
  private key: string;

  constructor(
    deeds: Deed[] = [],
    private readonly schedule = new ForceSchedule(),
  ) {
    this.deeds = sortDeeds(deeds);
    this.key = keyOf(this.deeds);
  }

  sameDeeds(deeds: Deed[] | undefined) {
    return keyOf(sortDeeds(deeds ?? [])) === this.key;
  }

  reset(deeds: Deed[] | undefined) {
    this.deeds = sortDeeds(deeds ?? []);
    this.key = keyOf(this.deeds);
    this.events.length = 0;
    this.steps.length = 0;
    this.holds = startHolds();
    this.step = 0;
  }

  /** Work the war out up to `jd`. */
  through(jd: number) {
    while (WAR_START_JD + (this.step + 1) * STEP_DAYS <= jd) {
      this.step++;
      this.advance(WAR_START_JD + this.step * STEP_DAYS);
      this.steps.push({ ...this.holds });
    }
    return this;
  }

  /** Halden's hold of every front at `jd`. */
  holdsAt(jd: number): Holds {
    this.through(jd);
    const k = Math.floor((jd - WAR_START_JD) / STEP_DAYS);
    return k < 1 ? startHolds() : { ...this.steps[Math.min(k, this.steps.length) - 1] };
  }

  /** War news in the `days` up to `jd`, newest first. */
  recent(jd: number, days: number) {
    this.through(jd);
    const found: WarEvent[] = [];
    for (let i = this.events.length - 1; i >= 0; i--) {
      const e = this.events[i];
      if (e.jd > jd) continue;
      if (e.jd < jd - days) break;
      if (e.kind !== 'offensive' || e.push >= NEWS_PUSH) found.push(e);
    }
    return found;
  }

  /** How a campaign ended, once it has. */
  result(index: number): WarEvent | null {
    const c = campaign(index);
    this.through(c.close + STEP_DAYS);
    return this.events.find((e) => e.kind === 'closed' && e.campaign === index) ?? null;
  }

  private advance(jd: number) {
    const from = jd - STEP_DAYS;
    const c = lastOpened(jd);
    // A step counts toward a campaign if any of it falls inside it.
    if (!c || from >= c.close) return;
    const roll = random(`war:${this.step}`);
    if (from <= c.open && c.open < jd)
      this.events.push({ kind: 'opened', campaign: c.index, jd: c.open, side: null, front: null, hold: total(this.holds), push: 0 });

    for (const id of FRONT_IDS) {
      const f = FRONTS[id];
      this.holds[id] = clamp(this.holds[id] + (f.start - this.holds[id]) * DRIFT + (roll() * 2 - 1) * NOISE);
    }
    for (const side of SIDES) {
      if (roll() >= OFFENSIVE_ODDS[side]) continue;
      const target = this.target(side, roll);
      const push = this.weight(side, target, jd) * (PUSH[0] + roll() * (PUSH[1] - PUSH[0]));
      this.move(side, target, push, jd, c, 'offensive');
    }
    for (const deed of this.deeds) if (deed.jd > from && deed.jd <= jd && deed.campaign === c.index) this.move(deed.side, deed.front, deed.push, deed.jd, c, 'deed');

    if (from < c.close && c.close <= jd) {
      const sum = total(this.holds);
      const winner: Side | null = sum > 150 + 2 ? 'halden' : sum < 150 - 2 ? 'occator' : null;
      this.events.push({ kind: 'closed', campaign: c.index, jd: c.close, side: winner, front: null, hold: sum, push: 0 });
    }
  }

  /** Where a side attacks: mostly the contested front, else the enemy's nearest. */
  private target(side: Side, roll: () => number): FrontId {
    const contested = FRONT_IDS.filter((id) => holderOf(this.holds[id]) === null);
    if (contested.length && roll() < 0.6) return pick(roll, contested);
    return side === 'halden' ? pick(roll, ['psyche', 'ceres'] as FrontId[]) : pick(roll, ['psyche', 'vesta'] as FrontId[]);
  }

  /** An offensive stalls on a front the enemy has ships at. */
  private weight(side: Side, front: FrontId, jd: number) {
    const port = FRONTS[front].port;
    const here = (s: Side) =>
      SIDE_SQUADRONS[s].some((sq) => {
        const status = this.schedule.status(sq, jd);
        return status.kind === 'port' && status.port === port && squadronStrength(sq) > 0;
      });
    return here(enemyOf(side)) ? DEFENDED : 1;
  }

  private move(side: Side, front: FrontId, push: number, jd: number, c: Campaign, kind: 'offensive' | 'deed') {
    const before = holderOf(this.holds[front]);
    this.holds[front] = clamp(this.holds[front] + (side === 'halden' ? push : -push));
    const hold = this.holds[front];
    this.events.push({ kind, campaign: c.index, jd, side, front, hold, push });
    const after = holderOf(hold);
    if (after && after !== before) this.events.push({ kind: 'taken', campaign: c.index, jd, side: after, front, hold, push: 0 });
  }
}

const startHolds = (): Holds => ({ vesta: FRONTS.vesta.start, psyche: FRONTS.psyche.start, ceres: FRONTS.ceres.start });
const total = (h: Holds) => h.vesta + h.psyche + h.ceres;
const sortDeeds = (deeds: Deed[]) => [...deeds].sort((a, b) => a.jd - b.jd);
const keyOf = (deeds: Deed[]) => deeds.map((d) => `${d.campaign}:${d.side}:${d.front}:${d.jd}:${d.push}`).join('|');

/** The side a captain has fought for in a campaign, if any. */
export const sideIn = (deeds: Deed[] | undefined, index: number): Side | null =>
  deeds?.find((d) => d.campaign === index)?.side ?? null;
