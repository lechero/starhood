// The threat board: every armed party that is no friend of the flagship, by
// how soon it could be upon her. A formation at anchor thirty AU away is on
// the board, and so is a raider an hour off. What tells them apart is the
// time each would need to reach her on its own drive, and the board is read
// from that. Raiders are the exception. They work the trade of one world and
// do not cross the system for a carrier, so away from that world they are a
// report from the force that watches it, and no clock runs on them. The
// rules and every figure here are Starhood's own.
import { AU_KM } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';

// Kilometres light covers in a second, and standard gravity in km/s².
const LIGHT_KM_S = 299_792.458;
const G_KM_S2 = 0.00980665;

export const threatLevels = ['watch', 'caution', 'warning', 'contact'] as const;
export type ThreatLevel = (typeof threatLevels)[number];
export const levelRank = (level: ThreatLevel) => threatLevels.indexOf(level);
// What the board says of itself. Nothing inside the caution line is a clear board.
export type Condition = 'clear' | Exclude<ThreatLevel, 'watch'>;
export const conditions: Record<Condition, { word: string; note: string; ink: string }> = {
  clear: { word: 'Clear', note: 'Nothing hostile can reach you inside four days', ink: '#7dffcf' },
  caution: { word: 'Caution', note: 'A hostile formation is inside four days of you', ink: '#ffd277' },
  warning: { word: 'Warning', note: 'A hostile formation is inside twelve hours of you', ink: '#ff9d6c' },
  contact: { word: 'Contact', note: 'Hostile ships are engaging', ink: '#ff6f61' },
};
export const levelInk: Record<ThreatLevel, string> = {
  watch: '#8fa5ba',
  caution: conditions.caution.ink,
  warning: conditions.warning.ink,
  contact: conditions.contact.ink,
};
// Seconds: a formation that could arrive sooner than this stands at this level.
export const reachLimits = { warning: 12 * 3600, caution: 4 * 86_400 };

export type ThreatForce = 'hostile' | 'pirate';
// One hull as the gatherer reports her, in km and km/s from the Sun.
export interface Sighted {
  id: string;
  name: string;
  // What a recogniser calls her: "Battleship", "Raider".
  kind: string;
  force: ThreatForce;
  // The formation she lies with.
  group: string;
  position: Vec3;
  velocity: Vec3;
  // What she weighs in a fight: 0 unarmed, 1 a gunboat, 5 a battleship.
  weight: number;
  // Sustained thrust in g. It sets how soon she could arrive.
  drive: number;
  // Ships under the one name. A pair of raiders flies as one contact.
  count?: number;
  doing: string;
  // In a fight with the flagship now.
  engaged?: boolean;
  // Hull left, in percent, where a live track gives it.
  hp?: number;
  // What holds her: a sensor by name, or nothing for a report by light.
  source?: string;
}
// What a formation is called, and where it lies.
export interface Formation {
  id: string;
  // A short tag for the board and the scope: J1, R2.
  tag: string;
  name: string;
  force: ThreatForce;
  // The world it lies at, by id and by name, when it lies at one.
  world?: string;
  where: string;
  // The flagship is not in the waters it works: what she has of it is a
  // report, and it is no danger to her where she lies.
  away?: boolean;
  // The local force that holds the picture of it: "Outrider · Orbital Guard".
  reportedBy?: string;
}

export interface Threat extends Sighted {
  // Her number on the board, under her formation's tag.
  track: string;
  range: number;
  // Degrees round the ecliptic from the flagship, and above it.
  bearing: number;
  elevation: number;
  // km/s the range is closing by. Negative opens it.
  closing: number;
  // Seconds her light takes to arrive: how old the picture is.
  lag: number;
  // Seconds she would need to reach the flagship at her best drive, turning
  // over half way. Infinite for a hull with no drive to speak of.
  reach: number;
  level: ThreatLevel;
}
export interface ThreatGroup extends Formation {
  members: Threat[];
  hulls: number;
  // The weights of its armed hulls, added up.
  strength: number;
  armed: number;
  // The nearest hull's figures, and the soonest any of them could arrive.
  range: number;
  bearing: number;
  closing: number;
  lag: number;
  reach: number;
  level: ThreatLevel;
  engaged: boolean;
}
export interface ThreatBoard {
  condition: Condition;
  groups: ThreatGroup[];
  // Every hull on the board, and how many of them carry guns.
  hulls: number;
  armed: number;
  // The formation that could arrive first. One known by report is not one.
  nearest?: ThreatGroup;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;

// Seconds to cross `km` from rest and stop there: half the way on the drive,
// turn over, half the way braking.
export const flipAndBurn = (km: number, g: number) => (g > 0 ? 2 * Math.sqrt(km / (g * G_KM_S2)) : Infinity);

export function levelOf(reach: number, armed: boolean, engaged = false): ThreatLevel {
  if (engaged) return 'contact';
  // An unarmed hull is watched, however close she lies.
  if (!armed) return 'watch';
  return reach < reachLimits.warning ? 'warning' : reach < reachLimits.caution ? 'caution' : 'watch';
}

// One hull against the flagship.
export function gauge(own: { position: Vec3; velocity: Vec3 }, hull: Sighted): Omit<Threat, 'track'> {
  const offset = sub(hull.position, own.position);
  const range = Math.hypot(...offset);
  const flat = Math.hypot(offset[0], offset[1]);
  const closing = range > 0 ? -dot(offset, sub(hull.velocity, own.velocity)) / range : 0;
  const reach = flipAndBurn(range, hull.drive);
  return {
    ...hull,
    range,
    bearing: wrap((Math.atan2(offset[1], offset[0]) * 180) / Math.PI),
    elevation: (Math.atan2(offset[2], flat) * 180) / Math.PI,
    closing,
    lag: range / LIGHT_KM_S,
    reach,
    level: levelOf(reach, hull.weight > 0, hull.engaged),
  };
}

// The whole board: each formation with its hulls, the worst first.
export function assess(
  own: { position: Vec3; velocity: Vec3 },
  formations: readonly Formation[],
  hulls: readonly Sighted[],
): ThreatBoard {
  const groups: ThreatGroup[] = [];
  for (const formation of formations) {
    const members = hulls
      .filter((hull) => hull.group === formation.id)
      .map((hull) => gauge(own, hull))
      // A formation known by report is watched, whatever its drive could do.
      .map((hull) => (formation.away && !hull.engaged ? { ...hull, level: 'watch' as const } : hull))
      // The heaviest first, and the nearer of two alike.
      .sort((a, b) => b.weight - a.weight || a.range - b.range)
      .map((hull, i): Threat => ({ ...hull, track: formation.tag + '-' + String(i + 1).padStart(2, '0') }));
    if (!members.length) continue;
    const nearest = members.reduce((a, b) => (b.range < a.range ? b : a));
    const armed = members.filter((hull) => hull.weight > 0);
    const count = (list: Threat[]) => list.reduce((n, hull) => n + (hull.count ?? 1), 0);
    groups.push({
      ...formation,
      members,
      hulls: count(members),
      armed: count(armed),
      strength: armed.reduce((n, hull) => n + hull.weight * (hull.count ?? 1), 0),
      range: nearest.range,
      bearing: nearest.bearing,
      closing: nearest.closing,
      lag: nearest.lag,
      reach: Math.min(...(armed.length ? armed : members).map((hull) => hull.reach)),
      level: members.reduce<ThreatLevel>(
        (worst, hull) => (levelRank(hull.level) > levelRank(worst) ? hull.level : worst),
        'watch',
      ),
      engaged: members.some((hull) => hull.engaged),
    });
  }
  // The worst first. Of two alike, the one that could come before the one that is only reported.
  groups.sort(
    (a, b) =>
      levelRank(b.level) - levelRank(a.level) ||
      Number(!!a.away) - Number(!!b.away) ||
      (a.away ? a.range - b.range : a.reach - b.reach || a.range - b.range),
  );
  const worst = groups[0]?.level ?? 'watch';
  return {
    condition: worst === 'watch' ? 'clear' : worst,
    groups,
    hulls: groups.reduce((n, group) => n + group.hulls, 0),
    armed: groups.reduce((n, group) => n + group.armed, 0),
    nearest: groups.find((group) => group.armed > 0 && !group.away),
  };
}

// ── How the board says its figures ──────────────────────────────────────
const whole = (n: number) => Math.round(n).toLocaleString('en-US');
// A range as a watch officer calls it: kilometres close in, then thousands
// of them, then AU.
export function rangeText(km: number) {
  if (km < 10_000) return whole(km) + ' km';
  if (km < 3_000_000) return whole(km / 1000) + 'k km';
  const au = km / AU_KM;
  return (au < 10 ? au.toFixed(2) : au.toFixed(1)) + ' AU';
}
export function spanText(seconds: number) {
  if (!Number.isFinite(seconds)) return '—';
  const s = Math.max(0, Math.round(seconds));
  if (s < 90) return s + ' s';
  if (s < 3600) return Math.round(s / 60) + ' min';
  if (s < 86_400) return Math.floor(s / 3600) + ' h ' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + ' m';
  return Math.floor(s / 86_400) + ' d ' + String(Math.floor((s % 86_400) / 3600)).padStart(2, '0') + ' h';
}
export function closingText(kmPerSecond: number) {
  const speed = Math.abs(kmPerSecond);
  if (speed < 0.005) return 'Steady';
  return (kmPerSecond > 0 ? 'Closing ' : 'Opening ') + (speed < 10 ? speed.toFixed(2) : speed.toFixed(1)) + ' km/s';
}
export const bearingText = (degrees: number) => String(Math.round(wrap(degrees)) % 360).padStart(3, '0') + '°';
// The world a formation lies at, as its place names it: "Carme Roost · Jupiter" lies at Jupiter.
export const worldOf = (group: Pick<Formation, 'where'>) => group.where.split(' · ').at(-1) ?? group.where;
const listed = (names: string[]) =>
  names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
// What the local forces have passed on, in a line: "Raiders reported at Jupiter and Saturn."
export function reportsLine(board: Pick<ThreatBoard, 'groups'>) {
  const worlds = [...new Set(board.groups.filter((group) => group.away).map(worldOf))];
  return worlds.length ? 'Raiders reported at ' + listed(worlds) + '.' : '';
}
// The one line a watch officer would say aloud.
export function callout(board: ThreatBoard) {
  if (!board.groups.length) return 'Threat board is clear. No hostile hull on the plot.';
  const told = reportsLine(board);
  const first = board.nearest ?? board.groups.find((group) => !group.away);
  if (!first) return 'Threat board is clear. ' + told;
  const where = first.name + ', ' + first.where;
  if (board.condition === 'contact') return 'Contact. ' + first.name + ' engaging at ' + rangeText(first.range) + '.';
  if (board.condition === 'clear')
    return (
      'Threat board is clear. Nearest is ' +
      where +
      ': ' +
      spanText(first.reach) +
      ' out at her best drive.' +
      (told && ' ' + told)
    );
  return conditions[board.condition].word + '. ' + where + ' could be on you in ' + spanText(first.reach) + '.';
}
