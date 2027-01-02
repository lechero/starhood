import { expect, test } from 'vitest';
import { buyVi, changeStops, endLine, register, restLine, startLine, transfer, VI, worth } from './company';
import { weekNet } from './company-books';
import { settleCompany } from './company-clock';
import { forecast } from './company-plans';
import type { Stop } from './company-types';
import { legRisk, shipOf, whereIs } from './lines';
import { newGame } from './game';
import { hullClasses, hullIds, type OldShip } from './old-hulls';
import { perDay, shipWord, trimFacts } from './old-ships';
import { cancelRefit, orderRefit, refitOf, refitOffer, SLIP_ASKS, yardAt } from './refit-orders';
import { riskFor, slotIds, slots, stepPrice, trimOf, withStep } from './refits';
import { regionIds, rockOf, rocksIn } from './rocks';
import { readGame } from './save';
import { DAY, type Deed, type Did, type Game } from './types';

const START = 200 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const why = (d: Did) => ('no' in d ? d.no : '');
const run = (game: Game, days: number) => { const at = game.at + days * DAY; return settleCompany({ ...game, at }); };
const again = (game: Game) => readGame(JSON.parse(JSON.stringify(game)));
const moon: Stop[] = [{ at: 'highport', loads: ['trade'] }, { at: 'shackleton', loads: ['trade'] }];
function company(): Game {
  const fresh = newGame(7, 2_461_400.5);
  const site = regionIds.flatMap((region) => rocksIn(fresh, region)).find((id) => rockOf(id)?.solid && rockOf(id)?.site)!;
  const deed: Deed = { site, day: 190, price: 2_000, taken: 0, state: 'held', outpost: { ready: START, pods: 0, at: START, works: ['drill'], seen: 99 } };
  const game: Game = { ...fresh, at: START, purse: 60_000, inPort: true, world: 'ceres', deeds: [deed], call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...fresh.tally, visited: ['highport', 'shackleton', 'phobos-yard', 'occator'] } };
  return ok(transfer(ok(buyVi(ok(register(game, 'Norgate & Niece')))), 40_000));
}
const vi = (game: Game) => shipOf(game, VI.id)!;

test('every step gives something and takes something', () => {
  for (const slot of slotIds) {
    const steps = slots[slot].steps;
    for (const [i, s] of steps.entries()) {
      const gives = [(s.pace ?? 1) > 1, (s.pods ?? 1) > 1, (s.turn ?? 1) < 1, (s.risk ?? 1) < 1, (s.clerk ?? 1) < 1].filter(Boolean).length;
      const takes = [(s.pace ?? 1) < 1, (s.pods ?? 1) < 1, (s.fuel ?? 1) > 1, (s.wage ?? 1) > 1].filter(Boolean).length;
      expect([gives > 0, takes > 0], s.name).toEqual([true, true]);
      if (i) expect(s.price, s.name).toBeGreaterThan(steps[i - 1].price);
    }
  }
});
test('a ship without one flies as her class does, and a fitted one shows it in her figures', () => {
  for (const hull of hullIds) if (hullClasses[hull].trim) expect(trimOf({ hull })).toBe(hullClasses[hull].trim);
  const ship = { hull: 'ox' as const, fit: { engine: 2, hold: 1 } as const };
  expect(trimOf(ship)).toEqual({ pods: 230, pace: 1.25 * 0.97, wage: 24, fuel: 2.7, turn: 1 });
  expect(trimFacts(ship).map((f) => f.text)).toEqual(['230 pods', '× 1.21', '24 cr', '× 2.7', '× 1']);
  expect(riskFor({ hull: 'ox', fit: { guard: 3 } })).toBe(0);
});
test('a ship on a line is refitted at the next yard she calls at, and stays so much longer', () => {
  let game = ok(startLine(company(), VI.id, moon));
  const before = game.company!.account, offer = refitOffer(game, vi(game), 'engine')!;
  expect(offer).toMatchObject({ level: 1, yard: 'highport', price: 1_400, days: 5, hold: undefined });
  const worthBefore = worth(game);
  game = ok(orderRefit(game, VI.id, 'engine'));
  expect(game.company!.account).toBe(before - 1_400);
  expect(worth(game)).toBe(worthBefore);
  expect(vi(game).fit).toBeUndefined();
  expect(why(orderRefit(game, VI.id, 'hold'))).toMatch(/One thing at a time/);
  expect(again(game)).toEqual(game);
  while (!vi(game).fit) { expect(game.at).toBeLessThan(START + 400 * DAY); game = run(game, 0.5); }
  expect(vi(game).fit).toEqual({ engine: 1 });
  const line = game.company!.lines[0];
  expect(line.from).toBe('highport');
  expect((line.left - vi(game).refit!.until!) / DAY).toBeCloseTo(2);
  expect(whereIs(game, line).text).toMatch(/^In the yard at Highport/);
  expect(why(cancelRefit(game, VI.id))).toMatch(/begun/);
  expect(again(game)).toEqual(game);
  game = run(game, 10);
  expect(refitOf(game, vi(game))).toBeUndefined();
  expect(refitOffer(game, vi(game), 'engine')!.level).toBe(2);
});
test('one long skip and many short ones end the same, with a refit on the way', () => {
  const start = ok(orderRefit(ok(startLine(company(), VI.id, moon)), VI.id, 'hold'));
  let short = start;
  for (let i = 0; i < 400; i++) short = run(short, 0.5);
  expect(short).toEqual(run(start, 200));
});
test('an order that nobody has begun is paid back, by hand, with new stops, and off the line', () => {
  const line = ok(startLine(company(), VI.id, moon)), ordered = ok(orderRefit(line, VI.id, 'engine'));
  const back = ok(cancelRefit(ordered, VI.id));
  expect([back.company!.account, vi(back).cost, vi(back).refit]).toEqual([line.company!.account, vi(line).cost, undefined]);
  const away = ok(changeStops(ordered, VI.id, [{ at: 'shackleton', loads: ['trade'] }, { at: 'occator', loads: ['trade'] }]));
  expect([away.company!.account, vi(away).refit]).toEqual([line.company!.account, undefined]);
  const same = ok(changeStops(ordered, VI.id, [...moon].reverse()));
  expect(vi(same).refit).toBeDefined();
  const off = ok(endLine(ordered, VI.id));
  expect(vi(off).refit).toBeUndefined();
  expect(off.company!.account).toBe(ok(endLine(line, VI.id)).company!.account);
  // It went out and came back, so the week is as if nothing was.
  expect(off.company!.weeks.map(weekNet)).toEqual(ok(endLine(line, VI.id)).company!.weeks.map(weekNet));
});
test('a ship for hire goes into the yard where she lies, and earns nothing until she is out', () => {
  const game = company(), lies = vi(game);
  // Occator does the first step of everything.
  expect(refitOffer(game, lies, 'engine')).toMatchObject({ yard: 'occator', hold: undefined });
  expect(refitOffer({ ...game, oldShips: [withStep(lies, 'engine')] }, withStep(lies, 'engine'), 'engine')!.hold).toMatch(/No yard where she lies/);
  const later = run(game, 2), inside = ok(orderRefit(later, VI.id, 'engine'));
  // What she had earned until then is in the account.
  expect(inside.company!.account).toBe(later.company!.account - 1_400 + 2 * perDay(lies));
  expect(shipWord(inside, vi(inside))).toMatch(/^In the yard at Occator Exchange for polished bells/);
  expect(startLine(inside, VI.id, moon)).toHaveProperty('no');
  expect(again(inside)).toEqual(inside);
  const out = run(inside, 6);
  expect(startLine(out, VI.id, moon)).toHaveProperty('game');
  expect(trimOf(vi(out)).pace).toBeCloseTo(1.12);
});
test('a yard does as much as it is built for, and our own slip asks less', () => {
  const game = company(), site = game.deeds[0].site;
  expect([yardAt(game, 'highport')!.level, yardAt(game, 'shackleton')!.level, yardAt(game, 'occator')!.level]).toEqual([3, 2, 1]);
  expect(yardAt(game, 'sun-earth-l5')).toMatchObject({ level: 3, asks: 0.85 });
  expect(yardAt(game, site)).toBeUndefined();
  const slip: Game = { ...game, deeds: [{ ...game.deeds[0], gallery: { bays: [{ id: 'slip', since: 0, ready: 1 }], store: {} } }] };
  expect(yardAt(slip, site)).toMatchObject({ level: 3, asks: SLIP_ASKS });
  const lies = vi(game);
  expect(refitOffer(game, { ...lies, fit: { engine: 3 } }, 'engine')).toBeUndefined();
  expect(refitOffer({ ...game, company: { ...game.company!, account: 100 } }, lies, 'engine')!.hold).toMatch(/1,300 cr short/);
  expect(stepPrice({ hull: 'ox' }, slots.engine.steps[0], SLIP_ASKS)).toBe(2_100);
});
test('a ship that waits at a yard is begun at once, and sails when it is done', () => {
  let game = ok(restLine(ok(startLine(company(), VI.id, moon)), VI.id, true));
  while (!game.company!.lines[0].laid) game = run(game, 1);
  const at = game.company!.lines[0].to, ordered = ok(orderRefit(game, VI.id, 'crew'));
  const again = at === 'highport' ? ordered : run(ordered, 0);
  expect(vi(again).refit).toBeDefined();
  const off = ok(restLine(again, VI.id, false)), line = off.company!.lines[0];
  if (vi(again).refit!.until) expect(line.left).toBe(vi(again).refit!.until);
  else expect(line.left).toBe(off.at);
});
test('the forecast of a line counts what is fitted, and guns keep raiders away', () => {
  const game = company(), lies = vi(game), stops: Stop[] = [{ at: 'phobos-yard', loads: ['trade'] }, { at: 'occator', loads: ['trade'] }];
  const as = (ship: OldShip) => forecast({ ...game, oldShips: [ship] }, VI.id, stops);
  expect(as(withStep(withStep(lies, 'engine'), 'engine')).days).toBeLessThan(as(lies).days);
  const line = { ship: VI.id };
  const risk = legRisk(game, line, 'highport', 'occator');
  expect(risk).toBeGreaterThan(0);
  expect(legRisk({ ...game, oldShips: [withStep(lies, 'guard')] }, line, 'highport', 'occator')).toBe(risk / 2);
});
test('a save from before there were any stays the same game', () => {
  const game = company();
  expect(JSON.stringify(game)).not.toMatch(/"fit"|"refit"/);
  expect(again(game)).toEqual(game);
  expect(again(run(game, 30))).toEqual(run(game, 30));
});
