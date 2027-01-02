import { describe, expect, it } from 'vitest';
import type { GameFacts } from '../flight/deck-profile';
import { alerts, changeStops, endLine, restLine, startLine, worth } from './company';
import { lineOf } from './company-books';
import { companyStop, settleCompany } from './company-clock';
import type { Convoy, Stop } from './company-types';
import { convoysHere, giveUpLead, leading, ledAfter, ledCover, ledHulls, takeLead, trackLead } from './convoy-lead';
import { guardConvoy, joinHold, joinTheConvoy, leaveTheConvoy, nameConvoy, standingOrder, trustConvoy, worstLeg } from './convoy-orders';
import { joinConvoy, departures } from './convoys';
import { newGame } from './game';
import { convoyRisk, legRisk } from './lines';
import type { OldShip } from './old-hulls';
import { wayStations } from './anchorages';
import { answers, meetingChance, payToll, run } from './raiders';
import { readGame } from './save';
import { answerRaid, CONVOY_MOST, convoyById, convoysOf, drawRaid, guards, lure, putConvoy, raidAsked, raidCounsel, raidOdds } from './tanker-convoy';
import { DAY, townIds, type Did, type Game } from './types';

const START = 260 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const tanker = (i: number, more: Partial<OldShip> = {}): OldShip => ({ id: 'ship/' + i, hull: 'pelican', name: ['Long Thirst', 'Second Cup', 'Hot Tap', 'Old Spout', 'Dry Dock', 'Wet Foot', 'Last Drop'][i], sound: 90, cost: 20_000, works: wayStations.find((w) => w.works)!.id, due: 1, use: 'tanker', ready: 1, paid: START, berth: 'ceres', ...more } as OldShip);
const loop: Stop[] = [{ at: 'occator', loads: ['trade'] }, { at: 'callisto', loads: ['trade'] }];
function fleet(ships = 3, seed = 4): Game {
  const fresh = newGame(seed, 2_461_400.5);
  const game: Game = { ...fresh, at: START, purse: 80_000, inPort: true, world: 'ceres', call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...fresh.tally, visited: [...townIds] }, oldShips: Array.from({ length: ships }, (_, i) => tanker(i)) };
  return { ...game, company: { name: 'Test', since: 200 * DAY, account: 90_000, day: 260, lines: [], weeks: [], news: [], made: 0 } };
}
const days = (game: Game, n: number) => settleCompany({ ...game, at: game.at + n * DAY });
/** Two or more of them in a convoy, under way or loading. */
function convoy(ships = 3, seed = 4): Game {
  let game = ok(startLine(fleet(ships, seed), 'ship/0', loop));
  for (let i = 1; i < ships; i++) game = ok(joinTheConvoy(game, 'ship/0', 'ship/' + i));
  return game;
}
const until = (game: Game, yes: (game: Game) => boolean, most = 600) => {
  let next = game;
  for (let i = 0; i < most; i++) { if (yes(next)) return next; next = days(next, 1); }
  throw new Error('never');
};
const formed = (game: Game) => !!convoysOf(game)[0]?.formed;
/** With full tanks, and raiders alongside. */
function met(game: Game, more: Partial<Convoy> = {}): Game {
  const c = convoysOf(game)[0];
  const full: Game = { ...game, company: { ...game.company!, lines: game.company!.lines.map((l) => ({ ...l, cargo: [{ goods: 'propellant' as const, pods: 90, cost: 7_000 }] })) } };
  return putConvoy(full, { ...c, ...more, raid: { id: c.id + '/x', crew: 'Cold Tithe', ships: 1, toll: 900, at: game.at, until: game.at + 3 * DAY, asked: true } });
}

describe('a convoy of ours', () => {
  it('gathers at the first stop, casts off as one and comes in as one', () => {
    const game = until(convoy(), formed), c = convoysOf(game)[0];
    expect(c.ships).toHaveLength(3);
    const legs = () => new Set(c.ships.map((id) => [lineOf(game, id)!.from, lineOf(game, id)!.to, lineOf(game, id)!.left, lineOf(game, id)!.due].join()));
    expect(legs().size).toBe(1);
    // A year later they still fly as one.
    const later = until(days(game, 365), (g) => convoysOf(g)[0].formed === true && convoysOf(g)[0].lane!.due > g.at), d = convoysOf(later)[0];
    expect(new Set(d.ships.map((id) => lineOf(later, id)!.due)).size).toBe(1);
    expect(d.legs).toBeGreaterThan(c.legs + 2);
  });
  it('is the same after a save, and a save without one opens', () => {
    const game = until(convoy(), formed), again = readGame(JSON.parse(JSON.stringify(met(game))));
    expect(again).toEqual(met(game));
    const old = JSON.parse(JSON.stringify(fleet()));
    expect(readGame(old)!.company!.convoys).toBeUndefined();
    const broken = JSON.parse(JSON.stringify(game));
    broken.company.convoys[0].standing = 'sing';
    expect(readGame(broken)!.company!.convoys).toBeUndefined();
  });
  it('comes out the same whether the clock takes it in one step or in many', () => {
    const game = ok(trustConvoy(convoy(), convoysOf(convoy())[0].id, true));
    let steps = game;
    for (let i = 0; i < 50; i++) steps = days(steps, 8);
    expect(steps.company).toEqual(days(game, 400).company);
  });
  it('takes no liner, nobody twice, and no more than six', () => {
    const game = convoy(2);
    expect(joinHold(game, 'ship/0', 'ship/1')).toMatch(/already/);
    expect(joinHold(game, 'ship/0', 'ship/0')).toBeDefined();
    const many = convoy(CONVOY_MOST);
    expect(joinHold({ ...many, oldShips: [...many.oldShips!, tanker(6)] }, 'ship/0', 'ship/6')).toMatch(/Six/);
  });
  it('lets a ship go, and is none any more with one left', () => {
    const game = until(convoy(), formed), id = convoysOf(game)[0].id;
    const two = ok(leaveTheConvoy(game, 'ship/2'));
    expect(convoyById(two, id)!.ships).toEqual(['ship/0', 'ship/1']);
    const none = ok(endLine(two, 'ship/1'));
    expect(convoysOf(none)).toEqual([]);
    expect(lineOf(none, 'ship/0')).toBeDefined();
    // Nobody waits for ever for one that left.
    const after = days(none, 200);
    expect(lineOf(after, 'ship/0')!.muster).toBeUndefined();
    expect(lineOf(after, 'ship/0')!.loops).toBeGreaterThan(0);
  });
  it('has new stops, rests and goes on as one', () => {
    const game = until(convoy(), formed);
    const resting = days(ok(restLine(game, 'ship/0', true)), 400);
    expect(resting.company!.lines.every((l) => l.laid && !l.muster)).toBe(true);
    const on = until(ok(restLine(resting, 'ship/1', false)), (g) => convoysOf(g)[0].lane!.due > g.at);
    expect(new Set(on.company!.lines.map((l) => l.due)).size).toBe(1);
    const turned = days(ok(changeStops(game, 'ship/1', [{ at: 'occator', loads: [] }, { at: 'phobos-yard', loads: [] }])), 500);
    expect(turned.company!.lines.every((l) => l.stops[1].at === 'phobos-yard')).toBe(true);
    expect(new Set(turned.company!.lines.map((l) => l.due + '' + l.muster?.since)).size).toBeLessThanOrEqual(3);
  });
  it('does not ask for orders while it waits for the others', () => {
    const game = convoy(2), far: Game = { ...game, oldShips: game.oldShips!.map((s) => (s.id === 'ship/1' ? { ...s } : s)), company: { ...game.company!, lines: game.company!.lines.map((l) => ({ ...l, laid: true, muster: { since: game.at, ready: game.at } })) } };
    expect(alerts(far).filter((a) => a.id.startsWith('laid/'))).toEqual([]);
  });
});

describe('what draws raiders', () => {
  it('is fuel: a loaded tanker by herself is a real risk, and a freighter is what she was', () => {
    const game = ok(startLine(fleet(1), 'ship/0', loop)), line = lineOf(game, 'ship/0')!;
    const plain = legRisk(game, { ...line, cargo: [{ goods: 'metals', pods: 120, cost: 1 }] }, 'occator', 'callisto');
    const full = legRisk(game, { ...line, cargo: [{ goods: 'propellant', pods: 120, cost: 1 }] }, 'occator', 'callisto');
    expect(full / plain).toBeCloseTo(2.5);
    expect(full).toBeGreaterThan(0.1);
    expect(legRisk(game, { ...line, escort: true, cargo: [{ goods: 'metals', pods: 120, cost: 1 }] }, 'occator', 'callisto')).toBe(0);
    const guarded = legRisk(game, { ...line, escort: true, cargo: [{ goods: 'propellant', pods: 120, cost: 1 }] }, 'occator', 'callisto');
    expect(guarded).toBeGreaterThan(0);
    expect(guarded).toBeLessThan(full / 3);
    expect(lure([{ goods: 'reactor-fuel', pods: 5, cost: 1 }])).toBeGreaterThan(2);
  });
  it('is less for each ship of a convoy than for each by herself, with a cutter less again', () => {
    const game = met(until(convoy(), formed)), c = { ...convoysOf(game)[0], raid: undefined };
    const alone = legRisk({ ...game, company: { ...game.company!, convoys: undefined } }, lineOf(game, 'ship/0')!, 'occator', 'callisto');
    const bare = convoyRisk(game, c, 'occator', 'callisto'), guarded = convoyRisk(game, { ...c, guard: 'cutter' }, 'occator', 'callisto');
    expect(bare).toBeGreaterThan(alone);
    expect(bare / c.ships.length).toBeLessThan(alone);
    expect(guarded).toBeCloseTo(bare * guards.cutter.risk);
    // A patrol comes along only where its own power has a port.
    expect(guardConvoy(game, c.id, 'patrol')).toHaveProperty('no');
    expect(convoyRisk(game, { ...c, guard: 'patrol' }, 'occator', 'callisto')).toBeCloseTo(bare);
    expect(convoyRisk(game, { ...c, shy: game.at + 1 }, 'occator', 'callisto')).toBe(0);
    expect(worstLeg(game, 'ship/0')!.risk).toBeGreaterThan(0);
  });
  it('comes as often as was said', () => {
    const game = until(convoy(), formed), c = convoysOf(game)[0];
    let came = 0;
    for (let i = 0; i < 1000; i++) if (drawRaid(game, c, 0.2, i * DAY, (i + 60) * DAY).raid) came++;
    expect(came).toBeGreaterThan(150);
    expect(came).toBeLessThan(250);
    const raid = drawRaid(game, c, 1, 0, 60 * DAY).raid!;
    expect(raid.at).toBeGreaterThan(10 * DAY);
    expect(raid.until).toBeLessThanOrEqual(60 * DAY);
  });
});

describe('raiders alongside', () => {
  const base = met(until(convoy(), formed)), id = convoysOf(base)[0].id;
  const pods = (game: Game) => game.company!.lines.reduce((n, l) => n + l.cargo.reduce((m, c) => m + c.pods, 0), 0);
  it('asks, and waits three days', () => {
    expect(raidAsked(base)!.id).toBe(id);
    expect(alerts(base)[0].about).toBe('convoy/' + id);
    expect(companyStop(base)!.until).toBeLessThanOrEqual(base.at + 3 * DAY);
  });
  it('is paid off for a toll, and the cargo stays', () => {
    const paid = ok(answerRaid(base, id, 'pay'));
    expect(pods(paid)).toBe(pods(base));
    expect(base.company!.account - paid.company!.account).toBe(900);
    expect(convoyById(paid, id)!.raid).toBeUndefined();
    expect(convoyById(paid, id)!.held).toBe(1);
  });
  it('gets at one ship and no more, whatever the answer', () => {
    for (let i = 0; i < 40; i++) for (const answer of ['run', 'fight'] as const) {
      const c = convoysOf(base)[0], game = putConvoy(base, { ...c, raid: { ...c.raid!, id: 'raid/' + i } }), after = ok(answerRaid(game, id, answer));
      expect(pods(base) - pods(after)).toBeLessThanOrEqual(45);
      const gone = after.company!.lines.filter((l, n) => l.cargo.reduce((m, x) => m + x.pods, 0) < game.company!.lines[n].cargo.reduce((m, x) => m + x.pods, 0));
      expect(gone.length).toBeLessThanOrEqual(1);
      expect(convoyById(after, id)!.lost).toBe(pods(base) - pods(after));
    }
  });
  it('shows odds that add up, better with a cutter beside them, and comes out as they say', () => {
    const c = convoysOf(base)[0], bare = raidOdds(base, c)!, with1 = raidOdds(base, { ...c, guard: 'cutter' })!;
    expect(with1.fight).toBeGreaterThan(bare.fight + 0.3);
    expect(with1.run).toBeGreaterThan(bare.run);
    expect(Math.round(bare.run * 100)).toBe(Math.round(bare.runParts.reduce((n, [, p]) => n + p, 0)));
    let won = 0;
    for (let i = 0; i < 400; i++) { const game = putConvoy(base, { ...c, guard: 'cutter', raid: { ...c.raid!, id: 'r' + i } }); if (convoyById(ok(answerRaid(game, id, 'fight')), id)!.held) won++; }
    expect(Math.abs(won / 400 - with1.fight)).toBeLessThan(0.08);
    expect(raidCounsel(base, c)).toHaveLength(3);
  });
  it('is answered by the captain in front when nobody else does, or when we said so', () => {
    const order = ok(standingOrder(base, id, 'pay')), later = days(order, 4);
    expect(convoyById(later, id)!.raid).toBeUndefined();
    expect(convoyById(later, id)!.held).toBe(1);
    const c = convoysOf(base)[0], soon = putConvoy(ok(trustConvoy(order, id, true)), { ...convoyById(ok(trustConvoy(order, id, true)), id)!, raid: { ...c.raid!, at: base.at + DAY, asked: undefined } });
    const after = days(soon, 2);
    expect(raidAsked(after)).toBeUndefined();
    expect(convoyById(after, id)!.held).toBe(1);
  });
  it('never leaves the company with less than nothing in a hold', () => {
    const poor: Game = { ...base, company: { ...base.company!, account: 10 } }, after = ok(answerRaid(poor, id, 'pay'));
    expect(after.company!.account).toBeGreaterThanOrEqual(0);
    expect(after.company!.lines.every((l) => l.cargo.every((c) => c.pods > 0))).toBe(true);
    expect(Number.isFinite(worth(after))).toBe(true);
  });
});

describe('Windfall in front', () => {
  const ready = () => until(convoy(), (g) => convoysHere(g, 'occator').length > 0);
  const burn = (game: Game, more: Partial<GameFacts> = {}): GameFacts => ({ elapsed: game.at, world: 'ceres', phase: 'burn', fuel: 1, au: 2.8, transfer: { origin: 'ceres', target: 'callisto', drive: 1, start: game.at, arrival: game.at + 200 * DAY }, ...more });
  it('has them wait for her, for a fortnight', () => {
    const game = ready(), id = convoysOf(game)[0].id, waits = ok(takeLead(game, id));
    expect(departures('occator', game.at).some((s) => 'no' in joinConvoy(waits, s))).toBe(true);
    const week = days(waits, 7);
    expect(convoyById(week, id)!.ours).toBeDefined();
    expect(convoyById(week, id)!.lane!.left).toBeGreaterThan(week.at);
    const gone = days(waits, 16);
    expect(convoyById(gone, id)!.ours).toBeUndefined();
    expect(convoyById(gone, id)!.lane!.left).toBeLessThan(gone.at);
    expect(convoyById(ok(giveUpLead(waits, id)), id)!.ours).toBeUndefined();
  });
  it('burns with them, draws more raiders, and brings them in', () => {
    const waits = ok(takeLead(ready(), convoysOf(ready())[0].id)), off = trackLead(waits, burn(waits)), c = leading(off)!;
    expect(c.lane!.due).toBeGreaterThanOrEqual(off.at + 200 * DAY);
    expect(new Set(c.ships.map((s) => lineOf(off, s)!.due)).size).toBe(1);
    expect(ledHulls(off)!.ours).toHaveLength(3);
    expect(meetingChance(off)).toBeGreaterThan(meetingChance({ ...off, company: undefined }));
    expect(ledCover(off)).toBeUndefined();
    expect(ledCover(putConvoy(off, { ...c, guard: 'cutter' }))!.lead).toMatch(/cutter/);
    const there = trackLead({ ...off, at: off.at + 200 * DAY }, burn(off, { phase: 'arrived', world: 'callisto' }));
    expect(leading(there)).toBeUndefined();
    expect(convoysOf(there)[0].raid).toBeUndefined();
    expect(readGame(JSON.parse(JSON.stringify(off)))!.company!.convoys).toEqual(off.company!.convoys);
  });
  it('lets them fly on when she turns away', () => {
    const waits = ok(takeLead(ready(), convoysOf(ready())[0].id)), off = trackLead(waits, burn(waits)), away = trackLead(off, burn(off, { transfer: undefined, phase: 'parked' }));
    expect(leading(away)).toBeUndefined();
    expect(convoysOf(away)[0].lane!.due).toBe(convoysOf(off)[0].lane!.due);
  });
  it('answers for them: a toll keeps them whole, and running leaves them behind', () => {
    const waits = ok(takeLead(ready(), convoysOf(ready())[0].id)), off = trackLead(waits, burn(waits));
    const full: Game = { ...off, inPort: false, company: { ...off.company!, lines: off.company!.lines.map((l) => ({ ...l, cargo: [{ goods: 'propellant' as const, pods: 90, cost: 7_000 }] })) }, meeting: { early: true, id: 'raid-1', raider: 'Cold Tithe', at: off.at, toll: 800, hull: 100 } };
    expect(answers(full)).toBeDefined();
    const c = convoysOf(ok(payToll(full)))[0];
    expect([c.held, c.lost]).toEqual([1, 0]);
    const ran = run(full);
    expect('say' in ran && ran.say).toMatch(/turned to/);
    expect(convoysOf(ok(ran))[0].lost).toBe(45);
    expect(ledAfter(full, 'x', true).company!.lines).toEqual(full.company!.lines);
  });
});

it('a convoy can have a name of its own', () => {
  const game = convoy(2), id = convoysOf(game)[0].id;
  expect(convoyById(ok(nameConvoy(game, id, '  the   Thirsty Four ')), id)!.name).toBe('the Thirsty Four');
});
