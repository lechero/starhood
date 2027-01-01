import type { Body, Orbit, StarSystem } from '../astro/types';
import { livingSol } from '../world/system';
import { beltReach, beltReaches, type BeltReach } from './belt-reaches';

// The places where a world's pull and its primary's balance, so that what is
// left there keeps its place beside them. Nothing is there but what people
// built: yards, tank farms and mooring fields, in a ring round an empty point.
//
// The geometry is exact, and it costs no new ephemeris. In the elliptic
// three-body problem every balance point runs its own Kepler ellipse round the
// primary, with the eccentricity, the plane and the clock of the world it goes
// with. L4 and L5 are that world's ellipse turned 60 degrees forwards and back.
// L1 and L2 are the same ellipse, a little smaller or larger.

export type PointNumber = 1 | 2 | 4 | 5;

interface Site {
  id: string;
  name: string;
  /** What its numbered stations are called. */
  family: string;
  /** The world it keeps its place beside. */
  world: string;
  point: PointNumber;
  /** How a pilot writes it down. */
  designation: string;
  color: string;
  note: string;
}

const sites: Site[] = [
  {
    id: 'earth-moon-l1',
    name: 'Halfway',
    family: 'Halfway',
    world: 'moon',
    point: 1,
    designation: 'Earth–Moon L1',
    color: '#62d6ff',
    note: 'The filling station on the line from Earth to the Moon, at the point that keeps its place between them.',
  },
  {
    id: 'earth-moon-l2',
    name: 'Magpie Bridge',
    family: 'Bridge',
    world: 'moon',
    point: 2,
    designation: 'Earth–Moon L2',
    color: '#b9a4ff',
    note: 'A relay behind the Moon, named after the first one there: Queqiao, the bridge of magpies.',
  },
  {
    id: 'earth-moon-l4',
    name: 'Dust Roads',
    family: 'Roads',
    world: 'moon',
    point: 4,
    designation: 'Earth–Moon L4',
    color: '#ffd27a',
    note: 'A mooring field among the Kordylewski dust clouds, 60 degrees ahead of the Moon.',
  },
  {
    id: 'earth-moon-l5',
    name: 'O’Neill Yards',
    family: 'O’Neill',
    world: 'moon',
    point: 5,
    designation: 'Earth–Moon L5',
    color: '#ff9f5c',
    note: 'The big free-space yards, 60 degrees behind the Moon, where hulls are built that could never land.',
  },
  {
    id: 'sun-earth-l2',
    name: 'Cold Harbour',
    family: 'Cold Harbour',
    world: 'earth',
    point: 2,
    designation: 'Sun–Earth L2',
    color: '#8fe6ff',
    note: 'A tank farm in the cold behind Earth, 1.5 million km out, where hydrogen keeps by itself.',
  },
  {
    id: 'sun-mars-l5',
    name: 'Eureka',
    family: 'Eureka',
    world: 'mars',
    point: 5,
    designation: 'Sun–Mars L5',
    color: '#ff8a66',
    note: 'A yard and a tank farm beside the Mars Trojan of that name, 60 degrees behind Mars.',
  },
  {
    id: 'sun-jupiter-l4',
    name: 'Greek Camp',
    family: 'Hektor',
    world: 'jupiter',
    point: 4,
    designation: 'Sun–Jupiter L4',
    color: '#7ff0c0',
    note: 'Old hulls lashed together among the Trojan asteroids that run ahead of Jupiter.',
  },
  {
    id: 'sun-jupiter-l5',
    name: 'Trojan Camp',
    family: 'Patroclus',
    world: 'jupiter',
    point: 5,
    designation: 'Sun–Jupiter L5',
    color: '#f2c46b',
    note: 'The camp behind Jupiter. It and the Greek Camp have not been on speaking terms for years.',
  },
];

/** How far from the primary a collinear point lies, in distances of the world
 * it goes with. `share` is that world's part of the mass of both. The pull of
 * the two bodies and the swing round their common centre cancel out there. */
export function collinear(point: 1 | 2, share: number) {
  const side = point === 1 ? -1 : 1;
  const net = (d: number) => (1 - share) / d ** 2 + (side * share) / (d - 1) ** 2 - (d - share);
  // The pull inwards wins next to the world from outside, and loses to it from inside.
  let [low, high] = point === 1 ? [0.1, 1 - 1e-9] : [1 + 1e-9, 2];
  for (let i = 0; i < 80; i++) {
    const middle = (low + high) / 2;
    if (net(middle) > 0) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** The path of a balance point round the primary, from the path of its world. */
export function balanceOrbit(orbit: Orbit, point: PointNumber, share: number): Orbit {
  if (point === 4 || point === 5)
    return { ...orbit, peri: orbit.peri + (point === 4 ? 60 : -60), quality: 'estimated' };
  const k = collinear(point, share);
  const { rates } = orbit;
  return {
    ...orbit,
    a: orbit.a * k,
    ...(rates && { rates: { ...rates, ...(rates.a !== undefined && { a: rates.a * k }) } }),
    quality: 'estimated',
  };
}

/** Stations circle the point this far out. Real halo orbits are wider and
 * take a week or two. Here the yards lie in sight of one another. */
const HALO_KM = 24;
/** Nothing heavy is there. What holds the ring is station-keeping, which the
 * flight code knows nothing about, so the point pulls like a rock of 25 km
 * across: enough to circle it, and for a ship that casts off to stay near.
 * It is felt for a few hundred km, and no transfer notices it. */
const HOLDING_KG = 2.4e16;

function pointBody(site: Site): Body {
  const world = livingSol.bodies.find((b) => b.id === site.world)!;
  const primary = livingSol.bodies.find((b) => b.id === world.parentId)!;
  return {
    id: site.id,
    name: site.name,
    kind: 'lagrange',
    parentId: primary.id,
    // The marker buoy in the middle, and room to keep off it.
    radiusKm: 0.2,
    massKg: HOLDING_KG,
    haloKm: HALO_KM,
    orbit: balanceOrbit(world.orbit!, site.point, world.massKg! / (world.massKg! + primary.massKg!)),
    look: 'rocky',
    color: site.color,
    note: site.note,
  };
}

/** Every balance point people have built at. */
export const lagrangePoints = sites.map((site) => ({ ...site, body: pointBody(site) }));
export type LagrangePoint = (typeof lagrangePoints)[number];
const byId = new Map(lagrangePoints.map((p) => [p.id, p]));
/** A buoyed place with no world in it: a balance point, or a reach of the belt (`belt-reaches.ts`). */
export type BuoyedPoint = LagrangePoint | BeltReach;
export const lagrangePoint = (id: string | undefined): BuoyedPoint | undefined =>
  id === undefined ? undefined : (byId.get(id) ?? beltReach(id));
export const isLagrange = (body: Pick<Body, 'kind'>) => body.kind === 'lagrange';

/** The living Sol with the balance points and the reaches of the belt in it. Only Uncharted flies here:
 * every other page keeps the system it has. */
export const voyageSol: StarSystem = {
  ...livingSol,
  bodies: [...livingSol.bodies, ...lagrangePoints.map((p) => p.body), ...beltReaches.map((r) => r.body)],
};

/** The worlds a balance point belongs to: the one it keeps its place beside, and what both circle. */
export const pointWorlds = (point: LagrangePoint) => [point.world, point.body.parentId!];
/** Everything that is charted with a world or a point: a point's two worlds
 * and its sisters there, and the points that belong to a world. */
export function balanced(id: string): string[] {
  const here = byId.get(id);
  const near = lagrangePoints.filter(
    (p) =>
      p.id !== id &&
      (here
        ? p.body.parentId === here.body.parentId && p.world === here.world
        : pointWorlds(p).includes(id) && id !== 'sun'),
  );
  return [...(here ? pointWorlds(here).filter((w) => w !== 'sun') : []), ...near.map((p) => p.id)];
}
/** L1 and L2, which lie beside their world and on the line through it. */
const beside = (p: BuoyedPoint) => p.point === 1 || p.point === 2;
/** On a chart of the whole system a point by a world is part of its dot. Only the
 * ones that share an orbit round the Sun stand alone. */
export const solarHome = (id: string) => {
  const point = byId.get(id);
  return point && (point.body.parentId !== 'sun' || beside(point))
    ? point.body.parentId === 'sun'
      ? point.world
      : point.body.parentId!
    : id;
};
/** Why no straight course joins two points: L1 and L2 have their world between them. */
export function worldBetween(from: string, to: string) {
  const [a, b] = [byId.get(from), byId.get(to)];
  return a && b && a.world === b.world && beside(a) && beside(b) && a.point !== b.point ? a.world : undefined;
}
