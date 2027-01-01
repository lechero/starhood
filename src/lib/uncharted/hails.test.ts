import { magpie } from './ship';
import { describe, expect, it } from 'vitest';
import { callers, captainOf } from './captains';
import { tick } from './game';
import { ownPods, stow } from './goods';
import { answerHail, finishHail, incomingHail, plateBonus, receiveHail, rescuePay, supplyDeal } from './hails';
import { handOver } from './jobs';
import { greeting, standing } from './reputation';
import { readGame } from './save';
import { homePort, tradePods } from './shipboard';
import { balance, facts, lying, ok, refusal } from './test-kit';
import { DAY, HOUR, type Game } from './types';

const pilot = captainOf('fleet/wayfarer')!;
const lock = { state: 'keeping' as const, to: pilot.to, name: pilot.ship.name, hardDock: true };
const reload = (game: Game) => readGame(JSON.parse(JSON.stringify(game)))!;
const met = (trust: number, who = pilot): Game => ({
  ...lying(homePort(who)),
  contacts: { [who.to]: { trust, pods: 0, deliveries: 0, tradeUntil: 0, tradePoints: 0, at: 0, last: 'Good flight.' } },
});
const hailed = (trust: number) => receiveHail(met(trust), 'parked');
const aboard = (game: Game) => tick(game, { ...facts(game.at + HOUR, 'earth', 'parked'), withShip: true });

describe('incoming captain hails', () => {
  it('uses the voyage clock, respects local trust, and gives way to mandatory encounters', () => {
    const start = lying();
    expect(reload(start).hail).toBeUndefined();
    const trade = ok(tradePods(start, pilot, 'ice', 2));
    expect(tick(trade, facts(0, 'earth', 'parked')).hail?.kind).toBe('distress');
    expect(hailed(1).hail).toBeUndefined();
    expect(receiveHail({ ...trade, world: 'moon' }, 'arrived').hail).toBeUndefined();
    expect(receiveHail({ ...trade, signal: { at: 0, id: 'mail' } }, 'parked').hail).toBeUndefined();
    expect(receiveHail(trade, 'waiting')).toBe(trade);
    expect(aboard(trade).hail).toBeUndefined();
  });

  it('opens with each captain’s best offer throughout the fleet and keeps the terms after reload', () => {
    for (const who of callers) {
      for (const [trust, kind] of [[2, 'distress'], [5, 'urgent'], [8, 'trade']] as const) {
        const g = receiveHail(met(trust, who), 'arrived');
        const call = incomingHail(g)!;
        expect(call.kind).toBe(kind);
        expect(call.captain).toBe(who);
        expect(call.words).toContain(g.name);
        expect(incomingHail(reload(g))).toEqual(call);
        expect(receiveHail(g, 'parked')).toBe(g);
        const accepted = ok(answerHail(g, call.id, true));
        if (call.kind === 'trade') {
          expect(call.pay).toBeGreaterThan(call.cost!);
          expect(ownPods(ok(supplyDeal(accepted, call.id)), call.goods)).toBe(call.pods);
        }
        if (call.kind === 'urgent') expect(accepted.jobs[0].recipient).toBe(who.to);
      }
    }
  });

  it('paces calls, rotates unlocked requests and never rerolls on dismissal or a stale reply', () => {
    const start = hailed(8);
    const call = incomingHail(start)!;
    const passed = reload(ok(answerHail(start, call.id, false)));
    expect(receiveHail(passed, 'parked').hail).toBeUndefined();
    expect(standing(passed, pilot).points).toBe(8);
    const urgent = receiveHail({ ...passed, at: 2 * DAY }, 'parked');
    expect(urgent.hail?.kind).toBe('urgent');
    expect(refusal(answerHail(urgent, call.id, true))).toBeTruthy();
    const expired = tick(urgent, facts(incomingHail(urgent)!.until, 'earth', 'parked'));
    expect(expired.hail).toBeUndefined();
    expect(expired.purse).toBe(start.purse);
    const distress = receiveHail({ ...expired, at: 4 * DAY }, 'parked');
    expect(distress.hail?.kind).toBe('distress');
    expect(receiveHail({ ...expired, at: 4 * DAY }, 'parked')).toEqual(distress);
  });

  it('lets another contact through after six hours without replacing a live call', () => {
    const other = callers.find((c) => c.ship.id === 'earth' && c !== pilot)!;
    const a = met(2);
    const b = met(8, other);
    const both = { ...a, contacts: { ...a.contacts, ...b.contacts } };
    const first = receiveHail(both, 'arrived');
    const call = incomingHail(first)!;
    expect(receiveHail({ ...first, at: 7 * HOUR }, 'arrived').hail).toBe(first.hail);
    const passed = reload(ok(answerHail(first, call.id, false)));
    expect(receiveHail({ ...passed, at: 6 * HOUR - 1 }, 'arrived').hail).toBeUndefined();
    const next = receiveHail({ ...passed, at: 6 * HOUR }, 'arrived');
    expect(next.hail?.from).toBe(other.to);
    expect(next.hail?.kind).toBe('trade');
    expect(refusal(answerHail(next, call.id, true))).toBeTruthy();
    expect(passed.ledger).toEqual(both.ledger);
  });

  it('requires a locked collar, pays a rescue once and remembers whether a plate was used', () => {
    const g = hailed(2);
    const id = incomingHail(g)!.id;
    const active = reload(ok(answerHail(g, id, true)));
    expect(refusal(answerHail(active, id, true))).toBeTruthy();
    expect(refusal(finishHail(active, id, lock))).toBeTruthy();
    const there = aboard(active);
    expect(refusal(finishHail(there, id, { ...lock, hardDock: false }))).toBeTruthy();
    expect(refusal(finishHail(there, id, { ...lock, to: 'fleet/tranquility' }))).toBeTruthy();
    expect(refusal(finishHail(there, id, lock, true))).toBeTruthy();
    const done = reload(ok(finishHail(there, id, lock)));
    expect(done.busy!.until - there.at).toBe(1.5 * HOUR);
    expect(done.purse - there.purse).toBe(rescuePay);
    expect(done.purse).toBe(balance(done));
    expect(refusal(finishHail(done, id, lock))).toBeTruthy();
    expect(greeting(done, pilot)).toContain('distress call');
    expect(standing(done, pilot)).toMatchObject({ points: 5, memory: { rescues: 1, deliveries: 0 } });
    const fast = ok(finishHail({ ...there, bench: { ...there.bench, patches: 1 } }, id, lock, true));
    expect(fast.bench.patches).toBe(0);
    expect(fast.busy!.until - there.at).toBe(HOUR / 4);
    expect(fast.purse - done.purse).toBe(plateBonus);
    expect(tick(done, facts(8 * HOUR, 'earth')).hail?.kind).toBe('urgent');
  });

  it('checks hold space and loads an urgent charter, then pays through the ordinary handover', () => {
    const g = hailed(5);
    const call = incomingHail(g)!;
    expect(refusal(answerHail({ ...g, hold: stow([], 'food', magpie.pods) }, call.id, true))).toMatch(/hold/i);
    expect(refusal(answerHail(aboard(g), call.id, true))).toBeTruthy();
    const signed = reload(ok(answerHail(g, call.id, true)));
    expect(signed.hail).toBeUndefined();
    expect(signed.jobs[0]).toMatchObject({ loaded: true, pods: 3, days: 1, recipient: pilot.to });
    expect(signed.hold[0].job).toBe(call.id);
    expect(signed.purse).toBe(g.purse);
    const there = aboard(signed);
    const delivered = ok(handOver(there, call.id, lock));
    expect(delivered.purse - there.purse).toBe(call.pay);
    expect(delivered.purse).toBe(balance(delivered));
    expect(delivered.hold).toEqual([]);
    expect(standing(delivered, pilot).points).toBe(8);
    expect(refusal(handOver(delivered, call.id, lock))).toBeTruthy();
  });

  it('pays the reserved bid only for owned cargo, only once and strictly before expiry', () => {
    const g = hailed(8);
    const call = incomingHail(g)!;
    if (call.kind !== 'trade') throw Error('Expected trade');
    const { id, goods } = call;
    expect(refusal(supplyDeal(g, id))).toBeTruthy();
    const accepted = ok(answerHail(g, id, true));
    const freight = { ...accepted, hold: stow([], goods, 2, 0, 'charter') };
    expect(refusal(finishHail(aboard(freight), id, lock))).toBeTruthy();
    const bought = reload(ok(supplyDeal(freight, id)));
    expect(bought.purse).toBe(g.purse - call.cost!);
    expect(refusal(supplyDeal(bought, id))).toBeTruthy();
    const there = aboard(bought);
    expect(refusal(finishHail({ ...there, at: call.until }, id, lock))).toBeTruthy();
    const sold = ok(finishHail(there, id, lock));
    expect(sold.hold).toEqual(freight.hold);
    expect(sold.purse - there.purse).toBe(call.pay);
    expect(standing(sold, pilot).points).toBe(10);
    expect(sold.purse).toBe(balance(sold));
    expect(refusal(finishHail(reload(sold), id, lock))).toBeTruthy();
  });
});
