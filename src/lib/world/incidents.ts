// Powers in motion. Every rivalry has a tension that drifts with the seasons
// of politics and with what the rivals do to each other. Past the mark it
// flares into incidents: a navy boards a rival's freighter, blockades a port
// against the rival's shipping, or fires a shot across a bow. A shot brings
// envoys to the table, and the talks cool things down again.
//
// Like the raids, this is a function of the timetables and a seed, worked out
// in time order. It reads only the timetables, never a captain's deeds, so
// every captain in Sol reads the same news.
import { FACTIONS, FACTION_IDS, type FactionId, INCIDENT_TENSION, type Relations, initialRelations, pairKey, relation } from './factions';
import { CYCLE_ANCHOR_JD, ForceSchedule, SQUADRON_BY_ID, type Squadron } from './forces';
import type { Class } from '../flight/registry';
import type { PortId } from './ports';
import { pick, random } from './random';
import { MERCHANT_NAMES } from './raids';
import { campaignAt } from './claims-war';

/** Tension is counted from the timetables' first day, a step every three days. */
export const INCIDENT_START_JD = CYCLE_ANCHOR_JD;
export const STEP_DAYS = 3;
/** A rivalry this hot can blockade a port; this hot, fire a warning shot. */
export const BLOCKADE_TENSION = 60;
export const SHOTS_TENSION = 69;
/** How far each step pulls tension back toward where the rivalry usually sits. */
const REVERT = 0.12;
/** The random part of a step, either way. */
const NOISE = 3;
/** Politics has seasons: a slow swing either side of the usual. */
const SEASON = 6;
/** What each incident adds to the tension, and what the talks after a shot take off. */
export const RISE = { boarding: 2, blockade: 4, shots: 6 } as const;
export const TALKS_EASE = 16;
const TALKS_AFTER = [4, 9] as const;
const BLOCKADE_DAYS = [20, 40] as const;
/** After a blockade is lifted, this long before the same rivalry closes a port again. */
const BLOCKADE_REST_DAYS = 9;
/** While the claims war is on, Halden and Occator run this much hotter. */
const WAR_TENSION = 10;
const CLAIMS_PAIR = pairKey('halden', 'occator');
/** The neutral ground where envoys meet. */
export const TALKS_PORT: PortId = 'ishtar';

export type IncidentKind = 'boarding' | 'blockade' | 'shots' | 'talks' | 'lifted';

export interface Victim {
  faction: FactionId;
  hull: Class;
  name: string;
  cargo: string;
}

export interface Incident {
  id: string;
  kind: IncidentKind;
  /** The rivals, as `pairKey` gives them. */
  pair: string;
  /** Whose ships did it, and against which side. Talks have both sides at once. */
  by: FactionId;
  against: FactionId;
  port: PortId;
  jd: number;
  /** A blockade holds until this date. */
  until: number | null;
  /** The squadron that did it. */
  squadron: Squadron | null;
  /** The ship boarded, turned back or fired across. */
  victim: Victim | null;
  /** Tension once it is done, and how much it moved. */
  tension: number;
  change: number;
}

/**
 * Where a rival's ships can act: a port where a squadron of theirs keeps
 * station, the other side's ships that call there, and whether the port is
 * one they can close. Only squadrons that never leave on a navy's call keep
 * station by timetable alone, so the map always agrees with the news.
 */
interface Flashpoint {
  by: FactionId;
  port: PortId;
  actors: string[];
  victims: Omit<Victim, 'name'>[];
  blockade: boolean;
}

const FLASHPOINTS: Record<string, Flashpoint[]> = {
  [pairKey('earth-accord', 'mars-commonwealth')]: [
    {
      by: 'mars-commonwealth',
      port: 'occator',
      actors: ['mn-picket-a', 'mn-picket-b'],
      victims: [
        { faction: 'meridian', hull: 'Hauler', cargo: 'machinery' },
        { faction: 'selene', hull: 'Tanker', cargo: 'propellant' },
        { faction: 'halden', hull: 'Bulk freighter', cargo: 'ore' },
      ],
      blockade: true,
    },
    {
      by: 'mars-commonwealth',
      port: 'phobos-yard',
      actors: ['phobos-watch'],
      victims: [
        { faction: 'meridian', hull: 'Liner', cargo: 'passengers' },
        { faction: 'earth-accord', hull: 'Hauler', cargo: 'machinery' },
      ],
      blockade: false,
    },
    {
      by: 'earth-accord',
      port: 'highport',
      actors: ['og-highport'],
      victims: [
        { faction: 'mars-commonwealth', hull: 'Hauler', cargo: 'machinery' },
        { faction: 'occator', hull: 'Tanker', cargo: 'water' },
      ],
      blockade: false,
    },
    {
      by: 'earth-accord',
      port: 'shackleton',
      actors: ['og-lunar'],
      victims: [
        { faction: 'mars-commonwealth', hull: 'Tanker', cargo: 'propellant' },
        { faction: 'occator', hull: 'Tanker', cargo: 'water' },
      ],
      blockade: true,
    },
  ],
  [pairKey('halden', 'occator')]: [
    {
      by: 'halden',
      port: 'rheasilvia',
      actors: ['halden-home'],
      victims: [{ faction: 'occator', hull: 'Tanker', cargo: 'water' }],
      blockade: false,
    },
    {
      by: 'halden',
      port: 'psyche-deep',
      actors: ['halden-claims'],
      victims: [{ faction: 'occator', hull: 'Prospector', cargo: 'ore' }],
      blockade: true,
    },
    {
      by: 'occator',
      port: 'occator',
      actors: ['occator-guard'],
      victims: [{ faction: 'halden', hull: 'Bulk freighter', cargo: 'ore' }],
      blockade: true,
    },
  ],
};

/** The rivalries that can flare: every pair that starts as rivals. */
export const RIVALRIES = (() => {
  const base = initialRelations();
  const pairs: { key: string; a: FactionId; b: FactionId; base: number }[] = [];
  FACTION_IDS.forEach((a, i) =>
    FACTION_IDS.slice(i + 1).forEach((b) => {
      const r = relation(base, a, b);
      if (r.stance === 'rival') pairs.push({ key: pairKey(a, b), a, b, base: r.tension });
    }),
  );
  return pairs;
})();

/**
 * Who stands with a side in a rivalry: the power itself and its allies and
 * friends, unless they are friends of the other side too.
 */
export function sideOf(side: FactionId, other: FactionId, relations: Relations = initialRelations()) {
  const warm = (a: FactionId, b: FactionId) => {
    const { stance } = relation(relations, a, b);
    return stance === 'allied' || stance === 'friendly';
  };
  return FACTION_IDS.filter(
    (id) => id === side || (id !== other && FACTIONS[id].kind !== 'outlaws' && warm(id, side) && !warm(id, other)),
  );
}

/** Whether a power stands with the side an incident was against. */
export const standsWith = (incident: Incident, faction: FactionId) =>
  sideOf(incident.against, incident.by).includes(faction);

interface PairState {
  tension: number;
  /** The tension after each step, from the first. */
  steps: number[];
  blockade: Incident | null;
  talksAt: number | null;
  /** When the last blockade was lifted: the same side does not close a port again straight away. */
  liftedAt: number | null;
}

/** Every incident since INCIDENT_START_JD, worked out step by step. Keep one: it remembers what it worked out. */
export class IncidentLog {
  readonly incidents: Incident[] = [];
  private step = 0;
  private readonly pairs = new Map<string, PairState>();

  constructor(private readonly schedule: ForceSchedule = new ForceSchedule()) {
    for (const r of RIVALRIES) this.pairs.set(r.key, { tension: r.base, steps: [], blockade: null, talksAt: null, liftedAt: null });
  }

  /** Work out every step up to `jd`. */
  through(jd: number) {
    while (INCIDENT_START_JD + (this.step + 1) * STEP_DAYS <= jd) {
      this.step++;
      const at = INCIDENT_START_JD + this.step * STEP_DAYS;
      for (const r of RIVALRIES) this.advance(r, this.pairs.get(r.key)!, at);
    }
    return this;
  }

  /** Tension between two powers at `jd`; for pairs that are not rivals, their standing relation. */
  tension(a: FactionId, b: FactionId, jd: number) {
    const state = this.pairs.get(pairKey(a, b));
    if (!state) return relation(initialRelations(), a, b).tension;
    this.through(jd);
    const k = Math.floor((jd - INCIDENT_START_JD) / STEP_DAYS);
    if (k < 1) return RIVALRIES.find((r) => r.key === pairKey(a, b))!.base;
    return state.steps[Math.min(k, state.steps.length) - 1];
  }

  /** The relations table with every rivalry's tension as it is at `jd`. Stances do not move. */
  relationsAt(base: Relations, jd: number): Relations {
    const table = { ...base };
    for (const r of RIVALRIES) table[r.key] = { ...relation(base, r.a, r.b), tension: this.tension(r.a, r.b, jd) };
    return table;
  }

  /** Incidents in the `days` up to `jd`, newest first, at one port if asked. */
  recent(jd: number, days: number, port?: PortId) {
    this.through(jd);
    const found: Incident[] = [];
    for (let i = this.incidents.length - 1; i >= 0; i--) {
      const x = this.incidents[i];
      if (x.jd > jd) continue;
      if (x.jd < jd - days) break;
      if (!port || x.port === port) found.push(x);
    }
    return found;
  }

  /** Blockades in force at `jd`. */
  blockades(jd: number) {
    this.through(jd);
    const found: Incident[] = [];
    for (let i = this.incidents.length - 1; i >= 0; i--) {
      const x = this.incidents[i];
      if (x.jd < jd - BLOCKADE_DAYS[1]) break;
      if (x.kind === 'blockade' && x.jd <= jd && jd < x.until!) found.push(x);
    }
    return found;
  }

  blockadeAt(port: PortId, jd: number) {
    return this.blockades(jd).find((x) => x.port === port) ?? null;
  }

  /** The blockade an incident id names, if it still holds at `jd`. */
  holding(id: string | undefined, jd: number) {
    return (id && this.blockades(jd).find((x) => x.id === id)) || null;
  }

  // ── Working it out ──────────────────────────────────────────────────────

  private advance(r: (typeof RIVALRIES)[number], state: PairState, jd: number) {
    const roll = random(`tension:${r.key}:${this.step}`);
    const phase = random(`season:${r.key}`)() * 2 * Math.PI;
    const war = r.key === CLAIMS_PAIR && campaignAt(jd) ? WAR_TENSION : 0;
    const usual = r.base + war + SEASON * Math.sin(phase + (2 * Math.PI * (jd - INCIDENT_START_JD)) / 230);
    let t = state.tension + (usual - state.tension) * REVERT + (roll() * 2 - 1) * NOISE;

    if (state.blockade && jd >= state.blockade.until!) {
      t -= 2;
      this.push({ ...state.blockade, id: `${state.blockade.id}:lifted`, kind: 'lifted', jd: state.blockade.until!, until: null, tension: clamp(t), change: -2 });
      state.liftedAt = state.blockade.until;
      state.blockade = null;
    }
    if (state.talksAt !== null && jd >= state.talksAt) {
      t -= TALKS_EASE;
      this.push({
        id: `${r.key}:${this.step}:talks`,
        kind: 'talks',
        pair: r.key,
        by: r.a,
        against: r.b,
        port: TALKS_PORT,
        jd: state.talksAt,
        until: null,
        squadron: null,
        victim: null,
        tension: clamp(t),
        change: -TALKS_EASE,
      });
      state.talksAt = null;
    }

    if (t >= INCIDENT_TENSION && roll() < 0.3 + (0.6 * (t - INCIDENT_TENSION)) / (100 - INCIDENT_TENSION)) {
      const resting = state.liftedAt !== null && jd - state.liftedAt < BLOCKADE_REST_DAYS;
      const incident = this.flare(r.key, t, jd, roll, !!state.blockade || resting);
      if (incident) {
        t += incident.change;
        incident.tension = clamp(t);
        this.push(incident);
        if (incident.kind === 'blockade') state.blockade = incident;
        if (incident.kind === 'shots' && state.talksAt === null)
          state.talksAt = jd + TALKS_AFTER[0] + roll() * (TALKS_AFTER[1] - TALKS_AFTER[0]);
      }
    }
    state.tension = clamp(t);
    state.steps.push(Math.round(state.tension));
  }

  /** An incident at a flashpoint where the acting side has ships on station now, or none. */
  private flare(pair: string, t: number, jd: number, roll: () => number, blockaded: boolean): Incident | null {
    const open = FLASHPOINTS[pair].flatMap((f) => {
      const here = f.actors
        .map((id) => SQUADRON_BY_ID.get(id)!)
        .filter((s) => {
          const status = this.schedule.status(s, jd);
          return status.kind === 'port' && status.port === f.port;
        });
      return here.length ? [{ f, squadron: here[0] }] : [];
    });
    if (!open.length) return null;
    const { f, squadron } = pick(roll, open);
    // One blockade of a port at a time, whichever rivalry holds it.
    const closed = [...this.pairs.values()].some((p) => p.blockade?.port === f.port);
    const kind: IncidentKind =
      t >= SHOTS_TENSION ? 'shots' : t >= BLOCKADE_TENSION && f.blockade && !blockaded && !closed ? 'blockade' : 'boarding';
    const victim = { ...pick(roll, f.victims), name: pick(roll, MERCHANT_NAMES) };
    const [a, b] = pair.split('|') as [FactionId, FactionId];
    const until =
      kind === 'blockade' ? jd + BLOCKADE_DAYS[0] + Math.floor(roll() * (BLOCKADE_DAYS[1] - BLOCKADE_DAYS[0] + 1)) : null;
    return {
      id: `${pair}:${this.step}`,
      kind,
      pair,
      by: f.by,
      against: f.by === a ? b : a,
      port: f.port,
      jd,
      until,
      squadron,
      victim,
      tension: t,
      change: RISE[kind as keyof typeof RISE],
    };
  }

  private push(incident: Incident) {
    // Steps run in order, but a lift or the talks can fall between two of them.
    let i = this.incidents.length;
    while (i > 0 && this.incidents[i - 1].jd > incident.jd) i--;
    this.incidents.splice(i, 0, incident);
  }
}

const clamp = (t: number) => Math.max(0, Math.min(100, t));
