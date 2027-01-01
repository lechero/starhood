import { bunker, storeOf } from './outposts';
import { hoursLeft } from './game';
import { leftIn, siteOf } from './claims';
import { findsAt, findWord } from './prospecting';
import { regions, rockOf, spinWords, type Rock } from './rocks';
import { cutting, RIG_HOURS, rooms } from './rooms';
import { HOUR, type Deed, type Game, type RoomId } from './types';

// A rock near the port as the main view draws it: what stands on it, what is
// being done to it at a moment, and how far along that is. It is worked out
// from the save alone, so the picture and the Belt board never disagree.

export interface SiteLook {
  rock: Rock;
  /** The rig: 0 is bare ground, 1 is a rig that stands. */
  rig: number;
  /** The rig digs, or its drill is on a room. */
  drilling: boolean;
  /** Pods that stand ready beside it, and how many there is room for. */
  pods: number;
  store: number;
  /** Rooms that are open, in the order they were cut. */
  open: RoomId[];
  cutting?: { id: RoomId; share: number };
  /** A craft of ours at work on it: how far through its trip, and how long a trip is. */
  craft?: { name: string; task: 'core' | 'dig'; share: number; hours: number };
}
const share = (now: number, from: number, to: number) => (to > from ? Math.max(0, Math.min(1, (now - from) / (to - from))) : 1);
const deedOf = (game: Game, id: string): Deed | undefined => game.deeds.find((d) => d.site === id);

/** Why a rock cannot be looked at from here, or nothing. */
export function visitHold(game: Game, id: string) {
  const rock = rockOf(id);
  if (!rock) return 'That is no rock of the belt.';
  if (!game.inPort || regions[rock.region].near !== game.world) return rock.name + ' is too far off to see from here.';
  if (!deedOf(game, id) && !findsAt(game, game.world).some((f) => f.id === id)) return 'Nobody has surveyed it yet.';
}

export function siteLook(game: Game, id: string, now = game.at): SiteLook | undefined {
  const rock = rockOf(id);
  if (!rock) return;
  const deed = deedOf(game, id);
  const o = deed?.outpost;
  const work = deed && cutting(deed);
  const store = deed && o && o.ready <= now ? bunker(game, deed) : undefined;
  const craft = game.craft.find((c) => c.away?.site === id && c.away.task !== 'survey');
  const stands = !!o && o.ready <= now;
  return {
    rock,
    rig: !o ? 0 : Math.max(0.001, share(now, o.ready - RIG_HOURS * HOUR, o.ready)),
    drilling: stands && (!!work || (!!deed && leftIn(game, deed) > 0 && o!.pods < storeOf(deed))),
    pods: Math.floor(store?.pods ?? 0),
    store: deed && stands ? storeOf(deed) : 0,
    open: deed?.base?.rooms.slice(0, deed.base.cut).map((r) => r.id) ?? [],
    cutting: work && { id: work.id, share: share(now, work.since, work.ready) },
    craft: craft?.away && {
      name: craft.name, task: craft.away.task === 'core' ? 'core' : 'dig', share: share(now, craft.away.since, craft.away.until),
      hours: (craft.away.until - craft.away.since) / HOUR,
    },
  };
}

/** A craft that digs loads at the dock, where there is one. */
export const docks = (look: SiteLook) => look.craft?.task === 'dig' && look.open.includes('dock');
/** What the camera is turned to: the ground where the work is, or a room on the face of the rock. */
export type SiteShot = 'rock' | 'works' | RoomId;
export const siteShot = (look: SiteLook): SiteShot =>
  look.cutting ? look.cutting.id : docks(look) ? 'dock' : look.rig > 0 || look.craft ? 'works' : 'rock';

/** One line on what is going on there. */
export function siteWords(game: Game, look: SiteLook, now = game.at): string {
  const deed = deedOf(game, look.rock.id);
  const craft = game.craft.find((c) => c.away?.site === look.rock.id && c.away.task !== 'survey');
  if (look.rig > 0 && look.rig < 1) return 'The rig goes up · stands in ' + hoursLeft(deed!.outpost!.ready - now);
  if (look.cutting) return 'The drill is on the ' + rooms[look.cutting.id].name.toLowerCase() + ' · opens in ' + hoursLeft(cutting(deed!)!.ready - now);
  if (craft?.away && look.craft) return craft.name + (look.craft.task === 'core' ? ' takes a core' : ' digs here') + ' · back in ' + hoursLeft(craft.away.until - now);
  if (look.store) return deed!.state === 'empty' ? 'Worked out' : look.drilling ? 'The drill is running · ' + look.pods + ' of ' + look.store + ' pods in store' : 'The store is full · ' + look.pods + ' pods';
  const find = findsAt(game, game.world).find((f) => f.id === look.rock.id);
  return find ? findWord(game, find) : look.rock.metres + ' m across · one turn in ' + spinWords(look.rock.spin);
}
/** What is to be seen, for whoever cannot. */
export function siteAlt(look: SiteLook) {
  const names = look.open.map((id) => rooms[id].name.toLowerCase());
  return look.rock.name + ', ' + look.rock.metres + ' metres of rock over ' + (regions[look.rock.region].near === 'ceres' ? 'Ceres' : siteOf(look.rock.id)?.near ?? 'its world') + '. ' +
    (!look.rig ? 'Nothing stands on it.' : look.rig < 1 ? 'A rig is going up.' : 'A rig stands on it.') +
    (names.length ? ' Lights are on in the ' + names.join(', ') + '.' : '') +
    (look.craft ? ' ' + look.craft.name + ' is at work.' : '');
}
