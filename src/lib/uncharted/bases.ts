import { bedUnder, leftIn, rockUnder, siteOf } from './claims';
import { freePods, goodsNames, purchasePods, unstow } from './goods';
import { loadHours } from './jobs';
import { short } from './money';
import { fullHere } from './moon-works';
import { roomDoes, settleOutposts, windowOf, worldName } from './outposts';
import { regions, sizeWords } from './rocks';
import { cutting, goodsIn, kitPods, missing, RIG, RIG_HOURS, roomFor, rooms, type Kit } from './rooms';
import { towns } from './towns';
import { cr, did, no, roomIds, HOUR, type Deed, type Did, type Game, type GoodsId, type RoomId, type TownId } from './types';
import { spoken } from './readings';

// A base in a rock of her own. The rig comes first: a drill and a bunker
// bolted down from parts out of her hold. Then a shaft, and rooms off it. A
// few metres of rock stop as much radiation as all the air over Earth, so
// people can stay. Only one solid piece will take it: a pile of rubble falls
// in on whoever digs under it.

// ── Parts ──────────────────────────────────────────────────────────────

/**
 * What the outfitters of the belt ask for a pod of parts. It is more than any
 * exchange pays, so nothing is bought here to be sold, and a captain who
 * brought it from the Moon or Mars has saved half.
 */
export const partPrices: Partial<Record<GoodsId, number>> = { machinery: 420, metals: 260, cells: 280, filters: 260, optics: 340, food: 300 };
export const partTowns: TownId[] = ['occator', 'rheasilvia'];
export const sellsParts = (town: TownId | undefined) => !!town && partTowns.includes(town);

export const counted = (goods: GoodsId, pods: number) => pods + ' ' + (pods === 1 ? goodsNames[goods].replace(/(cell|filter|metal)s$/i, '$1') : goodsNames[goods]).toLowerCase();
export const kitWords = (kit: Kit) => goodsIn(kit).map((goods) => counted(goods, kit[goods]!)).join(', ');
export const kitPrice = (kit: Kit) => goodsIn(kit).reduce((n, goods) => n + kit[goods]! * (partPrices[goods] ?? 0), 0);

/** The first room off a new shaft. Miners who live in earn the most, a vault costs the least. */
export const firstRoom = (game: Game): RoomId => (kitPrice(missing(game, rooms.quarters.kit)) <= game.purse ? 'quarters' : 'vault');

export function partsHold(game: Game, kit: Kit) {
  if (!sellsParts(game.call?.town)) return 'Parts are sold by the outfitters at Occator Exchange and Rheasilvia Works.';
  const lacks = missing(game, kit);
  const pods = kitPods(lacks);
  if (!pods) return 'All of it is in the hold.';
  if (pods > freePods(game)) return 'The hold has room for ' + freePods(game) + ' pods, and this is ' + pods + '.';
  const lack = short(game, kitPrice(lacks));
  if (lack) return 'You are ' + cr(lack) + ' short.';
}
/** Buy what a kit still lacks, in one go. */
export function buyParts(game: Game, kit: Kit): Did {
  const hold = partsHold(game, kit);
  if (hold) return no(hold);
  const lacks = missing(game, kit);
  const seller = 'the outfitter at ' + towns[game.call!.town].name;
  let next = game;
  for (const goods of goodsIn(lacks)) next = purchasePods(next, seller, goods, lacks[goods]!, lacks[goods]! * partPrices[goods]!);
  return did(next, 'Aboard for ' + cr(kitPrice(lacks)) + ': ' + kitWords(lacks) + '.');
}

// ── The rig and the rooms ──────────────────────────────────────────────

const deedOf = (game: Game, id: string) => game.deeds.find((d) => d.site === id);
const put = (game: Game, deed: Deed): Game => ({ ...game, deeds: game.deeds.map((d) => (d.site === deed.site ? deed : d)) });
/** Take a kit out of the hold and keep her at the berth while it goes down. */
function unload(game: Game, kit: Kit, what: string): Game {
  let hold = game.hold;
  for (const goods of goodsIn(kit)) hold = unstow(hold, goods, kit[goods]!);
  const hours = loadHours(game, { pods: kitPods(kit), heads: 0 });
  return { ...game, hold, busy: { until: Math.max(game.busy?.until ?? 0, game.at) + hours * HOUR, what } };
}
/** What stands in the way of any work on a rock of hers. */
function groundHold(game: Game, id: string) {
  const s = siteOf(id);
  const deed = deedOf(game, id);
  if (!s || !deed) return 'You hold no deed of ' + (s?.name ?? 'that rock') + '.';
  if (rockUnder(deed)?.region && regions[rockUnder(deed)!.region].comet === 'free') return s.name + ' has not been stopped. Whatever is bolted to it leaves with it.';
  if (!bedUnder(deed)) return s.name + ' is out of the cabinet. The claims office sends builders there.';
  if (!game.inPort || game.world !== s.near) return 'She must lie at ' + worldName(s) + ' to bring the parts down.';
  // Under a seam that is dug out a shaft still reaches deep ore. Rubble has no under.
  if (!bedUnder(deed)!.solid && leftIn(game, deed) <= 0) return s.name + ' is worked out.';
}
const lackWords = (game: Game, kit: Kit) => {
  const lacks = missing(game, kit);
  return kitPods(lacks) ? 'The hold lacks ' + kitWords(lacks) + '.' : undefined;
};

export function rigHold(game: Game, id: string) {
  const ground = groundHold(game, id);
  if (ground) return ground;
  const o = deedOf(game, id)!.outpost;
  if (o) return o.ready > game.at ? 'The rig is going up already.' : 'A rig stands there already.';
  return lackWords(game, RIG);
}
/** Bolt a rig down on a rock of hers. It is an outpost from the hour it stands. */
export function raiseRig(game: Game, id: string): Did {
  const hold = rigHold(game, id);
  if (hold) return no(hold);
  const s = siteOf(id)!;
  const ready = game.at + RIG_HOURS * HOUR;
  const next = unload(game, RIG, 'Bringing the rig down to ' + s.name);
  return did(
    put(next, { ...deedOf(next, id)!, outpost: { ready, pods: 0, at: ready, works: [], seen: windowOf(ready) } }),
    'The rig goes down to ' + s.name + ' in pieces. It stands in ' + spoken(RIG_HOURS * HOUR) + ' and digs by itself from then on.',
  );
}

export type RoomState = 'open' | 'cutting' | 'free' | 'shut';
/** What the page draws of a base: every room with its state and the reason it cannot be begun. */
export function baseOf(game: Game, deed: Deed) {
  const rock = bedUnder(deed);
  if (!rock) return;
  const begun = deed.base?.rooms ?? [];
  const space = roomFor(rock.metres);
  const now = cutting(deed);
  return {
    rock,
    /** Rooms beside the shaft, and how many are begun. */
    space,
    used: begun.filter((r) => r.id !== 'shaft').length,
    full: begun.length > space && !now,
    cutting: now && { ...now, name: rooms[now.id].name, hoursLeft: Math.max(0, (now.ready - game.at) / HOUR) },
    rooms: roomIds.map((id) => {
      const i = begun.findIndex((r) => r.id === id);
      const hold = i < 0 ? roomHold(game, deed.site, id) : undefined;
      const state: RoomState = i >= 0 ? (i < deed.base!.cut ? 'open' : 'cutting') : hold ? 'shut' : 'free';
      return { ...rooms[id], does: roomDoes(game, deed, id), state, hold };
    }),
  };
}
/** Why a room cannot be begun, or nothing. */
export function roomHold(game: Game, id: string, room: RoomId) {
  const ground = groundHold(game, id);
  if (ground) return ground;
  const s = siteOf(id)!;
  const deed = deedOf(game, id)!;
  const rock = bedUnder(deed)!;
  const begun = deed.base?.rooms ?? [];
  if (begun.some((r) => r.id === room)) return s.name + ' has one already.';
  if (!rock.solid) return s.name + ' is a pile of rubble. A room would fall in.';
  if (!deed.outpost || deed.outpost.ready > game.at) return deed.outpost ? 'The rig must stand first.' : 'A rig comes first.';
  const now = cutting(deed);
  if (now) return 'The drill is on the ' + rooms[now.id].name.toLowerCase() + '. One room at a time.';
  if (room !== 'shaft' && !begun.length) return 'The shaft comes first.';
  if (begun.length > roomFor(rock.metres)) return fullHere(id) ?? 'A rock of ' + sizeWords(rock.metres) + ' has no room for more.';
  return lackWords(game, rooms[room].kit);
}
/** Begin a room. It is open when the drill is through, whether she stays or not. */
export function cutRoom(game: Game, id: string, room: RoomId): Did {
  // What was dug and opened so far is reckoned first.
  const settled = settleOutposts(game);
  const hold = roomHold(settled, id, room);
  if (hold) return no(hold);
  const s = siteOf(id)!;
  const { name, kit, hours } = rooms[room];
  const next = unload(settled, kit, 'Bringing parts down to ' + s.name);
  const deed = deedOf(next, id)!;
  const base = deed.base ?? { rooms: [], cut: 0 };
  return did(
    put(next, { ...deed, base: { ...base, rooms: [...base.rooms, { id: room, since: game.at, ready: game.at + hours * HOUR }] } }),
    'The drill turns to the ' + name.toLowerCase() + ' in ' + s.name + '. It is open in ' + spoken(hours * HOUR) + '.',
  );
}
