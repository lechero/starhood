import type { Wing } from '../lib/flight/aurora/grid';
import { componentIds, componentWorks, fighterWorks, wingStands } from '../lib/flight/ship-assembly';
import { pending, type Industry } from '../lib/flight/ship-industry';
import type { SquadronStatus } from './admiral-deck';

/** Count a recovering aircraft as away until it actually lands. Empty
 * stands and spare aircraft are different while the deck is in action. */
export function wingReport(wing: Wing, stock: Industry, roll: SquadronStatus[]) {
  const away = roll.reduce((n, row) => n + row.out, 0);
  const ready = roll.reduce((n, row) => n + row.ready, 0);
  const lost = roll.reduce((n, row) => n + row.lost, 0);
  return {
    name: fighterWorks[wing].name, ready, away, lost,
    returning: roll.reduce((n, row) => n + row.returning, 0),
    spares: Math.max(0, stock.wings[wing] - (wingStands[wing] - lost)),
    building: pending(stock, wing),
    parts: componentIds.map((id) => ({
      name: componentWorks[id].name, have: stock.components[id], need: fighterWorks[wing].needs[id],
      building: pending(stock, id),
    })),
  };
}
