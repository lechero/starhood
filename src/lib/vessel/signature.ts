import type { Vec3 } from '../astro/kepler';
import {
  frigateMetres,
  LINK_RANGE,
  passiveRange,
  QUIET_RANGE,
  RADAR_HEARD,
  radarReach,
  silentRange,
} from '../flight/ranges';

// What a hull gives away in orbit: the heat of her drive and radiators, and
// the signals she sends. Every reach comes from the shared table in
// `flight/ranges.ts`, so a hull shows as far here as on the orbit chart.
// Battles have their own picture in `battle-tracks.ts`, at ranges a thousand
// times shorter.

// How a ship runs: silent, with her radiators shut and nothing sent; on the
// fleet link with her transponder up; or with a search radar sweeping. A
// radar finds a silent hull that heat and listening miss, and is heard from
// farther than anything else she sends.
export type Posture = 'silent' | 'link' | 'radar';
export const postures: readonly Posture[] = ['silent', 'link', 'radar'];
export const postureNames: Record<Posture, string> = { silent: 'Silent', link: 'Link', radar: 'Radar' };
export const postureNotes: Record<Posture, string> = {
  silent: 'Radiators shut, sends nothing',
  link: 'Fleet link and transponder',
  radar: 'Search radar sweeping',
};
// How one hull holds another. A radar fix is the firmest, a heat track the least.
export type Source = 'Radar' | 'Signals' | 'Heat';
export const sources: readonly Source[] = ['Radar', 'Signals', 'Heat'];
// A burn of the main drive: when it starts, in flight seconds, and how long it lasts.
export type Burn = { at: number; seconds: number };
// A hull as a sensor sees her. Positions are km from the centre of the host.
// `thrust` is what her main drive gives in g, for a hull that reports one.
export type Emitter = { id: string; at: Vec3; metres: number; heat: number; posture: Posture; thrust?: number };

// Seconds for the radiators to shed a burn's heat to 1/e, and the level
// below which a hull counts as cold again.
export const cooling = 900;
export const cold = 0.05;

// Drive and radiator heat, 0 cold to 1 with the drive lit. A burn is made
// when the clock moves past its start, as the order book has it.
export function heatAt(burns: Burn[], now: number) {
  let heat = 0;
  for (const burn of burns) {
    if (now <= burn.at) continue;
    const since = now - burn.at - burn.seconds;
    heat = Math.max(heat, since <= 0 ? 1 : Math.exp(-since / cooling));
  }
  return heat;
}
// Seconds until she is cold again. Zero when she is.
export function coolIn(burns: Burn[], now: number) {
  let wait = 0;
  for (const burn of burns)
    if (now > burn.at) wait = Math.max(wait, burn.at + burn.seconds - cooling * Math.log(cold) - now);
  return wait;
}
const lit = 0.999;
export const heatWord = (heat: number) => (heat >= lit ? 'Drive lit' : heat > cold ? 'Cooling' : 'Cold');

// Relative infrared power of the hull herself. She radiates with her area,
// and nine times as much while her radiators carry the heat of a burn.
const idle = 1;
const burned = 8;
const glow = (heat: number) => idle + burned * Math.max(0, heat);
export const emission = (metres: number, heat: number) => (metres / frigateMetres) ** 2 * glow(heat);
// km at which a passive sensor holds her. A lit drive is seen across the
// whole of a world's orbits. Once it is out her radiators fade to the reach
// of a ship under way, and only a cold hull can shut them and run silent. A
// hull so long that silence shows further than that hides nothing by it.
export function heatReach({ metres, heat, posture, thrust = 0 }: Omit<Emitter, 'id' | 'at'>) {
  const silent = silentRange(metres);
  const underWay = Math.max(QUIET_RANGE, silent);
  if (heat <= cold) return posture === 'silent' ? silent : underWay;
  const radiators = underWay * Math.sqrt(glow(heat));
  return heat < lit ? radiators : Math.max(radiators, passiveRange(thrust));
}
// km at which each posture can be heard.
export const signalReach: Record<Posture, number> = { silent: 0, link: LINK_RANGE, radar: RADAR_HEARD };

const minus = (a: Vec3, b: Vec3) => a.map((x, i) => x - b[i]) as Vec3;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const rangeOf = (a: Vec3, b: Vec3) => Math.hypot(...minus(a, b));

// Whether the world stands between two hulls: the line from one to the other
// passes inside `radius` km of its centre.
export function shadowed(a: Vec3, b: Vec3, radius: number) {
  const line = minus(b, a);
  const length = dot(line, line);
  if (!(length > 0)) return false;
  const along = Math.min(1, Math.max(0, -dot(a, line) / length));
  return Math.hypot(...a.map((x, i) => x + line[i] * along)) < radius;
}

// How an observer holds a contact, by the firmest source she has. Undefined
// when she does not: out of reach of all three, or behind the world.
export function holds(observer: Emitter, contact: Emitter, radius: number): Source | undefined {
  if (observer.id === contact.id || shadowed(observer.at, contact.at, radius)) return;
  const range = rangeOf(observer.at, contact.at);
  if (observer.posture === 'radar' && range <= radarReach(contact.metres)) return 'Radar';
  if (range <= signalReach[contact.posture]) return 'Signals';
  if (range <= heatReach(contact)) return 'Heat';
}

// The best track a group of observers has on one contact: the firmest
// source, and of those the nearest ship.
export function track(observers: Emitter[], contact: Emitter, radius: number) {
  let best: { source: Source; by: string; range: number } | undefined;
  for (const observer of observers) {
    const source = holds(observer, contact, radius);
    if (!source) continue;
    const range = rangeOf(observer.at, contact.at);
    const firmer = best && sources.indexOf(source) - sources.indexOf(best.source);
    if (!best || firmer! < 0 || (firmer === 0 && range < best.range)) best = { source, by: observer.id, range };
  }
  return best;
}

// A hull along her track: where she is at a flight time, in km from the
// centre of the world.
export type Mover = Omit<Emitter, 'at' | 'heat'> & { at: (time: number) => Vec3 };
// What a burn gives away, `after` seconds from its start. `seen`: the burn or
// the heat it leaves is what finds her. `held`: a watcher has her by then
// whatever she does, cold as she would be, so the burn changes nothing.
export type Exposure =
  | { state: 'unseen' }
  | { state: 'held'; by: string; source: Source; range: number; after: number }
  | { state: 'seen'; by: string; source: Source; range: number; after: number };

// Follow one burn until she is cold again, with every hull where her track
// will have her by then. The watchers are taken as cold: only what they send
// and where they are decides what they hold.
export function exposure(burn: Burn, hull: Mover, watchers: Mover[], radius: number, step = 60): Exposure {
  const look = (time: number, heat: number) =>
    track(
      watchers.map((watcher) => ({ ...watcher, heat: 0, at: watcher.at(time) })),
      { ...hull, heat, at: hull.at(time) },
      radius,
    );
  const end = burn.at + burn.seconds;
  const until = end - cooling * Math.log(cold);
  for (let time = burn.at; time <= until; time += step) {
    const after = time - burn.at;
    // A watcher that has her cold has her without the burn.
    const anyway = look(time, 0);
    if (anyway) return { state: 'held', ...anyway, after };
    const found = look(time, time <= end ? 1 : heatAt([burn], time));
    if (found) return { state: 'seen', ...found, after };
  }
  return { state: 'unseen' };
}
