import { expect, it } from 'vitest';
import { beltFields } from '../flight/ship-industry';
import { encounters, frontiers, standing, standings, watchAt, zoneAt, zoneIds, zones } from './security';

// Each world's least and greatest distance from the Sun, in AU.
const worlds: Record<string, [number, number]> = {
  mercury: [0.307, 0.467],
  venus: [0.718, 0.728],
  earth: [0.983, 1.017],
  mars: [1.381, 1.666],
  vesta: [2.15, 2.57],
  ceres: [2.55, 2.98],
  psyche: [2.53, 3.32],
  jupiter: [4.95, 5.46],
  saturn: [9.02, 10.05],
  uranus: [18.3, 20.1],
  neptune: [29.8, 30.3],
};
const zoneOf = (id: string) => worlds[id].map(zoneAt);

it('keeps every inner world in patrolled space, all the way round its orbit', () => {
  for (const id of ['mercury', 'venus', 'earth', 'mars']) expect(zoneOf(id), id).toEqual(['core', 'core']);
});

it('puts the belt on the frontier, the giants in the reaches and the ice giants in Jung-held space', () => {
  for (const id of ['vesta', 'ceres', 'psyche']) expect(zoneOf(id), id).toEqual(['frontier', 'frontier']);
  for (const id of ['jupiter', 'saturn']) expect(zoneOf(id), id).toEqual(['reaches', 'reaches']);
  for (const id of ['uranus', 'neptune']) expect(zoneOf(id), id).toEqual(['deep', 'deep']);
  expect(zoneAt(80)).toBe('deep');
});

it('finds every field a scout can prospect on the frontier, never in hostile space', () => {
  for (const field of beltFields(2461200.5)) {
    const { a, e } = field.orbit;
    expect([zoneAt(a * (1 - e)), zoneAt(a * (1 + e))], field.name).toEqual(['frontier', 'frontier']);
  }
});

it('grows more dangerous with every zone out from the Sun', () => {
  const list = zoneIds.map((id) => zones[id]);
  for (let i = 1; i < list.length; i++) {
    expect(list[i].reach).toBeGreaterThan(list[i - 1].reach);
    expect(list[i].threat).toBe(list[i - 1].threat + 1);
  }
  expect(zones.core.threat).toBe(0);
  // Nothing hostile is allowed inside the reaches, and no raider inside the belt.
  expect(zones.core.forces).toEqual(['police']);
  for (const id of ['core', 'frontier', 'reaches'] as const) expect(zones[id].forces).not.toContain('hostile');
  expect(zones.deep.forces).toEqual(['hostile']);
});

it('draws a ring where each zone gives way to the next', () => {
  expect(frontiers.map((edge) => [edge.inside, edge.outside])).toEqual([
    ['core', 'frontier'],
    ['frontier', 'reaches'],
    ['reaches', 'deep'],
  ]);
  for (const edge of frontiers) {
    expect(zoneAt(edge.au - 1e-6)).toBe(edge.inside);
    expect(zoneAt(edge.au)).toBe(edge.outside);
  }
});

it('reads a world’s standing from who is there', () => {
  expect(standing({})).toBe('unwatched');
  expect(standing({ police: 1 })).toBe('watched');
  expect(standing({ police: 3 })).toBe('secure');
  expect(standing({ pirate: 2 })).toBe('lawless');
  expect(standing({ pirate: 2, police: 1 })).toBe('contested');
  // A hostile fleet outranks everything else in the orbit.
  expect(standing({ hostile: 4, police: 2, pirate: 1 })).toBe('hostile');
  expect(standings.secure.threat).toBe(0);
  expect(standings.hostile.threat).toBe(3);
});

it('tells a captain what to be ready for where she is', () => {
  const open = watchAt(2.7);
  expect(open).toMatchObject({ zone: 'frontier', threat: 1, title: 'The frontier' });
  expect(open.standing).toBeUndefined();
  const earth = watchAt(1, { name: 'Earth', muster: { police: 5 } });
  expect(earth).toMatchObject({ zone: 'core', standing: 'secure', threat: 0, title: 'Patrolled space' });
  expect(earth.detail).toBe('Earth · Secure · Police cutters on the beat');
  // A world with no cutter is as safe as the zone it lies in.
  expect(watchAt(0.39, { name: 'Mercury', muster: {} })).toMatchObject({ standing: 'unwatched', threat: 0 });
  expect(watchAt(5.2, { name: 'Jupiter', muster: { police: 1, pirate: 2 } })).toMatchObject({
    standing: 'contested',
    threat: 2,
  });
  expect(watchAt(9.5, { name: 'Saturn', muster: { pirate: 3 } })).toMatchObject({ standing: 'lawless', threat: 2 });
  expect(watchAt(30, { name: 'Neptune', muster: { hostile: 13 } })).toMatchObject({ standing: 'hostile', threat: 3 });
});

it('calls battle stations an exercise in patrolled space and a fight beyond it', () => {
  expect(encounters.core.title).toBe('Fleet exercise');
  for (const id of ['frontier', 'reaches', 'deep'] as const) expect(encounters[id].title).not.toMatch(/exercise/i);
});
