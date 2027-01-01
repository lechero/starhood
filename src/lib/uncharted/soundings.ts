import { trueReserve } from './claims';
import { credit, mateAt } from './crew';
import { goodsNames } from './goods';
import { note } from './money';
import { groundOf, type Sign } from './rock-veins';
import { nearName, regions, rockOf, surelySolid, type Rock } from './rocks';
import { dayOf, did, no, HOUR, type Did, type Find, type Game, type GoodsId, type Sounding } from './types';
import { spoken } from './readings';

// Her three prospector drones. They fly out from the ship by themselves, so no
// shuttle and no pilot is asked for. Each lands on a sign the scouts marked,
// drives a foot into the ground, strikes it, and listens: an echo that comes
// back early is a vein. Three posts on one rock hear each other as well, and
// then a vein too deep to show on the face is heard too.
//
// What they bring is a map. The core is still what the registrar wants to see,
// but a drill that goes straight to a vein is back in half the time, and the
// more of the rock was heard, the closer the core is read.

/** How many she carries, and the hours from the cradle to the last echo. */
export const DRONES = 3;
export const SOUND_HOURS = 2;
/** Posts on one rock that hear right through it. */
export const CROSS = 3;

const findOf = (game: Pick<Game, 'prospects'>, id: string): Find | undefined => game.prospects?.finds.find((f) => f.id === id);
/** The drones while they are out. */
export const dronesOut = (game: Pick<Game, 'prospects'>): Sounding | undefined => game.prospects?.drones;
/** Places her drones have listened at, by sign. */
const heardAt = (game: Pick<Game, 'prospects'>, rock: Rock) => (findOf(game, rock.id)?.sounded ?? []).filter((n) => n < groundOf(rock).signs.length);

export interface Spot extends Sign {
  n: number;
  /** Only a sign, a drone that listens there now, or what was heard. */
  state: 'sign' | 'out' | 'vein' | 'nothing';
  /** The vein under it, once it is heard. */
  vein?: HeardVein;
}
export interface HeardVein {
  id: number;
  ore: GoodsId;
  depth: number;
  thick: number;
  pods: [low: number, high: number];
  /** The sign over it, or nothing for one that only three posts together can hear. */
  sign?: number;
}
export interface GroundMap {
  rock: Rock;
  spots: Spot[];
  veins: HeardVein[];
  /** Posts that listened, and the part of all the signs that is. */
  heard: number;
  cover: number;
  /** One piece or a pile. Nobody knows until the spin gives it away, a drone listened or a core came up. */
  body?: 'solid' | 'rubble';
  /** What is in the veins together. */
  pods?: [low: number, high: number];
}
/** How far from the truth the pods of a vein may be read off an echo. */
export const echoSpread = (game: Pick<Game, 'crew'>) => (mateAt(game, 'prospector') ? 0.15 : 0.35);

/** What is known of the ground of a rock: the signs, and the veins that were heard. */
export function groundMap(game: Game, id: string): GroundMap | undefined {
  const rock = rockOf(id);
  if (!rock) return;
  const ground = groundOf(rock), sounded = heardAt(game, rock), find = findOf(game, id);
  const out = dronesOut(game)?.rock === id ? dronesOut(game)!.spots : [];
  const assay = rock.site && game.assays[id];
  const veins = ground.veins.flatMap((vein, n): HeardVein[] => {
    if (vein.sign === undefined ? sounded.length < CROSS : !sounded.includes(vein.sign)) return [];
    const real = trueReserve(game, rock.site!) * vein.share, off = echoSpread(game);
    const [low, high] = assay ? [assay.low * vein.share, assay.high * vein.share] : [real * (1 - off), real * (1 + off)];
    const least = Math.max(1, Math.round(low));
    return [{ id: n, ore: vein.ore, depth: vein.depth, thick: vein.thick, sign: vein.sign, pods: [least, Math.max(least, Math.round(high))] }];
  });
  return {
    rock,
    veins,
    spots: ground.signs.map((sign, n) => {
      const vein = veins.find((v) => v.sign === n);
      return { ...sign, n, vein, state: out.includes(n) ? 'out' : vein ? 'vein' : sounded.includes(n) ? 'nothing' : 'sign' };
    }),
    heard: sounded.length,
    cover: sounded.length / ground.signs.length,
    body: sounded.length || find?.cored || surelySolid(rock) ? (rock.solid ? 'solid' : 'rubble') : undefined,
    pods: veins.length ? [veins.reduce((sum, v) => sum + v.pods[0], 0), veins.reduce((sum, v) => sum + v.pods[1], 0)] : undefined,
  };
}
/** The part of the signs on a rock that was listened to. */
export const coverOf = (game: Pick<Game, 'prospects'>, rock: Rock) => heardAt(game, rock).length / groundOf(rock).signs.length;
/** Whether a drill knows where to go. */
export const onVein = (game: Pick<Game, 'prospects'>, rock: Rock) => {
  const sounded = heardAt(game, rock);
  return groundOf(rock).veins.some((v) => (v.sign === undefined ? sounded.length >= CROSS : sounded.includes(v.sign)));
};
/** Every sign was listened to, and there is nothing under any of them. */
export const barren = (game: Pick<Game, 'prospects'>, rock: Rock) => coverOf(game, rock) === 1 && !onVein(game, rock);

/** Where the drones would do most: the strongest signs nobody has listened at. */
export function bestSpots(game: Pick<Game, 'prospects'>, id: string): number[] {
  const rock = rockOf(id);
  if (!rock) return [];
  const sounded = heardAt(game, rock);
  return groundOf(rock).signs.map((_, n) => n).filter((n) => !sounded.includes(n)).slice(0, DRONES);
}

/** Why the drones cannot go to a rock now, or nothing. Without spots it is about the rock alone. */
export function soundHold(game: Game, id: string, spots?: number[]): string | undefined {
  const rock = rockOf(id);
  if (!rock || !findOf(game, id)) return 'That rock is not on the plot.';
  if (game.belt?.look?.kind === 'climb') return 'The drones are up over the plane, looking down.';
  const out = dronesOut(game);
  if (out) return out.rock === id ? 'The drones are down there now.' : 'The drones are on ' + (rockOf(out.rock)?.name ?? 'another rock') + '.';
  if (!bestSpots(game, id).length) return 'The drones have listened at every sign on ' + rock.name + '.';
  const { near } = regions[rock.region];
  if (!game.inPort || game.world !== near) return 'She must lie at ' + nearName(near) + ' to send the drones there.';
  if (!spots) return;
  if (!spots.length) return 'Pick a sign for them to land on.';
  if (spots.length > DRONES) return 'She carries three drones.';
  const sounded = heardAt(game, rock);
  if (new Set(spots).size < spots.length || spots.some((n) => !groundOf(rock).signs[n] || sounded.includes(n))) return 'A drone has listened there already.';
}
const numbers = ['', 'One drone', 'Two drones', 'Three drones'];
/** Send drones to land on signs of a rock and listen. */
export function sound(game: Game, id: string, spots: number[]): Did {
  const hold = soundHold(game, id, spots);
  if (hold) return no(hold);
  const drones: Sounding = { rock: id, spots: [...spots].sort((a, b) => a - b), since: game.at, until: game.at + SOUND_HOURS * HOUR };
  return did({ ...game, prospects: { ...game.prospects!, drones } }, numbers[spots.length] + (spots.length > 1 ? ' are' : ' is') + ' away to ' + rockOf(id)!.name + '. We hear what is under it in ' + spoken(SOUND_HOURS * HOUR) + '.');
}
/** Nothing is out any more: called in, or left behind by a ship that casts off. */
export const dronesHome = (game: Game): Game => (dronesOut(game) ? { ...game, prospects: { ...game.prospects!, drones: undefined } } : game);
export function recallDrones(game: Game): Did {
  const out = dronesOut(game);
  return out ? did(dronesHome(game), 'The drones come back from ' + (rockOf(out.rock)?.name ?? 'the rock') + '. They had not heard enough to say anything.') : no('The drones are in their cradle.');
}

const veinWords = (veins: HeardVein[]) => (veins.length === 1 ? 'one vein' : veins.length + ' veins') + ' of ' + goodsNames[veins[0].ore].toLowerCase();
/** What the map says in a line: the ore and how much of it, or that there was nothing. */
export const mapWord = (map: GroundMap) =>
  map.pods ? veinWords(map.veins)[0].toUpperCase() + veinWords(map.veins).slice(1) + ', ' + map.pods.join(' to ') + ' pods'
    : map.cover === 1 ? 'Nothing under any of its signs' : 'Nothing under ' + (map.heard === 1 ? 'the sign' : 'the ' + map.heard + ' signs') + ' they tried';

/** How close a core is read: closer with a prospector aboard, and with more of the rock on the map. */
export const coreSpread = (game: Pick<Game, 'crew'>, cover = 0) => (mateAt(game, 'prospector') ? 0.1 : 0.3) * (1 - cover / 2);
/** What a core and the echoes together say is in a rock. */
export function read(game: Game, rock: Rock): Game {
  if (!rock.site) return game;
  const real = trueReserve(game, rock.site), spread = coreSpread(game, coverOf(game, rock));
  return { ...game, assays: { ...game.assays, [rock.id]: { day: dayOf(game.at), low: Math.max(1, Math.round(real * (1 - spread))), high: Math.round(real * (1 + spread)) } } };
}
/** Write down what the drones heard, once they have listened long enough. */
export function settleDrones(game: Game): Game {
  const out = dronesOut(game);
  if (!out || out.until > game.at) return game;
  const rock = rockOf(out.rock), before = rock && groundMap(game, out.rock);
  const home = dronesHome(game);
  if (!rock || !before) return home;
  const finds = home.prospects!.finds.map((f) => (f.id === rock.id ? { ...f, sounded: [...new Set([...(f.sounded ?? []), ...out.spots])].sort((a, b) => a - b) } : f));
  let next: Game = credit({ ...home, prospects: { ...home.prospects!, finds } }, 'prospector', 2);
  if (game.prospects!.finds.some((f) => f.id === rock.id && f.cored)) next = read(next, rock);
  const map = groundMap(next, rock.id)!;
  const fresh = map.veins.filter((v) => !before.veins.some((b) => b.id === v.id)), deep = fresh.find((v) => v.sign === undefined);
  return note(
    next,
    'The drones are back from ' + rock.name + '. ' + (fresh.length ? 'They heard ' + veinWords(fresh) + '. ' : 'Nothing but rock where they stood. ') +
      (deep ? (fresh.length > 1 ? 'One of them' : 'It') + ' lies ' + deep.depth + ' m down, with no sign over it. ' : '') +
      (before.body ? '' : map.body === 'solid' ? 'The ground is one solid piece.' : 'The ground is a pile of rubble.'),
  );
}
