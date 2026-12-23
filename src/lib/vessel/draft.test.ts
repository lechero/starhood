import { afterEach, describe, expect, it } from 'vitest';
import { aimedOrder, draftPlan, showDraft } from './draft';
import { orbitLimits, type Plan } from './orders';

const known = (id: string) => ['vigil', 'karuzara', 'port:3'].includes(id);

afterEach(() => showDraft());

describe('an aim on the fleet chart', () => {
  it('meets the ship it points at', () => {
    expect(aimedOrder({ id: 'fleet/karuzara', radius: 1.4 }, 'vigil', known)).toEqual({
      kind: 'rendezvous',
      target: 'karuzara',
    });
  });

  it('meets a station of the ring by its berth', () => {
    expect(aimedOrder({ id: 'station/earth/3', radius: 1 }, 'vigil', known)).toEqual({
      kind: 'rendezvous',
      target: 'port:3',
    });
  });

  it('takes the orbit through the point when the contact is not one to meet', () => {
    // Herself, a facility off the ring, the yard, a world and a hull the book does not chart.
    for (const id of ['fleet/vigil', 'station/earth/12', 'station/earth/yard', 'host/moon', 'fleet/ghost', undefined])
      expect(aimedOrder({ id, radius: 1.4 }, 'vigil', known)).toEqual({ kind: 'orbit', radius: 1.4 });
  });

  it('keeps an orbit inside the limits the book flies', () => {
    expect(aimedOrder({ radius: 0.2 }, 'vigil', known)).toEqual({ kind: 'orbit', radius: orbitLimits.min });
    expect(aimedOrder({ radius: 40 }, 'vigil', known)).toEqual({ kind: 'orbit', radius: orbitLimits.max });
  });

  it('asks nothing when the chart could not name an orbit', () => {
    expect(aimedOrder({}, 'vigil', known)).toBeUndefined();
    expect(aimedOrder({ id: 'host/earth', radius: NaN }, 'vigil', known)).toBeUndefined();
    // A ship is still one to meet with the orbits edge-on.
    expect(aimedOrder({ id: 'fleet/karuzara' }, 'vigil', known)).toEqual({ kind: 'rendezvous', target: 'karuzara' });
  });
});

it('holds the order being composed until it is put away', () => {
  expect(draftPlan()).toBeUndefined();
  const draft = { hull: 'vigil', plan: { depart: 0, arrive: 10 } as Plan };
  showDraft(draft);
  expect(draftPlan()).toBe(draft);
  showDraft();
  expect(draftPlan()).toBeUndefined();
});
