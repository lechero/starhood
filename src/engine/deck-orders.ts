import { subtract } from '../lib/flight/propagator';
import { FIGHTER_RANGE, SORTIE_RANGE } from '../lib/flight/ranges';
import { craftDrive } from './aurora/flight-physics';
import { crossing, spareOf, stationDistance, type Guard } from './fighter-command';
import { canCommand, combatant, fleetProfiles, longestLocal, type Instruction } from './fleet-orders';
import type { Unit, VesselBattle } from './vessel-battle';

/** What a flight is sent out to do. */
export type Sortie = { kind: 'Attack'; target: number } | Guard;

/** Give craft an order from the deck and leave what the admiral has selected as it was. */
export function brief(game: VesselBattle, units: readonly Unit[], order: Instruction) {
  const { commands } = game;
  const selected = [...commands.selected];
  commands.select(units.map((unit) => unit.id));
  const given = commands.issue(order);
  const { warning } = commands;
  commands.select(selected);
  commands.warning = given ? '' : warning;
  return given;
}

/** Why a flight that still stands on deck cannot be sent out to do this. The
 * fleet has the same rules for craft in the air (see FleetOrders). */
export function refusal(game: VesselBattle, order: Sortie) {
  if (game.result) return 'The fight is over';
  if (!game.fighting) return 'No hostiles in range';
  const { flag } = game;
  const target = game.get(order.target);
  if (order.kind !== 'Attack') {
    if (!target || !canCommand(target)) return 'Choose another allied unit';
    const off = Math.hypot(...subtract(target.position, flag.position)) - stationDistance[order.kind];
    return off > fleetProfiles.fighter.speed * longestLocal ? target.name + ' is too far for a fighter' : '';
  }
  if (!target?.hp || target.friendly || !game.tracks.known(target)) return 'Choose a hostile contact';
  if (target.kind === 'Slug') return 'Nothing stops a slug';
  const fix = game.tracks.estimate(target);
  if (combatant(target))
    return Math.hypot(...subtract(fix.position, flag.position)) > 1000 * SORTIE_RANGE
      ? target.name + ' is beyond a fighter’s reach'
      : '';
  // A round is far too fast to follow. She has to be where it goes by.
  const { seconds, miss } = crossing(flag, fix);
  const spare = spareOf({ ...flag, deltaV: craftDrive.eagles.deltaV });
  return Math.hypot(...miss) - (spare / 3) * seconds > 1000 * FIGHTER_RANGE
    ? target.name + ' will not pass within a fighter’s reach'
    : '';
}
