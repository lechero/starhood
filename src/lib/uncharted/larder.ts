import { heads } from './crew';
import { isFarTown } from './far-ports';
import { ownPods, unstow } from './goods';
import { note } from './money';
import { daysOf, townIds, type Game, type GoodsId, type TownId } from './types';
import { towns, typicalDays } from './towns';
import { sheet } from './upgrades';
import { say } from './words';

// Food in the hold. Her stores end at 260 days, and the far ports lie further
// off than that. Food of our own in the hold is food: it counts for how far
// she may go, and the cook opens it when the store room is empty.

/** Days one pod of food feeds one head: fifty kilograms, dried, and the water goes round. */
export const POD_DAYS = 60;
/** Days the food in the hold adds for the heads aboard. Cargo of somebody else's is not ours to eat. */
export const larderDays = (game: Game) => Math.floor((ownPods(game, 'food') * POD_DAYS) / heads(game));
/** How long she could be under way: a full store room, and the food in the hold. */
export const storesReach = (game: Game) => sheet(game).provisionsDays + larderDays(game);

const podsOfFood = (pods: number) => (pods === 1 ? 'One more pod' : pods + ' more pods') + ' of food in the hold would cover it.';
/** Why a crossing is too long for what she can eat, or nothing. From a port beyond the belt she may always
 * sail: nobody earns a second store room there, and short rations are better than a berth for life. */
export function storesHold(game: Game, days: number, from: string): string | undefined {
  const reach = storesReach(game);
  if (days <= reach || isFarTown(from)) return;
  return daysOf(Math.ceil(days)) + ', and she carries food for ' + reach + '. ' + podsOfFood(Math.ceil(((days - reach) * heads(game)) / POD_DAYS));
}

/** The cook opens the hold when the store room cannot feed them: a pod for each head at a time, which is sixty days. */
export function openLarder(game: Game, eaten: number): Game {
  const left = ownPods(game, 'food');
  if (game.provisions > eaten || !left) return game;
  const pods = Math.min(left, Math.max(heads(game), Math.ceil((eaten - game.provisions) / POD_DAYS)));
  return note({ ...game, hold: unstow(game.hold, 'food', pods), provisions: game.provisions + pods * POD_DAYS }, say.log('larder', { pods: pods === 1 ? 'a pod' : pods + ' pods' }));
}

/** Pods of our own food she cannot do without at a far port: what the nearest way on takes beyond a full store room. */
export function keepFood(game: Game, town: TownId) {
  if (!isFarTown(town)) return 0;
  const days = Math.min(...towns[town].lanes.map((to) => typicalDays(town, to, game)));
  return Math.min(ownPods(game, 'food'), Math.max(0, Math.ceil(((days - sheet(game).provisionsDays) * heads(game)) / POD_DAYS)));
}

/** What of our own goods we can sell here and still get away. */
export const sparePods = (game: Game, town: TownId, goods: GoodsId) => ownPods(game, goods) - (goods === 'food' ? keepFood(game, town) : 0);

/** What the way back from a far port asks of the store room, said on the way out. */
export function backWords(game: Game, to: TownId, days: number): string | undefined {
  if (!townIds.includes(to) || !isFarTown(to)) return;
  const missing = Math.ceil(((days - storesReach(game)) * heads(game)) / POD_DAYS);
  return missing > 0 ? 'The way back is as long. Nobody grows food out there: keep ' + (missing === 1 ? 'a pod' : missing + ' pods') + ' of it in the hold.' : undefined;
}
