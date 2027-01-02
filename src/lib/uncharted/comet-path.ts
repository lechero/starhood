import { solveKepler } from '../astro/kepler';
import { comets, cometOf, type Comet, type CometId } from '../flight/comets';
import { longitude } from './legs';

// How a comet falls, and what it takes to stop one. Everything here is the real
// sum: how fast it goes at a distance from the Sun follows from its orbit, how
// fast a place in the belt goes from its own, and the difference of the two is
// what somebody has to push with. What they push with is the comet.

/** The pull of the Sun in AU times the square of km/s: a circle one AU out is gone round at 29.8. */
const SUN = 887.1;
/** How far out the comets are kept once they stand still: with Ceres. */
export const YARD_AU = 2.77;
/** A public telescope sees a comet from here on, and a listening post hears one: with one post, and with two in the same part of the sky. */
export const SEEN_AU = 5.5;
export const HEARD_AU = [12, 20] as const;
/** An old one comes round so often that nobody looks up before it is this close. */
const OLD_AU = 3.2;
const DEG = Math.PI / 180;

const anomaly = ({ body }: Comet, au: number) => {
  const { a, e } = body.orbit!;
  return Math.acos(Math.max(-1, Math.min(1, (1 - au / a) / e)));
};
/** Days between a distance from the Sun and the nearest place, either way. None for a comet that never comes as near, or never gets as far. */
export function daysFrom(comet: Comet, au: number) {
  const { a, e, n } = comet.body.orbit!;
  if (au <= comet.q) return 0;
  if (au >= a * (1 + e)) return 180 / n;
  const E = anomaly(comet, au);
  return (E - e * Math.sin(E)) / DEG / n;
}
/** How far from the Sun it is on a date, in AU. */
export function sunAu(comet: Comet, jd: number) {
  const { a, e, n, epochJd } = comet.body.orbit!;
  return a * (1 - e * Math.cos(solveKepler((jd - epochJd) * n * DEG, e)));
}
/** The day nearest to the Sun of the round it is on. */
export function nearestAt(comet: Comet, jd: number) {
  const round = 360 / comet.body.orbit!.n;
  return comet.nearest + Math.round((jd - comet.nearest) / round) * round;
}
/** From when until when everybody can see it, on the round of this date. The largest of them has been on the charts for years. */
export function shows(comet: Comet, jd: number): [from: number, until: number] {
  const at = nearestAt(comet, jd);
  const days = comet.q > SEEN_AU ? daysFrom(comet, 15) : daysFrom(comet, comet.fresh ? SEEN_AU : OLD_AU);
  return [at - days, at + days];
}
/** When posts in its part of the sky would hear it. */
export const heardAt = (comet: Comet, posts: number) => (comet.fresh && posts ? comet.nearest - daysFrom(comet, HEARD_AU[Math.min(posts, 2) - 1]) : Infinity);

// ── Stopping one ───────────────────────────────────────────────────────

/** What comes out of the back, in km/s: a kettle with a reactor under it, and a torch that runs on heavy ice. No such engine has been built. */
export const ENGINE_SPEED = { steam: 14, torch: 45 } as const;
export type EngineWay = keyof typeof ENGINE_SPEED;
export type RouteWay = 'straight' | 'sun';

const speedAt = (comet: Comet, au: number) => Math.sqrt(SUN * (2 / au - 1 / comet.body.orbit!.a));
/** Km/s to put it on a circle with the belt where it crosses that distance, or where it turns round if it never comes so near. */
function straight(comet: Comet) {
  const au = Math.max(YARD_AU, comet.q), v = speedAt(comet, au), { a, e } = comet.body.orbit!;
  const level = Math.sqrt(SUN * a * (1 - e * e)) / (au * v), c = Math.sqrt(SUN / au);
  const turn = Math.sqrt(Math.max(0, v * v + c * c - 2 * v * c * level * Math.cos(comet.tilt * DEG)));
  return turn + Math.abs(c - Math.sqrt(SUN / YARD_AU));
}
/** The same by way of the Sun: brake where it is fastest, so that it climbs no further than the belt, and turn it level up there where it is slow. */
function bySun(comet: Comet) {
  if (comet.q >= YARD_AU) return straight(comet);
  const a = (comet.q + YARD_AU) / 2;
  const brake = speedAt(comet, comet.q) - Math.sqrt(SUN * (2 / comet.q - 1 / a));
  const slow = Math.sqrt(SUN * (2 / YARD_AU - 1 / a)), c = Math.sqrt(SUN / YARD_AU);
  return brake + Math.sqrt(slow * slow + c * c - 2 * slow * c * Math.cos(comet.tilt * DEG));
}
export const stopSpeed = (comet: Comet, route: RouteWay) => (route === 'sun' ? bySun(comet) : straight(comet));
/** The part of a comet that goes out of the back to stop the rest of it. */
export const lostBy = (comet: Comet, route: RouteWay, engine: EngineWay) => 1 - Math.exp(-stopSpeed(comet, route) / ENGINE_SPEED[engine]);

/** Days a gang needs to set up its kettles before it can push. */
const SETTING = 30;
/** What it takes to let the belt turn until the place comes round, in days for a degree. */
const DRIFT = 1.6;
/** When it would stand still beside a place, for a gang that begins on a date. Nothing if it is too late for that way. */
export function stopsOn(comet: Comet, route: RouteWay, place: string, jd: number): { at: number; drift: number } | undefined {
  const ready = jd + SETTING, near = comet.nearest, au = Math.max(YARD_AU, comet.q), side = daysFrom(comet, au);
  let there: number, where: number;
  if (route === 'sun') {
    if (ready > near || comet.q >= YARD_AU) return;
    const climb = (365.25 * ((comet.q + YARD_AU) / 2) ** 1.5) / 2;
    there = near + climb;
    where = (longitude(comet.id, near) + 180) % 360;
  } else {
    there = ready <= near - side ? near - side : near + side;
    if (ready > there) return;
    where = longitude(comet.id, there);
  }
  const apart = Math.abs(((longitude(place, there) - where + 540) % 360) - 180), drift = Math.round(apart * DRIFT);
  return { at: there + drift, drift };
}
/** Whether it can be stopped at all: it has to be fresh, and to come down as far as the belt or nearly so. */
export const canStop = (comet: Comet | undefined) => !!comet?.fresh;
export const allComets: readonly Comet[] = comets;
export { cometOf, type Comet, type CometId };
