import { Quaternion, Vector3 } from 'three';
import { J2000, SECONDS_PER_DAY, TAU } from '../lib/astro/constants';
import { spinAxis } from '../lib/astro/frames';
import type { Vec3 } from '../lib/astro/kepler';
import type { Body } from '../lib/astro/types';
import { GROUND_ELEVATION, GROUND_RADAR } from '../lib/flight/ranges';
import { elevation, windows, type Window } from '../lib/flight/sight';

// Radars and batteries on the ground. A world carries them round as it
// turns, so each helps for as long as a contact stands above its horizon and
// then sets. The places are real. That they hold a radar is Starhood's own.
export interface GroundSite {
  id: string;
  name: string;
  world: string;
  /** Degrees north and east. */
  at: [number, number];
  /** Missiles it can send up, if it has a battery. */
  battery?: number;
}
const site = (world: string, name: string, lat: number, lon: number, battery?: number): GroundSite => ({
  id: world + '/' + name.toLowerCase(),
  name,
  world,
  at: [lat, lon],
  battery,
});
export const groundSites: readonly GroundSite[] = [
  site('earth', 'Kourou', 5.2, -52.8, 6),
  site('earth', 'Malindi', -3, 40.2),
  site('earth', 'Kwajalein', 8.7, 167.7, 6),
  site('moon', 'Tranquillity', 0.7, 23.5),
  site('mars', 'Syrtis', 8.4, 69.5, 4),
  site('mars', 'Tharsis', -2, -112),
];
export const sitesOn = (world: string | undefined) => groundSites.filter((s) => s.world === world);

const up = new Vector3(0, 1, 0);
const v = new Vector3();
const pole = new Quaternion();
const turn = new Quaternion();

/** Radians the globe has turned at a date, as `ship-worlds.ts` draws it. */
export const spinAngle = (body: Pick<Body, 'rotationHours'>, jd: number) =>
  TAU * ((((jd - J2000) * 24) / Math.abs(body.rotationHours ?? 24)) % 1);

type Turning = Pick<Body, 'id' | 'radiusKm' | 'rotationHours' | 'poleRaDec'>;
/** Where a site stands about the centre of its world, in km on the chart's
 * axes, and how fast the ground carries it. The Moon keeps one face to
 * Earth, so it needs to know where Earth is. */
export function siteFix(site: GroundSite, body: Turning, jd: number, earth?: Vec3): { at: Vec3; velocity: Vec3 } {
  const axis = new Vector3(...spinAxis(body.poleRaDec, body.rotationHours));
  pole.setFromUnitVectors(up, axis);
  const [lat, lon] = site.at.map((d) => (d * Math.PI) / 180);
  let angle = spinAngle(body, jd);
  if (body.id === 'moon' && earth) {
    v.fromArray(earth).normalize().applyQuaternion(turn.copy(pole).invert());
    angle = Math.atan2(-v.z, v.x);
  }
  v.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
  v.applyQuaternion(turn.setFromAxisAngle(up, angle)).applyQuaternion(pole).multiplyScalar(body.radiusKm);
  const rate = TAU / (3600 * Math.abs(body.rotationHours ?? 24));
  const velocity = new Vector3().crossVectors(axis, v).multiplyScalar(rate);
  return { at: v.toArray(), velocity: velocity.toArray() };
}

/** Whether a site's radar sees a point about its world, in km. */
export function covers(at: Vec3, point: Vec3) {
  return (
    Math.hypot(point[0] - at[0], point[1] - at[1], point[2] - at[2]) <= GROUND_RADAR &&
    elevation(at, point) >= GROUND_ELEVATION
  );
}

/** Seconds a site is above the ground's air and out of its battery's reach. */
export const climb = { seconds: 45, altitude: 110, speed: 2, cost: 9 };

/** The passes of a contact over a site, from where it will be about the world. */
export function passes(
  site: GroundSite,
  body: Turning,
  jdAt: (time: number) => number,
  where: (time: number) => Vec3,
  from: number,
  to: number,
  step = 60,
  earthAt?: (time: number) => Vec3,
): Window[] {
  const seen = (time: number) => covers(siteFix(site, body, jdAt(time), earthAt?.(time)).at, where(time));
  return windows(seen, from, to, step);
}
export const dayOf = (epoch: number, elapsed: number) => epoch + elapsed / SECONDS_PER_DAY;
