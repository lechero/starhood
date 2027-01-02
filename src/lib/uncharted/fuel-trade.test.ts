import { describe, expect, it } from 'vitest';
import { balance, bays, dayAt, flows, inStore, shelf, FARM, SHELF } from './bays';
import { settleCompany } from './company-clock';
import { alerts } from './company';
import { weekNet } from './company-books';
import type { Bay, BayId, Gallery, Stock } from './company-types';
import { askFee, farmDay, farmDemand, fleetAt, pressPellets } from './fuel-farm';
import { hosePrice } from './fuel-market';
import { asks, dropSupply, monthPays, passSupply, signSupply, supplied, suppliesOf, supplyOffers } from './fuel-supply';
import { dropTank, emptyTank, fillTank, orderTank, takeTank, tankAt, tankHold } from './fuel-tanks';
import { lit } from './engines';
import { newGame } from './game';
import { feedTorch, iceHold, icePods } from './torch';
import { prices, sellsHere, wantsHere } from './goods';
import { readGame } from './save';
import { rockOf, regionIds, rocksIn } from './rocks';
import { DAY, goodsIds, townIds, type Deed, type Did, type Game } from './types';

const START = 260 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const open = (id: BayId, more: Partial<Bay> = {}): Bay => ({ id, since: 0, ready: 1, ...more });
const rocks = new Map<string, { fresh: Game; site: string }>();
/** A save with a large solid rock of this ore near Ceres. */
function rockIn(ore: string) {
  if (!rocks.has(ore)) for (let seed = 1; seed < 400 && !rocks.has(ore); seed++) {
    const fresh = newGame(seed, 2_461_400.5), site = regionIds.slice(0, 3).flatMap((r) => rocksIn(fresh, r)).find((id) => { const r = rockOf(id); return r?.solid && r.metres > 350 && r.site?.ore === ore; });
    if (site) rocks.set(ore, { fresh, site });
  }
  return rocks.get(ore)!;
}
function base(list: Bay[], store: Stock, ore = 'ice'): { game: Game; deed: Deed } {
  const { fresh, site } = rockIn(ore);
  const gallery: Gallery = { bays: list, store };
  const deed: Deed = { site, day: 1, price: 2_000, taken: 0, state: 'held', outpost: { ready: 1, pods: 0, at: START, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 }, gallery };
  const game: Game = { ...fresh, at: START, purse: 40_000, deeds: [deed], tally: { ...fresh.tally, visited: [...townIds] }, company: { name: 'Test', since: 200 * DAY, account: 60_000, day: 260, lines: [], weeks: [], news: [], made: 0 } };
  return { game, deed };
}
const fed: Stock = { food: 50, filters: 50, cells: 50 };
const works = [open('reactor'), open('habitat')];

describe('a refinery', () => {
  it('makes more than twice what a still does, and oxygen beside it', () => {
    const { game, deed } = base([...works, open('refinery')], { ...fed, ice: 60 });
    const { store } = dayAt(game, deed, START + DAY).deed.gallery!;
    expect(store.propellant).toBeCloseTo(4.7);
    expect(store.oxygen).toBeCloseTo(1.3);
    expect(bays.refinery.gives! + bays.refinery.side!.oxygen!).toBeCloseTo(bays.refinery.takes!);
    expect(bays.refinery.gives!).toBeGreaterThan(2 * bays.still.gives!);
    expect(balance(deed, START).light).toBeGreaterThanOrEqual(balance(deed, START).lightWant);
  });
  it('lets oxygen go when the shelf is full, and works on', () => {
    const { game, deed } = base([...works, open('refinery')], { ...fed, ice: 60, oxygen: SHELF - 0.5 });
    const { store } = dayAt(game, deed, START + DAY).deed.gallery!;
    expect(store.oxygen).toBe(SHELF);
    expect(store.propellant).toBeCloseTo(4.7);
  });
  it('stops when nobody fetches the propellant', () => {
    const { game, deed } = base([...works, open('refinery')], { ...fed, ice: 60, propellant: SHELF });
    expect(dayAt(game, deed, START + DAY).deed.gallery!.store.ice).toBeGreaterThanOrEqual(60);
  });
  it('takes methane as it is', () => {
    const { game, deed } = base([...works, open('refinery')], { ...fed, methane: 60 }, 'iron-nickel');
    const { store } = dayAt(game, deed, START + DAY).deed.gallery!;
    expect(store.propellant).toBeCloseTo(6);
    expect(store.oxygen).toBeUndefined();
  });
  it('presses pellets of heavy ice and helium-3, and a reactor runs on them for most of a year', () => {
    const { game, deed } = base([...works, open('refinery')], { ...fed, deuterium: 20, helium3: 20 }, 'iron-nickel');
    const pressed = ok(pressPellets(game, deed.site, 2, true)), next = dayAt(pressed, pressed.deeds[0], START + DAY).deed;
    expect(next.gallery!.store['reactor-fuel']).toBeCloseTo(0.3);
    expect(next.gallery!.store.propellant).toBeUndefined();
    const dark = base([...works], { food: 50, filters: 50, 'reactor-fuel': 1 }), after = dayAt(dark.game, dark.deed, START + DAY).deed;
    expect(after.gallery!.short).toBeUndefined();
    expect(1 / (1 - after.gallery!.store['reactor-fuel']!)).toBeGreaterThan(300);
  });
  it('shows on the page what it does in a day', () => {
    const { game, deed } = base([...works, open('refinery')], { ...fed, ice: 60 }), rows = new Map(flows(game, deed).map((f) => [f.goods, f]));
    expect(rows.get('propellant')!.in).toBeCloseTo(4.7);
    expect(rows.get('oxygen')!.in).toBeCloseTo(1.3);
  });
});

describe('a tank farm', () => {
  const store = { ...fed, propellant: 300 };
  it('has room for four hundred pods more of each fuel, and not of anything else', () => {
    const { deed } = base([...works, open('tankfarm', { ran: 1 })], store);
    expect(shelf(deed, 'propellant')).toBe(SHELF + FARM);
    expect(shelf(deed, 'oxygen')).toBe(SHELF + FARM);
    expect(shelf(deed, 'metals')).toBe(SHELF);
    expect(shelf(deed)).toBe(SHELF);
  });
  it('sells to strangers by what is asked, and a fleet takes a lot', () => {
    const { game, deed } = base([...works, open('tankfarm')], store);
    const quiet = Array.from({ length: 300 }, (_, i) => START + i * DAY).find((t) => !fleetAt(game, deed.site, t))!, busy = Array.from({ length: 300 }, (_, i) => START + i * DAY).find((t) => fleetAt(game, deed.site, t))!;
    const fee = (f: 'cheap' | 'fair' | 'dear' | 'shut') => ok(askFee(game, deed.site, f)).deeds[0];
    const day = (d: Deed, t: number) => farmDemand(game, d, t) * (farmDay(game, d, t + DAY / 2).cr / Math.max(1e-9, farmDay(game, d, t + DAY / 2).t));
    expect(farmDemand(game, fee('cheap'), quiet)).toBeGreaterThan(farmDemand(game, fee('fair'), quiet));
    expect(farmDemand(game, fee('shut'), busy)).toBe(0);
    // On a quiet day dear earns least, and in a fleet it earns most.
    expect(day(fee('dear'), quiet)).toBeLessThan(day(fee('fair'), quiet));
    expect(day(fee('dear'), busy)).toBeGreaterThan(day(fee('fair'), busy));
    expect(farmDemand(game, fee('fair'), busy)).toBeGreaterThan(5 * farmDemand(game, fee('fair'), quiet));
  });
  it('is in the books', () => {
    const { game } = base([...works, open('tankfarm')], store), end = settleCompany({ ...game, at: START + 30 * DAY });
    const sold = end.company!.weeks.reduce((n, w) => n + (w.pumps ?? 0), 0);
    expect(sold).toBeGreaterThan(1_000);
    expect(end.company!.account).toBe(60_000 + end.company!.weeks.reduce((n, w) => n + weekNet(w), 0));
    expect(inStore(end.deeds[0].gallery, 'propellant')).toBeLessThan(290);
  });
});

describe('our tanks at a port', () => {
  const { game } = base([], {});
  it('are filled when fuel is cheap and sold when it is dear, and that pays a little', () => {
    const gains = [1, 2, 3, 4, 5, 6].map((seed) => {
      const begun = ok(takeTank({ ...game, seed }, 'occator', 3)), end = settleCompany({ ...begun, at: START + 1_000 * DAY });
      return ok(dropTank(end, 'occator')).company!.account - 60_000;
    });
    const day = gains.reduce((n, g) => n + g, 0) / gains.length / 1_000;
    expect(day).toBeGreaterThan(12);
    expect(day).toBeLessThan(70);
  });
  it('make nothing out of thin air: filled and emptied on one day is a loss', () => {
    const full = ok(fillTank(ok(takeTank(game, 'occator', 2)), 'occator'));
    expect(tankAt(full, 'occator')!.t).toBe(400);
    expect(ok(emptyTank(full, 'occator')).company!.account).toBeLessThan(60_000);
    expect(hosePrice('occator', full)).toBeGreaterThanOrEqual(hosePrice('occator', game));
  });
  it('never sell what stays for our own ships', () => {
    let next = ok(orderTank(ok(fillTank(ok(takeTank(game, 'psyche-deep', 2)), 'psyche-deep')), 'psyche-deep', { sell: 10, keep: 1 / 3 }));
    next = settleCompany({ ...next, at: START + 700 * DAY });
    expect(tankAt(next, 'psyche-deep')!.t).toBeGreaterThanOrEqual(133);
  });
  it('are not for a port that is too small', () => {
    expect(tankHold(game, 'pluto', 2, false)).toBeTruthy();
    expect(tankHold(game, 'pluto', 1, false)).toBeUndefined();
  });
});

describe('a supply contract', () => {
  const { game } = base([], {});
  const at = Array.from({ length: 60 }, (_, i) => START + i * 30 * DAY).find((t) => supplyOffers({ ...game, at: t }).some((o) => o.town === 'phobos-yard' && o.goods === 'propellant'))!;
  const then: Game = { ...game, at, company: { ...game.company!, day: Math.floor(at / DAY) } }, offer = supplyOffers(then).find((o) => o.town === 'phobos-yard' && o.goods === 'propellant')!;
  it('asks only for what the port buys, and nobody sells there', () => {
    for (const a of asks) { expect(wantsHere(a.town, a.goods), a.town + ' ' + a.goods).toBe(true); expect(sellsHere(a.town, a.goods)).toBe(false); }
  });
  it('pays more with every month that is kept', () => {
    let next = ok(signSupply(then, offer.id));
    next = supplied(next, 'phobos-yard', 'propellant', offer.pods * 3);
    const end = settleCompany({ ...next, at: at + (offer.grace + 30 * 3 + 1) * DAY });
    const s = suppliesOf(end)[0];
    expect(s).toMatchObject({ kept: 3, missed: 0, row: 3, ahead: 0 });
    expect(monthPays(offer, 3)).toBeGreaterThan(monthPays(offer, 0));
    expect(end.company!.account - next.company!.account).toBe(monthPays(offer, 0) + monthPays(offer, 1) + monthPays(offer, 2));
  });
  it('costs something when a month is missed, and ends after three', () => {
    const next = ok(signSupply(then, offer.id));
    expect(alerts({ ...next, at: at + offer.grace * DAY }).some((a) => a.kind === 'fuel')).toBe(true);
    const end = settleCompany({ ...next, at: at + (offer.grace + 30 * 3 + 1) * DAY });
    expect(suppliesOf(end)).toEqual([]);
    expect(end.company!.account - next.company!.account).toBe(-3 * offer.pods * offer.fine);
  });
  it('can be passed on, or given back', () => {
    expect(supplyOffers(ok(passSupply(then, offer.id))).some((o) => o.id === offer.id)).toBe(false);
    expect(ok(dropSupply(ok(signSupply(then, offer.id)), offer.id)).company!.account).toBeLessThan(60_000);
  });
});

describe('what the first chapters know of it', () => {
  it('nobody sells oxygen or pellets, so no early captain trades in them', () => {
    for (const town of townIds) for (const goods of ['oxygen', 'reactor-fuel', 'methane'] as const) expect(sellsHere(town, goods)).toBe(false);
    for (const town of townIds) for (const goods of Object.keys(prices[town])) expect(goodsIds).toContain(goods);
  });
});

it('is kept in a save, and a save without it opens', () => {
  const { game } = base([open('refinery', { press: true }), open('tankfarm', { fee: 'dear' })], {});
  const full = ok(fillTank(ok(takeTank(game, 'occator', 1)), 'occator')), back = readGame(JSON.parse(JSON.stringify(full)))!;
  expect(back.company!.fuel).toEqual(full.company!.fuel);
  expect(back.deeds[0].gallery!.bays).toEqual(full.deeds[0].gallery!.bays);
  const old = JSON.parse(JSON.stringify(game));
  delete old.company.fuel;
  expect(readGame(old)!.company!.fuel).toBeUndefined();
  // A book that cannot be read costs the fuel business, and not the game.
  old.company.fuel = { tanks: 'all of them' };
  expect(readGame(old)!.company!.fuel).toBeUndefined();
});

describe('pellets in the burner', () => {
  const torch = (hold: Game['hold']): Game => ({ ...newGame(5), hold, engines: { fitted: 'torch', owned: ['twins', 'torch'] } });
  const pods = (goods: 'deuterium' | 'reactor-fuel', n: number) => ({ goods, pods: n, cost: 0 });
  it('light the torch, and last half as long again as heavy ice', () => {
    const fed = torch([pods('reactor-fuel', 3)]);
    expect(lit(fed)).toBe(true);
    expect(icePods(fed, 24_000)).toBe(1);
    expect(icePods(torch([pods('deuterium', 2)]), 24_000)).toBe(2);
    const after = feedTorch(fed, 30_000);
    expect(after.hold.find((l) => l.goods === 'reactor-fuel')!.pods).toBe(1);
    expect(after.engines!.burnt).toBe(6_000);
  });
  it('stay in the hold while there is heavy ice', () => {
    const both = feedTorch(torch([pods('deuterium', 1), pods('reactor-fuel', 1)]), 10_000);
    expect(both.hold.map((l) => l.goods)).toEqual(['reactor-fuel']);
    expect(iceHold(torch([]), 1_000)).toBeUndefined();
  });
});
