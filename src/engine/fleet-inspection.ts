import { isCraft, details, type Capital, type Detail } from './capital-table';
import { craftPlans, isCraftId } from './craft/plans';
import type { WeaponBay } from './craft/types';
import { isArmed } from './fleet-armed';
import { isJungShip, jungFleet, jungSmall } from './jung-fleet';
import { merchantPlans } from './uncharted/merchant-plans';

/** The weapons bays of a small craft. Most ships have none. */
export const baysOf = (ship: Capital | undefined): readonly WeaponBay[] =>
  ship && !ship.merchant && isCraftId(ship.hull) ? craftPlans[ship.hull].bays : [];

export function inspectionViews(ship: Capital): readonly Detail[] {
  const views = standardViews(ship);
  return baysOf(ship).length ? [...views.slice(0, -1), 'Doors', ...views.slice(-1)] : views;
}
function standardViews(ship: Capital): readonly Detail[] {
  if (ship.merchant) return ['Hull', 'Battery', 'Bays', 'Scale'];
  return ship.hull === 'karuzara'
    ? ['Hull', 'Section', 'Battery', 'Bays', 'Scale']
    : isArmed(ship.hull)
      ? ['Hull', 'Battery', 'Bays', 'Weapons', 'Scale']
      : details;
}

export function inspectionLabel(ship: Capital, key: Detail) {
  if (ship.merchant && key === 'Battery') return merchantPlans[ship.merchant].tool;
  if (ship.merchant && key === 'Bays') return 'Collar';
  if (key === 'Weapons') return key;
  if (key === 'Doors') return 'Bays';
  if (ship.hull === 'karuzara')
    return { Hull: 'Rock', Section: 'Cutaway', Battery: 'Docks', Bays: 'Falcons', Scale: 'Scale' }[key];
  if (key === 'Battery' || key === 'Bays') {
    const hull = ship.hull;
    const named = isJungShip(hull)
      ? jungFleet[hull].labels
      : hull in jungSmall
        ? jungSmall[hull as keyof typeof jungSmall].labels
        : undefined;
    if (named?.[key]) return named[key];
  }
  if (isCraft(ship.hull))
    return { Hull: 'Hull', Section: '', Battery: 'Cockpit', Bays: 'Drives', Scale: 'Lineup' }[key];
  if (key === 'Battery')
    return (
      ({ wayfarer: 'Cranes', vigil: 'Array', scout: 'Crew pod', 'ev-01': 'Bridge', simurgh: 'Head' } as Record<string, string>)[
        ship.hull
      ] ?? key
    );
  if (key === 'Bays' && ship.hull === 'simurgh') return 'Tubes';
  if (key === 'Bays' && ship.hull === 'scout') return 'Generators';
  if (key === 'Bays' && ship.hull === 'defender') return 'Drives';
  if (key === 'Bays' && ship.hull === 'ev-01') return 'Intakes';
  return key;
}
