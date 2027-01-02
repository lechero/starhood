import { bunker, isDeep, marketOf, paceWords, storeOf, TUG_FIRST, TUG_MOVES, tugLoad, tugName, weekly } from './outposts';

import { plotsFor } from './base-ground';
import { baseName, bays, farmGoods, galleryFor, inStore, isTown, levelOf, opened, peopleIn, shelf } from './bays';
import { bedUnder, siteOf } from './claims';
import type { Bay, Gallery } from './company-types';
import { moonHold } from './moon-office';
import { isMoonSite } from './moon-sites';
import { pieces } from './fab-pieces';
import type { PieceId } from './fab-types';
import type { HullId } from './old-hulls';
import { drillSeen } from './drill';
import { rigOf, stuckWords } from './drill-run';
import type { DrillOrder, RigId, StuckId } from './drill-types';
import { findsAt, findWord } from './prospecting';
import { nearName, regions, rockOf, sizeWords, spinWords, type Rock } from './rocks';
import { cutting, goodsIn, RIG_HOURS, rooms } from './rooms';
import { dronesOut } from './soundings';
import { DAY, HOUR, type Deed, type Game, type RoomId } from './types';
import { left } from './readings';
import { draftFor } from './slip';

// A rock near the port as the main view draws it: what stands on it, what is
// being done to it at a moment, and how far along that is. It is worked out
// from the save alone, so the picture and the Belt board never disagree.

export interface SiteLook<On = Rock> {
  /** What it stands on: a rock, or the ground of a moon (`moon-site-look.ts`). */
  rock: On;
  /** The rig: 0 is bare ground, 1 is a rig that stands. */
  rig: number;
  /** The rig digs, or its drill is on a room. */
  drilling: boolean;
  /** Which drill it is, how fast it goes beside the one of the kit, and what holds it up. */
  drill?: { rig?: RigId; pace: number; order: DrillOrder; stuck?: StuckId; ends?: number };
  /** Pods that stand ready beside it, and how many there is room for. */
  pods: number;
  store: number;
  /** Rooms that are open, in the order they were cut. */
  open: RoomId[];
  cutting?: { id: RoomId; share: number };
  /** A craft of ours at work on it: how far through its trip, and how long a trip is. */
  craft?: { name: string; task: 'core' | 'dig'; share: number; hours: number };
  /** The prospector drones on it: the signs they stand on, and how far through the hours they listen. */
  drones?: { spots: number[]; share: number; hours: number };
  /** The tug on the ore run while she is in sight: coming down, loading or going up, and how far along. */
  tug?: TugLook;
  /** What its gallery has put on the ground. */
  base?: BaseLook;
}
/** The works of one bay: on which place they stand, and whether they wait for their parts, are going up, run or stand still. A bay this file has never heard of is one like any other. */
export interface BayLook { id: string; plot?: number; state: 'waits' | 'cut' | 'runs' | 'still'; share: number; /** How often it was enlarged. */ size?: 1 | 2; /** It is being enlarged now. */ grows?: boolean; /** How full the spheres of a tank farm are, in eighths. */ full?: number }
export interface BaseLook {
  name: string;
  bays: BayLook[];
  people: number;
  town: boolean;
  /** The ship on the slip, and how much of her there is. */
  hull?: { name: string; kind: HullId; share: number };
  /** What lies on the cradle for somebody else, and how much of it is laid down. Nothing of it yet: how much of its parts is here. */
  order?: { piece: PieceId; laid?: number; kit: number; runs: boolean };
}
export interface TugLook { name: string; does: 'comes' | 'loads' | 'goes'; share: number; pods: number }
const share = (now: number, from: number, to: number) => (to > from ? Math.max(0, Math.min(1, (now - from) / (to - from))) : 1);
const deedOf = (game: Game, id: string): Deed | undefined => game.deeds.find((d) => d.site === id);

/** Days a tug is gone with a load. */
const TUG_TRIP = 2;
/** When a tug is under way with ore: the run she is on, or the next one. */
export function tugTrip(deed: Deed, now: number): { since: number; until: number } | undefined {
  const tug = deed.outpost?.tug;
  if (!tug || tug.rest) return;
  const left = tug.next - 7 * DAY;
  const since = left >= tug.since + TUG_FIRST * HOUR - 1 && now < left + TUG_TRIP * DAY ? left : tug.next;
  return { since, until: since + TUG_TRIP * DAY };
}
/** Where the tug is at a moment: her round follows from the hour she leaves next. */
export function tugAt(deed: Deed, now: number): { does: TugLook['does'] | 'away'; share: number; until: number } | undefined {
  const tug = deed.outpost?.tug;
  if (!tug) return;
  const left = tug.next - 7 * DAY, moves = TUG_MOVES * HOUR, gone = now - left;
  // She has not been out yet, or not since the captain kept her down.
  if (left < tug.since + TUG_FIRST * HOUR - 1) {
    const here = now - tug.since;
    return here < moves ? { does: 'comes', share: share(here, 0, moves), until: tug.since + moves } : { does: 'loads', share: share(now, tug.since + moves, tug.next), until: tug.next };
  }
  if (gone >= 0 && gone < moves) return { does: 'goes', share: gone / moves, until: left + moves };
  const back = left + TUG_TRIP * DAY;
  if (gone >= 0 && now < back - moves) return { does: 'away', share: 0, until: back };
  if (gone >= 0 && now < back) return { does: 'comes', share: share(now, back - moves, back), until: back };
  return { does: 'loads', share: share(now, back, tug.next), until: tug.next };
}

/** The places are worked out once for a list of bays, and this is asked for every picture. */
const known = new WeakMap<readonly Bay[], (number | undefined)[]>();
/** How full the spheres of its tank farm stand, in eighths. */
const fullness = (deed: Deed) => Math.min(8, Math.ceil((8 * Math.max(0, ...farmGoods.map((g) => inStore(deed.gallery, g) / shelf(deed, g)))))) / 8;
export function baseLook(deed: Deed, now: number): BaseLook | undefined {
  const g: Gallery | undefined = deed.gallery, rock = bedUnder(deed);
  if (!g?.bays.length || !rock) return;
  let places = known.get(g.bays);
  if (!places) known.set(g.bays, (places = plotsFor(g.bays, galleryFor(rock.metres))));
  // A slip builds an Ox, unless the save says what else.
  const hull = g.hull && { name: g.hull.name, kind: g.hull.hull ?? 'ox', share: share(now, g.hull.ready - draftFor(g.hull.hull, g.hull.light).days * DAY, g.hull.ready) };
  return {
    name: baseName(deed),
    bays: g.bays.map((bay, i) => ({
      id: bay.id, plot: places[i],
      state: bay.ready === undefined ? 'waits' : !opened(bay, now) ? 'cut' : bay.rest || (bay.ran === 0 && !(g.cradle?.laid !== undefined && pieces[g.cradle.piece].plant === bay.id)) ? 'still' : 'runs',
      share: bay.ready === undefined ? 0 : share(now, bay.ready - (bays[bay.id]?.days ?? 5) * DAY, bay.ready),
      ...(bay.id === 'tankfarm' ? { full: fullness(deed) } : {}),
      ...(levelOf(bay, now) ? { size: levelOf(bay, now) as 1 | 2 } : {}), ...(bay.more?.ready && bay.more.ready > now ? { grows: true } : {}),
    })),
    people: peopleIn(deed, now), town: isTown(deed, now),
    ...(hull ? { hull } : {}), ...orderLook(g, now),
  };
}
/** The cradle as it stands: what is on it, and whether its plant works on it. */
function orderLook(g: Gallery, now: number): Pick<BaseLook, 'order'> {
  if (!g.cradle) return {};
  const { kit, plant } = pieces[g.cradle.piece], { piece, laid } = g.cradle, runs = g.bays.some((bay) => bay.id === plant && !bay.rest && opened(bay, now));
  const all = goodsIn(kit).reduce((n, goods) => n + kit[goods]!, 0), here = goodsIn(kit).reduce((n, goods) => n + Math.min(kit[goods]!, inStore(g, goods)), 0);
  // In eights, so that it is not drawn again for every pod.
  return { order: { piece, laid, kit: Math.round((8 * here) / all) / 8, runs } };
}
/** What stands on a slip can be looked at by itself. */
export const hasSlip = (look: SiteLook<unknown>) => !!look.base?.bays.some((bay) => bay.id === 'slip' && bay.state !== 'waits');

/** Why a rock cannot be looked at from here, or nothing. */
export function visitHold(game: Game, id: string) {
  if (isMoonSite(id)) return moonHold(game, id);
  const rock = rockOf(id);
  if (!rock) return 'That is no rock of the belt.';
  if (!game.inPort || regions[rock.region].near !== game.world) return rock.name + ' is too far off to see from here.';
  if (!deedOf(game, id) && !findsAt(game, game.world).some((f) => f.id === id)) return 'Nobody has surveyed it yet.';
}

export function siteLook(game: Game, id: string, now = game.at): SiteLook | undefined {
  const rock = rockOf(id);
  return rock && lookOn(game, id, now, rock);
}
/** The same for any ground: what stands there is the same wherever it stands. */
export function lookOn<On>(game: Game, id: string, now: number, rock: On): SiteLook<On> {
  const deed = deedOf(game, id);
  const o = deed?.outpost;
  const work = deed && cutting(deed);
  const store = deed && o && o.ready <= now ? bunker(game, deed) : undefined;
  const craft = game.craft.find((c) => c.away?.site === id && c.away.task !== 'survey');
  const stands = !!o && o.ready <= now;
  const tug = deed && tugAt(deed, now);
  const out = dronesOut(game), drill = deed && stands ? drillSeen(game, deed, now) : undefined;
  return {
    rock,
    rig: !o ? 0 : Math.max(0.001, share(now, o.ready - RIG_HOURS * HOUR, o.ready)),
    drilling: stands && (!!work || (o!.drill ? !drill!.ends && drill!.pace > 0 : !!deed && weekly(game, deed) > 0 && o!.pods < storeOf(deed))),
    ...(drill ? { drill } : {}),
    pods: Math.floor(store?.pods ?? 0),
    store: deed && stands ? storeOf(deed) : 0,
    open: deed?.base?.rooms.slice(0, deed.base.cut).map((r) => r.id) ?? [],
    cutting: work && { id: work.id, share: share(now, work.since, work.ready) },
    craft: craft?.away && {
      name: craft.name, task: craft.away.task === 'core' ? 'core' : 'dig', share: share(now, craft.away.since, craft.away.until),
      hours: (craft.away.until - craft.away.since) / HOUR,
    },
    ...(out?.rock === id ? { drones: { spots: out.spots, share: share(now, out.since, out.until), hours: (out.until - out.since) / HOUR } } : {}),
    base: deed && baseLook(deed, now),
    tug: tug && tug.does !== 'away' && stands ? { name: tugName(id), does: tug.does, share: tug.share, pods: tug.does === 'comes' ? 0 : Math.min(tugLoad(deed!), tug.does === 'goes' ? o!.tug!.pods || tugLoad(deed!) : Math.floor(store!.pods)) } : undefined,
  };
}

/** A craft that digs loads at the dock, where there is one. */
export const docks = (look: SiteLook<unknown>) => look.craft?.task === 'dig' && look.open.includes('dock');
/** What the camera is turned to: one of the scouts that go round the rock, a drone that listens on it, the ground where the work is, the works of the base, its slip, or a room on its face. */
export type SiteShot = 'rock' | 'scouts' | 'drones' | 'works' | 'base' | 'slip' | 'cradle' | RoomId;
export const siteShot = (look: SiteLook<unknown>): SiteShot =>
  look.cutting ? look.cutting.id : docks(look) ? 'dock' : look.base && !look.craft && !(look.rig < 1) ? 'base' : look.rig > 0 || look.craft ? 'works' : look.drones ? 'drones' : 'rock';

/** One line on what is going on there. */
export function siteWords(game: Game, look: SiteLook, now = game.at): string {
  const find = findsAt(game, game.world).find((f) => f.id === look.rock.id);
  return workWords(game, look, now) ?? (find ? findWord(game, find) : sizeWords(look.rock.metres) + ' across · one turn in ' + spinWords(look.rock.spin));
}
/** What is being done there, if anything is. */
export function workWords(game: Game, look: SiteLook<{ id: string; name: string; solid: boolean }>, now = game.at): string | undefined {
  const deed = deedOf(game, look.rock.id);
  const craft = game.craft.find((c) => c.away?.site === look.rock.id && c.away.task !== 'survey');
  if (look.rig > 0 && look.rig < 1) return 'The rig goes up · stands in ' + left(deed!.outpost!.ready - now);
  if (look.cutting) return 'The drill is on the ' + rooms[look.cutting.id].name.toLowerCase() + ' · opens in ' + left(cutting(deed!)!.ready - now);
  if (look.drill?.ends) return (look.drill.stuck ? stuckWords[look.drill.stuck] : 'The string is out of the hole') + ' · drills again in ' + left(look.drill.ends - now);
  if (craft?.away && look.craft) return craft.name + (look.craft.task === 'core' ? ' takes a core' : ' digs here') + ' · back in ' + left(craft.away.until - now);
  const bay = look.base?.bays.find((b) => b.state === 'cut');
  if (bay) return 'The ' + bayName(bay.id) + ' goes up · open in ' + left(deed!.gallery!.bays.find((b) => b.id === bay.id && !opened(b, now) && b.ready)!.ready! - now);
  if (look.base?.hull) return look.base.hull.name + ' is on the slip · ' + Math.floor(100 * look.base.hull.share) + '% of her, done in ' + left(deed!.gallery!.hull!.ready - now);
  if (look.base?.town) return 'A town of ' + look.base.people + (look.base.bays.some((b) => b.state === 'still') ? ' · part of it stands still' : ' · everything runs');
  const tug = deed && look.store ? tugAt(deed, now) : undefined;
  if (tug && !deed!.outpost!.tug!.rest) {
    const name = tugName(look.rock.id), to = left(tug.until - now);
    return tug.does === 'comes' ? name + ' comes down · here in ' + to : tug.does === 'goes' ? name + ' goes up with the ore'
      : tug.does === 'away' ? name + ' is away with the ore · back in ' + to : name + ' loads · leaves in ' + to;
  }
  if (look.store) return deed!.state === 'empty' ? (look.rock.solid ? 'The seam is dug out · a shaft reaches deep ore' : 'Worked out')
    : !look.drilling ? 'The store is full · ' + look.pods + ' pods'
    : (isDeep(game, deed!) ? 'Deep ore · ' + paceWords(game, deed!) : { gentle: 'The drill goes gently', steady: 'The drill is running', hard: 'The drill goes hard' }[look.drill?.order ?? 'steady']) + ' · ' + look.pods + ' of ' + look.store + (isDeep(game, deed!) ? ' in store' : ' pods in store');
  if (look.drones) return 'The drones are listening · back in ' + left(dronesOut(game)!.until - now);
}
const bayName = (id: string) => ((bays as Record<string, { name: string } | undefined>)[id]?.name ?? 'bay').toLowerCase();
/** What is to be seen, for whoever cannot. */
export function siteAlt(look: SiteLook) {
  return look.rock.name + ', ' + sizeWords(look.rock.metres) + ' of rock ' + (regions[look.rock.region].sign || regions[look.rock.region].comet ? 'near ' : 'over ') + nearName(regions[look.rock.region].near) + '. ' +
    'Three scout drones go round it and sweep it with light. ' + worksAlt(look);
}
/** What stands on any ground, in words. */
export function worksAlt(look: SiteLook<unknown>) {
  const names = look.open.map((id) => rooms[id].name.toLowerCase());
  return (!look.rig ? 'Nothing stands on it.' : look.rig < 1 ? 'A rig is going up.' : 'A ' + (look.drill?.rig ? rigOf(look.drill).name.toLowerCase() : 'rig') + (look.drill?.ends ? ' stands on it, and it does not turn.' : ' stands on it.')) +
    (names.length ? ' Lights are on in the ' + names.join(', ') + '.' : '') +
    baseAlt(look.base) +
    (look.craft ? ' ' + look.craft.name + ' is at work.' : '') +
    (look.drones ? ' Prospector drones stand on it and listen.' : '') +
    (look.tug ? ' ' + look.tug.name + ', the tug, ' + { comes: 'comes down.', loads: 'stands loading.', goes: 'goes up with ore.' }[look.tug.does] : '');
}

const listed = (ids: string[]) => [...new Set(ids)].map((id) => { const n = ids.filter((x) => x === id).length; return (n > 1 ? n + ' of ' : 'the ') + bayName(id); }).join(', ');
function baseAlt(base: BaseLook | undefined) {
  if (!base) return '';
  const now = (state: BayLook['state']) => base.bays.filter((b) => b.state === state).map((b) => b.id), says: string[] = [];
  if (now('runs').length) says.push('On the ground round the rig work ' + listed(now('runs')));
  if (now('still').length) says.push('Dark and still: ' + listed(now('still')));
  if (now('cut').length) says.push('Scaffolds stand round ' + listed(now('cut')));
  if (base.hull) says.push('On the slip stands ' + base.hull.name + ', ' + Math.floor(100 * base.hull.share) + ' percent built');
  if (base.order) says.push('On the cradle beside the rig ' + (base.order.laid === undefined ? 'nothing lies yet: it waits for the parts of a ' : 'grows a ') + pieces[base.order.piece].name + (base.order.laid === undefined ? '' : ', ' + Math.floor(100 * base.order.laid) + ' percent done'));
  if (base.town) says.push('The name of ' + base.name + ' stands over it in lights, and ferries go about');
  return says.map((line) => ' ' + line + '.').join('');
}

/** What the tug of a site is doing, in a line. */
export function tugLine(game: Game, deed: Deed, now: number) {
  const tug = deed.outpost!.tug!, at = tugAt(deed, now)!;
  if (tug.rest) return 'Stays down. The ore is kept for us.';
  const to = left(at.until - now);
  return 'Up to ' + tugLoad(deed) + ' pods a week to ' + marketOf(siteOf(deed.site)!).name + ' · ' +
    (at.does === 'loads' ? 'leaves in ' + to : at.does === 'comes' ? 'here in ' + to : at.does === 'goes' ? 'just left' : 'back in ' + to);
}
