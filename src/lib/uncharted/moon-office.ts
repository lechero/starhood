import { groundsOf, isMoonSite, moonSite } from './moon-sites';
import { moons } from './moons';
import { towns, type Town } from './towns';
import { cr, type Game, type TownId } from './types';

// Who lets the ground of a moon. A paper of the belt is sold to anybody with
// the money. A moon is another thing: somebody lives under it, and a hole in
// it stays. So its ground goes to a company and to nobody else, because a
// company can be found again. The ports by a moon have no cabinet until there
// is one, and then the harbour master keeps it.

export const moonTowns = ['shackleton', 'phobos-yard', 'callisto', 'titan'] as const satisfies readonly TownId[];
export type MoonTown = (typeof moonTowns)[number];
export const isMoonTown = (town: TownId | undefined): town is MoonTown => !!town && (moonTowns as readonly string[]).includes(town);
/** Whether a port has papers of its moons for us. */
export const letsGround = (game: Partial<Pick<Game, 'company'>>, town: TownId | undefined): town is MoonTown => !!game.company && isMoonTown(town);

/** The same ports with the ground office among their places. One of each, so that a page which holds on to it is not drawn again. */
const opened = Object.fromEntries(moonTowns.map((id): [MoonTown, Town] => [id, { ...towns[id], places: [...towns[id].places, 'claims'] }])) as Record<MoonTown, Town>;
/** A port with the doors it has for us today. */
export const townFor = (game: Partial<Pick<Game, 'company'>>, town: TownId): Town => (letsGround(game, town) ? opened[town] : towns[town]);

/** Why the ground of a moon cannot be looked at from here, or nothing. A company may look before it buys. */
export function moonHold(game: Pick<Game, 'inPort' | 'world' | 'company'>, id: string) {
  const site = moonSite(id)!, town = moonTowns.find((t) => towns[t].world === site.near);
  if (!game.inPort || game.world !== site.near) return site.name + ' is seen from ' + (town ? towns[town].name : 'its port') + '.';
  if (!letsGround(game, town)) return 'Nobody is let down there without a company.';
}

/** What a captain keeps back for the next berth when they buy ground. */
const AWAY = 2_000;
/** What Pip says of it at such a port, for as long as we have no ground on any moon and could pay for some. */
export function groundTip(game: Pick<Game, 'company' | 'call' | 'deeds' | 'purse'>): string | undefined {
  const town = game.call?.town;
  if (!letsGround(game, town) || game.deeds.some((deed) => isMoonSite(deed.site))) return;
  const [first] = [...groundsOf(towns[town].world)].sort((a, b) => a.price - b.price);
  if (game.purse < first.price + AWAY) return;
  const { said, good } = moons[first.moon];
  return 'They let ground on ' + said + ' here, Captain, but only to a company. We are one now. Papers start at ' + cr(first.price) + '. ' + good;
}
