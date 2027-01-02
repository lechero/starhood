import { wayStations } from './anchorages';
import { bays, baseName, dayAt, hasBay, isTown, swap } from './bays';
import { OWN_HULL, payIn } from './company';
import { enter, tell } from './company-books';
import type { Line } from './company-types';
import { cratesDay } from './fab-crates';
import { orderDay } from './fab-orders';
import { siteOf } from './claims';
import { arrive, placeName, shipOf } from './lines';
import { thrown } from './mass-driver';
import { berthWord, duskWords, skyDate } from './moon-works';
import type { OldShip } from './old-hulls';
import { powersWeek, tookRoot } from './powers-clock';
import { draftOf, draftWorth } from './slip';
import { farmDay, fleetSoon } from './fuel-farm';
import { supplyDay } from './fuel-supply';
import { tanksDay } from './fuel-tanks';
import { waitDay } from './convoy-lead';
import { convoyDay, raidStop } from './tanker-convoy';
import { starDay, starStop } from './star-work';
import { DAY, type Game } from './types';

// Time for the company. Bases are reckoned by whole days of the clock and
// ships by the second they come in, always the earlier one first, so that one
// long skip and a thousand short ones end the same.

/** When the next ship comes in. */
const nextIn = (game: Game) => game.company!.lines.reduce<Line | undefined>((a, l) => (!l.laid && (!a || l.due < a.due) ? l : a), undefined);
/** What the company has to show next, for a captain with nothing else to wait for: a ship on her first loop that calls somewhere,
 * a bay or a hull that is done, and otherwise the books of the week. Once her ships know their way nobody waits for each of them. */
export function companyStop(game: Game): { until: number; label: string } | undefined {
  const c = game.company;
  const star = starStop(game, game.at);
  if (!c || !(star || c.lines.some((l) => !l.laid) || game.deeds.some((d) => d.gallery?.bays.length))) return;
  const stops = [{ until: (Math.floor(c.day / 7) + 1) * 7 * DAY, label: 'The week’s books' }];
  if (star) stops.push(star);
  const raid = raidStop(game);
  if (raid) stops.push(raid);
  const first = nextIn({ ...game, company: { ...c, lines: c.lines.filter((l) => !l.loops) } });
  if (first) stops.push({ until: first.due, label: shipOf(game, first.ship)?.name + ' calls at ' + placeName(game, first.to) });
  for (const deed of game.deeds) {
    const { bays: cut = [], hull } = deed.gallery ?? {};
    // A base is reckoned by whole days: what is done in the course of one is there at its end.
    for (const bay of cut) if (bay.ready !== undefined && bay.ready > c.day * DAY) stops.push({ until: Math.ceil(bay.ready / DAY) * DAY, label: bays[bay.id].name + ' at ' + baseName(deed) + ' opens' });
    for (const bay of cut) if (bay.more?.ready !== undefined && bay.more.ready > c.day * DAY) stops.push({ until: Math.ceil(bay.more.ready / DAY) * DAY, label: 'A larger ' + bays[bay.id].name.toLowerCase() + ' at ' + baseName(deed) + ' opens' });
    if (hull) stops.push({ until: Math.ceil(hull.ready / DAY) * DAY, label: hull.name + ' leaves the slip' });
  }
  return stops.filter((s) => s.until > game.at).sort((a, b) => a.until - b.until)[0];
}
/** Whether anything of the company happens between the game's last look and a moment. */
export const companyDue = (game: Game, t: number) => !!game.company && ((nextIn(game)?.due ?? Infinity) <= t || (game.company.day + 1) * DAY <= t);

function daily(game: Game, t: number, dry: boolean): Game {
  let next: Game = { ...game, company: { ...game.company!, day: game.company!.day + 1 } };
  for (const old of game.deeds) {
    if (!old.gallery) continue;
    const day = dayAt(next, old, t), hose = farmDay(next, day.deed, t), { deed } = hose;
    next = enter(enter(swap(next, deed), 'docking', day.docking, t), 'pumps', hose.cr, t);
    next = orderDay(next, old.site, day.lifted, t, dry);
    if (dry) continue;
    const name = baseName(deed), fleet = hasBay(deed, 'tankfarm', t) ? fleetSoon(next, deed.site, t) : undefined;
    if (fleet && !fleetSoon(next, deed.site, t - DAY)) next = tell(next, 'A fleet of ' + fleet.ships + ' comes by ' + name + ' in a few days, and wants to fill up. A fleet pays what is asked.', t, deed.site);
    for (const bay of deed.gallery!.bays) if (bay.ready !== undefined && bay.ready > t - DAY && bay.ready <= t) next = tell(next, bays[bay.id].name + ' at ' + name + ' is open.' + (bay.id === 'habitat' ? ' ' + berthWord(deed.site) + ' people move in.' : ''), t, deed.site);
    deed.gallery!.bays.forEach((bay, i) => { if ((bay.level ?? 0) > (old.gallery!.bays[i]?.level ?? 0)) next = tell(next, 'The ' + bays[bay.id].name.toLowerCase() + ' at ' + name + ' is ' + (bay.level === 2 ? 'three times' : 'twice') + ' the size it was cut.', t, deed.site); });
    if (isTown(deed, t) && !isTown(old, t - DAY)) next = tookRoot(deed.site, name, tell(next, name + ' is a town now. Ships that are not ours ask for a berth.', t, deed.site), t);
    const short = deed.gallery!.short && !old.gallery.short ? (duskWords(deed, name, skyDate(next, t), t) ?? name + ' runs short, and works at a slower pace.') : '';
    if (short) next = tell(next, short, t, deed.site);
    const hull = deed.gallery!.hull;
    if (hull && hull.ready <= t) {
      const draft = draftOf(hull.hull);
      // Two slips may be done in the same second, so the place is in her papers too.
      const ship: OldShip = { id: OWN_HULL + deed.site + '/' + Math.round(hull.ready), hull: draft.hull, name: hull.name, sound: 100, cost: draftWorth(draft, hull.light), works: wayStations.find((w) => w.works)!.id, due: t, use: draft.use, ready: t, paid: t, berth: siteOf(deed.site)!.near, ...(hull.light ? { light: true } : {}) };
      next = tell(swap({ ...next, oldShips: [...(next.oldShips ?? []), ship] }, { ...deed, gallery: { ...deed.gallery!, hull: undefined } }), hull.name + ' left the slip at ' + name + '. We built her ourselves.', t, ship.id);
    }
  }
  next = convoyDay(waitDay(next, t), t, dry);
  next = supplyDay(tanksDay(next, t, dry), t);
  next = starDay(cratesDay(thrown(next, t), t, dry), t);
  return next.company!.day % 7 === 0 ? powersWeek(payIn(next, t), t, dry) : next;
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
