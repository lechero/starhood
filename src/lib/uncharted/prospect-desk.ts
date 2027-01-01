import { hoursLeft } from './game';
import { goodsNames } from './goods';
import { coreHold, coreHours, fileFee, findsAt, type FindRow } from './prospecting';
import { signs, type SignKind } from './rock-veins';
import { surelySolid } from './rocks';
import { barren, bestSpots, DRONES, dronesOut, groundMap, onVein, soundHold, SOUND_HOURS, type GroundMap } from './soundings';
import { cr, type Game } from './types';

// The prospecting desk: one rock, from the signs the scouts marked to the day
// it is filed. This says how far she is with it, what Pip makes of it and what
// the keys do. The screen only draws it.

/** The four steps, in order. */
export const deskSteps = ['Scan', 'Drones', 'Core', 'File'] as const;
export type DeskMove = 'sound' | 'core' | 'file' | 'next' | 'skip' | 'watch';
export interface DeskKey {
  move: DeskMove;
  label: string;
  /** The signs the drones go to. */
  spots?: number[];
  /** Why it cannot be done now. */
  hold?: string;
}
export interface Desk {
  find: FindRow;
  map: GroundMap;
  /** The step that is next, by its place in the list. Past the last one the rock is hers. */
  step: number;
  says: string;
  main?: DeskKey;
  other?: DeskKey;
  /** Whether a sign can be picked for a drone to land on. */
  picking: boolean;
}

/** The rocks the desk can show here, those with something left to find out first. */
export const deskRocks = (game: Game) => {
  const open = game.inPort ? findsAt(game, game.world).filter((find) => !find.filed) : [];
  const idle = (find: FindRow) => Number(find.cored ? !find.rock.site : barren(game, find.rock));
  return open.sort((a, b) => idle(a) - idle(b));
};
/** Signs picked for the drones, as far as they still stand for something. Pip picks the best until there is a vein to drill. */
export const landing = (game: Game, id: string, picked?: number[]) => {
  const map = groundMap(game, id), open = map?.spots.filter((s) => s.state === 'sign').map((s) => s.n) ?? [];
  return picked ? picked.filter((n) => open.includes(n)).slice(0, DRONES) : map?.veins.length || findsAt(game, game.world).some((f) => f.id === id && f.cored) ? [] : bestSpots(game, id);
};
/** Pick a sign or leave it out. A fourth one takes the place of the last. */
export const pickSign = (picked: number[], n: number) => (picked.includes(n) ? picked.filter((m) => m !== n) : [...picked.slice(0, DRONES - 1), n]);

const count = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const listed = (words: string[]) => (words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1));
const spin = (hours: number) => (hours < 1 ? Math.round(hours * 60) + ' minutes' : hours + ' hours');

function pipSays(game: Game, find: FindRow, map: GroundMap, now: number): string {
  const { rock } = map, craft = game.craft.find((c) => c.away?.task === 'core' && c.away.site === rock.id);
  if (dronesOut(game)?.rock === rock.id) return 'Each of them hits the ground and listens. An echo that is back early comes from a vein.';
  if (craft) return craft.name + ' is down there for the core. Back in ' + hoursLeft(craft.away!.until - now) + '.';
  if (find.filed) return rock.name + ' is ours, Captain.';
  const body = map.body === 'solid' ? 'It’s one solid piece, so we can build in it.' : 'It’s a pile of rubble. We can dig there, but nobody can live in it.';
  if (find.cored) {
    if (!rock.site) return 'The core is plain rock from end to end. Let’s look at another one.';
    const { low, high } = game.assays[rock.id];
    return 'The core says ' + low + ' to ' + high + ' pods of ' + goodsNames[rock.site.ore].toLowerCase() + '. ' + body + ' File it and it’s ours.';
  }
  if (map.veins.length) {
    const deep = map.veins.some((v) => v.sign === undefined);
    return 'I hear ' + (map.veins.length === 1 ? 'a vein' : count[map.veins.length] + ' veins') + ' of ' + goodsNames[map.veins[0].ore].toLowerCase() + ', ' + map.pods!.join(' to ') + ' pods' +
      (deep ? ', and one of them has no sign over it' : '') + '. ' + body + ' The drill knows where to go now.';
  }
  const left = map.spots.length - map.heard;
  if (map.heard) return left ? 'Only rock under ' + (map.heard === 1 ? 'that sign' : 'those signs') + (map.body === 'rubble' ? ', and it’s a pile of rubble' : '') + '. There ' + (left === 1 ? 'is one left' : 'are ' + count[left] + ' left') + ' to try.' : 'Nothing under any of its signs. We leave this one, Captain.';
  const strong = [...new Set(map.spots.filter((s) => s.strength === 3).map((s) => s.kind))].map((kind: SignKind) => signs[kind].name.toLowerCase());
  return capital(count[map.spots.length]) + ' signs on ' + rock.name + '. Some are ore and some are nothing. ' +
    (strong.length ? 'The strong ones say ' + listed(strong) + '. ' : 'None of them is strong. ') +
    (surelySolid(rock) ? 'It turns once in ' + spin(rock.spin) + ', so it’s one solid piece.' : 'It turns slowly, so it may be a pile of rubble. The drones will hear that too.');
}

/** The signs in the order they are read: what was found, what can still be tried, and what was nothing. */
export const readSigns = (map: GroundMap) => {
  const rank = { vein: 0, out: 1, sign: 2, nothing: 3 };
  return [...map.spots].sort((a, b) => rank[a.state] - rank[b.state] || a.n - b.n);
};
/** The desk of one rock, or nothing when it is not on the plot here. `picked` are the signs the drones would land on. */
export function deskOf(game: Game, id: string, picked: number[], office: boolean, now = game.at): Desk | undefined {
  const find = findsAt(game, game.world).find((f) => f.id === id), map = find && groundMap(game, id);
  if (!find || !map || !game.inPort) return;
  const { rock } = map, out = dronesOut(game), vein = onVein(game, rock), best = bestSpots(game, id), left = best.length;
  // With a vein to drill, or a core aboard, more drones are only a thought: they go where it helps most.
  const spots = picked.length || !(vein || find.cored) ? picked : best;
  const coring = game.craft.find((c) => c.away?.task === 'core' && c.away.site === id);
  const drones: DeskKey | undefined = left
    ? { move: 'sound', spots, label: (spots.length ? 'Land ' + count[spots.length] + (map.heard ? ' more' : spots.length === 1 ? ' drone' : ' drones') : 'Land the drones') + ' · ' + SOUND_HOURS + ' h', hold: soundHold(game, id, spots) }
    : undefined;
  const core: DeskKey = { move: 'core', label: (vein ? 'Take a core' : 'Core it blind') + ' · ' + coreHours(game, rock) + ' h', hold: coreHold(game, id) };
  const others = deskRocks(game).filter((f) => f.id !== id && !(f.cored ? !f.rock.site : barren(game, f.rock)));
  const next: DeskKey | undefined = others.length ? { move: 'next', label: 'Next: ' + others[0].rock.name } : undefined;
  const keys = (): Pick<Desk, 'main' | 'other' | 'step'> => {
    if (out?.rock === id) return { step: 1, main: { move: 'skip', label: 'Skip ahead' } };
    if (coring) return { step: 2, main: { move: 'watch', label: 'Watch ' + coring.name } };
    if (find.filed) return { step: 4, main: { move: 'watch', label: 'Look at it' } };
    if (find.cored) return rock.site
      ? { step: 3, main: { move: 'file', label: 'File it · ' + cr(fileFee(rock)), hold: office ? undefined : 'It is filed at a claims office.' }, other: drones }
      : { step: 2, main: next };
    if (vein) return { step: 2, main: core, other: drones };
    // Every sign was tried and there is nothing: a core would only say the same.
    return drones ? { step: 1, main: drones, other: core } : { step: 2, main: next, other: core };
  };
  return { find, map, says: pipSays(game, find, map, now), picking: !!left && !find.filed && !coring && !soundHold(game, id), ...keys() };
}
