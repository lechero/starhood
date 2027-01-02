import type { Body } from '../astro/types';

// The five worlds past the belt that have a port: four moons and Pluto. Only
// Uncharted flies there. Every other page keeps the list of worlds it has, so
// they are not among `launchable` and stand in a list of their own, as the
// balance points do.

interface Row {
  id: string;
  /** What its numbered stations are called. */
  family: string;
  /** The planet whose moon it is. Pluto is its own. */
  planet: string;
  color: number;
  /** What the system of every other page leaves out: her mass, where nothing orbits her there, and how she spins. */
  body: Partial<Pick<Body, 'massKg' | 'poleRaDec' | 'rotationHours'>>;
}

// Poles and days from the IAU report on rotational elements. A moon that keeps
// one face to its planet turns once an orbit. Titania and Triton go round the
// other way, and `spinAxis` turns their poles over for the minus. The mass of
// Titania is GM / G, with GM = 226.9 km³/s² (Jacobson 2014).
const rows: Row[] = [
  { id: 'callisto', family: 'Valhalla', planet: 'jupiter', color: 0xf0b070, body: { poleRaDec: [268.72, 64.83], rotationHours: 400.54 } },
  { id: 'titan', family: 'Kraken', planet: 'saturn', color: 0xffb84d, body: { poleRaDec: [39.4827, 83.4279], rotationHours: 382.69 } },
  { id: 'titania', family: 'Messina', planet: 'uranus', color: 0x6fe3dc, body: { massKg: 3.4e21, poleRaDec: [257.43, -15.1], rotationHours: -208.94 } },
  { id: 'triton', family: 'Cipango', planet: 'neptune', color: 0x8fb0ff, body: { poleRaDec: [299.36, 41.17], rotationHours: -141.04 } },
  { id: 'pluto', family: 'Tombaugh', planet: 'pluto', color: 0xe8c3a6, body: {} },
];

export const farWorlds = rows.map(({ id, family, planet, color }) => ({ id, family, planet, color }));
export type FarWorld = (typeof farWorlds)[number];
const byId = new Map(farWorlds.map((w) => [w.id, w]));
export const farWorld = (id: string | undefined): FarWorld | undefined => (id === undefined ? undefined : byId.get(id));
export const isFar = (body: Pick<Body, 'id'>) => byId.has(body.id);
/** The worlds of the one system that flies there, with what the others do not need to know about the five. */
export const withFarWorlds = (bodies: Body[]): Body[] =>
  bodies.map((body) => {
    const row = rows.find((r) => r.id === body.id);
    // Uranus lies on its side. Its rings, from the sixth to the epsilon, show which way. Its stations circle 3,400 km
    // outside them, where every other page has them too.
    if (body.id === 'uranus') return { ...body, rings: { innerKm: 41_837, outerKm: 51_149, line: 0.984, inside: true } };
    // Titan goes round in the plane of the rings, as Titania does.
    if (body.id === 'saturn' && body.rings) return { ...body, rings: { ...body.rings, line: 0.45 } };
    return row ? { ...body, ...row.body } : body;
  });
/** Two places in the family of one planet: a moon and what it circles, or nothing. */
export const sameFamily = (a: string, b: string) => {
  const planet = (id: string) => byId.get(id)?.planet ?? id;
  return a !== b && (byId.has(a) || byId.has(b)) && planet(a) === planet(b);
};
