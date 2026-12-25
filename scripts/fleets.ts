// The fleets that stand in the encyclopedia only, for the scripts that draw
// and check them. A new universe needs one entry here.
import { existsSync } from 'node:fs';
import type { BufferGeometry } from 'three';
import { blackShip, blackShipFleets } from '../src/engine/black-ship-fleet';
import type { SizeRow } from '../src/engine/fleet-table';
import { fleetNames, newSpecies } from '../src/engine/new-species-fleet';
import type { HullSpec } from '../src/engine/new-species/spec';

export type Universe = {
  name: string;
  /** Every id of the universe starts with it. */
  prefix: string;
  /** The folder of her hulls in src/engine and of her notes in docs. */
  folder: string;
  sizes: Record<string, SizeRow<string>>;
  fleets: Record<string, string>;
};
export const universes = {
  'new-species': {
    name: 'The New Species',
    prefix: 'tns-',
    folder: 'new-species',
    sizes: newSpecies,
    fleets: fleetNames,
  },
  'black-ship': {
    name: 'The Black Ship',
    prefix: 'tbs-',
    folder: 'black-ship',
    sizes: blackShip,
    fleets: blackShipFleets,
  },
} as const satisfies Record<string, Universe>;

const file = (universe: Universe, id: string, end: string) =>
  new URL(`../src/engine/${universe.folder}/${id.slice(universe.prefix.length)}${end}`, import.meta.url);

/** The hull of an id such as tbs-beak, or of her short name, beak. */
export function hullOf(name: string) {
  for (const universe of Object.values<Universe>(universes))
    for (const id of [name, universe.prefix + name]) {
      const size = universe.sizes[id];
      if (!size) continue;
      return {
        id,
        size,
        /** Undefined until somebody has built her. */
        spec: async (): Promise<HullSpec | undefined> =>
          existsSync(file(universe, id, '.data.ts')) ? (await import(file(universe, id, '.data.ts').href)).spec : undefined, // prettier-ignore
        geometry: async (): Promise<BufferGeometry> => (await import(file(universe, id, '.ts').href)).geometry(),
      };
    }
  throw new Error(`No fleet table knows a hull called ${name}.`);
}
