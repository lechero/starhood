// The powers of the living Sol: two governments, the companies, the raider
// crews and the free captains. All names are original placeholders.
import type { PortId } from './ports';

export const FACTION_IDS = [
  'earth-accord',
  'mars-commonwealth',
  'meridian',
  'selene',
  'halden',
  'occator',
  'ironvale',
  'raiders',
  'independents',
] as const;
export type FactionId = (typeof FACTION_IDS)[number];
export type FactionKind = 'government' | 'company' | 'outlaws' | 'independents';
export interface Faction {
  id: FactionId;
  name: string;
  /** Short label for chips and tight rows. */
  short: string;
  kind: FactionKind;
  home: PortId | null;
  wants: string;
}

const faction = (f: Faction) => f;

export const FACTIONS: Record<FactionId, Faction> = {
  'earth-accord': faction({
    id: 'earth-accord',
    name: 'Earth Accord',
    short: 'Earth',
    kind: 'government',
    home: 'highport',
    wants: 'Safe core lanes, cheap belt metals, and a belt Mars does not own.',
  }),
  'mars-commonwealth': faction({
    id: 'mars-commonwealth',
    name: 'Mars Commonwealth',
    short: 'Mars',
    kind: 'government',
    home: 'phobos-yard',
    wants: 'Water and nitrogen for the domes, and a say in the belt.',
  }),
  meridian: faction({
    id: 'meridian',
    name: 'Meridian Lines',
    short: 'Meridian',
    kind: 'company',
    home: 'highport',
    wants: 'Liners and freight on time between Earth, the Moon, Mars and Venus.',
  }),
  selene: faction({
    id: 'selene',
    name: 'Selene Combine',
    short: 'Selene',
    kind: 'company',
    home: 'shackleton',
    wants: 'Traffic through the Moon: it sells the propellant and builds the ships.',
  }),
  halden: faction({
    id: 'halden',
    name: 'Halden Ore',
    short: 'Halden',
    kind: 'company',
    home: 'rheasilvia',
    wants: 'Ore from Vesta and precious metals from Psyche, and its claims left alone.',
  }),
  occator: faction({
    id: 'occator',
    name: 'Occator Water Company',
    short: 'Occator',
    kind: 'company',
    home: 'occator',
    wants: 'To sell water and fuel to everyone, and to stay out of everyone’s war.',
  }),
  ironvale: faction({
    id: 'ironvale',
    name: 'Ironvale Security',
    short: 'Ironvale',
    kind: 'company',
    home: 'highport',
    wants: 'Clients who pay for protection, and raiders that keep them paying.',
  }),
  raiders: faction({
    id: 'raiders',
    name: 'Raider crews',
    short: 'Raiders',
    kind: 'outlaws',
    home: 'pallas-freehold',
    wants: 'Cargo, without a fair fight.',
  }),
  independents: faction({
    id: 'independents',
    name: 'Independents',
    short: 'Indep.',
    kind: 'independents',
    home: null,
    wants: 'Work, and to be left alone: free captains, and co-ops like Ishtar.',
  }),
};

/** The powers past the belt. Only the far ports of `/uncharted` know them, so a
 * career in the living Sol, which keeps a standing with every `FactionId`, stays as it was saved. */
export const FAR_FACTION_IDS = ['jovian', 'titan-assembly', 'longline', 'far-wardens'] as const;
export type FarFactionId = (typeof FAR_FACTION_IDS)[number];
export interface FarFaction extends Omit<Faction, 'id' | 'home'> { id: FarFactionId }
export const FAR_FACTIONS: Record<FarFactionId, FarFaction> = {
  jovian: {
    id: 'jovian',
    name: 'Jovian League',
    short: 'Jovian',
    kind: 'government',
    wants: 'Machines and food for the moons of Jupiter, and a fair price for its helium.',
  },
  'titan-assembly': {
    id: 'titan-assembly',
    name: 'Titan Assembly',
    short: 'Titan',
    kind: 'government',
    wants: 'Medicine, glass and hands. It has air and seas enough.',
  },
  longline: {
    id: 'longline',
    name: 'Longline Deep Space',
    short: 'Longline',
    kind: 'company',
    wants: 'The freight nobody else would quote for, past Saturn and back.',
  },
  'far-wardens': {
    id: 'far-wardens',
    name: 'The Far Wardens',
    short: 'Wardens',
    kind: 'independents',
    wants: 'The last lights kept on, and news that is less than a year old.',
  },
};

// ── Relations ─────────────────────────────────────────────────────────────
// Every pair of powers has a stance and a tension from 0 to 100. Rivals whose
// tension runs high can flare into incidents; tension moves with events, so
// the table is part of a career's state rather than a constant.

export const STANCES = ['allied', 'friendly', 'neutral', 'rival', 'hostile'] as const;
export type Stance = (typeof STANCES)[number];
export interface Relation {
  stance: Stance;
  tension: number;
}
/** Keyed by `pairKey(a, b)`. Pairs that are not listed are neutral. */
export type Relations = Record<string, Relation>;

/** Rivals at or above this tension can flare into incidents. */
export const INCIDENT_TENSION = 50;

export const pairKey = (a: FactionId, b: FactionId) => (a < b ? `${a}|${b}` : `${b}|${a}`);

const NEUTRAL: Relation = { stance: 'neutral', tension: 10 };

export function initialRelations(): Relations {
  const table: Relations = {};
  const set = (a: FactionId, b: FactionId, stance: Stance, tension: number) => {
    table[pairKey(a, b)] = { stance, tension };
  };
  set('earth-accord', 'mars-commonwealth', 'rival', 55);
  set('halden', 'occator', 'rival', 45);
  set('mars-commonwealth', 'halden', 'neutral', 30);
  set('earth-accord', 'selene', 'allied', 5);
  set('earth-accord', 'meridian', 'friendly', 10);
  set('earth-accord', 'halden', 'friendly', 15);
  set('mars-commonwealth', 'occator', 'friendly', 10);
  set('meridian', 'ironvale', 'friendly', 5);
  for (const id of FACTION_IDS) if (id !== 'raiders') set(id, 'raiders', 'hostile', 90);
  return table;
}

export function relation(relations: Relations, a: FactionId, b: FactionId): Relation {
  if (a === b) return { stance: 'allied', tension: 0 };
  return relations[pairKey(a, b)] ?? NEUTRAL;
}

/** Whether two powers could come to blows short of war: rivals with tension past the threshold. */
export function canFlare(relations: Relations, a: FactionId, b: FactionId) {
  const r = relation(relations, a, b);
  return r.stance === 'rival' && r.tension >= INCIDENT_TENSION;
}

// ── Allegiance ────────────────────────────────────────────────────────────
// Every ship flies for someone. A lawful ship broadcasts a transponder that
// puts it on the map with its name; a ship running dark shows only on sensors.

export interface Allegiance {
  faction: FactionId;
  transponder: boolean;
}

export type Disposition = 'friend' | 'neutral' | 'foe';

/** How a ship of one power treats a ship of another. Rivals are wary, not enemies. */
export function disposition(relations: Relations, a: FactionId, b: FactionId): Disposition {
  const { stance } = relation(relations, a, b);
  return stance === 'hostile' ? 'foe' : stance === 'allied' || stance === 'friendly' ? 'friend' : 'neutral';
}

// ── Standing ──────────────────────────────────────────────────────────────
// The player's standing with each power, from −100 to +100.

export const STANDING_TIERS = ['Hostile', 'Wary', 'Neutral', 'Trusted', 'Partner'] as const;
export type StandingTier = (typeof STANDING_TIERS)[number];

export function standingTier(value: number): StandingTier {
  if (value < -50) return 'Hostile';
  if (value < -10) return 'Wary';
  if (value < 25) return 'Neutral';
  if (value < 60) return 'Trusted';
  return 'Partner';
}

export const clampStanding = (value: number) => Math.max(-100, Math.min(100, Math.round(value)));
