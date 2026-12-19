// Security is travel time. A port is as safe as the nearest navy willing to
// defend it is close, plus whatever guards it keeps itself. Nothing here is
// set by hand: it moves with the planets, so security drifts over the year.
import { AU_KM } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import type { StarSystem } from '../astro/types';
import { DRIVE_SETTINGS, G } from '../flight/controls';
import { FACTIONS, FACTION_IDS, type FactionId, type Relations, relation } from './factions';
import { PORTS, PORT_IDS, type PortId } from './ports';
import { livingSol } from './system';

export type SecurityLevel = 'high' | 'medium' | 'low' | 'none';

/** Help within a day is high security; within a month, medium; anything slower, low. */
export const HIGH_DAYS = 1;
export const MEDIUM_DAYS = 30;
/** Local guards with at least this many ships hold a far port at medium security. */
export const GUARDS_HOLD = 3;
/** Navies answer a call at full drive. */
export const RESPONSE_DRIVE = DRIVE_SETTINGS[DRIVE_SETTINGS.length - 1];

/**
 * The flight time the planner chooses for a straight-line range, before it
 * solves the burns (navigation.ts, `attempt`). Every ship gets the same answer,
 * so a navy's response time is known without solving its course.
 */
export function flightSeconds(rangeKm: number, drive: number) {
  const limit = drive * G;
  const local = rangeKm < 1_000_000;
  const cruise = local ? 4 + 2 * (drive - 1) : 64 + 20 * (drive - 1);
  return Math.max(rangeKm / cruise + cruise / limit, 6 * Math.sqrt(rangeKm / limit), 600);
}

export interface Responder {
  faction: FactionId;
  force: string;
  from: PortId;
  days: number;
}

export interface PortSecurity {
  port: PortId;
  level: SecurityLevel;
  /** The navy that would come first, or null when none will come. */
  responder: Responder | null;
  /** Ships of local police, company security, escorts and pickets based at the port. */
  guards: number;
}

/** A government's main fleet: a navy force based at its home port. */
function homeNavies() {
  const navies: { faction: FactionId; force: string; base: PortId }[] = [];
  for (const id of FACTION_IDS) {
    const f = FACTIONS[id];
    const navy = f.home && f.forces.find((force) => force.role === 'navy' && force.base === f.home);
    if (navy) navies.push({ faction: id, force: navy.name, base: navy.base });
  }
  return navies;
}

/** Whether a navy would defend a port: lawful owner, and not a rival or enemy of the navy's government. */
export function defends(relations: Relations, navy: FactionId, port: PortId) {
  const owner = PORTS[port].owner;
  if (!owner || FACTIONS[owner].kind === 'outlaws') return false;
  const { stance } = relation(relations, navy, owner);
  return stance !== 'rival' && stance !== 'hostile';
}

export function guardsAt(port: PortId) {
  let ships = 0;
  for (const id of FACTION_IDS) {
    const f = FACTIONS[id];
    if (f.kind === 'outlaws') continue;
    for (const force of f.forces) {
      if (force.base !== port) continue;
      const picket = force.role === 'navy' && force.base !== f.home;
      if (picket || force.role === 'police' || force.role === 'security' || force.role === 'escort') ships += force.ships;
    }
  }
  return ships;
}

export function levelFor(days: number | null, guards: number): SecurityLevel {
  if (days === null) return 'none';
  if (days <= HIGH_DAYS) return 'high';
  if (days <= MEDIUM_DAYS) return 'medium';
  return guards >= GUARDS_HOLD ? 'medium' : 'low';
}

/** Port security at any moment. Keep one: it reuses its ephemeris between calls. */
export class SecurityMap {
  private readonly layout: SystemLayout;
  private readonly navies = homeNavies();

  constructor(system: StarSystem = livingSol) {
    this.layout = new SystemLayout(system);
  }

  private rangeKm(a: string, b: string) {
    const i = this.layout.indexOf(a) * 3;
    const j = this.layout.indexOf(b) * 3;
    const abs = this.layout.abs;
    return Math.hypot(abs[i] - abs[j], abs[i + 1] - abs[j + 1], abs[i + 2] - abs[j + 2]) * AU_KM;
  }

  at(jd: number, relations: Relations): PortSecurity[] {
    this.layout.updatePositions(jd);
    return PORT_IDS.map((port) => {
      let responder: Responder | null = null;
      for (const navy of this.navies) {
        if (!defends(relations, navy.faction, port)) continue;
        const days =
          navy.base === port
            ? 0
            : flightSeconds(this.rangeKm(PORTS[navy.base].bodyId, PORTS[port].bodyId), RESPONSE_DRIVE) / 86_400;
        if (!responder || days < responder.days) responder = { faction: navy.faction, force: navy.force, from: navy.base, days };
      }
      const guards = guardsAt(port);
      return { port, level: levelFor(responder?.days ?? null, guards), responder, guards };
    });
  }
}
