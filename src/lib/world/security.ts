// Security is travel time. A port is as safe as the nearest navy task group
// willing to defend it is close, plus whatever guards are there. Nothing here
// is set by hand: it moves with the planets and with the ships themselves, so
// a port is safer while a task group calls and thinner while its picket is
// relieved.
import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import type { StarSystem } from '../astro/types';
import { DRIVE_SETTINGS } from '../flight/controls';
import { FACTIONS, type FactionId, type Relations, relation } from './factions';
import { ForceSchedule, SQUADRONS, type Squadron, flightSeconds } from './forces';
import { PORTS, PORT_IDS, type PortId } from './ports';
import { livingSol } from './system';

export { flightSeconds } from './forces';

export type SecurityLevel = 'high' | 'medium' | 'low' | 'none';

/** Help within a day is high security; within a month, medium; anything slower, low. */
export const HIGH_DAYS = 1;
export const MEDIUM_DAYS = 30;
/** Local guards with at least this many ships hold a far port at medium security. */
export const GUARDS_HOLD = 3;
/** Navies answer a call at full drive. */
export const RESPONSE_DRIVE = DRIVE_SETTINGS[DRIVE_SETTINGS.length - 1];

export interface Responder {
  faction: FactionId;
  /** The force it belongs to, and the task group itself. */
  force: string;
  squadron: string;
  from: PortId;
  days: number;
}

export interface PortSecurity {
  port: PortId;
  level: SecurityLevel;
  /** The navy task group that would come first, or null when none will come. */
  responder: Responder | null;
  /** Ships of police, company security, escorts and navies away from home that are at the port now. */
  guards: number;
  /** Lawful squadrons in port now. Raiders never show here: they run dark. */
  present: Squadron[];
}

/** Whether a navy would defend a port: lawful owner, and not a rival or enemy of the navy's government. */
export function defends(relations: Relations, navy: FactionId, port: PortId) {
  const owner = PORTS[port].owner;
  if (!owner || FACTIONS[owner].kind === 'outlaws') return false;
  const { stance } = relation(relations, navy, owner);
  return stance !== 'rival' && stance !== 'hostile';
}

/**
 * The ships at a port that guard it. A navy at its own government's home port
 * is that port's responder, not a guard; anywhere else it guards.
 */
export function guardsAt(port: PortId, present: readonly Squadron[]) {
  let ships = 0;
  for (const s of present) {
    if (FACTIONS[s.faction].kind === 'outlaws') continue;
    const away = s.role === 'navy' && FACTIONS[s.faction].home !== port;
    if (away || s.role === 'police' || s.role === 'security' || s.role === 'escort') ships += s.ships.length;
  }
  return ships;
}

export function levelFor(days: number | null, guards: number): SecurityLevel {
  if (days === null) return 'none';
  if (days <= HIGH_DAYS) return 'high';
  if (days <= MEDIUM_DAYS) return 'medium';
  return guards >= GUARDS_HOLD ? 'medium' : 'low';
}

const TASK_GROUPS = SQUADRONS.filter((s) => s.taskGroup && FACTIONS[s.faction].kind === 'government');

/** Port security at any moment. Keep one: it reuses its ephemeris and timetable between calls. */
export class SecurityMap {
  private readonly layout: SystemLayout;

  constructor(
    system: StarSystem = livingSol,
    readonly schedule = new ForceSchedule(system),
  ) {
    this.layout = new SystemLayout(system);
  }

  private rangeKm(a: string, b: string) {
    const i = this.layout.indexOf(a) * 3;
    const j = this.layout.indexOf(b) * 3;
    const abs = this.layout.abs;
    return Math.hypot(abs[i] - abs[j], abs[i + 1] - abs[j + 1], abs[i + 2] - abs[j + 2]) * AU_KM;
  }

  at(jd: number, relations: Relations): PortSecurity[] {
    const presence = this.schedule.presence(jd);
    this.layout.updatePositions(jd);
    // Task groups under way are committed; only those in port can answer.
    const groups = TASK_GROUPS.flatMap((s) => {
      const status = this.schedule.status(s, jd);
      return status.kind === 'port' ? [{ squadron: s, at: status.port }] : [];
    });
    return PORT_IDS.map((port) => {
      let responder: Responder | null = null;
      for (const { squadron, at } of groups) {
        if (!defends(relations, squadron.faction, port)) continue;
        const days =
          at === port ? 0 : flightSeconds(this.rangeKm(PORTS[at].bodyId, PORTS[port].bodyId), RESPONSE_DRIVE) / DAY;
        if (!responder || days < responder.days)
          responder = { faction: squadron.faction, force: squadron.force, squadron: squadron.name, from: at, days };
      }
      const here = presence.get(port)!;
      const guards = guardsAt(port, here);
      return {
        port,
        level: levelFor(responder?.days ?? null, guards),
        responder,
        guards,
        present: here.filter((s) => !s.dark),
      };
    });
  }
}
