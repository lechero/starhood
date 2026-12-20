// Refits: what a yard can bolt onto the captain's ship to make it count for
// more in a fight. Fights are settled by comparing sides (raids.ts), so a
// refit is a number on that scale, plus the odd side effect. The yards sell
// to people they deal with; the navy yards sell weapons only to people they
// trust.
import * as v from 'valibot';

import { aboard } from './aboard';
import type { Career } from './career';
import { FACTIONS, type FactionId, standingTier } from './factions';
import { hasYard } from './fleet';
import { LENT_NAME } from './lent-identity';
import { PORTS, type PortId } from './ports';
import { strengthOf } from './raids';
import { commissionStrength } from './service';

export const REFIT_IDS = ['point-defence', 'armour', 'sensors', 'missiles'] as const;
export type RefitId = (typeof REFIT_IDS)[number];

export interface Refit {
  id: RefitId;
  name: string;
  /** What it does, in a sentence. */
  blurb: string;
  /** Added to the ship's strength in every fight. */
  strength: number;
  price: number;
  /** Trusted: the yard's owner must trust you. Otherwise Neutral will do. */
  trusted: boolean;
  /** Yards that sell it. Absent: every yard. */
  yards?: PortId[];
}

export const REFITS: Record<RefitId, Refit> = {
  'point-defence': {
    id: 'point-defence',
    name: 'Point-defence turrets',
    blurb: 'Two more turrets to thin out a salvo before it lands.',
    strength: 0.5,
    price: 1500,
    trusted: false,
  },
  armour: {
    id: 'armour',
    name: 'Armour belt',
    blurb: 'Plates over the hold and the drive. Halves the repair bill after a lost fight.',
    strength: 0.5,
    price: 2500,
    trusted: false,
  },
  sensors: {
    id: 'sensors',
    name: 'Military sensor suite',
    blurb: 'Sees a dark ship sooner, so the fight starts on your terms.',
    strength: 0.5,
    price: 4000,
    trusted: true,
  },
  missiles: {
    id: 'missiles',
    name: 'Missile rack',
    blurb: 'A navy rack with a full load. Only the navy yards sell it.',
    strength: 1.5,
    price: 7500,
    trusted: true,
    yards: ['highport', 'phobos-yard'],
  },
};

/** What a captain has fitted to each ship, by ship id. */
export type Fitted = Record<string, RefitId[]>;

/** Refits on the captain's own ship: the first of the fleet. */
export const fittedTo = (career: Career, ship = career.ships[0].id): RefitId[] => career.fitted?.[ship] ?? [];

/** Refits on the ship the captain is aboard: none on a lent ship. */
const fittedAboard = (career: Career): RefitId[] => {
  const id = aboard(career).fittedId;
  return id ? fittedTo(career, id) : [];
};
const refitStrength = (career: Career) => fittedAboard(career).reduce((sum, id) => sum + REFITS[id].strength, 0);

/** What the captain's ship brings to a fight: the hull they are aboard and its refits, and a Commander's frigate. */
export function captainStrength(career: Career) {
  return strengthOf(aboard(career).hull) + refitStrength(career) + commissionStrength(career);
}

/** Repairs after a lost fight: an armour belt halves them. */
export const repairsFor = (career: Career, repairs: number) =>
  fittedAboard(career).includes('armour') ? Math.round(repairs / 2) : repairs;

/** Who runs the yard at a port: the port's owner. */
export const yardOwner = (port: PortId): FactionId | null => (hasYard(port) ? PORTS[port].owner : null);

/** Refits the yard at `port` sells, in order. */
export const refitsAt = (port: PortId) =>
  hasYard(port) ? REFIT_IDS.map((id) => REFITS[id]).filter((r) => !r.yards || r.yards.includes(port)) : [];

/** Why the captain cannot have `refit` fitted now, or '' when they can. */
export function cannotFit(career: Career, refit: Refit) {
  if (career.loan) return `${LENT_NAME} is the navy's ship: the yards refit your own.`;
  const port = career.ships[0].dockedAt;
  if (!port) return 'Dock at a shipyard first.';
  if (!refitsAt(port).includes(refit)) return `${PORTS[port].name} does not fit these.`;
  if (fittedTo(career).includes(refit.id)) return 'Fitted.';
  const owner = yardOwner(port)!;
  const tier = standingTier(career.standing[owner]);
  if (tier === 'Hostile' || tier === 'Wary') return `${FACTIONS[owner].name} will not work on your ship.`;
  if (refit.trusted && tier === 'Neutral') return `${FACTIONS[owner].name} wants Trusted standing first.`;
  if (career.credits < refit.price) return 'Not enough credits.';
  return '';
}

export const FittedSchema = v.pipe(
  v.record(
    v.pipe(v.string(), v.maxLength(40)),
    v.pipe(
      v.array(v.picklist(REFIT_IDS)),
      v.maxLength(REFIT_IDS.length),
      v.check((ids) => new Set(ids).size === ids.length, 'a refit fitted twice'),
    ),
  ),
  v.check((table) => Object.keys(table).length <= 50, 'too many ships'),
);
