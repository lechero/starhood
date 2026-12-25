import type { Component } from '../types';
import { blackBays } from './bays';
import { blackElectronics } from './electronics';
import { blackGuns } from './guns';
import { blackLaunchers } from './launchers';
import { blackMachinery } from './machinery';
import { blackProtection } from './protection';

// The parts of The Black Ship. The other files of the catalog take what they
// need from here and from nowhere else in this folder, because a production
// build leaves the folder out while the author has not been asked:
// docs/ENCYCLOPEDIA.md, "A universe can wait".
export const blackParts: readonly Component[] = [
  ...blackGuns,
  ...blackLaunchers,
  ...blackProtection,
  ...blackMachinery,
  ...blackElectronics,
  ...blackBays,
];
export { blackMines, blackMissiles, blackRounds } from './launchers';

/** Those that need more or less than others of their size: see recipes.ts. */
export const blackEffort: Record<string, number> = {
  'pd-kinetic': 0.6,
  'coil-xs': 0.8,
  'mine-clip': 0.4,
  'pd-xs': 0.6,
  'captains-chair': 4,
  'skin-m': 3,
  'skin-l': 3,
  'skin-xl': 3,
  'pulse-beam': 2,
  'pulse-beam-turret': 2,
  'shield-twin-l': 1.6,
  'shield-twin-xl': 1.6,
  'hangar-field': 0.4,
};
