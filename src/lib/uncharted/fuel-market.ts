import { swingsAt } from './market';
import type { Moved } from './fuel-types';
import { towns } from './towns';
import { DAY, roll, type Game, type TownId } from './types';

// Every port has tanks, and what is in them makes the price at the hose. A
// convoy fills up, an ice fleet comes in late, a power keeps its reserve: the
// level falls, and fuel is dearer until the tanks are full again. Near Earth
// that is a few credits. Past the belt it is half the price.
//
// The market opens with a company. Until then a captain pays what is on the
// board, and that is how the first chapters are weighed. All of it follows from
// the save and the day, so a forecast knows it too. What we take or bring is
// the only thing that is written down.
//
// One scale for all of it: a pod of propellant on a tanker counts as a tonne at
// the hose. A rule of this game, and not of physics.

/** Tonnes the tanks of a port hold, and how far its price goes up when they are empty. */
export const portTanks: Record<TownId, { holds: number; sway: number }> = {
  highport: { holds: 12_000, sway: 0.1 },
  shackleton: { holds: 20_000, sway: 0.08 },
  'phobos-yard': { holds: 6_000, sway: 0.18 },
  occator: { holds: 8_000, sway: 0.34 },
  ishtar: { holds: 3_000, sway: 0.14 },
  terminator: { holds: 3_000, sway: 0.18 },
  rheasilvia: { holds: 1_500, sway: 0.38 },
  'psyche-deep': { holds: 900, sway: 0.5 },
  'pallas-freehold': { holds: 900, sway: 0.44 },
  callisto: { holds: 1_800, sway: 0.44 },
  titan: { holds: 1_800, sway: 0.42 },
  titania: { holds: 900, sway: 0.5 },
  triton: { holds: 600, sway: 0.52 },
  pluto: { holds: 240, sway: 0.55 },
};
/** How full the tanks of a port are on a day like any other. */
export const USUAL = 0.6;
/** The share of its sway a price comes down by when the tanks are full to the brim. */
const DOWN = 0.8;

type Row = [name: string, word: string];
/** What empties the tanks of a port, and what fills them. */
export const tankNews: Record<TownId, { low: Row[]; high: Row[] }> = {
  highport: {
    low: [['a race round the Moon', 'Forty yachts filled up on Friday. None of them has a use.']],
    high: [['a convoy that did not come', 'The fuel was ready, the band was ready, and the convoy went by way of Venus.']],
  },
  shackleton: {
    low: [['a mirror that came down', 'The mirror at the rim lights the splitters. It is being picked up with a broom.']],
    high: [['a deep vein in the crater', 'Shackleton makes more than it can sell, and says so on a banner.']],
  },
  'phobos-yard': {
    low: [['a reserve for the navy yard', 'The Commonwealth wants two months of it in hand. It does not say for what.']],
    high: [['three refits that were put off', 'The ships were to leave with full tanks. They are to leave next spring.']],
  },
  occator: {
    low: [['a reserve for the Water Company', 'The Company fills its own tankers first. It has always been like that, and always will.']],
    high: [['a record at the iceworks', 'Ahuna split more ice than ever before. The night shift got a cake.']],
  },
  ishtar: {
    low: [['weather on the raft', 'The still is turned off when the raft leans. It has been leaning.']],
    high: [['thick clouds', 'The still drinks the clouds, and they are having a good month.']],
  },
  terminator: {
    low: [['a furnace that drank it', 'The foundry ran on propellant for a week. It was quicker than asking.']],
    high: [['a tanker that missed the town', 'She waited where it had been, and sold everything when it came round again.']],
  },
  rheasilvia: {
    low: [['ore ships bound in', 'Eleven of them, full to the hatches, and every one wants to go home.']],
    high: [['a strike in the ore docks', 'No ore ships leave, so nobody fills up. Halden is reading the contract again.']],
  },
  'psyche-deep': {
    low: [['raiders on the lane', 'Two tankers turned back. The third one did not write.']],
    high: [['a prize that was brought in', 'Ironvale caught a tanker with somebody else’s name on her. Nobody has asked for her.']],
  },
  'pallas-freehold': {
    low: [['a quiet departure', 'Somebody filled nine ships in one night, and wanted no receipt.']],
    high: [['a tanker without papers', 'She came in by night. The price is good, and the questions are short.']],
  },
  callisto: {
    low: [['a storm round Jupiter', 'The ice sledges stay indoors while the belts are up. So does everybody.']],
    high: [['the League’s summer works', 'Four moons sent their young people to cut ice. They were thorough.']],
  },
  titan: {
    low: [['a dry pump', 'The sea went down a hand, and the pump stands on the beach.']],
    high: [['high tide at the pumps', 'Saturn pulls, the sea comes up, and the pumps need not reach for it.']],
  },
  titania: {
    low: [['a pump in pieces', 'It lies on the long table, in the right order. Dinner is late.']],
    high: [['a skimmer crew with time', 'They were waiting for a part, and filled every tank to have something to do.']],
  },
  triton: {
    low: [['a long ship casting off', 'She took all there was. She will be back in nine years.']],
    high: [['a warm month', 'It was minus two hundred and thirty. The melters hardly had to help.']],
  },
  pluto: {
    low: [['a ship that filled up', 'One ship. That is all it takes here.']],
    high: [['a careful winter', 'The wardens turned the lamp down and saved a spoonful every night.']],
  },
};
/** What happens anywhere. */
const common: { low: Row[]; high: Row[] } = {
  low: [
    ['a convoy that filled up', 'Nine ships, one hose, and all of them in a hurry.'],
    ['a late ice fleet', 'The splitters have nothing to split. The crew plays cards.'],
    ['a tank out of use', 'It is being scrubbed. They found a boot in it, and nobody is short of one.'],
  ],
  high: [
    ['two tankers in one week', 'Each of them had been told that she was the only one.'],
    ['a dead month', 'Hardly a ship has called, and the tanks fill up by themselves.'],
  ],
};
const rowsOf = (town: TownId, way: Way) => [...tankNews[town][way], ...common[way]];

type Way = 'low' | 'high';
/** One of each in so many days, how likely, how long it lasts, and how far the level moves, as a share of the tanks. */
const course = {
  low: { every: 95, chance: 0.8, least: 30, more: 30, from: 0.28, to: 0.5 },
  high: { every: 125, chance: 0.75, least: 25, more: 25, from: 0.2, to: 0.34 },
} as const;
export interface TankEvent { town: TownId; way: Way; name: string; word: string; by: number; from: number; until: number }

const kept = new Map<string, TankEvent | null>();
function event(seed: number, town: TownId, way: Way, n: number): TankEvent | null {
  const key = seed + '/' + town + '/' + way + '/' + n;
  let one = kept.get(key);
  if (one !== undefined) return one;
  const c = course[way], dice = (what: string) => roll(seed, 'tanks', town, way, n, what);
  if (n < 0 || dice('is') >= c.chance) one = null;
  else {
    const list = rowsOf(town, way);
    const [name, word] = list[(Math.floor(roll(seed, 'tanks', town, way) * list.length) + n) % list.length];
    const days = c.least + Math.floor(dice('days') * c.more), from = n * c.every + Math.floor(dice('from') * (c.every - days));
    one = { town, way, name, word, by: (way === 'low' ? -1 : 1) * (c.from + (c.to - c.from) * dice('by')), from: from * DAY, until: (from + days) * DAY };
  }
  if (kept.size > 20_000) kept.clear();
  kept.set(key, one);
  return one;
}
const ways: Way[] = ['low', 'high'];
type Of = Pick<Game, 'seed' | 'company' | 'at'>;
/** Nobody moves a price before there is a company. */
export const fuelOpen = (game: Pick<Game, 'company'>, at: number) => !!game.company && at >= game.company.since;
/** What goes on at the tanks of a port. */
export function tankEvents(game: Of, town: TownId, at = game.at): TankEvent[] {
  if (!fuelOpen(game, at)) return [];
  return ways.flatMap((way) => {
    const one = event(game.seed, town, way, Math.floor(at / (course[way].every * DAY)));
    return one && one.from >= game.company!.since && one.from <= at && at < one.until ? [one] : [];
  });
}
/** It comes quickly, and goes slowly. */
const shape = (one: TankEvent, at: number) => { const x = (at - one.from) / (one.until - one.from); return x < 0.1 ? x / 0.1 : (1 - x) / 0.9; };

/** A port evens out what we did to its tanks in two months. */
const FORGETS = 60 * DAY;
/** Tonnes we brought to the tanks of a port, or took away, as far as it still shows. */
export function movedAt(game: Of, town: TownId, at = game.at) {
  const mark: Moved | undefined = game.company?.fuel?.moved?.[town];
  return mark ? mark.t * Math.max(0, 1 - Math.max(0, at - mark.at) / FORGETS) : 0;
}
/** Put so many tonnes into the tanks of a port, or take them out. */
export function moveFuel(game: Game, town: TownId, t: number, at = game.at): Game {
  const c = game.company;
  if (!c || !fuelOpen(game, at) || Math.abs(t) < 0.5) return game;
  const most = portTanks[town].holds, now = Math.max(-most, Math.min(most, movedAt(game, town, at) + t));
  return { ...game, company: { ...c, fuel: { ...c.fuel, moved: { ...c.fuel?.moved, [town]: { t: Math.round(now), at } } } } };
}
/** Something on the exchange that has to do with fuel moves the tanks as well: a cold winter, a siege, a good month at the still. */
const swung = (game: Of, town: TownId, at: number) => swingsAt(game, town, at).filter((s) => s.goods.includes('propellant'));
const clamp = (n: number) => Math.max(0.02, Math.min(1, n));
function levelAt(game: Of, town: TownId, at: number, swings: boolean) {
  let level = USUAL + movedAt(game, town, at) / portTanks[town].holds;
  for (const one of tankEvents(game, town, at)) level += one.by * shape(one, at);
  if (swings) for (const one of swung(game, town, at)) level -= (one.by - 1) * USUAL;
  return clamp(level);
}
/** How full the tanks of a port are, from nothing to one. */
export const tankLevel = (game: Of, town: TownId, at = game.at) => (fuelOpen(game, at) ? levelAt(game, town, at, true) : USUAL);
/** What a price at a level is multiplied by. */
export const priceBy = (town: TownId, level: number) => 1 + portTanks[town].sway * (level < USUAL ? (USUAL - level) / USUAL : (-DOWN * (level - USUAL)) / (1 - USUAL));
/** What a tonne costs at the hose of a port on a day. Without a game it is what the board says on a quiet day. */
export const hosePrice = (town: TownId, game?: Of, at = game?.at ?? 0) =>
  (game && fuelOpen(game, at) ? Math.round(towns[town].fuelPerTonne * priceBy(town, tankLevel(game, town, at))) : towns[town].fuelPerTonne);
/** What the tanks do to a pod of propellant on the exchange. What the exchange knows by itself is not counted twice. */
export const tankBy = (game: Of, town: TownId, at = game.at) => (fuelOpen(game, at) ? priceBy(town, levelAt(game, town, at, false)) : 1);

export interface TankRead {
  town: TownId;
  level: number;
  /** Tonnes in the tanks, and what they hold. */
  has: number;
  holds: number;
  price: number;
  usual: number;
  /** How far from the usual price, in hundredths. */
  off: number;
  /** Why, in a few words and in a sentence, and until when. Nothing on a quiet day. */
  name?: string;
  word?: string;
  until?: number;
}
/** What the harbour office shows of its tanks. */
export function tanksAt(game: Of, town: TownId, at = game.at): TankRead {
  const level = tankLevel(game, town, at), { holds } = portTanks[town], usual = towns[town].fuelPerTonne, price = hosePrice(town, game, at);
  const ours = movedAt(game, town, at) / holds, dear = level < USUAL;
  // What weighs most of everything that pulls the price the way it went.
  const causes = [
    ...tankEvents(game, town, at).map((e) => ({ by: e.by * shape(e, at), name: e.name, word: e.word, until: e.until as number | undefined })),
    ...(fuelOpen(game, at) ? swung(game, town, at).map((s) => ({ by: -(s.by - 1) * USUAL, name: s.name, word: s.word, until: s.until as number | undefined })) : []),
    { by: ours, ...(ours < 0 ? { name: 'what we took', word: 'We filled up here ourselves, and it shows.' } : { name: 'what we brought', word: 'Our own tankers were here, and it shows.' }), until: undefined },
  ].filter((c) => (dear ? c.by < -0.02 : c.by > 0.02)).sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  const why = Math.abs(level - USUAL) > 0.02 ? causes[0] : undefined;
  return { town, level, has: Math.round(level * holds), holds, price, usual, off: Math.round((price / usual - 1) * 100), ...(why ? { name: why.name, word: why.word, until: why.until } : {}) };
}

/** Tanks a captain has to be able to pay for before a dear day counts for them. */
const EASY_KG = 60_000;
/** What a captain pays for a tonne. Nobody is left at a berth by a price: with a light purse it is what the board says on a quiet day, and never more. */
export function captainPays(game: Of & Pick<Game, 'purse'>, town: TownId) {
  const list = towns[town].fuelPerTonne, now = hosePrice(town, game);
  return now > list && game.purse < (now * EASY_KG) / 1000 ? list : now;
}
