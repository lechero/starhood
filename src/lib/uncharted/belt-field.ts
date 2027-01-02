import type { FieldCraft, FieldPicture, FieldPlace, FieldRock, FieldState, LaneShip } from '../flight/chart-field';
import { siteOf, type Site } from './claims';
import { shipOf, worldAt } from './lines';
import { findsAt, prospectsOf } from './prospecting';
import { tugName } from './outposts';
import { rockInks } from './rock-look';
import { convoyOf, guardOn } from './tanker-convoy';
import { tugTrip } from './rock-site';
import { regions, regionsOf, rockOf, roundOf, type Region, type RegionId } from './rocks';
import { cutting } from './rooms';
import { roll, type Game } from './types';

// What the orbital chart draws round a world of the belt: her regions, the
// rocks her crew found there, the claims she holds, and the craft out now.

const riskInk: Record<Site['risk'], string> = { quiet: '#8fd8ff', watched: '#d9b98a', raided: '#ff9b86' };
const gold = '#ffd27a';
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** A bearing in degrees and thousands of km out, going round its world as fast as that world's pull has it. */
const round = (near: Site['near'], bearing: number, far: number): FieldPlace => ({
  angle: radians(bearing),
  km: far * 1_000,
  turn: (2 * Math.PI) / roundOf({ near, far }),
});
const regionPlace = (region: Region) => round(region.near, region.bearing, region.far);
/** Where a rock stands in its region. It goes round with the region, so the two never part. */
export function rockPlace(id: string): FieldPlace {
  const { region: field, n } = rockOf(id)!;
  const region = regions[field];
  const middle = regionPlace(region);
  // Each rock has a stretch of the region to itself, so no two marks fall on each other.
  const slot = (n + Math.floor(roll(id.slice(0, id.lastIndexOf('/')), 'first') * region.rocks)) % region.rocks;
  const along = (slot + 0.2 + 0.6 * roll(id, 'along')) / region.rocks - 0.5;
  return { ...middle, angle: middle.angle + radians(region.span * 0.9 * along), km: middle.km * (1 + 0.07 * (roll(id, 'out') - 0.5)) };
}
/** Where a site is round its world, or nothing for ground on the world itself. */
function placeOf(id: string) {
  if (rockOf(id)) return rockPlace(id);
  const site = siteOf(id);
  return site && site.ring !== 'ground' && site.ring !== 'moon' ? round(site.near, ...site.at) : undefined;
}

function tag(game: Game, region: Region) {
  const seen = Math.min(region.rocks, prospectsOf(game).seen[region.id] ?? 0);
  return seen ? seen + ' OF ' + region.rocks : 'NEW';
}

function craftOn(game: Game, world: string): FieldCraft[] {
  return game.craft.flatMap(({ name, away }) => {
    if (!away) return [];
    const region = away.site.startsWith('region/') ? regions[away.site.slice(7) as RegionId] : undefined;
    const near = region?.near ?? siteOf(away.site)?.near ?? regions[rockOf(away.site)?.region ?? 'shallows'].near;
    const place = near !== world ? undefined : region ? regionPlace(region) : placeOf(away.site);
    return place ? [{ name, ...place, since: away.since, until: away.until }] : [];
  });
}

/** The tugs on their runs between her rocks and the port she lies in. */
function tugsOn(game: Game, world: string): FieldCraft[] {
  if (!game.call || game.world !== world) return [];
  return game.deeds.flatMap((deed) => {
    const place = placeOf(deed.site), trip = tugTrip(deed, game.at);
    return place && trip ? [{ name: tugName(deed.site), ...place, ...trip, haul: deed.site }] : [];
  });
}

/** Our ships on a line between a rock and the port she lies in: on the leg they fly now, and not on a whole run. */
function linesOn(game: Game, world: string): FieldCraft[] {
  if (!game.call || game.world !== world) return [];
  return (game.company?.lines ?? []).flatMap(({ ship, from, to, left, due, laid }): FieldCraft[] => {
    if (laid || game.at < left || worldAt(from) !== world || worldAt(to) !== world) return [];
    const out = placeOf(to), rock = out ?? placeOf(from), name = shipOf(game, ship)?.name;
    return rock && name ? [{ name, ...rock, since: left, until: due, haul: 'line/' + ship, leg: out ? 'out' : 'in' }] : [];
  });
}
/** Our ships between two worlds, for the solar chart. */
export const lanesOf = (game: Game): LaneShip[] =>
  (game.company?.lines ?? []).flatMap(({ ship, from, to, left, due, laid, cargo }) => {
    const a = worldAt(from), b = worldAt(to), name = shipOf(game, ship)?.name;
    const own = convoyOf(game, ship), convoy = own?.formed ? { name: own.name, place: own.ships.indexOf(ship), ...(guardOn(game, own, from, to) ? { guard: true } : {}), ...(own.raid?.asked ? { alarm: true } : {}) } : undefined;
    return laid || a === b || !name ? [] : [{ id: ship, name, from: a, to: b, since: left, until: due, full: cargo.length > 0, ...(convoy ? { convoy } : {}) }];
  });

/** What the chart draws round a world, or nothing where there is no loose rock and no claim. */
export function beltField(game: Game, world: string): FieldPicture | undefined {
  const rocks: FieldRock[] = [];
  for (const deed of game.deeds) {
    const site = siteOf(deed.site);
    const place = site?.near === world ? placeOf(deed.site) : undefined;
    if (!site || !place) continue;
    const state: FieldState = deed.base?.cut ? 'base' : deed.outpost ? 'rig' : 'held';
    const works = !!cutting(deed) || (deed.outpost?.ready ?? 0) > game.at;
    rocks.push({ id: site.id, name: site.name, ...place, color: gold, state, ...(works ? { works } : {}) });
  }
  for (const find of findsAt(game, world)) {
    if (find.filed) continue;
    const { rock } = find;
    const state: FieldState = !find.cored ? 'seen' : rock.site ? 'cored' : 'plain';
    rocks.push({ id: rock.id, name: rock.name, ...rockPlace(rock.id), color: rockInks[rock.cls].edge, state });
  }
  const list = regionsOf(world).map((region) => ({
    id: 'region/' + region.id,
    name: region.name,
    ...regionPlace(region),
    span: radians(region.span),
    color: riskInk[region.risk],
    tag: tag(game, region),
  }));
  if (!list.length && !rocks.length) return;
  return { regions: list, rocks, craft: [...craftOn(game, world), ...tugsOn(game, world), ...linesOn(game, world)] };
}
