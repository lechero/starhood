// Looking from one place on the Admiral's charts towards another: from the Moon
// to Earth, or from Earth to the Sun. A flat chart cannot show the Sun beside
// the Moon at any useful range. So while a look is on, the same chart is drawn
// in perspective about the place it looks from, and all that lies far away
// comes to rest on the horizon, in front of the stars that are really there.
import { voyageSol } from '../lib/flight/lagrange';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { fleetKey, orbitalFleet, shipOf } from './capitals';
import { facilitiesFor, facilityKey, facilityPositions, stationOf } from './facilities';
import { fleetObserver } from './fleet-observer';
import type { DeckStatus } from './ship-ports';
import { authorityFor } from './vessel-roster';

type Point = { x: number; y: number };
type Projection = (v: Vec3) => Point;

/** Two chart keys: `aurora` for her own ship, `sun`, a world or a moon by its id, `station/…` or `fleet/…`. */
export type Look = {
  /** The place in the middle of the view. Turning and zooming go about it. */
  from: string;
  /** What the view is turned towards. Left out, it is turned by hand alone. */
  to?: string;
};
export const OWN_SHIP = 'aurora';
export const SUN = 'sun';
export const SUN_RADIUS_KM = 695_700;

/** How much larger than on the flat chart a point is drawn, `depth` pixels
 * beyond the place looked from. Far away this is the plain perspective of a
 * lens of that focal length, so the horizon is where the sky has it. Nearer
 * than the place itself it never doubles, and nothing turns inside out as it
 * passes the eye. */
export const lookScale = (depth: number, focal: number) => (2 * focal) / (focal + depth + Math.hypot(depth, focal));

/** A lens over a flat chart. The chart's own code keeps its origin at the world
 * it is about, so that world stays at zero wherever the look is from. `mix`
 * eases the lens in over the flat projection it takes the place of. */
export function lookLens(
  { plane, depth, focal, pivot, flat = plane, mix = 1 }: {
    /** The flat chart in pixels, and how far a point lies beyond its plane. */
    plane: Projection;
    depth: (v: Vec3) => number;
    focal: number;
    pivot: Vec3;
    flat?: Projection;
    mix?: number;
  },
) {
  const raw: Projection = (v) => {
    const from = subtract(v, pivot);
    const p = plane(from);
    const scale = lookScale(depth(from), focal);
    return { x: p.x * scale, y: p.y * scale };
  };
  const zero = raw([0, 0, 0]);
  return {
    project(v: Vec3): Point {
      const p = raw(v);
      const at = { x: p.x - zero.x, y: p.y - zero.y };
      if (mix === 1) return at;
      const q = flat(v);
      return { x: q.x + (at.x - q.x) * mix, y: q.y + (at.y - q.y) * mix };
    },
    /** How much of its size on the flat chart a thing keeps there. */
    scale: (v: Vec3) => 1 + (lookScale(depth(subtract(v, pivot)), focal) - 1) * mix,
    /** How far beyond the place looked from it is, in pixels. */
    depth: (v: Vec3) => depth(subtract(v, pivot)),
    /** At our backs, where a drawing of it would only mislead. */
    behind: (v: Vec3) => mix > 0.5 && depth(subtract(v, pivot)) < -focal,
  };
}
export type LookLens = ReturnType<typeof lookLens>;

// The lowest and the highest eye a look takes up by itself. A drag goes past both.
const LOW = 1.5;
const HIGH = 0.35;

/** The bearing that puts a place straight ahead, `lift` pixels above the middle
 * of the view. `pixels` is how far off it lies at the scale of the chart. */
export function lookBearing(way: Vec3, pixels: number, focal: number, lift: number) {
  const [x, y, z] = way;
  const flat = Math.hypot(x, y);
  // Turning the eye down to the horizon only ever lowers the place on the view.
  let low = HIGH,
    high = LOW;
  for (let i = 0; i < 24; i++) {
    const a = (low + high) / 2;
    if (pixels * Math.cos(a) * lookScale(pixels * Math.sin(a), focal) > lift) low = a;
    else high = a;
  }
  const polar = Math.atan2(z, flat) + (low + high) / 2;
  return {
    // Right overhead there is no bearing to turn to.
    azimuth: flat > 1e-9 * Math.abs(z) && flat > 0 ? Math.atan2(-x, y) : undefined,
    polar: Math.max(0, Math.min(Math.PI - 0.04, polar)),
  };
}

const moonHosts = new Map<string, string>();
/** The world a chart is drawn about to have this place on it. None for her own ship and for the Sun. */
export function lookHost(s: DeckStatus, key: string) {
  if (key === OWN_SHIP || key === SUN) return;
  if (key.startsWith('station/')) return key.split('/')[1];
  if (key.startsWith('fleet/')) {
    const ship = shipOf(key);
    // A patrol, or a ship on a run of her own, can be at another world than her post.
    return ship && fleetObserver(s, ship)?.ship.id;
  }
  if (s.bodies.some((p) => p.body.id === key)) return key;
  if (!moonHosts.size)
    for (const { id, parentId } of voyageSol.bodies) if (parentId && parentId !== SUN) moonHosts.set(id, parentId);
  return moonHosts.get(key);
}

/** Where a place is now, in km from the Sun, and the radius of its globe if it is one. */
export function lookPlace(s: DeckStatus, key: string): { position: Vec3; radius: number } | undefined {
  if (key === OWN_SHIP) return { position: s.state.position, radius: 0 };
  if (key === SUN) return { position: [0, 0, 0], radius: SUN_RADIUS_KM };
  const site = s.bodies.find((p) => p.body.id === key);
  if (site) return { position: site.position, radius: site.body.radiusKm };
  if (key.startsWith('fleet/')) {
    const ship = shipOf(key);
    const seen = ship && fleetObserver(s, ship);
    return seen && { position: seen.status.state.position, radius: 0 };
  }
  const host = lookHost(s, key);
  if (!host || !s.bodies.some((p) => p.body.id === host)) return;
  const ring = s.orbitFor(host);
  const at = (offset?: Vec3, radius = 0) =>
    offset && { position: offset.map((v, i) => v + ring.position[i]) as Vec3, radius };
  if (key.startsWith('station/')) return at(facilityPositions(s, ring).find(({ port }) => facilityKey(port) === key)?.offset);
  const moon = ring.moons.find((m) => m.body.id === key);
  return at(moon?.relative, moon?.body.radiusKm);
}

/** The range a look opens at: the one that suits the place it is from, but
 * never so wide that what it looks at is no longer well beyond. `clearKm` is
 * where the globe looked from stays below what is looked at, which can be a
 * ship on a low orbit about it. */
export const lookRange = (aboutKm: number, farKm: number, clearKm = 0) =>
  farKm ? Math.min(aboutKm, Math.max(0.3 * farKm, clearKm)) : aboutKm;

/** The range that has both ends of a look on the view from above. */
export const lookSpan = (farKm: number) => 1.4 * farKm;

export type LookPlace = { key: string; name: string };
export type LookGroup = { name: string; places: LookPlace[] };

/** What a place is called. Her own ship goes by the name the deck has for it. */
export function lookName(key: string, ship: string) {
  if (key === OWN_SHIP) return ship;
  if (key === SUN) return 'Sun';
  if (key.startsWith('station/')) return stationOf(key)?.name;
  if (key.startsWith('fleet/')) return shipOf(key)?.name;
  return voyageSol.bodies.find((body) => body.id === key)?.name;
}

/** The places a look can be from or towards: her ship, the Sun, every world and
 * moon, and the stations and known ships about one world. What is already
 * chosen stays on the list, wherever it is. */
export function lookPlaces(s: DeckStatus, world: string, ship: string, chosen: (string | undefined)[] = []): LookGroup[] {
  const charted = new Set(s.bodies.map((p) => p.body.id));
  const worlds: LookPlace[] = [{ key: SUN, name: 'Sun' }];
  const moons: LookPlace[] = [];
  for (const { id: key, name, parentId, kind } of voyageSol.bodies) {
    // Only one game has the balance points in its sky.
    if (kind === 'lagrange' && !charted.has(key)) continue;
    const moon = !!parentId && parentId !== SUN;
    if (charted.has(key) || (moon && charted.has(parentId))) (moon ? moons : worlds).push({ key, name });
  }
  const groups = [
    { name: 'Ship', places: [{ key: OWN_SHIP, name: ship }] },
    { name: 'Sun and worlds', places: worlds },
    { name: 'Moons', places: moons },
    { name: 'Stations · ' + lookName(world, ship), places: facilitiesFor(world).map((port) => ({ key: facilityKey(port), name: port.name })) },
    {
      name: 'Ships · ' + lookName(world, ship),
      places: orbitalFleet(world, s)
        // A list of ships is no way to find one that has not been seen.
        .filter((other) => (s.watch ? s.watch.tracks.has(fleetKey(other)) : authorityFor(other) !== 'hostile'))
        .map((other) => ({ key: fleetKey(other), name: other.name })),
    },
  ];
  const listed = new Set(groups.flatMap(({ places }) => places.map(({ key }) => key)));
  const others = [...new Set(chosen)].flatMap((key) => {
    const name = key && !listed.has(key) && lookName(key, ship);
    return key && name ? [{ key, name }] : [];
  });
  return [...groups, { name: 'In view', places: others }].filter(({ places }) => places.length);
}

/** What to look towards when only the place looked from is chosen: where she is
 * bound, or else the Sun. From the Sun itself it is her ship. */
export const lookAhead = (from: string, bound?: string) => (bound && bound !== from ? bound : from === SUN ? OWN_SHIP : SUN);
