import { describe, expect, it } from 'vitest';
import { holdsTrue } from './bar';
import { callers, captainOf } from './captains';
import { massOf, newGame, tick } from './game';
import { freePods, goodsNames, ownCost, ownPods, quoteSell, stow } from './goods';
import { accept, cancel, firstOffers, handOver, payOf, settlement, WINDOW_DAYS } from './jobs';
import { readGame } from './save';
import { askAround, briefing, duty, heardAboard, homePort, localTender, mission, nextSupply, shipGoods, shipRepair, signMission, tradePods, tradeQuote, workshopQuote } from './shipboard';
import { balance, facts, ok, refusal, sailTo } from './test-kit';
import { towns } from './towns';
import { cr, DAY, townIds, type Game } from './types';

const tender = captainOf('fleet/wayfarer')!;
const miner = captainOf('fleet/karuzara')!;
const scout = captainOf('fleet/scout')!;
const reload = (game: Game) => readGame(JSON.parse(JSON.stringify(game)))!;
function finish(game: Game) {
  return tick(game, { ...facts(game.busy!.until, game.world ?? 'earth', 'parked'), withShip: true });
}

describe('shipboard trade', () => {
  it('reads legacy saves and rejects fractional or negative order counts', () => {
    const game = reload(newGame(55));
    expect(game.shipOrders).toBeUndefined();
    const { key, left } = tradeQuote(game, tender, 'ice')!;
    expect(left).toBe(9);
    for (const n of [-1, 0.1, NaN, Infinity]) {
      expect(readGame({ ...game, shipOrders: { period: 0, filled: { [key]: n } } })).toBeUndefined();
    }
  });

  it('settles real pods, mass, margin and stock separately on sister ships', () => {
    const start = newGame(55);
    const q = tradeQuote(start, tender, 'propellant')!;
    const bought = reload(ok(tradePods(start, tender, 'propellant', q.limit)));
    expect(ownPods(bought, 'propellant')).toBe(q.limit);
    expect(ownCost(bought, 'propellant')).toBe(q.price * q.limit);
    expect(massOf(bought).cargoKg - massOf(start).cargoKg).toBe(50 * q.limit);
    expect(bought.ledger[0].text).toContain(tender.ship.name);
    expect(bought.purse).toBe(balance(bought));
    expect(bought.glut).toEqual(start.glut);
    expect(tradeQuote(bought, tender, 'propellant')!.left).toBe(0);
    expect(refusal(tradePods(bought, tender, 'propellant', 1))).toBeTruthy();
    expect(tradeQuote(bought, captainOf('fleet/tranquility')!, 'propellant')!.left).toBe(q.left);
    const buyer = captainOf('fleet/vigil')!;
    const bid = tradeQuote(bought, buyer, 'propellant')!;
    const sold = ok(tradePods(bought, buyer, 'propellant', 2));
    expect(sold.purse).toBe(bought.purse + 2 * bid.price);
    expect(ownCost(sold, 'propellant')).toBe((q.limit - 2) * q.price);
    expect(sold.tally.deals).toBe(2);
    expect(tradeQuote(sold, buyer, 'propellant')!.left).toBe(bid.left - 2);
    expect(tradeQuote({ ...sold, at: nextSupply(sold) }, tender, 'propellant')!.left).toBe(q.left);
  });

  it('refuses invalid cargo, short funds, overfilling and another client’s freight', () => {
    const start = newGame(8);
    for (const n of [-1, 0, 0.1, NaN, Infinity, 42]) expect(refusal(tradePods(start, tender, 'ice', n))).toBeTruthy();
    expect(refusal(tradePods(start, tender, 'pgm', 1))).toBeTruthy();
    expect(refusal(tradePods({ ...start, purse: 0 }, tender, 'ice', 1))).toBeTruthy();
    const game = { ...start, hold: stow([], 'food', 20, 0, 'charter') };
    expect(refusal(tradePods(game, tender, 'food', 1))).toBeTruthy();
    expect(refusal(tradePods(game, tender, 'propellant', 1))).toBeTruthy();
    expect(game.hold[0].pods).toBe(20);
  });

  it('credits mined ore only for the player’s own production', () => {
    const start = newGame(7);
    const game = ok(tradePods({ ...start, hold: stow([], 'ice', 2) }, scout, 'ice', 2));
    expect(game.ledger[0].kind).toBe('Ore');
    expect(game.tally.oreSold).toBe(2);
    const bought = ok(tradePods(game, miner, 'ice', 1));
    expect(ok(tradePods(bought, scout, 'ice', 1)).tally.oreSold).toBe(2);
  });
});

describe('shipboard repairs', () => {
  it('keeps the hull ceiling, charges, time and credit for the engineer', () => {
    const start = { ...newGame(3), hull: 24 };
    expect(workshopQuote(start, scout)).toBeUndefined();
    expect(refusal(shipRepair(start, scout))).toBeTruthy();
    const command = captainOf('fleet/defender')!;
    const q = workshopQuote(start, command)!;
    const repaired = ok(shipRepair(start, command));
    expect(repaired.hull).toBe(48);
    expect(repaired.tally.mended).toBe(24);
    expect(repaired.ledger[0]).toMatchObject({ kind: 'Repair', amount: -24 * 11 });
    expect(repaired.busy!.until).toBe(q.hours * 3600);
    expect(refusal(shipRepair(repaired, tender))).toBeTruthy();
    const clear = finish(reload(repaired));
    expect(clear.busy).toBeUndefined();
    expect(clear.call).toBeUndefined();
    expect(refusal(shipRepair(clear, command))).toBeTruthy();
    const full = finish(ok(shipRepair(clear, miner)));
    expect(full.hull).toBe(60);
    expect(full.purse).toBe(balance(full));
    expect(refusal(shipRepair(full, miner))).toBeTruthy();
    expect(ok(shipRepair({ ...start, purse: 10 }, tender)).hull).toBe(25);
    expect(refusal(shipRepair({ ...start, purse: 0 }, tender))).toBeTruthy();
  });
});

describe('orders across the docking collar', () => {
  it('settles a short approach with unchanged rounded fuel before taking timed work', () => {
    const start = { ...newGame(9), inPort: false, world: 'earth', fuel: 400 };
    const parked = { ...facts(70, 'earth', 'parked', 1, 399.7), withShip: true };
    const locked = tick(start, parked);
    expect(locked.at).toBe(70);
    expect(locked.call).toBeUndefined();
    expect(locked.purse).toBe(start.purse);
    expect(tick(locked, parked)).toBe(locked);
    const job = mission(locked, tender);
    const loaded = ok(signMission(locked, tender, job.id));
    expect(loaded.jobs[0].taken).toBe(70);
    const ready = finish(loaded);
    expect(ready.busy).toBeUndefined();
    expect(ready.owed).toBeGreaterThan(locked.owed);
    expect(ready.provisions).toBeLessThan(locked.provisions);
  });

  it('keeps contracted pods separate even when selling the same goods after a reload', () => {
    const start = newGame(17);
    const job = mission(start, tender);
    const bought = ok(tradePods(start, tender, 'propellant', 2));
    const loaded = reload(finish(ok(signMission(bought, tender, job.id))));
    const watch = captainOf('fleet/vigil')!;
    expect(tradeQuote(loaded, watch, 'propellant')!.limit).toBe(2);
    const sold = ok(tradePods(loaded, watch, 'propellant', 2));
    expect(sold.hold).toMatchObject([{ job: job.id, goods: 'propellant', pods: job.pods }]);
    expect(refusal(tradePods(sold, watch, 'propellant', 1))).toBeTruthy();
    const late = sailTo(sold, job.to, job.days + 1);
    const payout = settlement(late, late.jobs[0]);
    expect(payout.total).toBeLessThan(payOf(late, job));
    const paid = ok(handOver(late, job.id));
    expect(paid.purse).toBe(late.purse + payout.total);
    expect(paid.hold).toEqual([]);
  });

  it('quotes the exchange bid for remaining stock across all nine ports', () => {
    const seen = new Set<string>();
    for (const captain of callers) {
      expect(localTender(captain).ship.id).toBe(captain.ship.id);
      const [[goods], [other]] = duty(captain).stock;
      for (let seed = 0; seed < 32; seed++) {
        const start = { ...newGame(seed), purse: 50000 };
        const bought = ok(tradePods(start, captain, goods, tradeQuote(start, captain, goods)!.left));
        const report = ok(askAround(bought, captain, 'port')).rumours[0];
        const town = townIds.find((id) => report.text.startsWith(towns[id].name + ' '))!;
        seen.add(town);
        const bid = quoteSell(bought, town, other, 1)!;
        expect(report.text).toContain(cr(bid) + ' a pod for ' + goodsNames[other].toLowerCase());
      }
    }
    expect(seen).toEqual(new Set(townIds));
  });

  for (const captain of callers) {
    it(captain.ship.name + ' offers both local work and a crossing, pays once and gives two dated leads', () => {
      const first = newGame(12);
      const destinations = new Set<string>();
      const stories = new Set<string>();
      const market = shipGoods(captain);
      expect(new Set(market).size).toBe(market.length);
      expect(duty(captain).stock.length).toBeGreaterThan(0);
      for (const at of [0, WINDOW_DAYS * DAY]) {
        const start = { ...first, at, world: captain.ship.id };
        const job = mission(start, captain);
        destinations.add(job.to);
        stories.add(briefing(start, captain));
        expect(job.from).toBe(homePort(captain));
        const loaded = reload(ok(signMission(start, captain, job.id)));
        expect(loaded.jobs[0]).toMatchObject({ loaded: true, client: job.client });
        expect(loaded.hold[0]).toMatchObject({ job: job.id, pods: job.pods });
        expect(loaded.cabins.length).toBe(job.party ? 1 : 0);
        const ready = finish(loaded);
        expect(refusal(signMission(ready, captain, job.id))).toBeTruthy();
        expect(refusal(handOver(ready, job.id))).toBeTruthy();
        const atPort = sailTo(ready, job.to, 0.5);
        const payout = settlement(atPort, atPort.jobs[0]);
        expect(payout.total).toBeGreaterThanOrEqual(payOf(atPort, job));
        const paid = reload(ok(handOver(atPort, job.id)));
        expect(paid.purse).toBe(atPort.purse + payout.total);
        expect(paid.jobs).toEqual([]);
        expect(paid.hold).toEqual([]);
        expect(paid.cabins).toEqual([]);
        expect(refusal(handOver(paid, job.id))).toBeTruthy();
        expect(refusal(signMission(paid, captain, job.id))).toBeTruthy();
        expect(refusal(signMission(ok(cancel(atPort, job.id)), captain, job.id))).toBeTruthy();
        const report = reload(ok(askAround(ok(askAround(start, captain, 'ship')), captain, 'port')));
        expect(report.rumours).toHaveLength(2);
        expect(ok(askAround(report, captain, 'ship'))).toBe(report);
        const other = callers.filter((c) => c.to !== captain.to && c.ship.id === captain.ship.id);
        expect(other.some((c) => report.rumours[1].text.includes(c.name))).toBe(true);
        expect(Object.values(towns).some((t) => report.rumours[0].text.includes(t.name))).toBe(true);
        expect(report.rumours.every((r) => holdsTrue(report, r))).toBe(true);
        expect(heardAboard({ ...report, at: nextSupply(report) }, captain, 'port')).toBeUndefined();
      }
      expect(destinations.size).toBe(2);
      expect(stories.size).toBe(2);
    });
  }

  it('refers a damaged scout visitor to the local slip and quotes its rate', () => {
    const start = { ...newGame(1), hull: 38 };
    const contact = captainOf('fleet/clavius')!;
    const report = ok(askAround(start, contact, 'ship')).rumours[0];
    expect(report.text).toContain('Tranquility');
    expect(report.text).toContain('9 cr');
    expect(holdsTrue({ ...start, at: report.until }, report)).toBe(false);
  });

  it('respects promised space and rejects expired offers', () => {
    const g = newGame(2);
    const offer = mission(g, tender);
    const booked = ok(accept(g, firstOffers[1]));
    const filled = { ...booked, hold: stow([], 'food', freePods(booked) - 12) };
    expect(refusal(signMission(filled, tender, offer.id))).toMatch(/hold/i);
    expect(refusal(signMission({ ...g, at: nextSupply(g) }, tender, offer.id))).toMatch(/expired/);
  });
});
