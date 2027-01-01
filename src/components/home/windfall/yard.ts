import { inWorker } from '../plain-shape';
import type { ShipParts } from './build';

// Windfall is built once, in a worker, for the dock and for the film.

let built: Promise<ShipParts> | undefined;
export const windfall = () =>
  (built ??= inWorker(
    () => new Worker(new URL('./yard.worker.ts', import.meta.url), { type: 'module' }),
    undefined,
    () => import('./build').then(({ buildWindfall }) => buildWindfall()),
  ));
