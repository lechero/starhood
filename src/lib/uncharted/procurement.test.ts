import { describe, expect, it } from 'vitest';
import { buy, glut, ownPods, quoteBuy, quoteSell, sell, sellsHere, stow, wantsHere } from './goods';
import { ownerAt, owners } from './owners';
import { creditOwnerJob, ownerTrust, PRIORITY_TRUST, procurement, supply, tradeLeads } from './procurement';
import { readGame } from './save';
import { balance, DEC_2026, lying, ok, refusal, sailTo } from './test-kit';
import { typicalDays } from './towns';
import { DAY, townIds, type Game } from './types';

const accord = owners['earth-accord'];
const selene = owners.selene;
const reload = (game: Game) => readGame(JSON.parse(JSON.stringify(game)))!;

describe('station orders', () => {
  it('rotates two genuine imports per port and keeps the first run in local reach', () => {
    for (const town of townIds) {
      const start = lying(town);
      const owner = ownerAt(town);
      const wants = new Set<string>();
      for (let week = 0; week < 10; week++) {
        const game = { ...start, at: week * DAY * 7 };
        const { orders, until } = procurement(game, town, owner);
        expect(until).toBe(game.at + DAY * 7);
        expect(procurement(reload(game), town, owner).orders).toEqual(orders);
        expect(orders[1].goods).not.toBe(orders[0].goods);
        expect(orders[1].bonus).toBeGreaterThan(orders[0].bonus);
        for (const order of orders) {
          expect(wantsHere(town, order.goods)).toBe(true);
          expect(sellsHere(town, order.goods)).toBe(false);
          expect(townIds.some(from => sellsHere(from, order.goods))).toBe(true);
          expect(order.price).toBeGreaterThan(quoteSell(game, town, order.goods, 1)!);
          wants.add(order.goods);
        }
      }
      expect(wants.size).toBeGreaterThan(2);
    }
    expect(procurement(lying(), 'highport', accord).orders[0].goods).toBe('metals');
    expect(procurement(lying('shackleton'), 'shackleton', selene).orders[0].goods).toBe('food');
  });

  it('honours the displayed premium, exhausts local demand and leaves freight under charter untouched', () => {
    const bought = ok(buy(lying(), 'highport', 'food', 8));
    const there = sailTo(bought, 'shackleton', 1.1);
    const game = { ...there, hold: stow(there.hold, 'food', 2, 0, 'charter') };
    const [order] = procurement(game, 'shackleton', selene).orders;
    expect(order.aboard).toBe(8);
    expect(order.pods).toBe(order.target);
    expect(order.total).toBe(Math.round(quoteSell(game, 'shackleton', 'food', order.target)! * 1.12));
    const paid = reload(ok(supply(game, 'shackleton', selene, order)));
    expect(paid.purse).toBe(game.purse + order.total);
    expect(paid.purse).toBe(balance(paid));
    expect(paid.ledger[0]).toMatchObject({ kind: 'Trade', amount: order.total, text: expect.stringContaining(selene.name) });
    expect(glut(paid, 'shackleton', 'food')).toBe(order.target);
    expect(ownPods(paid, 'food')).toBe(8 - order.target);
    expect(paid.hold.find(l => l.job === 'charter')?.pods).toBe(2);
    const filled = procurement(paid, 'shackleton', selene).orders[0];
    expect(filled.pods).toBe(0);
    expect(refusal(supply(paid, 'shackleton', selene, filled))).toMatch(/filled/);
    expect(procurement(paid, 'shackleton', accord).orders[0].filled).toBe(0);
  });

  it('points a new captain to affordable lunar orders and a return load of metals', () => {
    const game = lying('highport', 7, DEC_2026);
    const [lead] = tradeLeads(game, 'highport');
    expect(lead.to).toBe('shackleton');
    expect(lead.berth).toBe('Selene 01');
    expect(lead.owner).toBe(selene);
    expect(lead.order.goods).toBe('food');
    expect(lead.cost).toBe(quoteBuy(game, 'highport', 'food', 1));
    expect(lead.cost).toBeLessThan(lead.order.price);
    expect(lead.days).toBe(typicalDays('highport', 'shackleton', game, game.at));
    const bought = ok(buy(game, 'highport', lead.order.goods, 1));
    expect(game.purse - bought.purse).toBe(lead.cost);
    const moon = sailTo(bought, 'shackleton', lead.days);
    const [order] = procurement(moon, 'shackleton', selene).orders;
    expect(order.id).toBe(lead.order.id);
    const paid = ok(supply(moon, 'shackleton', selene, order));
    expect(paid.purse - moon.purse).toBe(lead.order.price);
    expect(tradeLeads(paid, 'shackleton')[0]).toMatchObject({ to: 'highport', berth: 'Meridian 01', order: { goods: 'metals' } });
  });

  it('keeps the buyer visible when loaded, dropping expired, locked, unprofitable or filled orders', () => {
    const game = lying();
    const leads = (g: Game) => tradeLeads(g, 'highport').map(l => l.order.goods);
    expect(leads(game)).toEqual(['food']);
    expect(leads({ ...game, at: 6 * DAY })).toEqual([]);
    expect(leads({ ...game, call: undefined })).toEqual([]);
    expect(leads({ ...game, ownerTrust: { selene: PRIORITY_TRUST } })).toEqual(['food', 'machinery']);
    const [lead] = tradeLeads(game, 'highport');
    const full = ok(buy(game, 'highport', 'food', lead.order.target));
    expect(tradeLeads(full, 'highport')).toMatchObject([{ to: 'shackleton', covered: true }]);
    const moon = sailTo(full, 'shackleton', lead.days);
    const paid = ok(supply(moon, 'shackleton', selene, procurement(moon, 'shackleton', selene).orders[0]));
    expect(leads(sailTo(paid, 'highport', lead.days))).toEqual(['machinery']);
    const glut = { highport: { food: { at: 0, pods: -100 } }, shackleton: { food: { at: 0, pods: 100 } } };
    expect(leads({ ...game, glut })).toEqual([]);
  });

  it('earns trust by pod and job across the owner’s ports and unlocks priority only for that owner', () => {
    const game = { ...lying(), hold: stow(stow([], 'metals', 4), 'filters', 1) };
    const [regular, priority] = procurement(game, 'highport', accord).orders;
    expect(regular.bonus).toBe(18);
    expect(refusal(supply(game, 'highport', accord, priority))).toMatch(/trust/);
    const first = ok(supply(game, 'highport', accord, regular, 1));
    const partial = procurement(first, 'highport', accord).orders[0];
    expect(partial.filled).toBe(1);
    const second = ok(supply(first, 'highport', accord, partial, 1));
    const bulk = ok(supply(game, 'highport', accord, regular, 2));
    expect(ownerTrust(second, accord.id)).toBe(ownerTrust(bulk, accord.id));
    expect(procurement(second, 'highport', accord).orders[1].hold).toMatch(/trust/);
    const trusted = reload(creditOwnerJob(second, accord.id));
    expect(ownerTrust(trusted, accord.id)).toBe(PRIORITY_TRUST);
    expect(ownerTrust(trusted, selene.id)).toBe(0);
    const special = procurement(trusted, 'highport', accord).orders[1];
    expect(special.hold).toBeUndefined();
    const delivered = ok(supply(trusted, 'highport', accord, special));
    expect(ownPods(delivered, special.goods)).toBe(0);
    expect(procurement(delivered, 'highport', accord).orders[0].filled).toBe(2);
    const other = procurement(sailTo(delivered, 'terminator', 1), 'terminator', accord);
    expect(other.trust).toBe(PRIORITY_TRUST + 1);
    expect(other.orders[0].filled).toBe(0);
  });

  it('rejects repeated, stale, out-of-port and oversized transactions and clears the quota at rollover', () => {
    const game = { ...lying(), hold: stow([], 'metals', 12) };
    const { orders: [order], until } = procurement(game, 'highport', accord);
    for (const count of [0, -1, 0.5, NaN, order.target + 1]) {
      expect(refusal(supply(game, 'highport', accord, order, count))).toBeDefined();
    }
    expect(refusal(supply({ ...game, call: undefined }, 'highport', accord, order))).toMatch(/Call at/);
    expect(refusal(supply(game, 'highport', selene, order))).toBeDefined();
    expect(refusal(supply({ ...game, busy: { until: 1, what: 'Refitting' } }, 'highport', accord, order))).toMatch(/Finish/);
    const repriced = ok(sell(game, 'highport', 'metals', 1));
    expect(refusal(supply(repriced, 'highport', accord, order))).toMatch(/changed/);
    const paid = reload(ok(supply(game, 'highport', accord, order, 1)));
    expect(refusal(supply(paid, 'highport', accord, order, 1))).toMatch(/changed/);
    const later = { ...paid, at: until };
    expect(refusal(supply(later, 'highport', accord, procurement(paid, 'highport', accord).orders[0]))).toMatch(/changed/);
    expect(procurement(later, 'highport', accord).orders[0].filled).toBe(0);
    expect(ownerTrust(later, accord.id)).toBe(1);
    expect(readGame({ ...paid, ownerTrust: { selene: -1 } })).toBeUndefined();
    expect(readGame({ ...paid, procurement: { period: 0, filled: { [order.id]: 1.5 } } })).toBeUndefined();
  });
});
