import type { Course } from '../flight/navigation';
import { exposedSeconds, thermalProfile, type Plume } from './thermal';
import { escapeOdds, tollFor } from '../world/encounters';
import { leading, ledAfter, ledLure, ledToll } from './convoy-lead';
import { cover } from './convoys';
import { credit, fightPoints, runPoints } from './crew';
import { listPrice, ownPods, unstow, usedPods } from './goods';
import { loaded } from './equipment';
import { book, note } from './money';
import { towns } from './towns';
import { sheet } from './upgrades';
import { settleOutposts } from './outposts';
import { RAIDER_DAYS, abroad, raiders } from './raider-crews';
import { cr, did, no, roll, dayOf, DAY, type Did, type Game, type GoodsId, type Meeting, type TownId } from './types';
import { crewSay, say } from './words';

// Raiders on the lane: run, fight or pay. A meeting can only happen outside
// patrolled space, and what can be lost is pods, hull points and days.
// Never the ship, and never the save.

/** No raider works inside this distance from the Sun, in AU. */
export const PATROLLED_AU = 1.9;
export { RAIDER_DAYS, abroad, raiders };
/** A hull that may not be risked further: she limps in and a yard must see her. */
export const LIMP_HULL = 10;
/** What the tug asks for bringing in a ship on 10 hull points. Less than the smallest toll. */
export const TOW_FEE = 120;

/** What she carries is worth, to somebody who would take it. */
export function holdWorth(game: Game) {
  const cargo = game.hold.reduce((n, lot) => n + lot.pods * (lot.job ? 150 : (listPrice('phobos-yard', lot.goods) ?? listPrice('highport', lot.goods) ?? 100)), 0);
  return cargo + game.cabins.reduce((n, p) => n + p.heads * 200, 0);
}
/**
 * How likely a meeting is for each AU she moves away from or toward the Sun
 * outside patrolled space. It rises with the worth of the hold: 0.15 with
 * nothing aboard, 0.8 with 3,000 cr or more. Counted by the distance and not
 * by the day. A persistent infrared trace adds to that distance.
 * Mars to Ceres is 0.87 AU of it, about an even chance with a full hold.
 */
export function meetingChance(game: Game) {
  // Encounters are drawn once a day. A pulse leaves a bearing for the
  // next watch even when the two-minute return has faded by the draw.
  const exposed = game.lastSweep !== undefined && game.at - game.lastSweep < DAY;
  const rate = 0.15 + 0.65 * Math.min(1, holdWorth(game) / 3_000) + (game.radar ? 0.1 : 0) + (exposed ? 0.2 : 0);
  // Our own convoy beside us is what they see first.
  return (game.quiet ? rate * QUIET_RISK : rate) * ledLure(game);
}
/** What is left of the risk when she runs quiet: lamps out, transponder off, radiators edge on to the lane. */
export const QUIET_RISK = 0.6;
/** The cutters screen two thirds of the exposure. If a raider gets
 * through, one covers our escape while the other brings her guns to bear. */
export const escortPoints = 15;
export const storyRaider = (game: Game, au: number) =>
  game.story?.chapter === 4 && game.tally.meetings === 0 && au > PATROLLED_AU + 0.15;
export const laneRisk = (rate: number, exposedAU: number, protectedLane: boolean) =>
  1 - Math.exp(-rate * exposedAU / (protectedLane ? 3 : 1));
/** The share of trips between two ports on which a raider picks up her trail, for the hold she has. The story's first one always comes. */
export function trailRisk(game: Game, from: TownId, to: TownId) {
  const out = Math.abs(Math.max(PATROLLED_AU, towns[to].au) - Math.max(PATROLLED_AU, towns[from].au));
  if (!out) return 0;
  const told = game.story && game.story.chapter <= 4 && !game.tally.meetings && !game.tally.visited.includes('occator') && towns[to].au > PATROLLED_AU;
  return told ? 1 : laneRisk(meetingChance(game), out, false);
}
/** What is said of it before she leaves. Nothing for a trip the cutters watch over from end to end. */
export function trailWords(game: Game, from: TownId, to: TownId) {
  const risk = trailRisk(game, from, to);
  if (!risk) return;
  return 'Patrols stop at ' + PATROLLED_AU + ' AU. ' + (risk === 1 ? 'Expect a raider on our trail past it.' : 'Past it a raider finds our trail on ' + Math.max(1, Math.round(risk * 10)) + ' trips in 10.');
}
const beyond = (au: number) => Math.max(PATROLLED_AU, au);

/** An exposed day on hot radiators adds the same risk as another 0.04 AU
 * of unescorted travel. Use the same daily interval for quotes and flight. */
export function thermalDistance(course: Course | undefined, rating: Plume, until: number) {
  if (!course) return 0;
  const { visible } = thermalProfile(course, rating, until);
  return .04 * exposedSeconds(course, visible, PATROLLED_AU, until - DAY, until) / DAY;
}

/** Draw the day's meeting, the same for the same save and day. One meeting a crossing at most. */
export function drawMeeting(game: Game, au: number, forced = false, course?: Course): Game {
  const day = dayOf(game.at);
  if (game.meeting || game.hunt || game.inPort) return game;
  if (game.raids.day >= day) return game;
  // How far she has moved outside the patrol line since the last draw.
  const moved = Math.abs(beyond(au) - beyond(game.raids.au ?? au));
  let next: Game = { ...game, raids: { ...game.raids, day, au } };
  if (au < PATROLLED_AU) return next;
  if (game.raids.met < 0) return next;
  const distance = moved + (course ? thermalDistance(course, sheet(game).plume, day * DAY) : 0);
  const guard = cover(game);
  const draw = roll(game.seed, 'raid', day);
  if (!forced && draw >= laneRisk(meetingChance(game), distance, false)) return next;
  if (!forced && guard && draw >= laneRisk(meetingChance(game), distance, true)) {
    return note(next, guard.lead + ' turned ' + abroad(game, day).name + ' away from our convoy.', 'Pip');
  }
  const raider = abroad(game, day);
  const pay = game.jobs.reduce((n, j) => n + j.pay, 0) + holdWorth(game) * 0.5;
  const meeting: Meeting = { early: true, id: 'raid-' + day, raider: raider.name, at: game.at, toll: tollFor(pay) + ledToll(game), hull: raider.hull };
  // One a crossing: the count goes negative until she reaches a port.
  next = { ...next, meeting, raids: { day, au, met: -(Math.abs(game.raids.met) + 1) } };
  return crewSay(note(next, say.log('shadow')), 'shadow');
}
/** A port clears the lane for the next crossing. */
export const clearLane = (game: Game): Game =>
  game.raids.met < 0 || game.raids.au !== undefined ? { ...game, raids: { day: game.raids.day, met: Math.abs(game.raids.met) } } : game;

const percent = (p: number) => Math.round(p * 100);
/**
 * Her side against theirs, in points on the card, before the crew is counted.
 * It follows the fight as it is flown without a screen (`scripts/uncharted-battle.ts`,
 * 40 fights a fit against Cold Tithe): 65% with her starting fit and an officer
 * of skill 2 at Tactical, and every fight with 100 hull points and a third mount.
 */
export const fightBase = (us: number, them: number) => Math.round((67 * us) / them) - 2;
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
  const guard = m.site ? undefined : cover(game);
  if (guard) runParts.push([guard.wing + ' covers our escape', escortPoints]);
  const run = clamp(runParts.reduce((n, [, p]) => n + p, 0) / 100);
  const us = game.hull + 25 * 2 + (s.mounts - 2) * 18;
  const them = raider.hull + raider.guns * 30;
  const fightParts: [string, number][] = [
    ['Her hull and guns against theirs', fightBase(us, them)],
    ...fightPoints(game, s.hullPoints),
  ];
  if (game.equipment?.rail) fightParts.push(['Light rail turret', 7]);
  if (loaded(game)) fightParts.push(['Missile salvo', 10]);
  if (game.bench.belts) fightParts.push(['Spare gun ammunition', 5]);
  if (guard) fightParts.push([guard.lead + ' returns fire', escortPoints]);
  const fight = clamp(fightParts.reduce((n, [, p]) => n + p, 0) / 100);
  return { meeting: m, raider, run, runParts, fight, fightParts, toll: m.toll, canPay: game.purse >= m.toll };
}

export type Answer = 'pay' | 'fight' | 'run';
/** From these odds on Pip would fight for the bunker, while her hull can take the worst of a lost fight. */
export const SURE_FIGHT = 0.7;
/** The three answers to jumpers at a claim, the one Pip would give first. Only a toll or a won fight keeps the bunker. */
export function counsel(game: Game, drop = 0): Answer[] {
  const a = answers(game, drop);
  if (!a) return [];
  if (a.fight >= SURE_FIGHT && game.hull - LOST_HULL[1] > LIMP_HULL) return ['fight', 'pay', 'run'];
  if (a.canPay) return ['pay', 'fight', 'run'];
  return a.fight > a.run ? ['fight', 'run', 'pay'] : ['run', 'fight', 'pay'];
}

export function hurt(game: Game, points: number): Game {
  const hull = Math.max(LIMP_HULL, game.hull - points);
  if (hull === game.hull) return game;
  const next = { ...game, hull };
  return hull === LIMP_HULL && game.hull > LIMP_HULL
    ? note({ ...next, towed: true }, say.log('limping', { hull: LIMP_HULL, fee: cr(TOW_FEE) }))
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
/**
 * The meeting is over. `held` says she kept them off: a fight won or a toll
 * paid. For jumpers at a claim that decides the bunker: held, it is
 * untouched. Otherwise they take their share of it (`outposts.ts`).
 */
function close(game: Game, fought: boolean, held = false, spared = held): Game {
  const site = game.meeting?.site;
  // Jumpers are met at the berth: the lane's count of one meeting a crossing is left as it was.
  const met = site ? game.raids.met : game.raids.met < 0 ? game.raids.met : -(game.raids.met + 1);
  let next: Game = {
    ...game,
    meeting: undefined,
    raids: { ...game.raids, met },
    jobs: fought || game.meeting?.skirmish?.shot ? game.jobs.map((j) => (j.loaded ? { ...j, fought: true } : j)) : game.jobs,
    tally: { ...game.tally, meetings: game.tally.meetings + 1 },
  };
  next = credit(credit(next, 'tactical', 1), 'gunner', 1);
  if (!site) return ledAfter(next, game.meeting?.id ?? '', spared);
  if (held) next = { ...next, jumps: next.jumps?.map((j) => (j.id === game.meeting!.id ? { ...j, end: fought ? ('driven' as const) : ('paid' as const) } : j)) };
  return settleOutposts(next);
}
/** What became of the bunker, when they had come for a claim, or of the convoy behind us. */
function bunkerWord(before: Game, after: Game) {
  const led = leading(before), now = led && leading(after);
  if (led && now && now.lost > led.lost) return ' Then they turned to ' + led.name + ', and took ' + (now.lost - led.lost) + ' pods.';
  const jump = before.meeting?.site ? after.jumps?.find((j) => j.id === before.meeting!.id) : undefined;
  if (!jump) return '';
  return jump.end === 'lost' ? ' They take ' + jump.lost + ' pods from the bunker.' : ' The bunker is untouched.';
}

/** She lost us before she ever had us. It counts as a raider met: one a crossing, and the crew learns from it. */
export function shakeOff(game: Game): Game {
  if (!game.hunt) return game;
  const next = close({ ...game, meeting: game.hunt.meeting, hunt: undefined }, false, false, true);
  return credit({ ...next, tally: { ...next.tally, shaken: (next.tally.shaken ?? 0) + 1 } }, 'helm', 1);
}

/** No toll, salvage or combat credit for slipping a search or a patrol rescue. */
export function breakContact(game: Game): Did {
  const turn = game.meeting?.skirmish;
  if (!turn?.escape || (turn.escape !== 'slipped' && !turn.distress)) return no('Still in contact.');
  const message = turn.escape === 'slipped' ? 'Cold thrusters took us clear of the intercept.'
    : turn.distress!.ship + (turn.escape === 'rescued' ? ' drove the raider off.' : ' warned the raider off by radio.');
  return did(note(close(game, false, false, turn.escape !== 'slipped'), message, 'Pip'), message);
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
  if (clear) {
    const away = note(close(next, false), say.log('clear', { raider: a.raider.name }));
    return did(away, 'She gets clear. ' + a.raider.name + ' falls astern and gives it up.' + (drop ? ' ' + drop + ' pods are gone.' : '') + bunkerWord(game, away));
  }
  const points = CAUGHT_HULL[0] + Math.floor(roll(game.seed, a.meeting.id, 'hit') * (CAUGHT_HULL[1] - CAUGHT_HULL[0] + 1));
  const taken = plunder(hurt(next, points), 1 / 3);
  const caught = note(close(taken.game, false), say.log('caught', { raider: a.raider.name }));
  return did(caught, 'They catch her. ' + points + ' hull points and ' + taken.lost + ' pods are lost before they let her go.' + bunkerWord(game, caught));
}
/** Hull points it costs when they catch her on the run, least and most. */
export const CAUGHT_HULL: [number, number] = [12, 21];
/** Hull points a fight costs, least and most: won (18 in the middle, as the fights flown) and lost. */
export const WON_HULL: [number, number] = [8, 28];
export const LOST_HULL: [number, number] = [40, 54];
export function fight(game: Game): Did {
  const a = answers(game);
  if (!a) return no('Nobody is astern.');
  let next = game;
  if (loaded(game)) next = { ...next, salvos: game.salvos! - 1 };
  if (game.bench.belts) next = { ...next, bench: { ...next.bench, belts: next.bench.belts - 1 } };
  const won = roll(game.seed, a.meeting.id, 'fight') < a.fight;
  if (won) {
    const points = WON_HULL[0] + Math.floor(roll(game.seed, a.meeting.id, 'scratch') * (WON_HULL[1] - WON_HULL[0] + 1));
    return settleFight(hurt(next, points), true, points);
  }
  const points = LOST_HULL[0] + Math.floor(roll(game.seed, a.meeting.id, 'hit') * (LOST_HULL[1] - LOST_HULL[0] + 1));
  return settleFight(hurt(next, points), false, points);
}

export const salvageFor = (g: Game, id: string) => 150 + Math.round(roll(g.seed, id, 'salvage') * 5) * 50;

/** A tactical fight has already applied damage and spent ammunition turn by turn. */
export function settleFight(game: Game, won: boolean, points: number): Did {
  const a = answers(game);
  if (!a) return no('Nobody is astern.');
  if (won) {
    const salvage = salvageFor(game, a.meeting.id);
    const next = book(game, 'Toll', say.booking('salvage', { raider: a.raider.name }), salvage);
    const held = note(close(next, true, true), say.log('drivenOff', { raider: a.raider.name }));
    return did(held, a.raider.name + ' breaks off. It cost ' + points + ' hull points, and what she left behind sold for ' + cr(salvage) + '.' + bunkerWord(game, held));
  }
  const taken = plunder(game, 0.5);
  const beaten = note(close(taken.game, true), say.log('beaten', { raider: a.raider.name }));
  return did(beaten, 'They have the better of it. ' + points + ' hull points and ' + taken.lost + ' pods are lost.' + bunkerWord(game, beaten));
}
export function payToll(game: Game): Did {
  const a = answers(game);
  if (!a) return no('Nobody is astern.');
  if (a.canPay) {
    const next = book(game, 'Toll', say.booking('toll', { raider: a.raider.name }), -a.toll);
    const paid = note(close(next, false, true), say.log('tollPaid', { raider: a.raider.name }));
    return did(paid, 'Paid ' + cr(a.toll) + '. They leave.' + bunkerWord(game, paid));
  }
  const taken = plunder(book(game, 'Toll', say.booking('toll', { raider: a.raider.name }), -game.purse), 0.5);
  const stripped = note(close(taken.game, false), say.log('stripped', { raider: a.raider.name }));
  return did(stripped, 'The purse does not cover it. They take the ' + cr(game.purse) + ' there is and ' + taken.lost + ' pods.' + bunkerWord(game, stripped));
}
