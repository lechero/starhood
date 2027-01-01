import { tick } from './game';
import { payBerth } from './harbour';
import { core } from './prospecting';
import { groundOf } from './rock-veins';
import { regionIds, regions, rockOf, rocksIn } from './rocks';
import { sound, SOUND_HOURS } from './soundings';
import { facts, lying, ok } from './test-kit';
import { HOUR, type Game } from './types';

// What the tests of the prospecting share: a ship at Ceres with a drill and some
// rocks on the plot. Not used by the page.

export const berthed = (seed = 7): Game => {
  const game = { ...ok(payBerth(lying('occator', seed))), purse: 9_000 };
  return { ...game, craft: game.craft.map((c) => (c.kind === 'wren' ? { ...c, pack: 'drill' as const } : c)) };
};
/** A ship at Ceres with rocks on the plot. */
export const plotted = (ids: string[], seed = 7): Game => ({ ...berthed(seed), prospects: { seen: {}, finds: ids.map((id) => ({ id, day: 0 })) } });
export const wait = (game: Game, hours: number, steps = 1) => {
  let next = game;
  for (let i = 1; i <= steps; i++) next = tick(next, facts(game.at + (hours * HOUR * i) / steps, game.world!, 'parked'));
  return next;
};
/** After the drones have listened at these signs. */
export const heard = (game: Game, id: string, spots: number[]) => wait(ok(sound(game, id, spots)), SOUND_HOURS + 0.01);
/** After the drill is back with a core. */
export const cored = (game: Game, id: string) => {
  const out = ok(core(game, id));
  return wait(out, (out.craft.find((c) => c.away)!.away!.until - out.at) / HOUR + 0.01);
};
/** The first rock round Ceres that is what a test needs, and the save it is in. */
export function findRock(want: (id: string) => boolean) {
  for (let seed = 1; seed < 400; seed++)
    for (const region of regionIds.filter((r) => regions[r].near === 'ceres'))
      for (const id of rocksIn({ seed }, region)) if (want(id)) return { seed, id };
  throw new Error('No such rock.');
}
export const ground = (id: string) => groundOf(rockOf(id)!);
