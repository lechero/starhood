// Two ways to stop being a free captain, and each closes doors with the
// other side.
//
// A navy commission: Earth or Mars takes a captain it trusts into its reserve.
// The navy pays a retainer, posts orders on its boards, and promotes officers
// who carry them out. A Commander is given a frigate of the line to sail with.
// The rival government stops hiring an officer of the other navy, and Pallas
// stops dealing with one.
//
// The outlaw path has no paperwork. It is the raider crews' standing: run hot
// cargo for Pallas and they start to trust you; once they do, a crew lets you
// ride with it. The navies will not commission a captain the crews trust.
import * as v from 'valibot';

import type { Career } from './career';
import type { FactionId } from './factions';
import { PORTS, type PortId } from './ports';
import { LENT_NAME } from './lent-identity';
import { strengthOf } from './raids';

export const NAVIES = ['earth-accord', 'mars-commonwealth'] as const;
export type Navy = (typeof NAVIES)[number];

export interface NavyInfo {
  force: string;
  /** Where officers report to take or resign a commission. */
  port: PortId;
  /** Boards that carry the navy's orders. */
  offices: PortId[];
  /** Stations the navy sends officers to on picket duty. */
  stations: PortId[];
  /** The frigate a Commander is given. */
  frigate: string;
  rival: Navy;
}

export const NAVY: Record<Navy, NavyInfo> = {
  'earth-accord': {
    force: 'Earth Navy',
    port: 'highport',
    offices: ['highport', 'shackleton', 'terminator'],
    stations: ['highport', 'shackleton', 'ishtar', 'terminator', 'rheasilvia'],
    frigate: 'EAS Merlin',
    rival: 'mars-commonwealth',
  },
  'mars-commonwealth': {
    force: 'Mars Navy',
    port: 'phobos-yard',
    offices: ['phobos-yard', 'occator'],
    stations: ['phobos-yard', 'occator', 'rheasilvia'],
    frigate: 'MCS Tharsis Wind',
    rival: 'earth-accord',
  },
};

export const isNavy = (id: FactionId): id is Navy => (NAVIES as readonly string[]).includes(id);

export interface Rank {
  name: string;
  /** Orders carried out to reach it. */
  points: number;
  /** Retainer every RETAINER_DAYS. */
  pay: number;
}

export const RANKS: Rank[] = [
  { name: 'Reserve ensign', points: 0, pay: 500 },
  { name: 'Reserve lieutenant', points: 3, pay: 800 },
  { name: 'Commander', points: 8, pay: 1_200 },
];
export const COMMANDER = 2;
export const RETAINER_DAYS = 30;
/** Standing a navy wants before it commissions a captain: Trusted. */
export const ENLIST_STANDING = 25;
/** What the rival government and the raiders think of a new officer. */
export const ENLIST_RIVAL = -10;
export const ENLIST_RAIDERS = -10;
/** What the navy thinks of an officer who resigns. */
export const RESIGN_COST = 5;
/** A Commander's frigate, in a fight. */
export const FRIGATE_STRENGTH = strengthOf('Frigate');
/** Orders pay this much more for each rank. */
export const RANK_RATE = 0.25;

export interface Commission {
  navy: Navy;
  since: number;
  /** Orders carried out; incident orders count double. */
  points: number;
  /** The retainer is paid up to this date. */
  paidTo: number;
}

export function rankOf(commission: Commission) {
  let rank = 0;
  RANKS.forEach((r, i) => {
    if (commission.points >= r.points) rank = i;
  });
  return rank;
}

export const rankName = (commission: Commission) => RANKS[rankOf(commission)].name;

/** An officer's title as the navy writes it. */
export const officer = (commission: Commission) => `${rankName(commission)}, ${NAVY[commission.navy].force}`;

/** What a Commander's frigate adds to the captain's side. */
export const commissionStrength = (career: Career) =>
  career.commission && rankOf(career.commission) >= COMMANDER ? FRIGATE_STRENGTH : 0;

// ── The outlaw path ──────────────────────────────────────────────────────

/** Raider standing from which the navies will not have you, and a crew will. */
export const OUTLAW_LINE = -10;
/** Raider standing a captain needs to raise a crew of their own. Not built yet. */
export const OWN_CREW = 60;

export const OUTLAW_STEPS = ['Run cargo for Pallas', 'Ride with a crew', 'Your own crew'] as const;

/** How far along the outlaw path a captain is: 0 runs cargo, 1 rides with a crew, 2 could raise their own. */
export function outlawStep(raiders: number) {
  return raiders >= OWN_CREW ? 2 : raiders >= OUTLAW_LINE ? 1 : 0;
}

/** Why a captain cannot take a navy's commission, or ''. */
export function cannotEnlist(career: Career, navy: Navy) {
  const info = NAVY[navy];
  if (career.commission) return `You already hold a commission in the ${NAVY[career.commission.navy].force}.`;
  if (career.ships[0].dockedAt !== info.port) return `Report to ${PORTS[info.port].name} to take a commission.`;
  if (career.standing[navy] < ENLIST_STANDING) return `The ${info.force} commissions captains it trusts: Trusted standing first.`;
  if (career.standing.raiders >= OUTLAW_LINE) return `The ${info.force} will not commission a captain who runs with Pallas.`;
  return '';
}

/** Why a captain cannot resign now, or ''. They hand the lent ship back alongside their own, wherever she waits. */
export function cannotResign(career: Career) {
  const c = career.commission;
  if (!c) return 'You hold no commission.';
  const loan = career.loan;
  const own = career.ships[0];
  if (!loan)
    return NAVY[c.navy].offices.includes(own.dockedAt as PortId) ? '' : `Resign at one of the ${NAVY[c.navy].force}'s offices.`;
  if (loan.trip) return `Bring ${LENT_NAME} to a berth before you resign.`;
  if (!own.dockedAt) return `Wait for ${own.name} to berth: you hand ${LENT_NAME} back alongside her.`;
  if (loan.dockedAt !== own.dockedAt)
    return `Bring ${LENT_NAME} to ${PORTS[own.dockedAt].name}, where ${own.name} waits, to resign.`;
  return '';
}

export const CommissionSchema = v.object({
  navy: v.picklist(NAVIES),
  since: v.pipe(v.number(), v.finite(), v.minValue(2_400_000), v.maxValue(2_600_000)),
  points: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10_000)),
  paidTo: v.pipe(v.number(), v.finite(), v.minValue(2_400_000), v.maxValue(2_600_000)),
});
