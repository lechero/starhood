import type { Vec3 } from '../astro/kepler';

// What a hull gives away in orbit: the heat of her drive and radiators, and
// the signals she sends. These are Starhood's own figures, sized for the
// tens of thousands of km between hulls around one world. Battles have
// their own picture in `battle-tracks.ts`, at ranges a thousand times shorter.

// How much a ship sends: nothing, the fleet link and her transponder, or a
// search radar. A radar finds what heat and listening cannot, and is heard
// from farther than anything else she does.
export type Posture = 'silent' | 'link' | 'radar';
export const postures: readonly Posture[] = ['silent', 'link', 'radar'];
export const postureNames: Record<Posture, string> = { silent: 'Silent', link: 'Link', radar: 'Radar' };
export const postureNotes: Record<Posture, string> = {
  silent: 'Sends nothing and listens',
  link: 'Fleet link and transponder',
  radar: 'Search radar sweeping',
};
// How one hull holds another. A radar fix is the firmest, a heat track the least.
export type Source = 'Radar' | 'Signals' | 'Heat';
export const sources: readonly Source[] = ['Radar', 'Signals', 'Heat'];
// A burn of the main drive: when it starts, in flight seconds, and how long it lasts.
export type Burn = { at: number; seconds: number };
// A hull as a sensor sees her. Positions are km from the centre of the host.
export type Emitter = { id: string; at: Vec3; metres: number; heat: number; posture: Posture };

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
export const heatWord = (heat: number) => (heat >= 0.999 ? 'Drive lit' : heat > cold ? 'Cooling' : 'Cold');

// Relative infrared power. A hull radiates with her area, a plume with her
// thrust: the figures match a capital ship's in the battle picture.
const idle = 1;
const plume = 8;
// The length the figures below are given for: a frigate.
const frigate = 700;
export const emission = (metres: number, heat: number) => (metres / frigate) ** 2 * (idle + plume * Math.max(0, heat));
// km at which a passive sensor still holds an idle frigate.
const infrared = 6000;
export const heatReach = (metres: number, heat: number) => infrared * Math.sqrt(emission(metres, heat));
// km at which each posture can be heard.
export const signalReach: Record<Posture, number> = { silent: 0, link: 9000, radar: 90_000 };
// km at which a search radar holds a hull. The return falls with the fourth
// power of range, so a hull four times the length is seen twice as far.
const sweep = 30_000;
export const radarReach = (metres: number) => sweep * Math.sqrt(metres / frigate);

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
  if (range <= heatReach(contact.metres, contact.heat)) return 'Heat';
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
