import { AU_KM } from '../astro/constants';
import { cometOf, type ChartComet, type CometId } from '../flight/comets';
import { farReach, farReaches, type FarId } from '../flight/far-reaches';
import { beltLog } from './belt-scout';
import { rankOf } from './company';
import { enter, tell } from './company-books';
import { cometLog, cometRows } from './comet-watch';
import { freePods, stow } from './goods';
import { leg, placeAu } from './legs';
import { spotName, tenderAt } from './anchorages';
import { dateOf, towns, USUAL_JD } from './towns';
import { cr, daysOf, did, no, DAY, type Did, type Game } from './types';

// The Kuiper belt as a place to go. It is three years off in an old ship, so
// nobody begins with it: it is on the board from the day a company is large
// enough to send somebody. There is no port in it. What fuel and food there is
// was sent ahead, and it goes at the pace of whoever carries it.

/** The rank a company has to have before anybody talks of Neptune: a house. */
const TALKS = 2;
/** Whether the far grounds are on her board: the company is large enough, or she has been out past Jupiter herself. */
export const farOpen = (game: Game) =>
  farReaches.some((r) => beltLog(game).looks[r.id] || beltLog(game).tenders[r.id] || game.world === r.id) ||
  game.tally.visited.some((town) => towns[town].au > 5) || (!!game.company && rankOf(game).n >= TALKS);
/** Whether there is anything about comets to say: one is on the chart, or somebody of ours listens. */
export const cometsOpen = (game: Game) => (!!game.company || !!game.belt || !!game.prospects) && (cometRows(game).length > 0 || !!game.company || !!cometLog(game).chase || cometLog(game).posts.length > 0);

// ── A depot of our own ─────────────────────────────────────────────────

/** Two ways to send one: on an old freighter that is never in a hurry, or on the fastest thing for hire. */
export const carriers = {
  slow: { name: 'By freighter', pace: 1, day: 24, does: 'Cheap, and she is in no hurry.' },
  fast: { name: 'By clipper', pace: 2.2, day: 150, does: 'The fastest hull for hire, half of it engine.' },
} as const;
export type Carrier = keyof typeof carriers;
/** The tank, the hut and what is in them. */
const DEPOT_LOAD = 22_000;
/** Crates of food in the hut, for the way home. */
export const DEPOT_CRATES = 60;
export function depotOffer(game: Game, reach: FarId, by: Carrier) {
  const days = Math.ceil(leg('ceres', reach, dateOf(game) ?? USUAL_JD, 0.05, carriers[by].pace).days);
  return { days, cost: Math.round((DEPOT_LOAD + days * carriers[by].day) / 500) * 500 };
}
export function depotHold(game: Game, reach: string, by: Carrier): string | undefined {
  const far = farReach(reach);
  if (!far) return 'A depot is for where nobody else has one.';
  if (!game.company) return 'This is work for a company. The registrar at Occator Exchange enters them.';
  const tender = beltLog(game).tenders[reach];
  if (tender) return tender.from <= game.at ? 'There is a depot at ' + far.name + ' already.' : 'A depot is on its way to ' + far.name + '.';
  const { cost } = depotOffer(game, far.id, by);
  if (game.company.account < cost) return 'The account of ' + game.company.name + ' is ' + cr(cost - game.company.account) + ' short.';
}
export function sendDepot(game: Game, reach: string, by: Carrier): Did {
  const hold = depotHold(game, reach, by);
  if (hold) return no(hold);
  const { days, cost } = depotOffer(game, reach as FarId, by), log = beltLog(game);
  const next: Game = { ...enter(game, 'yard', -cost), belt: { ...log, tenders: { ...log.tenders, [reach]: { owner: 'freehold', from: game.at + days * DAY, ours: true, crates: DEPOT_CRATES } } } };
  const words = 'A tank, a hut and ' + DEPOT_CRATES + ' crates of food leave for ' + spotName(reach) + ' ' + carriers[by].name.toLowerCase() + '. They are there in ' + daysOf(days) + '.';
  return did(tell(next, words), words);
}
/** What is left in the hut where she lies. */
export const cratesHere = (game: Game) => (game.inPort && game.world && tenderAt(game, game.world)?.role === 'Our depot' ? beltLog(game).tenders[game.world]?.crates ?? 0 : 0);
export function loadCrates(game: Game): Did {
  const have = cratesHere(game), pods = Math.min(have, freePods(game));
  if (!have) return no('There are no crates here.');
  if (!pods) return no('The hold is full.');
  const log = beltLog(game), at = game.world!;
  return did({ ...game, hold: stow(game.hold, 'food', pods), belt: { ...log, tenders: { ...log.tenders, [at]: { ...log.tenders[at], crates: have - pods } } } }, pods + ' crates of food are aboard. They were ours to begin with.');
}

// ── What the Belt view and the dial show of it ─────────────────────────

/** A comet as the picture needs it: where it is, or how far it has come to the place where it is to lie. */
export interface CometMark { id: CometId; name: string; towards?: string; share?: number; ours: boolean }
export function cometMarks(game: Game, now = game.at): CometMark[] {
  const chase = cometLog(game).chase, rows = cometRows(game).map(({ comet, ours }): CometMark => ({ id: comet.id, name: comet.name, ours: ours || chase?.comet === comet.id }));
  if (chase?.step !== 'haul' || rows.some((r) => r.id === chase.comet)) return rows;
  return [{ id: chase.comet, name: cometOf(chase.comet)!.name, towards: chase.place, share: Math.max(0, Math.min(1, (now - chase.since) / (chase.due - chase.since))), ours: true }, ...rows];
}
/** The same for the chart of the system, which draws them with their tails. */
export function chartComets(game: Game): ChartComet[] {
  const jd = dateOf(game) ?? USUAL_JD;
  return (cometsOpen(game) ? cometMarks(game) : []).filter((c) => !c.towards).map(({ id, name }) => {
    const { color, fresh } = cometOf(id)!, now = placeAu(id, jd), then = placeAu(id, jd + 1);
    return { id, name, color, fresh, position: now.map((v) => v * AU_KM) as [number, number, number], going: now.map((v, i) => (then[i] - v) * AU_KM) as [number, number, number] };
  });
}
/** Whether the picture of the belt goes out past Neptune at all: when there is something for her out there. */
export const farShown = (game: Game) => farOpen(game) || cometLog(game).posts.length > 0;
/** The far places one steps through after the ring: the reaches of the Kuiper belt, and every comet on the chart. */
export const farRound = (game: Game): string[] => [...(farShown(game) ? farReaches.map((r) => r.id) : []), ...(cometsOpen(game) ? cometMarks(game).map((c) => c.id) : [])];
