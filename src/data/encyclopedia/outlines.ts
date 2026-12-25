import { blackShipSilhouettes } from '../black-ship/silhouettes';
import { silhouettes } from './silhouettes';

/** The outline of every ship, boat and people: its height for a width of 100, and its path. */
export const outlines: typeof silhouettes = { ...silhouettes, ...blackShipSilhouettes };
