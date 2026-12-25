import type { Emblem } from '../encyclopedia/emblem';
import type { Faction } from './text';

// The story describes no emblem, so these five are ours. One color, one line
// weight, and clear at 24 pixels.
export const emblems: Record<Faction, Emblem> = {
  // Four peoples, one ring.
  'united-systems': [['M32 10.67a21.33 21.33 0 0 1 21.33 21.33M32 53.33a21.33 21.33 0 0 1 -21.33 -21.33M53.33 32a21.33 21.33 0 0 1 -21.33 21.33M10.67 32a21.33 21.33 0 0 1 21.33 -21.33M32 5.33v10.67M32 48v10.67M5.33 32h10.67M48 32h10.67M32 25.33 38.67 32 32 38.67 25.33 32Z', 'line']],
  // Eight members round one table.
  republic: [['M32 8v9.07M32 46.93V56M8 32h9.07M46.93 32H56M14.93 14.93 21.33 21.33M42.67 42.67l6.4 6.4M49.07 14.93 42.67 21.33M21.33 42.67l-6.4 6.4M41.07 32a9.07 9.07 0 1 1 -18.13 0 9.07 9.07 0 0 1 18.13 0Z', 'line']],
  // One block, repeated.
  'omni-union': [['M8 8h13.33v13.33H8zM25.33 8h13.33v13.33h-13.33zM42.67 8h13.33v13.33h-13.33zM8 25.33h13.33v13.33H8zM42.67 25.33h13.33v13.33h-13.33zM8 42.67h13.33v13.33H8zM25.33 42.67h13.33v13.33h-13.33zM42.67 42.67h13.33v13.33h-13.33z', 'line']],
  // The ring of the United Systems, broken open.
  'gont-insurrection': [['M24 12.27A21.33 21.33 0 0 0 24 51.73M40 12.27a21.33 21.33 0 0 1 0 39.47M32 8v48M22.67 25.33 32 16l9.33 9.33', 'line']],
  // A world, and nobody on it.
  dorin: [['M53.33 32a21.33 21.33 0 1 1 -42.67 0 21.33 21.33 0 0 1 42.67 0ZM12.27 24h39.47M12.27 40h39.47', 'line']],
};
