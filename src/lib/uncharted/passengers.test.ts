import { expect, test } from 'vitest';
import { wayStations } from './anchorages';
import { changeStops, endLine, lineHold, restLine, startLine, stopsHold } from './company';
import { companyStep } from './company-advice';
import { settleCompany } from './company-clock';
import { forecast, suggestLines } from './company-plans';
import { BEST, type Company, type Stop } from './company-types';
import { firstLoop, loadsFor, loopsToTry, newStop, placesFor } from './company-views';
import { newGame } from './game';
import { arrive, cargoWords, carries, LANE_SHARE, legRisk } from './lines';
import type { OldShip } from './old-hulls';
import { perDay, trimFacts } from './old-ships';
import { board, fareFor, hallWord, inHall, PATIENCE, perDayFrom } from './passengers';
import { readGame } from './save';
import { nextOrder } from './story';
import { asTown } from './lines';
import { DAY, townIds, type Did, type Game } from './types';

const START = 250 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const run = (game: Game, days: number) => { const at = game.at + days * DAY; return settleCompany({ ...game, at }); };
const again = (game: Game) => readGame(JSON.parse(JSON.stringify(game)));
const to = (...list: string[]): Stop[] => list.map((at) => ({ at, loads: [] }));
const liner = (id: string, more: Partial<OldShip> = {}): OldShip => ({ id: 'ship/' + id, hull: 'starling', name: 'Evening Star', sound: 90, cost: 9_000, works: wayStations.find((w) => w.works)!.id, due: START, use: 'liner', ready: START, paid: START, ...more });
function company(...ships: OldShip[]): Game {
  const fresh = newGame(7, 2_461_400.5), c: Company = { name: 'Test', since: START, account: 60_000, day: START / DAY, lines: [], weeks: [], news: [], made: 0 };
  return { ...fresh, at: START, company: c, oldShips: ships, tally: { ...fresh.tally, visited: ['highport', 'phobos-yard', 'occator'] } };
}
const mars = to('highport', 'phobos-yard');

test('a hall fills by the day, and nobody waits for ever', () => {
  const game = company(liner('a')), at = START;
  expect(inHall(game, 'highport', at)).toBe(PATIENCE * perDayFrom('highport'));
  const { game: then, guests } = board(game, { ship: 'ship/a' } as never, 'highport', 60, 40, at);
  expect(guests).toEqual({ n: 60, fare: fareFor(40) });
  expect(inHall(then, 'highport', at)).toBe(PATIENCE * perDayFrom('highport') - 60);
  expect(inHall(then, 'highport', at + 5 * DAY)).toBe(PATIENCE * perDayFrom('highport') - 60 + 5 * perDayFrom('highport'));
  expect(inHall(then, 'highport', at + 900 * DAY)).toBe(PATIENCE * perDayFrom('highport'));
  const all = board(game, { ship: 'ship/a' } as never, 'occator', 9_999, 40, at).game;
  expect(inHall(all, 'occator', at)).toBe(0);
  expect(board(all, { ship: 'ship/a' } as never, 'occator', 60, 40, at).guests).toBeUndefined();
  expect(hallWord(all, 'occator')).toMatch(/^Nobody in the hall/);
  for (const town of townIds) expect(perDayFrom(town)).toBeGreaterThan(0);
});
test('a liner takes people from port to port, and they pay when they get there', () => {
  let game = ok(startLine(company(liner('a')), 'ship/a', mars));
  // From the works to her first port she flies empty.
  expect(game.company!.lines[0].guests).toBeUndefined();
  while (!game.company!.lines[0].guests) game = run(game, 1);
  const line = game.company!.lines[0], { n, fare } = line.guests!;
  expect(n).toBe(60);
  expect(cargoWords(line)).toBe('60 passengers, at ' + fare + ' cr each');
  expect(again(game)).toEqual(game);
  const before = game.company!.weeks.reduce((sum, w) => sum + (w.fares ?? 0), 0), there = run(game, (line.due - game.at) / DAY + 0.01);
  expect(there.company!.weeks.reduce((sum, w) => sum + (w.fares ?? 0), 0) - before).toBe(n * fare);
  expect(there.company!.lines[0].cargo).toEqual([]);
  // One long skip and many short ones end the same.
  let short = game;
  for (let i = 0; i < 200; i++) short = run(short, 1);
  expect(short).toEqual(run(game, 200));
});
test('on a line she beats her hire, and the second one on it earns less', () => {
  const one = company(liner('a')), said = forecast(one, 'ship/a', mars);
  expect(said.perDay).toBeGreaterThan(perDay(liner('a')) * 1.4);
  expect(said.perDay).toBeLessThan(260);
  const crowd = ['b', 'c', 'd'].reduce((game, id) => ok(startLine(game, 'ship/' + id, mars)), { ...company(liner('a'), liner('b'), liner('c'), liner('d')), purse: 300_000 });
  expect(forecast(crowd, 'ship/a', mars).perDay).toBeLessThan(said.perDay * 0.8);
  expect(suggestLines(one, 'ship/a', 1)[0].stops.every((s) => asTown(s.at) && !s.loads.length)).toBe(true);
});
test('she calls at ports only, and her page offers nothing else', () => {
  const game = company(liner('a')), ship = game.oldShips![0];
  expect(lineHold(game, ship.id)).toBeUndefined();
  expect(stopsHold(game, to('highport', BEST), ship)).toMatch(/ticket/);
  expect(stopsHold(game, to('highport', BEST))).toBeUndefined();
  expect(startLine(game, ship.id, to('highport', BEST))).toHaveProperty('no');
  expect(changeStops(ok(startLine(game, ship.id, mars)), ship.id, to('highport', BEST))).toHaveProperty('no');
  expect(placesFor(game, ship).flatMap((g) => g.places).every((p) => asTown(p.at))).toBe(true);
  expect([newStop('highport', ship).loads, loadsFor(game, ship, mars, 0)]).toEqual([[], []]);
  expect(stopsHold(game, firstLoop(game, ship), ship)).toBeUndefined();
  expect(loopsToTry(game, undefined, ship)).toHaveLength(3);
});
test('a Whippet has fewer berths than pods, and both grow with her hold', () => {
  expect([carries({ hull: 'whippet', use: 'freighter' }), carries({ hull: 'whippet', use: 'liner' }), carries({ hull: 'starling', use: 'liner' })]).toEqual([50, 22, 60]);
  expect(carries({ hull: 'whippet', use: 'liner', fit: { hold: 3 } })).toBe(33);
  expect(trimFacts({ hull: 'whippet', use: 'liner' })[0].text).toBe('22 berths');
  expect(trimFacts({ hull: 'whippet' })[0].text).toBe('50 pods');
});
test('raiders cost a part of the fare, past the patrols', () => {
  // On some leg of some captain they come.
  const robbed = Array.from({ length: 60 }, (_, seed): [Game, Game] | undefined => {
    let game: Game = ok(startLine({ ...company(liner('a')), seed }, 'ship/a', to('highport', 'occator')));
    for (let i = 0; i < 6; i++) {
      const next = arrive({ ...game, at: game.company!.lines[0].due }, 'ship/a');
      if (next.company!.weeks.some((w) => w.lost)) return [game, next];
      game = next;
    }
  }).find(Boolean)!;
  const [before, after] = robbed, { n, fare } = before.company!.lines[0].guests!;
  expect(legRisk(before, before.company!.lines[0], 'highport', 'occator')).toBeGreaterThan(0);
  expect(after.company!.news.map((x) => x.text).join()).toMatch(/cabins of Evening Star/);
  const fares = (g: Game) => g.company!.weeks.reduce((sum, w) => sum + (w.fares ?? 0), 0);
  expect(fares(after) - fares(before)).toBe(n * Math.round(fare * (1 - LANE_SHARE)));
});
test('people get off when her line ends, and come aboard again after a rest', () => {
  let game = ok(startLine(company(liner('a')), 'ship/a', mars));
  while (!game.company!.lines[0].guests) game = run(game, 1);
  const ended = endLine(game, 'ship/a');
  expect('say' in ended ? ended.say : '').toMatch(/paid nothing/);
  expect(ok(ended).company!.weeks.some((w) => w.fares)).toBe(false);
  let laid = ok(restLine(game, 'ship/a', true));
  while (!laid.company!.lines[0].laid) laid = run(laid, 1);
  expect(laid.company!.lines[0].guests).toBeUndefined();
  expect(ok(restLine(laid, 'ship/a', false)).company!.lines[0].guests?.n).toBe(60);
});
test('the story still asks for a ship that carries cargo, and Pip speaks of a liner once there is a line', () => {
  const game: Game = { ...company(liner('a')), purse: 50_000, story: { ...newGame(7).story!, chapter: 9, read: 9, done: ['9:enter'] } };
  expect(nextOrder(game)?.id).toBe('vi');
  expect(companyStep(game)?.about).not.toBe('ship/a');
  const two = ok(startLine(company(liner('a'), { ...liner('m'), hull: 'mule', use: 'freighter', name: 'Mule' }), 'ship/m', [{ at: 'highport', loads: ['trade'] }, { at: 'occator', loads: ['trade'] }]));
  expect(companyStep(two)).toMatchObject({ page: 'lines', move: 'line', about: 'ship/a', text: expect.stringContaining('halls') });
});
