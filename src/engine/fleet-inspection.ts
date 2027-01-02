import { isCraft, details, type Capital, type Detail } from './capital-table';
import { isArmed } from './fleet-armed';
import { isJungShip, jungFleet, jungSmall } from './jung-fleet';
import { merchantPlans } from './uncharted/merchant-plans';

export function inspectionViews(ship: Capital): readonly Detail[] {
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
