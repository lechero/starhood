import { wayStations } from './anchorages';
import { bays, baseName, dayAt, isTown, swap } from './bays';
import { HULL_WORTH, payIn } from './company';
import { enter, tell } from './company-books';
import type { Line } from './company-types';
import { siteOf } from './claims';
import { arrive } from './lines';
import type { OldShip } from './old-hulls';
import { DAY, type Game } from './types';

// Time for the company. Bases are reckoned by whole days of the clock and
// ships by the second they come in, always the earlier one first, so that one
// long skip and a thousand short ones end the same.

/** When the next ship comes in. */
const nextIn = (game: Game) => game.company!.lines.reduce<Line | undefined>((a, l) => (!l.laid && (!a || l.due < a.due) ? l : a), undefined);
/** Whether anything of the company happens between the game's last look and a moment. */
export const companyDue = (game: Game, t: number) => !!game.company && ((nextIn(game)?.due ?? Infinity) <= t || (game.company.day + 1) * DAY <= t);

function daily(game: Game, t: number, dry: boolean): Game {
  let next: Game = { ...game, company: { ...game.company!, day: game.company!.day + 1 } };
  for (const old of game.deeds) {
    if (!old.gallery) continue;
    const { deed, docking, made } = dayAt(next, old, t);
    next = enter(swap(next, deed), 'docking', docking, t);
    if (made) next = { ...next, company: { ...next.company! } };
    if (dry) continue;
    const name = baseName(deed);
    for (const bay of deed.gallery!.bays) if (bay.ready !== undefined && bay.ready > t - DAY && bay.ready <= t) next = tell(next, bays[bay.id].name + ' at ' + name + ' is open.' + (bay.id === 'habitat' ? ' Six people move in.' : ''), t, deed.site);
    if (isTown(deed, t) && !isTown(old, t - DAY)) next = tell(next, name + ' is a town now. Ships that are not ours ask for a berth.', t, deed.site);
    if (deed.gallery!.short && !old.gallery.short) next = tell(next, name + ' runs short, and works at a slower pace.', t, deed.site);
    const hull = deed.gallery!.hull;
    if (hull && hull.ready <= t) {
      const ship: OldShip = { id: 'ship/own/' + Math.round(hull.ready), hull: 'ox', name: hull.name, sound: 100, cost: HULL_WORTH, works: wayStations.find((w) => w.works)!.id, due: t, use: 'freighter', ready: t, paid: t, berth: siteOf(deed.site)!.near };
      next = tell(swap({ ...next, oldShips: [...(next.oldShips ?? []), ship] }, { ...deed, gallery: { ...deed.gallery!, hull: undefined } }), hull.name + ' left the slip at ' + name + '. We built her ourselves.', t, ship.id);
    }
  }
  return next.company!.day % 7 === 0 ? payIn(next, t) : next;
}
/** Run the company up to the game's clock. */
export function settleCompany(game: Game, end = game.at, dry = false): Game {
  if (!game.company) return game;
  let next = game;
  for (;;) {
    const day = (next.company!.day + 1) * DAY, line = nextIn(next);
    if (Math.min(day, line?.due ?? Infinity) > end) return next;
    next = line && line.due < day ? arrive(next, line.ship, dry) : daily(next, day, dry);
  }
}
