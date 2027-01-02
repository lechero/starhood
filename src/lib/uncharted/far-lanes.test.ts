import { expect, test } from 'vitest';
import { berthsFor, boils, daysUnder, deepOf, drinks, netGoods, netMost, roped, stillGoods, watches } from './far-lanes';
import { aboard, legCost, sail, arrive, carries } from './lines';
import type { Company, Line } from './company-types';
import { hullClasses, hullIds, type OldShip } from './old-hulls';
import { trimFacts } from './old-ships';
import { fareFor, inHall, PATIENCE, perDayFrom } from './passengers';
import { readGame } from './save';
import { drafts } from './slip';
import { lying } from './test-kit';
import { DAY, type Game, type GoodsId } from './types';

const at = 300 * DAY;
const hull = (id: OldShip['hull'], more: Partial<OldShip> = {}): OldShip => ({ id: 'ship/a', hull: id, name: 'Long Lunch', sound: 90, cost: 20_000, works: 'sun-earth-l5', due: 0, ready: 0, paid: 0, use: hullClasses[id].uses[0], ...more });
const line = (stops: string[], from: string, more: Partial<Line> = {}): Line => ({ ship: 'ship/a', stops: stops.map((s) => ({ at: s, loads: ['makes', 'trade'] })), next: 0, to: from, due: at, from, left: at - DAY, cargo: [], since: at, loops: 0, sum: 0, began: at, ...more } as Line);
const company = (l: Line): Company => ({ name: 'Dust & Daughters', since: 0, account: 400_000, day: 300, lines: [l], weeks: [], news: [], made: 0 });
const game = (ship: OldShip, l: Line, more: Partial<Game> = {}): Game => ({ ...lying('highport'), epoch: 2_461_423.5, at, oldShips: [ship], company: company(l), ...more });
const deep = hullIds.filter((id) => hullClasses[id].deep);

test('four classes do something on a long way that is worth nothing on a short one, and the others are left as they were', () => {
  expect(deep).toEqual(['albatross', 'scarab', 'samovar', 'dormouse']);
  for (const id of hullIds.filter((h) => hullClasses[h].trim && !deep.includes(h))) {
    for (const mule of [1, 40, 250]) expect(daysUnder({ hull: id }, mule, 1)).toBe(mule / hullClasses[id].trim!.pace);
    expect(watches({ hull: id }, 80)).toEqual({ awake: 80, asleep: 0, share: 1 });
    expect([netMost({ hull: id }), drinks({ hull: id }, 80), berthsFor({ hull: id }, 60, 200)]).toEqual([0, 0, { berths: 60 }]);
  }
  for (const id of deep) expect(drafts.some((d) => d.hull === id), id).toBe(true);
});
test('the long hauler is slow to start, and faster the farther she goes', () => {
  const pace = (mule: number) => mule / daysUnder({ hull: 'albatross' }, mule);
  expect(pace(2)).toBeCloseTo(0.8);
  expect(pace(70)).toBeGreaterThan(1);
  expect(pace(250)).toBeGreaterThan(pace(130));
  const ship = hull('albatross'), l = line(['highport', 'occator'], 'highport'), now = game(ship, l);
  const [short, long] = [20, 200].map((days) => legCost(now, ship, l, 'highport', days, 2, at));
  // Ten times the days, and nowhere near ten times the bill.
  expect(long.wages / short.wages).toBeLessThan(5);
  expect(long.fuel).toBeLessThan(short.fuel * 2);
  expect(legCost(now, ship, l, 'highport', 300, 2, at).fuel).toBe(long.fuel);
});
test('the tug ropes a piece of our own rock, by the length of the way, and it takes no room in her hold', () => {
  const ship = hull('scarab');
  expect(netGoods).toEqual(expect.arrayContaining(['ice', 'basalt']));
  expect(netGoods).not.toContain('iron-nickel');
  expect(roped(ship, 'ice', 1, 120)).toBe(5);
  expect(roped(ship, 'ice', 100, 120)).toBe(500);
  expect(roped(ship, 'ice', 900, 120)).toBe(800);
  // Of something dear she saws off a small piece, so that no comet makes anybody rich in one trip.
  expect(roped(ship, 'ice', 900, 2_000)).toBe(80);
  expect(roped(ship, 'iron-nickel', 100, 200)).toBe(0);
  expect(daysUnder(ship, 100, 1)).toBeGreaterThan(daysUnder(ship, 100) * 1.7);
  expect(trimFacts(ship).slice(0, 2).map((f) => f.text)).toEqual(['60 pods', '800 pods']);
  const site = 'bluff', deed = { site, day: 0, price: 2_000, taken: 0, state: 'held', outpost: { ready: 0, pods: 20, at, works: [], seen: 9 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 } } as unknown as Game['deeds'][number];
  const l = line(['highport', site], site, { next: 1 });
  const out = sail(game(ship, l, { deeds: [deed] }), ship.id, site, at, 3).company!.lines[0];
  const net = out.cargo.filter((c) => c.net);
  if (netGoods.includes('ice' as GoodsId) && net.length) {
    expect(net[0].cost).toBe(0);
    expect(aboard(out)).toBeGreaterThan(carries(ship));
  }
});
test('the still makes propellant on the way, and flies on her own ice', () => {
  const ship = hull('samovar'), ice = { goods: 'ice' as const, pods: 300, cost: 18_000, from: 'occator' };
  expect(stillGoods).toEqual(expect.arrayContaining(['ice', 'hydrate']));
  expect(boils(ship, 300, 2)).toEqual({ done: 10, gives: 9 });
  expect(boils(ship, 300, 90)).toEqual({ done: 300, gives: 285 });
  const l = line(['occator', 'rheasilvia'], 'rheasilvia', { next: 1, from: 'occator', left: at - 80 * DAY, cargo: [ice] });
  const now = game(ship, l), bill = legCost(now, ship, l, 'occator', 80, 2, at);
  expect(bill.fuel).toBe(0);
  expect(bill.ice).toBeGreaterThan(5);
  // With an empty hold she buys her fuel like anybody else.
  expect(legCost(now, ship, { cargo: [] }, 'occator', 80, 2, at)).toMatchObject({ fuel: expect.any(Number) });
  expect(legCost(now, ship, { cargo: [] }, 'occator', 80, 2, at).fuel).toBeGreaterThan(200);
  const plain = arrive(game({ ...ship, hull: 'parasol' }, l), ship.id, true).company!.account, made = arrive(game(ship, { ...l, bill }), ship.id, true).company!.account;
  // Vesta pays twice as much for propellant as for ice.
  expect(made - 400_000).toBeGreaterThan((plain - 400_000) * 1.4);
});
test('the sleepers wait longer and pay less, and nobody lies down for a trip of a day', () => {
  const ship = hull('dormouse'), berths = carries(ship);
  expect(berths).toBe(180);
  expect(berthsFor(ship, berths, 2)).toEqual({ berths: deepOf(ship).sleep!.awake });
  const l = line(['highport', 'occator'], 'highport'), out = sail(game(ship, l), ship.id, 'highport', at, 6).company!.lines[0];
  expect(out.to).toBe('occator');
  expect(out.guests!.n).toBe(180);
  expect(out.guests!.fare).toBeLessThan(fareFor(150));
  const near = sail(game(ship, line(['highport', 'shackleton'], 'highport')), ship.id, 'highport', at, 6).company!.lines[0];
  expect(near.guests!.n).toBe(16);
  expect(inHall(game(ship, l), 'occator', at, 300)).toBe(Math.floor(300 * perDayFrom('occator')));
  expect(inHall(game(ship, l), 'occator', at)).toBe(Math.floor(PATIENCE * perDayFrom('occator')));
});
test('a save keeps the net and the ice she burns, and one from before them opens', () => {
  const l = line(['highport', 'occator'], 'highport', { cargo: [{ goods: 'ice', pods: 400, cost: 0, net: true }], bill: { wages: 10, fuel: 0, ice: 12 } });
  for (const one of [game(hull('scarab'), l), game(hull('mule'), line(['highport', 'occator'], 'highport', { bill: { wages: 10, fuel: 4 } }))])
    expect(readGame(JSON.parse(JSON.stringify(one)))).toEqual(JSON.parse(JSON.stringify(one)));
});
