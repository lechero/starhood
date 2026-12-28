import { describe, expect, it } from 'vitest';
import { beltSite } from '../flight/ship-belt';
import { facilityKey, orbitalPort } from '../flight/ship-stations';
import { rumoursAt } from './bar';
import { callers, captainOf } from './captains';
import { destination, rumourTarget } from './destinations';
import { newGame, tick } from './game';
import { freePods, stow } from './goods';
import { cancel, freeCabins, handOver, nextStep, settlement } from './jobs';
import { readGame } from './save';
import { askAround, captainOffer, duty, homePort, nextSupply, signMission } from './shipboard';
import { balance, facts, ok, refusal, sailTo } from './test-kit';
import { towns } from './towns';
import { DAY, townIds, type Game } from './types';

const tender = captainOf('fleet/wayfarer')!;
const reload = (game: Game) => readGame(JSON.parse(JSON.stringify(game)))!;
const aboard = (game: Game, world: string, at: number) => tick(game, { ...facts(at, world, 'parked'), withShip: true });

describe('captain to captain', () => {
  for (const kind of ['cargo', 'passengers'] as const) {
    it('can deliver ' + kind + ' locally and across the Earth–Moon route from every bridge', () => {
      for (const sender of callers) for (const crossing of [true, false]) {
        if (crossing && !['earth', 'moon'].includes(sender.ship.id)) continue;
        const start = { ...newGame(55), world: sender.ship.id, hold: stow([], 'food', 2, 40) };
        const job = captainOffer(start, sender, kind, crossing);
        const receiver = captainOf(job.recipient)!;
        expect(receiver.to).not.toBe(sender.to);
        expect(receiver.ship.id !== sender.ship.id).toBe(crossing);
        expect(homePort(receiver)).toBe(job.to);
        expect(destination(job.recipient)).toMatchObject({ world: receiver.ship.id, stop: receiver.to });
        if (kind === 'cargo') expect(duty(receiver).wants.some(([item]) => item === job.goods)).toBe(true);
        else expect(job.heads).toBeGreaterThan(0);
        const lock = { state: 'keeping' as const, to: receiver.to, name: receiver.ship.name, hardDock: true };
        const loaded = reload(ok(signMission(start, sender, job.id)));
        expect(freePods(loaded)).toBe(freePods(start) - job.pods);
        expect(freeCabins(loaded)).toBe(freeCabins(start) - job.heads);
        expect(refusal(handOver(loaded, job.id, lock))).toBeTruthy();
        const ready = aboard(loaded, sender.ship.id, loaded.busy!.until);
        const arriving = reload(aboard(ready, receiver.ship.id, ready.at + DAY / 2));
        expect(nextStep(arriving, arriving.jobs[0])).toContain(receiver.ship.name);
        expect(refusal(handOver(arriving, job.id))).toBeTruthy();
        expect(refusal(handOver({ ...arriving, world: receiver.ship.id === 'earth' ? 'moon' : 'earth' }, job.id, lock))).toBeTruthy();
        expect(refusal(handOver(arriving, job.id, { ...lock, to: sender.to }))).toBeTruthy();
        expect(refusal(handOver(arriving, job.id, { ...lock, state: 'underway' }))).toBeTruthy();
        expect(refusal(handOver(arriving, job.id, { ...lock, hardDock: false }))).toBeTruthy();
        const missing = job.heads ? { ...arriving, cabins: [] } : { ...arriving, hold: start.hold };
        expect(refusal(handOver(missing, job.id, lock))).toContain('manifest');
        const payout = settlement(arriving, arriving.jobs[0]);
        const paid = reload(ok(handOver(arriving, job.id, lock)));
        expect(paid.purse).toBe(arriving.purse + payout.total);
        expect(paid.purse).toBe(balance(paid));
        expect(paid.jobs).toEqual([]);
        expect(paid.cabins).toEqual([]);
        expect(paid.hold).toEqual(start.hold);
        expect(refusal(handOver(paid, job.id, lock))).toBeTruthy();
        expect(refusal(signMission(paid, sender, job.id))).toBeTruthy();
      }
    });
  }

  it('keeps ship consignments out of station settlements and honours cancellation and posting windows', () => {
    const start = newGame(1);
    const job = captainOffer(start, tender, 'passengers', true);
    const loaded = ok(signMission(start, tender, job.id));
    const ready = aboard(loaded, 'earth', loaded.busy!.until);
    const port = sailTo(ready, job.to, 1);
    expect(port.call?.town).toBe(job.to);
    expect(refusal(handOver(port, job.id))).toContain('Hard dock');
    expect(nextStep(port, port.jobs[0])).toContain('Hard dock');
    const dropped = ok(cancel(port, job.id));
    expect(dropped.cabins).toEqual([]);
    expect(dropped.hold).toEqual([]);
    expect(dropped.purse).toBe(port.purse);
    expect(refusal(signMission(dropped, tender, job.id))).toBeTruthy();
    expect(refusal(signMission({ ...start, at: nextSupply(start) }, tender, job.id))).toContain('expired');
    expect(refusal(signMission(start, captainOf(job.recipient)!, job.id))).toBeTruthy();
    const late = aboard(ready, 'moon', 6 * DAY);
    const terms = settlement(late, late.jobs[0]);
    expect(terms.late).toBeGreaterThan(0);
    const paid = ok(handOver(late, job.id, { state: 'keeping', hardDock: true, to: job.recipient!, name: captainOf(job.recipient)!.ship.name }));
    expect(paid.purse).toBe(late.purse + terms.total);
  });

  it('does not open a port call while waiting for the launch window after a fleet visit', () => {
    const start = newGame(55);
    const job = captainOffer(start, tender, 'passengers', true);
    const loading = ok(signMission(start, tender, job.id));
    const ready = aboard(loading, 'earth', loading.busy!.until);
    const waiting = tick(ready, facts(ready.at + 3600, 'earth', 'waiting'));
    expect(waiting.call).toBeUndefined();
    expect(waiting.inPort).toBe(false);
    expect(waiting.jobs[0].called).toBeFalsy();
    const berth = sailTo(waiting, 'shackleton', 1);
    expect(berth.jobs[0].called).toBeFalsy();
    expect(tick(berth, facts(berth.at + 100, 'moon', 'waiting')).call).toEqual(berth.call);
  });

  it('rejects bookings without room in the hold or cabins', () => {
    const game = newGame(1);
    const full = { ...game, hold: stow([], 'food', freePods(game)), cabins: [{ job: 'fare', kind: 'clerk' as const, heads: freeCabins(game) }] };
    for (const kind of ['cargo', 'passengers'] as const)
      expect(refusal(signMission(full, tender, captainOffer(game, tender, kind, false).id))).toBeTruthy();
  });
});

describe('routes from reports', () => {
  it('retains the right vessel or port through reload and handles the original captain reports', () => {
    for (const captain of callers) for (const kind of ['ship', 'port'] as const) {
      const game = reload(ok(askAround({ ...newGame(6), hull: 38 }, captain, kind)));
      const report = game.rumours[0];
      const key = rumourTarget(report, game.at);
      expect(key).toBeTruthy();
      expect(key).not.toBe(captain.to);
      expect(rumourTarget({ ...report, target: undefined }, game.at)).toBe(key);
      expect(rumourTarget(report, report.until)).toBeUndefined();
      const goal = destination(key)!;
      expect(report.text).toContain(goal.name);
      expect(!!goal.captain).toBe(kind === 'ship');
    }
  });

  it('routes bar tips to charted towns, including fixed belt berths, and skips unknown locations', () => {
    for (const id of townIds) {
      const world = towns[id].world;
      expect(destination(id)?.stop).toBe(facilityKey(orbitalPort(world, beltSite(world)?.slot ?? 0)));
    }
    const tips = rumoursAt(newGame(55), 'highport').filter((r) => ['price', 'job', 'crew'].includes(r.kind));
    expect(tips.length).toBeGreaterThan(0);
    for (const tip of tips) expect(destination(rumourTarget(tip, 0))).toBeDefined();
    expect(destination('fleet/unknown')).toBeUndefined();
    expect(destination()).toBeUndefined();
  });
});
