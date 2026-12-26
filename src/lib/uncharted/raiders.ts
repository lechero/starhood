import { escapeOdds, fightOdds, tollFor } from '../world/encounters';
import { credit, fightPoints, runPoints } from './crew';
import { listPrice, ownPods, unstow, usedPods } from './goods';
import { book, note } from './money';
import { sheet } from './upgrades';
import { cr, did, no, roll, pick, dayOf, type Did, type Game, type GoodsId, type Meeting } from './types';

// Raiders on the lane: run, fight or pay. A meeting can only happen outside
// patrolled space, and what can be lost is pods, hull points and days.
// Never the ship, and never the save.

/** No raider works inside this distance from the Sun, in AU. */
export const PATROLLED_AU = 1.9;
/** The raiders the game already names. A raider is a courier's hull with guns on it, at 1.2 g. */
export const raiders = [
  { name: 'Hollow Crown', hull: 70, guns: 2, drive: 1.2, word: 'She has been on the Ceres lane since the convoys thinned.' },
  { name: 'Black Kestrel', hull: 70, guns: 2, drive: 1.2, word: 'Down from Jupiter, and a long way from her haven.' },
  { name: 'Cinder Jack', hull: 80, guns: 2, drive: 1.2, word: 'Slow to start a fight and slower to leave one.' },
] as const;
/** A hull that may not be risked further: she limps in and a yard must see her. */
export const LIMP_HULL = 10;

/** What she carries is worth, to somebody who would take it. */
export function holdWorth(game: Game) {
  const cargo = game.hold.reduce((n, lot) => n + lot.pods * (lot.job ? 150 : (listPrice('phobos-yard', lot.goods) ?? listPrice('highport', lot.goods) ?? 100)), 0);
  return cargo + game.cabins.reduce((n, p) => n + p.heads * 200, 0);
}
/** The chance of a meeting in one day outside patrolled space. It rises with the worth of the hold. */
export const meetingChance = (game: Game) => 0.006 + 0.026 * Math.min(1, holdWorth(game) / 3_000);

/** Draw the day's meeting, the same for the same save and day. One meeting a crossing at most. */
export function drawMeeting(game: Game, au: number, forced = false): Game {
  const day = dayOf(game.at);
  if (game.meeting || game.inPort || au < PATROLLED_AU) return game;
  if (game.raids.day >= day) return game;
  let next: Game = { ...game, raids: { ...game.raids, day } };
  if (game.raids.met < 0) return next;
  if (!forced && roll(game.seed, 'raid', day) >= meetingChance(game)) return next;
  const raider = pick(raiders, game.seed, 'raider', day);
  const pay = game.jobs.reduce((n, j) => n + j.pay, 0) + holdWorth(game) * 0.5;
  const meeting: Meeting = { id: 'raid-' + day, raider: raider.name, at: game.at, toll: tollFor(pay), hull: raider.hull };
  // One a crossing: the count goes negative until she reaches a port.
  next = { ...next, meeting, raids: { day, met: -(Math.abs(game.raids.met) + 1) } };
  return note(next, 'A shadow astern. ' + raider.name + ' is coming up from behind. ' + raider.word);
}
/** A port clears the lane for the next crossing. */
export const clearLane = (game: Game): Game => (game.raids.met < 0 ? { ...game, raids: { ...game.raids, met: -game.raids.met } } : game);

const percent = (p: number) => Math.round(p * 100);
const clamp = (p: number) => Math.max(0.05, Math.min(0.95, p));

/** The three answers as the card shows them: the odds, and what makes them. */
export function answers(game: Game, drop = 0) {
  const m = game.meeting;
  if (!m) return undefined;
  const s = sheet(game);
  const raider = raiders.find((r) => r.name === m.raider) ?? raiders[0];
  const top = s.drives.at(-1)!;
  const load = usedPods(game) - drop;
  const runParts: [string, number][] = [
    ['Her drive, ' + top + ' g against ' + raider.drive + ' g', percent(escapeOdds(top, 3)) + (top > raider.drive ? 12 : -10)],
    ['Helm', runPoints(game)],
    ['Load, ' + load + ' pods', -Math.round((10 * load) / s.pods)],
  ];
  if (drop) runParts.push([drop + ' pods dropped astern', Math.min(20, Math.round(drop * 1.5))]);
  if (game.bench.decoys) runParts.push(['Decoys', 6]);
  const run = clamp(runParts.reduce((n, [, p]) => n + p, 0) / 100);
  const us = game.hull + 25 * 2 + (s.mounts - 2) * 18;
  const them = raider.hull + raider.guns * 30;
  const fightParts: [string, number][] = [
    ['Her hull and guns against theirs', percent(fightOdds(us, them)) - 12],
    ...fightPoints(game, s.hullPoints),
  ];
  if (game.bench.belts) fightParts.push(['Spare belts', 5]);
  const fight = clamp(fightParts.reduce((n, [, p]) => n + p, 0) / 100);
  return { meeting: m, raider, run, runParts, fight, fightParts, toll: m.toll, canPay: game.purse >= m.toll };
}

function hurt(game: Game, points: number): Game {
  const hull = Math.max(LIMP_HULL, game.hull - points);
  const next = { ...game, hull };
  return hull === LIMP_HULL && game.hull > LIMP_HULL
    ? note(next, 'Her hull is at ' + LIMP_HULL + ' points. She limps to the next port, and a yard must see her before she casts off again.')
    : next;
}
/** They take a share of what is hers to lose, pods first. */
function plunder(game: Game, share: number): { game: Game; lost: number } {
  let next = game;
  let lost = 0;
  for (const goods of [...new Set(game.hold.filter((l) => !l.job).map((l) => l.goods))] as GoodsId[]) {
    const take = Math.ceil(ownPods(game, goods) * share);
    next = { ...next, hold: unstow(next.hold, goods, take) };
    lost += take;
  }
  return { game: next, lost };
}
function close(game: Game, fought: boolean): Game {
  const met = game.raids.met < 0 ? game.raids.met : -(game.raids.met + 1);
  let next: Game = {
    ...game,
    meeting: undefined,
    raids: { ...game.raids, met },
    jobs: fought ? game.jobs.map((j) => (j.loaded ? { ...j, fought: true } : j)) : game.jobs,
    tally: { ...game.tally, meetings: game.tally.meetings + 1 },
  };
  next = credit(credit(next, 'tactical', 1), 'gunner', 1);
  return next;
}

export function run(game: Game, drop = 0): Did {
  const a = answers(game, drop);
  if (!a) return no('Nobody is astern.');
  let next = game;
  if (drop) {
    let left = drop;
    for (const lot of game.hold.filter((l) => !l.job)) {
      const take = Math.min(left, lot.pods);
      next = { ...next, hold: unstow(next.hold, lot.goods, take) };
      left -= take;
    }
  }
  if (game.bench.decoys) next = { ...next, bench: { ...next.bench, decoys: next.bench.decoys - 1 } };
  const clear = roll(game.seed, a.meeting.id, 'run', drop) < a.run;
  if (clear) return did(note(close(next, false), 'Clear of ' + a.raider.name + '.'), 'She gets clear. ' + a.raider.name + ' falls astern and gives it up.' + (drop ? ' ' + drop + ' pods are gone.' : ''));
  const points = 12 + Math.floor(roll(game.seed, a.meeting.id, 'hit') * 10);
  const taken = plunder(hurt(next, points), 1 / 3);
  return did(
    note(close(taken.game, false), a.raider.name + ' caught her.'),
    'They catch her. ' + points + ' hull points and ' + taken.lost + ' pods are lost before they let her go.',
  );
}
export function fight(game: Game): Did {
  const a = answers(game);
  if (!a) return no('Nobody is astern.');
  let next = game;
  if (game.bench.belts) next = { ...next, bench: { ...next.bench, belts: next.bench.belts - 1 } };
  const won = roll(game.seed, a.meeting.id, 'fight') < a.fight;
  if (won) {
    const points = 4 + Math.floor(roll(game.seed, a.meeting.id, 'scratch') * 8);
    const salvage = 150 + Math.round(roll(game.seed, a.meeting.id, 'salvage') * 5) * 50;
    next = book(hurt(next, points), 'Toll', 'Salvage from ' + a.raider.name, salvage);
    return did(note(close(next, true), a.raider.name + ' was driven off.'), a.raider.name + ' breaks off. It cost ' + points + ' hull points, and what she left behind sold for ' + cr(salvage) + '.');
  }
  const points = 20 + Math.floor(roll(game.seed, a.meeting.id, 'hit') * 14);
  const taken = plunder(hurt(next, points), 0.5);
  return did(
    note(close(taken.game, true), a.raider.name + ' had the better of it.'),
    'They have the better of it. ' + points + ' hull points and ' + taken.lost + ' pods are lost.',
  );
}
export function payToll(game: Game): Did {
  const a = answers(game);
  if (!a) return no('Nobody is astern.');
  if (a.canPay) {
    const next = book(game, 'Toll', 'Toll to ' + a.raider.name, -a.toll);
    return did(note(close(next, false), 'Paid ' + a.raider.name + ' and went on.'), 'Paid ' + cr(a.toll) + '. They leave.');
  }
  const taken = plunder(book(game, 'Toll', 'Toll to ' + a.raider.name, -game.purse), 0.5);
  return did(
    note(close(taken.game, false), a.raider.name + ' took what there was.'),
    'The purse does not cover it. They take the ' + cr(game.purse) + ' there is and ' + taken.lost + ' pods.',
  );
}
