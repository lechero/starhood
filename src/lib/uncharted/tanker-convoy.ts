import { enter, lineOf, putLine, tell } from './company-books';
import type { Cargo, Convoy, ConvoyRaid, Guard, Standing } from './company-types';
import { storePrice } from './goods';
import { hullClasses, type OldShip } from './old-hulls';
import { ownerAt } from './owners';
import { nameOf } from './powers';
import { escortShare, standingWith, tierFrom } from './powers-standing';
import type { OwnerId } from './owners';
import { raiders } from './raider-crews';
import { towns } from './towns';
import { cr, DAY, did, no, pick, roll, townIds, type Did, type Game, type GoodsId, type TownId } from './types';

// Ships of ours that fly one loop together, with somebody beside them or
// nobody. Fuel is what raiders want most: it burns in their own engines and
// has no name on it. A convoy is easier to find than one ship, and when they
// find it they get at one ship and not at all of them. So it is the loss that
// is shared, and the cutter.
//
// How they gather and cast off is in `lines.ts`. Here is who they are, who
// guards them, and what happens when somebody comes alongside.

export const convoysOf = (game: Pick<Game, 'company'>): Convoy[] => game.company?.convoys ?? [];
export const convoyOf = (game: Pick<Game, 'company'>, ship: string) => convoysOf(game).find((c) => c.ships.includes(ship));
/** What they are called, at the head of a sentence. */
export const called = (convoy: Pick<Convoy, 'name'>) => convoy.name[0].toUpperCase() + convoy.name.slice(1);
export const convoyById = (game: Pick<Game, 'company'>, id: string) => convoysOf(game).find((c) => c.id === id);
export const withConvoys = (game: Game, convoys: Convoy[]): Game => ({ ...game, company: { ...game.company!, convoys: convoys.length ? convoys : undefined } });
export const putConvoy = (game: Game, convoy: Convoy): Game => withConvoys(game, convoysOf(game).map((c) => (c.id === convoy.id ? convoy : c)));
const shipIn = (game: Pick<Game, 'oldShips'>, id: string) => game.oldShips?.find((s) => s.id === id);
/** The ships of a convoy that fly, the one in front first. */
export const shipsIn = (game: Pick<Game, 'oldShips' | 'company'>, convoy: Convoy): OldShip[] => convoy.ships.flatMap((id) => (lineOf(game, id) && shipIn(game, id)) || []);
export const CONVOY_LEAST = 2, CONVOY_MOST = 6;

// ── What draws them ────────────────────────────────────────────────────

/** What burns in a raider’s engine as well as in ours. */
export const fuels: readonly GoodsId[] = ['propellant', 'oxygen', 'methane', 'reactor-fuel', 'helium3'];
/** How much more often they come for a hold full of it, and how many pods that takes. */
const LURE = 2.5, LURE_PODS = 120;
export const fuelAboard = (cargo: readonly Cargo[]) => cargo.reduce((n, c) => n + (fuels.includes(c.goods) ? (c.goods === 'reactor-fuel' ? 25 : 1) * c.pods : 0), 0);
export const lure = (cargo: readonly Cargo[]) => 1 + (LURE - 1) * Math.min(1, fuelAboard(cargo) / LURE_PODS);
/** Each ship more is one more to see. */
const SEEN = 0.15;
export const crowd = (ships: number) => 1 + SEEN * (ships - 1);

// ── Who flies beside them ──────────────────────────────────────────────

/** What is left of the chance that raiders come, and what it costs by the day. */
export const guards: Record<Guard, { name: string; risk: number; day: number; word: string }> = {
  cutter: { name: 'Hired cutter', risk: 0.25, day: 24, word: 'One cutter for all of them. She is paid by the day, raiders or not.' },
  patrol: { name: 'Friendly patrol', risk: 0.5, day: 0, word: 'Costs nothing. It comes along on legs to the ports of a power that trusts us.' },
};
export const guardPay = (game: Pick<Game, 'powers' | 'ownerTrust' | 'company'>, convoy: Convoy | undefined) => (convoy?.guard === 'cutter' ? guards.cutter.day * escortShare(game) : 0);
const asPort = (place: string): TownId | undefined => ((townIds as readonly string[]).includes(place) ? (place as TownId) : undefined);
/** The power that sends a patrol along on a leg: the one that trusts us most of those with a port at either end. */
export function patrolOn(game: Pick<Game, 'powers' | 'ownerTrust'>, places: readonly string[]): OwnerId | undefined {
  return places.flatMap((p) => { const town = asPort(p); return town ? [ownerAt(town).id] : []; }).filter((id) => standingWith(game, id) >= tierFrom.Trusted).sort((a, b) => standingWith(game, b) - standingWith(game, a))[0];
}
/** Who is beside them on a leg. A patrol stays at home where nobody of its own waits. */
export const guardOn = (game: Pick<Game, 'powers' | 'ownerTrust'>, convoy: Convoy, from: string, to: string): Guard | undefined =>
  (convoy.guard === 'patrol' ? (patrolOn(game, [from, to]) ? 'patrol' : undefined) : convoy.guard);
/** Raiders who were beaten off leave a convoy alone for so long. */
const SHY = 60 * DAY;
/** What the chance on a lane becomes for a convoy. */
export function convoyShare(game: Game, convoy: Convoy, from: string, to: string, at = game.at) {
  if (convoy.shy !== undefined && at < convoy.shy) return 0;
  const guard = guardOn(game, convoy, from, to), cargo = convoy.ships.flatMap((id) => lineOf(game, id)?.cargo ?? []);
  return lure(cargo) * crowd(shipsIn(game, convoy).length) * (guard ? guards[guard].risk : 1);
}

// ── Somebody alongside ─────────────────────────────────────────────────

/** Days there are to answer, before the captain in front does what the standing order says. */
const ANSWER = 3;
export const cargoWorth = (game: Game, convoy: Convoy) => convoy.ships.reduce((n, id) => n + (lineOf(game, id)?.cargo ?? []).reduce((m, c) => m + c.pods * storePrice(c.goods), 0), 0);
/** Cargo worth so much more brings one raider more. Somebody at the berth always talks. */
const RICH = 25_000;
/** Whether raiders come on a leg that begins now, and on which day of it. */
export function drawRaid(game: Game, convoy: Convoy, chance: number, left: number, due: number): Convoy {
  const id = convoy.id + '/' + Math.round(left), dice = (what: string) => roll(game.seed, 'convoy', id, what);
  if (chance <= 0 || due - left < 2 * DAY || dice('is') >= chance) return { ...convoy, raid: undefined };
  const at = Math.ceil((left + (due - left) * (0.25 + 0.5 * dice('at'))) / DAY) * DAY;
  const worth = cargoWorth(game, convoy), ships = 1 + Math.floor(dice('ships') * (convoy.ships.length > 3 ? 4 : 3)) + Math.min(3, Math.floor(worth / RICH));
  const raid: ConvoyRaid = { id, crew: pick(raiders, game.seed, 'convoy', id, 'who').name, ships, at, until: Math.min(due, at + ANSWER * DAY), toll: Math.round((150 + 0.07 * worth) * (1 + 0.15 * (ships - 1)) / 10) * 10 };
  return { ...convoy, raid };
}
/** The raid that waits for an answer. */
export const raidAsked = (game: Pick<Game, 'company'>) => convoysOf(game).find((c) => c.raid?.asked);
const percent = (n: number) => Math.max(5, Math.min(95, Math.round(n)));
/** The three answers, with what makes the odds. */
export function raidOdds(game: Game, convoy: Convoy) {
  const raid = convoy.raid;
  if (!raid) return;
  const ships = shipsIn(game, convoy), lane = convoy.lane, guard = lane ? guardOn(game, convoy, lane.from, lane.to) : undefined;
  const slow = ships.reduce((a, s) => (pace(s) < pace(a) ? s : a), ships[0]), watch = ships.reduce((n, s) => n + (s.fit?.guard ?? 0), 0);
  const many = raid.ships - 1, patrol = lane && guard === 'patrol' ? patrolOn(game, [lane.from, lane.to]) : undefined;
  const beside = guard === 'cutter' ? 'The cutter' : patrol ? 'The patrol of ' + nameOf(patrol) : undefined;
  const runParts: [string, number][] = [
    ['A dark lane, and a head start', 48],
    [slow.name + ' is the slowest of us', Math.round((pace(slow) - 1) * 60)],
    ...(ships.length > 2 ? [[ships.length + ' ships to keep together', -5 * (ships.length - 2)] as [string, number]] : []),
    ...(many ? [[raid.ships + ' of them', -5 * many] as [string, number]] : []),
    ...(beside ? [[beside + ' stays behind for us', 16] as [string, number]] : []),
  ];
  const fightParts: [string, number][] = [
    ['Freighters with flares and bad language', 18],
    ...(ships.length > 1 ? [[ships.length + ' of us', 4 * (ships.length - 1)] as [string, number]] : []),
    ...(beside ? [[beside, guard === 'cutter' ? 42 : 48] as [string, number]] : []),
    ...(watch ? [['What the yard fitted against raiders', 6 * watch] as [string, number]] : []),
    ...(many ? [[raid.ships + ' of them', -11 * many] as [string, number]] : []),
  ];
  const sum = (parts: [string, number][]) => percent(parts.reduce((n, [, p]) => n + p, 0)) / 100;
  return { raid, guard, run: sum(runParts), runParts, fight: sum(fightParts), fightParts, toll: raid.toll, canPay: game.company!.account >= raid.toll };
}
const pace = (ship: OldShip) => hullClasses[ship.hull].trim?.pace ?? 1;
/** What Pip would say first. */
export function raidCounsel(game: Game, convoy: Convoy): Standing[] {
  const o = raidOdds(game, convoy);
  if (!o) return [];
  const stake = cargoWorth(game, convoy) / Math.max(1, shipsIn(game, convoy).length) * TAKES;
  const costs: Record<Standing, number> = { pay: o.canPay ? o.toll : Infinity, run: (1 - o.run) * stake, fight: (1 - o.fight) * (stake + 400) - o.fight * 300 };
  return (['pay', 'run', 'fight'] as Standing[]).sort((a, b) => costs[a] - costs[b]);
}
/** The share of one ship they get at. */
export const TAKES = 1 / 2;
/** Points off her papers for the ship that was fought over. */
const HURT = 5;
const closed = (convoy: Convoy, change: Partial<Convoy>): Convoy => ({ ...convoy, raid: undefined, ...change });
/** They get at one of them, and take half of what she carries. */
export function robbedOne(game: Game, convoy: Convoy, raid: ConvoyRaid, t: number): { game: Game; lost: number; ship?: OldShip } {
  const full = shipsIn(game, convoy).filter((s) => lineOf(game, s.id)!.cargo.some((c) => c.pods > 0));
  if (!full.length) return { game, lost: 0 };
  const ship = pick(full, game.seed, raid.id, 'ship'), line = lineOf(game, ship.id)!;
  const lots = line.cargo.map((c) => ({ c, gone: Math.ceil(c.pods * TAKES) })), lost = lots.reduce((n, l) => n + l.gone, 0);
  const next = putLine(game, { ...line, cargo: lots.flatMap(({ c, gone }) => (c.pods > gone ? [{ ...c, pods: c.pods - gone, cost: Math.round((c.cost * (c.pods - gone)) / c.pods) }] : [])) });
  return { game: enter(next, 'lost', -lots.reduce((n, l) => n + l.gone * storePrice(l.c.goods), 0), t), lost, ship };
}
const fleet = (raid: ConvoyRaid) => raid.crew + (raid.ships > 1 ? ' and ' + (raid.ships === 2 ? 'another one' : raid.ships - 1 + ' more') : '');
/** What comes of an answer. */
export function answerRaid(game: Game, id: string, answer: Standing, t = game.at): Did {
  const convoy = convoyById(game, id), o = convoy && raidOdds(game, convoy);
  if (!convoy || !o) return no('Nobody is alongside.');
  const { raid } = o, who = fleet(raid), about = 'convoy/' + convoy.id;
  const end = (next: Game, change: Partial<Convoy>, text: string) => did(tell(putConvoy(next, closed(convoyById(next, id)!, change)), text, t, about), text);
  if (answer === 'pay' && o.canPay) return end(enter(game, 'tolls', -raid.toll, t), { held: convoy.held + 1 }, called(convoy) + ' paid ' + cr(raid.toll) + ' to ' + who + ', and flies on with everything aboard.');
  if (answer === 'fight' && roll(game.seed, raid.id, 'fight') < o.fight) {
    const salvage = 200 + Math.round(roll(game.seed, raid.id, 'salvage') * 6) * 50;
    return end(enter(game, 'tolls', salvage, t), { held: convoy.held + 1, shy: t + SHY }, called(convoy) + ' beat off ' + who + '. What they left behind sold for ' + cr(salvage) + ', and they will keep away for a while.');
  }
  if (answer !== 'fight' && roll(game.seed, raid.id, 'run') < o.run) return end(game, { held: convoy.held + 1 }, called(convoy) + ' ran from ' + who + ', and got clear.');
  const { game: next, lost, ship } = robbedOne(game, convoy, raid, t);
  const hurt = answer === 'fight' && ship ? { ...next, oldShips: next.oldShips!.map((s) => (s.id === ship.id ? { ...s, sound: Math.max(30, s.sound - HURT) } : s)) } : next;
  return end(hurt, { lost: convoy.lost + lost }, lost ? who + ' caught ' + convoy.name + ', and took ' + lost + ' pods off ' + ship!.name + '. The others got away.' : who + ' caught ' + convoy.name + '. There was nothing aboard to take.');
}
/** Once a day: somebody comes alongside, and nobody waits for an answer for ever. */
export function convoyDay(game: Game, t: number, dry = false): Game {
  let next = game;
  for (const { id } of convoysOf(game)) {
    const convoy = convoyById(next, id)!, raid = convoy.raid;
    if (!raid || convoy.ours) continue;
    if (dry) next = putConvoy(next, closed(convoy, {}));
    else if (t >= raid.until || (t >= raid.at && convoy.trust)) next = settleRaid(next, id, t);
    else if (t >= raid.at && !raid.asked) next = tell(putConvoy(next, { ...convoy, raid: { ...raid, asked: true } }), fleet(raid) + ' came alongside ' + convoy.name + '. Her captain asks what to do.', t, 'convoy/' + id);
  }
  return next;
}
/** Nobody answered, so the captain in front does what we told them long ago. */
export function settleRaid(game: Game, id: string, t: number): Game {
  const convoy = convoyById(game, id);
  if (!convoy?.raid) return game;
  const done = answerRaid(game, id, convoy.standing, t);
  return 'no' in done ? putConvoy(game, closed(convoy, {})) : done.game;
}
/** The next time somebody has to look up for a convoy. */
export const raidStop = (game: Game) => convoysOf(game).flatMap((c) => (c.raid && !c.trust ? [{ until: c.raid.asked ? c.raid.until : c.raid.at, label: 'Word from ' + c.name }] : [])).sort((a, b) => a.until - b.until)[0];
export const raidWords = (convoy: Convoy) => (convoy.raid ? fleet(convoy.raid) + ' came alongside ' + convoy.name + (convoy.lane && asPort(convoy.lane.to) ? ', on the way to ' + towns[asPort(convoy.lane.to)!].name : '') + '.' : '');
