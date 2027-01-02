import { unpack, type Picture } from '~/engine/picture';
import { nextTurn } from '~/engine/turns';
import { inWorker } from '../plain-shape';
import type { ShipParts } from '../windfall/build';
import { windfall } from '../windfall/yard';
import { WORLDS } from './flight-plan';
import type { Built } from './shapes';

// What the film is made from, apart from its code: the maps of its worlds and
// the shapes of everything that is built. None of it needs the page, so it can
// come in while the first screen gets going.

export interface Stores {
  ship: Promise<ShipParts>;
  built: Promise<Built>;
  /** In the order of WORLDS. */
  maps: Promise<Picture>[];
}

/** Everything in the film that has to be built, apart from the ship. */
const shapesFor = (light: boolean) =>
  inWorker<Built>(
    () => new Worker(new URL('./shapes.worker.ts', import.meta.url), { type: 'module' }),
    light,
    () => import('./shapes').then(({ build }) => build(light, nextTurn)),
  );

/** Sends for all of it, and says what has come, or what never will. */
export function fetchStores(light: boolean, came: (name: 'shapes' | (typeof WORLDS)[number]['name']) => void): Stores {
  const told = <T>(one: Promise<T>, name: Parameters<typeof came>[0]) => {
    one.then(
      () => came(name),
      () => came(name),
    );
    return one;
  };
  return {
    ship: windfall(),
    built: told(shapesFor(light), 'shapes'),
    maps: WORLDS.map((world) => told(unpack(world.map), world.name)),
  };
}
