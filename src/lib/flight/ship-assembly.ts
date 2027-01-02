import type { Wing } from './aurora/grid';

// What a fighter is made of, and what each piece is made of in turn. The
// bays make components out of raw material and fighters out of components.
// The books give no figures for either, so all of it is a Starhood rule,
// tier E. A finished Eagle holds half the material of a picket flight.

export const componentWorks = {
  airframe: {
    name: 'Airframe',
    group: 'Fighter components',
    cost: { metal: 30, basalt: 10 },
    hours: 2,
    text: 'Keel, skin and wings for one fighter.',
  },
  engine: {
    name: 'Fighter engine',
    group: 'Fighter components',
    cost: { metal: 20, hydrate: 20 },
    hours: 2,
    text: 'A main engine and the tanks that feed it.',
  },
  avionics: {
    name: 'Avionics set',
    group: 'Fighter components',
    cost: { metal: 5, basalt: 10, pgm: 1 },
    hours: 1,
    text: 'Radar, flight computer and cockpit.',
  },
  guns: {
    name: 'Gun pair',
    group: 'Fighter components',
    cost: { metal: 25 },
    hours: 1,
    text: 'Two forward guns and their feeds.',
  },
} as const;
export type FighterComponent = keyof typeof componentWorks;
export const componentIds = Object.keys(componentWorks) as FighterComponent[];
export type Components = Record<FighterComponent, number>;
export const isComponent = (id: string): id is FighterComponent => Object.hasOwn(componentWorks, id);

/** Fighter recipes go by the name of the wing they join. */
export const fighterWorks = {
  eagle: {
    name: 'Eagle',
    group: 'Fighters',
    cost: {},
    needs: { airframe: 1, engine: 1, avionics: 1, guns: 1 },
    hours: 2,
    text: 'The smallest of the three, and the quickest to build.',
  },
  corinari: {
    name: 'Corinari',
    group: 'Fighters',
    cost: {},
    needs: { airframe: 1, engine: 1, avionics: 1, guns: 2 },
    hours: 3,
    text: 'Short and broad, with drooping wings. She takes a second pair of guns.',
  },
  takaran: {
    name: 'Takaran',
    group: 'Fighters',
    cost: {},
    needs: { airframe: 1, engine: 2, avionics: 1, guns: 1 },
    hours: 3,
    text: 'A fixed delta on twin engines.',
  },
} as const satisfies Record<Wing, unknown>;
export const fighterIds = Object.keys(fighterWorks) as Wing[];
export const isFighter = (id: string): id is Wing => Object.hasOwn(fighterWorks, id);

/** Stands in Aurora's two fighter bays, which `parking` in engine/aurora/airframes lays out. */
export const wingStands: Record<Wing, number> = { eagle: 48, corinari: 40, takaran: 40 };
/** Fighters kept folded behind the bays, to take the place of one that is lost. */
export const wingSpares = 12;
export const wingLimit = (wing: Wing) => wingStands[wing] + wingSpares;
/** Components of one kind that the racks take, past those a fighter on order is waiting for. */
export const rackSize = 24;
