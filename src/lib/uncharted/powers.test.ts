import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { PORTS } from '../world/ports';
import { buyVi, register, startLine, transfer } from './company';
import { enter } from './company-books';
import { settleCompany } from './company-clock';
import { newGame } from './game';
import { listPrice, prices, sell, stow, wantsHere } from './goods';
import { berthFee } from './harbour';
import { laneSale, legRisk } from './lines';
import { hullClasses } from './old-hulls';
import { shipsFor } from './old-ships';
import { wayStations } from './anchorages';
import { ownerIds, type OwnerId } from './owners';
import { assayFee, listing, priceOf, sites, siteOf } from './claims';
import { buysAt, homesOf, members, membersOf, powers, powerList } from './powers';
import { breakContract, contractPays, contractTerms, sign, signHold } from './powers-contracts';
import { carried, clerkShare, dug, fed, filedByOthers, mark, powersOf, quarrelAt, standingWith, takeSide, tierFrom, tierOf, tierWith, weigh, withPowers } from './powers-standing';
import type { Contract } from './powers-types';
import { buyOut, buyoutHold, buyoutPrice, houseList, rivalFor, rivalsAt, rivalsOf } from './rivals';
import { refitOffer, yardAt } from './refit-orders';
import { regionIds, rockOf, rocksIn } from './rocks';
import { readGame } from './save';
import { DAY, goodsIds, type Deed, type Did, type Game } from './types';

const START = 203 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const again = (game: Game) => readGame(JSON.parse(JSON.stringify(game)));
function rock() {
  for (let seed = 1; seed < 400; seed++) {
    const game = newGame(seed, 2_461_400.5);
    for (const region of regionIds.slice(0, 3)) for (const id of rocksIn(game, region)) { const r = rockOf(id); if (r?.solid && r.site?.ore === 'iron-nickel' && r.metres >= 350) return { game, id }; }
  }
  throw new Error('no such rock');
}
const { game: fresh, id: site } = rock();
const deed: Deed = { site, day: 190, price: 2_000, taken: 0, state: 'held', outpost: { ready: START - 20 * DAY, pods: 0, at: START, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 } };
const captain: Game = { ...fresh, at: START, purse: 20_000, inPort: true, world: 'ceres', deeds: [deed], call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...fresh.tally, visited: ['highport', 'shackleton', 'phobos-yard', 'occator', 'rheasilvia'] } };
const plain = ok(transfer(ok(buyVi(ok(register(captain, 'Norgate & Niece')))), 8_000));
const busy = ok(startLine(plain, 'ship/auntie-vi', [{ at: 'occator', loads: ['needs', 'trade'] }, { at: site, loads: ['makes'] }, { at: 'phobos-yard', loads: ['trade'] }]));
const run = (game: Game, days: number) => { const at = game.at + days * DAY; return settleCompany({ ...game, at }); };
/** A company with a standing. */
const at = (rows: Partial<Record<OwnerId, number>>, game = plain): Game => withPowers(run(game, 0), { ...powersOf(game), regard: rows });
const offer = (change: Partial<Contract> = {}): Contract => ({ id: 'contract/1/mars-commonwealth', of: 'mars-commonwealth', kind: 'supply', title: '100 pods of metals for Phobos Yard', town: 'phobos-yard', goods: 'metals', want: 100, days: 200, each: 40, prize: 5_000, open: START + 30 * DAY, ...change });
const withOffer = (...offers: Contract[]) => withPowers(plain, { offers });

describe('who the powers are', () => {
  test('each has a sheet, and quarrels and friendships go both ways', () => {
    expect(powerList.map((p) => p.id)).toEqual([...ownerIds]);
    for (const p of powerList) {
      if (p.foe) expect(powers[p.foe].foe, p.id).toBe(p.id);
      expect(p.friends).not.toContain(p.foe);
      expect(p.friends).not.toContain(p.id);
      for (const line of [p.is, p.envoy.cold, p.envoy.known, p.envoy.trusted, p.trusted.say, p.partner.say]) expect(line.length, line).toBeLessThanOrEqual(140);
    }
  });
  test('each that buys somewhere is short of things that port buys', () => {
    for (const p of powerList) for (const goods of p.short) if (buysAt(p.id).length) expect(buysAt(p.id).some((town) => wantsHere(town, goods)), p.id + ' ' + goods).toBe(true);
    expect(homesOf('earth-accord')).toEqual(['highport', 'terminator']);
    expect(homesOf('ishtar')).toEqual(['ishtar']);
    // One without a port has a desk at somebody else’s, until its own is on the chart.
    for (const id of ['jovian', 'titan-assembly', 'longline', 'far-wardens'] as const) expect(buysAt(id).length, id).toBeGreaterThan(0);
  });
  test('three members in each government buy things its ports buy, and never the same', () => {
    for (const id of ['earth-accord', 'mars-commonwealth'] as const) {
      expect(membersOf(id)).toHaveLength(3);
      const all = membersOf(id).flatMap((m) => m.wants);
      expect(new Set(all).size).toBe(all.length);
      for (const goods of all) expect(homesOf(id).some((town) => wantsHere(town, goods)), goods).toBe(true);
    }
    expect(new Set(members.map((m) => m.id)).size).toBe(members.length);
  });
  test('nobody borrowed a name', () => {
    const files = [...readdirSync('src/data/starhood', { recursive: true }).map(String).filter((f) => /\.(ts|json)$/.test(f)).map((f) => 'src/data/starhood/' + f), 'src/lib/story/script.ts', 'src/lib/uncharted/towns.ts', 'src/lib/uncharted/crew.ts', 'src/lib/uncharted/captains.ts'];
    const texts = files.map((f) => readFileSync(f, 'utf8'));
    const names = [...powerList.map((p) => p.envoy), ...houseList.map((h) => h.head)].map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of [...names, ...names.map((n) => n.split(' ')[1]), ...houseList.map((h) => h.name)]) expect(texts.some((t) => new RegExp('(?<![\\p{L}])' + name + '(?![\\p{L}])', 'u').test(t)), name).toBe(false);
  });
});

describe('what they think of us', () => {
  test('nobody has an opinion before there is a company', () => {
    expect(settleCompany({ ...captain, at: captain.at + 90 * DAY }).powers).toBeUndefined();
    expect(mark(captain, 'halden', -40, 'x', START)).toBe(captain);
    expect(fed(captain, 'occator', 'food', 400)).toBe(captain);
    const trusted = { ...captain, ownerTrust: { 'earth-accord': 500 } };
    expect(berthFee(trusted, 'highport')).toBe(berthFee(captain, 'highport'));
  });
  test('the tiers, and how far the captain’s own name goes', () => {
    expect([-100, -49, -10, 0, 25, 60].map(tierOf)).toEqual(['Sour', 'Cold', 'Known', 'Known', 'Trusted', 'Partner']);
    expect(standingWith({ ...plain, ownerTrust: { selene: 300 } }, 'selene')).toBe(20);
  });
  test('what we bring earns a point a week at most, and what is short counts double', () => {
    const food = weigh(fed(plain, 'occator', 'food', 30), START), ore = weigh(fed(plain, 'occator', 'pgm', 30), START);
    expect(standingWith(food, 'occator')).toBe(1);
    expect(standingWith(ore, 'occator')).toBe(0);
    expect(standingWith(food, 'jovian')).toBe(0);
    const much = weigh(fed(plain, 'occator', 'food', 2_000), START);
    expect(standingWith(much, 'occator')).toBe(1);
    expect(standingWith(much, 'jovian')).toBe(1);
    expect(powersOf(much).marks[0].why).toMatch(/keep bringing/);
  });
  test('a reason is written down for every point, in one line for one sort of thing', () => {
    const game = weigh(plain, START), one = dug(game, siteOf('vestalia-ledge'), START);
    expect(powersOf(one).marks.reduce((n, m) => n + m.by, 0)).toBe(Object.values(powersOf(one).regard).reduce((n, v) => n + v, 0));
    expect(standingWith(one, 'halden')).toBe(-4);
    const long = run(busy, 700);
    for (const id of ownerIds) expect(powersOf(long).marks.filter((m) => m.of === id && m.key === 'fed').length).toBeLessThanOrEqual(3);
  });
  test('nobody is the partner of two that do not speak', () => {
    const game = mark(at({ 'earth-accord': 70, 'mars-commonwealth': 55 }), 'mars-commonwealth', 20, 'x', START);
    expect(tierWith(game, 'earth-accord')).toBe('Partner');
    expect(standingWith(game, 'mars-commonwealth')).toBe(tierFrom.Partner - 1);
  });
  test('a grudge wears off, and an old friend forgets down to trust', () => {
    const later = run(at({ halden: -30, ishtar: 60 }), 1_400);
    expect(standingWith(later, 'halden')).toBeGreaterThan(-5);
    expect(standingWith(later, 'ishtar')).toBeGreaterThanOrEqual(25);
    expect(standingWith(later, 'ishtar')).toBeLessThan(35);
  });
  test('Meridian minds its own lanes, and likes the others', () => {
    expect(powersOf(weigh(carried(plain, 'highport', 'shackleton', 130), START + 7 * DAY)).regard.meridian).toBe(-1);
    expect(powersOf(weigh(carried(plain, 'occator', 'shackleton', 130), START)).regard.meridian).toBe(1);
  });
});

describe('what it opens and what it costs', () => {
  const price = (game: Game) => laneSale(game, 'occator', 'food', 50);
  test('a clerk takes more from those who are in the bad books, and nobody is shut out', () => {
    expect(clerkShare(at({ occator: -20 }), 'occator')).toBe(2);
    expect(clerkShare(at({ occator: -100 }), 'occator')).toBe(3);
    expect(price(at({ occator: -100 }))).toBeGreaterThan(price(plain) * 0.88);
    expect(price(at({ occator: 60 }))).toBeGreaterThan(price(plain));
    expect(berthFee(at({ 'earth-accord': -100 }), 'highport')).toBe(2 * berthFee(plain, 'highport'));
    expect(berthFee(at({ 'earth-accord': 25 }), 'highport')).toBe(berthFee(plain, 'highport') / 2);
  });
  test('each power gives something else', () => {
    const says = powerList.flatMap((p) => [p.trusted.say, p.partner.say]);
    expect(new Set(says).size).toBe(says.length);
    expect(yardAt(at({ 'mars-commonwealth': 60 }), 'phobos-yard')!.asks).toBe(0.8);
    const line = { ship: 'ship/auntie-vi' };
    expect(legRisk(at({ freehold: 60 }, busy), line, 'occator', 'phobos-yard')).toBeCloseTo(legRisk(busy, line, 'occator', 'phobos-yard') * 0.2, 9);
    expect(legRisk(at({ 'far-wardens': 60 }, busy), line, 'occator', 'phobos-yard')).toBe(legRisk(busy, line, 'occator', 'phobos-yard'));
    const ledge = siteOf('vestalia-ledge')!;
    expect(priceOf(at({ halden: 25 }), ledge)).toBe(10_200);
    expect(assayFee(ledge, at({ 'far-wardens': 25 }))).toBe(0);
    expect(laneSale(at({ ishtar: 25 }), 'ishtar', 'machinery', 50)).toBeGreaterThan(laneSale(plain, 'ishtar', 'machinery', 50) * 1.07);
    const dealer = wayStations.find((w) => w.dealer)!;
    expect(shipsFor(at({ selene: 60 }), dealer).length).toBe(shipsFor(plain, dealer).length + 1);
  });
  test('a refit takes half the days at Phobos for somebody Mars trusts', () => {
    const lies = (game: Game): Game => ({ ...game, oldShips: game.oldShips!.map((s) => ({ ...s, berth: 'mars' })) }), ship = (g: Game) => g.oldShips![0];
    const a = lies(plain), b = lies(at({ 'mars-commonwealth': 25 }));
    expect(refitOffer(b, ship(b), 'engine')!.days).toBeLessThan(refitOffer(a, ship(a), 'engine')!.days);
  });
  test('a member inside a government pays a tenth more, for a year at least', () => {
    expect(takeSide(plain, 'hellas')).toEqual({ no: expect.stringMatching(/trust/) });
    const game = at({ 'mars-commonwealth': 30 }), with1 = ok(takeSide(game, 'hellas'));
    expect(laneSale(with1, 'phobos-yard', 'ice', 50)).toBeGreaterThan(laneSale(game, 'phobos-yard', 'ice', 50) * 1.09);
    expect(laneSale(with1, 'phobos-yard', 'metals', 50)).toBe(laneSale(game, 'phobos-yard', 'metals', 50));
    expect(takeSide({ ...with1, at: with1.at + 100 * DAY }, 'lift-foot')).toEqual({ no: expect.stringMatching(/for a year/) });
    expect('game' in takeSide({ ...with1, at: with1.at + 366 * DAY }, 'lift-foot')).toBe(true);
  });
});

describe('contracts', () => {
  test('a season of metals: every ship of ours counts, Windfall too, and the other side cools', () => {
    const game = ok(sign(withOffer(offer()), 'contract/1/mars-commonwealth'));
    expect(powersOf(game).signed).toHaveLength(1);
    expect(standingWith(game, 'earth-accord')).toBe(-3);
    const there: Game = { ...game, call: { town: 'phobos-yard', since: game.at, berthPaid: true, rounds: 0 }, hold: stow([], 'metals', 10, 1_000) };
    const sold = ok(sell(there, 'phobos-yard', 'metals', 10));
    expect(powersOf(sold).signed[0].done).toBe(10);
    expect(sold.company!.account).toBe(game.company!.account + 400);
    let next = sold;
    for (let i = 0; i < 9; i++) next = ok(sell({ ...next, hold: stow([], 'metals', 10, 1_000) }, 'phobos-yard', 'metals', 10));
    expect(powersOf(next).signed).toHaveLength(0);
    expect(next.company!.account).toBe(game.company!.account + 4_000 + 5_000);
    expect(standingWith(next, 'mars-commonwealth')).toBe(10);
    expect(powersOf(next).ended[0].how).toBe('done');
  });
  test('a line that loads what it asks for delivers it', () => {
    const signed = ok(sign(withOffer(offer({ goods: 'ice', want: 60, days: 400 })), 'contract/1/mars-commonwealth'));
    const line = ok(startLine(signed, 'ship/auntie-vi', [{ at: 'occator', loads: ['ice'] }, { at: 'phobos-yard', loads: ['trade'] }]));
    const later = run(line, 380);
    expect(powersOf(later).ended.find((e) => e.id === offer().id)?.how).toBe('done');
    expect(later.company!.weeks.length).toBeGreaterThan(0);
  });
  test('one that is late costs standing and the advance, and can be given back', () => {
    const build = offer({ kind: 'build', town: undefined, goods: undefined, bay: 'habitat', want: 1, each: 0, advance: 800, prize: 2_000, days: 60 });
    const signed = ok(sign(withOffer(build), build.id));
    expect(signed.company!.account).toBe(plain.company!.account + 800);
    const late = run(signed, 90);
    expect(powersOf(late).signed).toHaveLength(0);
    expect(powersOf(late).ended.find((e) => e.id === build.id)?.how).toBe('late');
    expect(powersOf(late).marks.find((m) => m.why === 'We did not keep a contract')?.by).toBe(-8);
    expect(ok(breakContract(signed, build.id)).company!.account).toBe(plain.company!.account);
  });
  test('two sides ask, and one of them gets us', () => {
    const a = offer({ versus: 'contract/1/earth-accord' }), b = offer({ id: 'contract/1/earth-accord', of: 'earth-accord', town: 'highport', versus: a.id });
    const game = ok(sign(withOffer(a, b), a.id));
    expect(powersOf(game).offers).toHaveLength(0);
    expect(standingWith(game, 'earth-accord')).toBe(-6);
    expect(signHold(game, offer({ id: 'x' }))).toMatch(/to keep already/);
  });
  test('what we leave, somebody else may sign', () => {
    const game = run(plain, 7), c = Array.from({ length: 40 }, (_, i) => offer({ id: 'contract/' + i + '/selene', of: 'selene', town: 'shackleton', open: game.at })).find((o) => rivalFor(game, o))!;
    const later = run(withPowers(game, { offers: [c] }), 14);
    expect(powersOf(later).ended.find((e) => e.id === c.id)).toMatchObject({ how: 'rival' });
    expect(later.company!.news.some((n) => n.about?.startsWith('rival/') && /signed what we left/.test(n.text))).toBe(true);
  });
  test('offers come by the week, in a size that suits the company, and read well', () => {
    const rich = enter(busy, 'hire', 300_000), seen = new Map<string, Contract>(), small = new Map<string, Contract>();
    for (let game = rich, i = 0; i < 90; i++) { game = run(game, 7); for (const c of powersOf(game).offers) seen.set(c.id, c); expect(powersOf(game).offers.length).toBeLessThanOrEqual(4); }
    for (let game = busy, i = 0; i < 90; i++) { game = run(game, 7); for (const c of powersOf(game).offers) small.set(c.id, c); }
    const mean = (rows: Contract[]) => rows.reduce((n, c) => n + contractPays(c), 0) / rows.length;
    expect(seen.size).toBeGreaterThan(12);
    expect(mean([...seen.values()])).toBeGreaterThan(2 * mean([...small.values()]));
    for (const c of seen.values()) { expect(c.title + contractTerms(c)).not.toMatch(/undefined|NaN/); if (c.kind === 'supply') expect(prices[c.town!][c.goods!], c.id).toBeTruthy(); }
  });
});

describe('the other companies', () => {
  test('go by the clock, and one long skip ends where many short ones do', () => {
    const once = run(busy, 600);
    let often = busy;
    for (let day = 0; day < 600; day++) often = run(often, 1);
    expect(often.powers).toEqual(once.powers);
    expect(often.company).toEqual(once.company);
    expect(often.glut).toEqual(once.glut);
    expect(rivalsOf(once)).toHaveLength(3);
  });
  test('file ground nobody here holds, and no office shows it', () => {
    let filed = false;
    for (let seed = 1; seed < 12; seed++) {
      const game = run({ ...plain, seed }, 500), held = filedByOthers(game);
      expect(new Set(held).size).toBe(held.length);
      expect(held.length).toBeLessThanOrEqual(4);
      for (const id of held) { filed = true; expect(siteOf(id)!.grade).not.toBe('D'); expect(listing(game).map((s) => s.id)).not.toContain(id); }
    }
    expect(filed).toBe(true);
    expect(sites.length).toBeGreaterThan(8);
  });
  test('lie at the ports of their lanes, two weeks at a time, and are seen to go', () => {
    const game = run(plain, 30);
    let here = 0;
    for (let day = 0; day < 200; day++) for (const s of rivalsAt({ ...game, at: game.at + day * DAY }, 'occator')) { here++; expect(hullClasses[s.ship.hull].trim).toBeTruthy(); if (s.left) expect(s.left).toBeGreaterThan(game.at + (day - 1) * DAY); else expect(s.due).toBeGreaterThan(game.at + day * DAY); }
    expect(here).toBeGreaterThan(10);
  });
  test('have ships with a The of their own, and the news says it once', () => {
    const news = [1, 2, 3, 4].flatMap((seed) => { let game: Game = { ...busy, seed }; const said: string[] = []; for (let i = 0; i < 12; i++) { game = run(game, 100); said.push(...game.company!.news.map((n) => n.text)); } return said; });
    expect(news.some((text) => / The Son-in-Law/.test(text))).toBe(true);
    expect(news.filter((text) => /\bthe The\b/.test(text))).toEqual([]);
  });
  test('can be bought by a large company, with their ships', () => {
    const game = run(plain, 30), [r] = rivalsOf(game);
    expect(buyoutHold(game, r)).toMatch(/concern/);
    const rich = enter(game, 'hire', 900_000), next = ok(buyOut(rich, r.id));
    expect(next.company!.account).toBe(rich.company!.account - buyoutPrice(r));
    expect(next.oldShips!.length).toBe(1 + r.ships.length);
    expect(rivalsOf(next)[0].gone?.how).toBe('ours');
    expect(again(next)).toEqual(next);
    expect(rivalsOf(run(next, 200))[0].ships).toHaveLength(0);
    // Nobody makes money by buying a house and selling the ships.
    expect(0.55 * next.oldShips!.slice(1).reduce((n, s) => n + s.cost, 0)).toBeLessThan(buyoutPrice(r));
  });
});

describe('the save', () => {
  test('keeps all of it', () => {
    const game = ok(sign(withPowers(run(busy, 300), { offers: [offer({ open: START + 900 * DAY })] }), offer().id));
    expect(again(game)).toEqual(game);
  });
  test('from before any of this opens as it is, and begins at the end of the week', () => {
    const old = again(busy)!;
    expect(old).toEqual(busy);
    expect(old.powers).toBeUndefined();
    const closed = { ...old, ring: { stage: 2, given: {}, pods: 400 } };
    const later = run(closed, 7);
    expect(standingWith(later, 'earth-accord')).toBe(16);
    expect(standingWith(later, 'mars-commonwealth')).toBe(-6);
    expect(rivalsOf(later)).toHaveLength(3);
  });
  test('two that do not get on fall out now and then', () => {
    const days = Array.from({ length: 1_000 }, (_, d) => quarrelAt(plain, START + d * DAY)).filter(Boolean);
    expect(days.length).toBeGreaterThan(150);
    expect(days.length).toBeLessThan(500);
  });
});
test('the goods in the sheets are goods of the game', () => {
  for (const p of powerList) for (const goods of p.short) expect(goodsIds).toContain(goods);
  expect(listPrice('phobos-yard', 'ice')).toBe(150);
  expect(Object.keys(PORTS).length).toBeGreaterThan(8);
});
