import { isOpen } from '../encyclopedia/universes';
import { bays, blackBays } from './components/bays';
import { blackElectronics, electronics, upgrades, type Upgrade } from './components/electronics';
import { blackGuns, fleetGuns, guns } from './components/guns';
import { blackLaunchers, launchers } from './components/launchers';
import { blackMachinery, machinery } from './components/machinery';
import { macs } from './components/macs';
import { blackProtection, protection } from './components/protection';
import type { Component, Family } from './components/types';

// The one table of parts. Each family keeps its own file, and adds rows
// there. Weapon ranges are not here: a part names a row of `partReach` in
// lib/flight/ranges.ts. docs/HARDPOINTS.md says how to add a part.
export const components: readonly Component[] = [
  ...macs,
  ...guns,
  ...fleetGuns,
  ...launchers,
  ...protection,
  ...machinery,
  ...electronics,
  ...bays,
  // The parts of The Black Ship.
  ...blackGuns,
  ...blackLaunchers,
  ...blackProtection,
  ...blackMachinery,
  ...blackElectronics,
  ...blackBays,
];
const byId = new Map(components.map((part) => [part.id, part]));
export const partById = (id: string): Component | undefined => byId.get(id);
export const family = (id: Family) => components.filter((part) => part.family === id);
/** What a yard can make or sell: everything but the guns laid down with a ship,
 * and the parts of a universe that is not open yet. */
export const loose = components.filter((part) => !part.bound && isOpen(part.universe));

/** Why software cannot be loaded, or ''. */
export function upgradeIssue(upgrade: Upgrade, fitted: Iterable<string>): string {
  for (const id of fitted) if (byId.get(id)?.family === upgrade.needs) return '';
  return upgrade.needs === 'drive' ? 'Needs an FTL drive aboard.' : `Needs a part of the kind ${upgrade.needs}.`;
}

export { upgrades, type Upgrade };
export { rounds, type Round } from './components/launchers';
export { families, familyNames } from './components/types';
export type { Ammo, Basis, Component, Effect, Family, Universe } from './components/types';
