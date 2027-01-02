import { moonSite } from './moon-sites';
import { towns, type Town } from './towns';
import type { Game, TownId } from './types';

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
