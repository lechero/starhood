import { beforeAll, describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { previewRun } from './mining';
import { createMarkets } from '../economy/traffic';
import { deposit, PER_TONNE, positionKm, STAKE } from './belt';
import { type Career, newCareer, parseCareer } from './career';
import { terminalIndex } from './fleet';
import { LivingMarket, type Report } from './market';
import { marketsFor, totalPrice } from './trading';
import { subtract } from '../flight/propagator';
import { PULSE_COOLDOWN } from '../flight/sensors';

const belt = (r: Report) => r.career.trade!.belt!;
const run = (r: Report) => belt(r).run!;
const valid = (c: Career) => {
  const decoded = parseCareer(JSON.parse(JSON.stringify(c)));
  if (!decoded.ok) throw Error(decoded.error);
  return decoded.career;
};
// Hold other bids constant so the two copies differ only by this sale.
const quiet = (c: Career) => {
  const market = new LivingMarket(valid(c));
  market.bestOffer = () => undefined;
  return market;
};
const reload = (r: Report) => quiet(r.career);
const command = (m: LivingMarket, o: { action: 'scan' | 'stake' | 'stop' }) =>
  m.advance(m.time, { kind: 'belt', ...o });
const launch = (m: LivingMarket, index = 0, shipId: string | null = null) =>
  m.advance(m.time, { kind: 'belt', action: 'approach', index, batch: 0, shipId });
let opening: Career;
beforeAll(() => {
  const market = quiet(newCareer(Date.UTC(2026, 11, 19, 12), 'miner'));
  opening = market.advance(0).career;
  opening.trade!.stocks = createMarkets().map((row) => row.map((b) => b.target));
  opening.trade!.stocks[terminalIndex('terminator')] = [0, 80, 0];
}, 15000);

describe('Vesta mining', () => {
  it('records real echoes, cooldown and finite reserves across scans', () => {
    const m = quiet(opening);
    const first = command(m, { action: 'scan' });
    expect(belt(first).claims.length).toBeGreaterThan(2);
    expect(belt(first).listeners).toBeGreaterThan(0);
    expect(command(m, { action: 'scan' }).message).toContain('recharging');
    const copy = reload(first);
    const later = copy.advance(PULSE_COOLDOWN, { kind: 'belt', action: 'scan' });
    expect(belt(later).claims).toEqual(belt(first).claims);
    expect(belt(later).pulse).toBe(PULSE_COOLDOWN);
    const exposed = copy.advance(3 * DAY);
    expect(belt(exposed).claims[0].left).toBe(belt(first).claims[0].left - 1);
    const rescan = command(copy, { action: 'scan' });
    expect(belt(rescan).claims[0].left).toBe(belt(exposed).claims[0].left);
    expect(launch(copy, 99).beltCourse).toBeUndefined();
    expect(belt(rescan).loanUsed).toBe(false);
  });

  it('replays both transfers, protects six cuts and settles ore exactly once', () => {
    let m = quiet(opening);
    command(m, { action: 'scan' });
    const preview = previewRun({
      id: opening.id,
      epoch: opening.trade!.epoch,
      batch: 0,
      index: 0,
      at: 0,
      fuel: null,
      tonnes: 6,
      cut: 6,
      port: 'terminator',
    });
    const outbound = launch(m);
    expect(outbound.beltCourse, outbound.message).toBeTruthy();
    const at = outbound.beltCourse!.arrival;
    const middle = m.advance(at / 2);
    m = reload(middle);
    expect(m.advance(at / 2).beltCourse?.samples.at(-1)).toEqual(outbound.beltCourse!.samples.at(-1));
    const alongside = m.advance(at);
    const rock = deposit(opening.id, opening.clock.jd, 0, 0);
    expect(
      Math.hypot(
        ...subtract(positionKm(rock.body, alongside.career.clock.jd), outbound.beltCourse!.samples.at(-1)!.position),
      ),
    ).toBeCloseTo(rock.body.radiusKm * 2.15, 4);
    expect(run(alongside).fuel).toBeLessThan(24000);
    expect(run(m.advance(at, { kind: 'belt', action: 'mine', goal: 6 })).cutAt).toBeNull();
    const stake = command(m, { action: 'stake' });
    const left = belt(stake).claims[0].left;
    m.advance(at, { kind: 'belt', action: 'mine', goal: 6 });
    const halfway = m.advance(at + 3 * PER_TONNE);
    expect(run(halfway).tonnes).toBe(3);
    const loaded = reload(halfway).advance(at + STAKE);
    expect(loaded.career.trade).toEqual(m.advance(at + STAKE).career.trade);
    expect(run(loaded).tonnes).toBe(6);
    expect(belt(loaded).claims[0].left).toBe(left - 6);
    const trip = m.advance(m.time, { kind: 'belt', action: 'haul', port: 'terminator' });
    expect(trip.beltCourse, trip.message).toBeTruthy();
    expect(trip.beltCourse!.startFuel).toBe(run(alongside).fuel);
    expect(trip.beltCourse!.mass?.cargoKg).toBe(6000);
    const arrival = trip.beltCourse!.arrival;
    expect(preview!.seconds).toBeCloseTo(arrival - m.time, 4);
    expect(preview!.fuel).toBeCloseTo(trip.beltCourse!.startFuel - trip.beltCourse!.fuelUsed, 4);
    const transit = m.advance((m.time + arrival) / 2);
    const copy = reload(transit);
    expect(copy.advance(copy.time).beltCourse?.samples.at(-1)).toEqual(trip.beltCourse!.samples.at(-1));
    const dock = copy.advance(arrival);
    expect(run(dock).phase).toBe('sale');
    expect(run(dock).fuel).toBeLessThan(run(alongside).fuel);
    const i = terminalIndex('terminator');
    const ore = marketsFor(dock.career.trade!)[i].find((b) => b.good === 'Ore')!;
    const total = totalPrice(ore, 'sell', 6);
    const sell = { kind: 'belt', action: 'sell', total, tonnes: 6 } as const;
    expect(copy.advance(arrival, { ...sell, total: 0 }).career.credits).toBe(opening.credits);
    const sold = copy.advance(arrival, sell);
    expect(belt(sold).run).toBeNull();
    expect(sold.career.credits).toBe(opening.credits + total);
    const again = reload(sold).advance(arrival, sell);
    expect(again.career.credits).toBe(sold.career.credits);
    expect(marketsFor(again.career.trade!)[i].find((b) => b.good === 'Ore')!.stock).toBe(ore.stock + 6);
    expect(belt(again).loanUsed).toBe(true);
    const next = reload(sold);
    const scan = command(next, { action: 'scan' });
    expect(
      next.advance(arrival, { kind: 'belt', action: 'approach', index: 0, batch: belt(scan).batch, shipId: null })
        .message,
    ).toContain('loan');
    const tick = sold.career.trade!.production;
    const shifted = reload(sold).advance(tick).career.trade!.stocks[i];
    const control = reload(dock).advance(tick).career.trade!.stocks[i];
    expect(shifted).toEqual([control[0] + 1, control[1] - 0.25, control[2] + 5]);
  }, 30000);

  it('holds a full rig at capacity and returns an empty loan without creating ore or credits', () => {
    const m = quiet(opening);
    command(m, { action: 'scan' });
    const approach = launch(m, 3);
    const at = run(approach).flight!.arrival;
    const alongside = m.advance(at, { kind: 'belt', action: 'stake' });
    const home = reload(alongside);
    const empty = home.advance(at, { kind: 'belt', action: 'haul', port: 'rheasilvia' });
    expect(empty.beltCourse, empty.message).toBeTruthy();
    const returned = reload(empty).advance(empty.beltCourse!.arrival);
    expect(belt(returned).run).toBeNull();
    expect(belt(returned).loanUsed).toBe(true);
    expect(returned.career.credits).toBe(opening.credits);
    expect(belt(returned).receipt).toBeNull();
    expect(run(m.advance(at, { kind: 'belt', action: 'mine', goal: 31 })).cutAt).toBeNull();
    m.advance(at, { kind: 'belt', action: 'mine', goal: 30 });
    const end = m.advance(at + 20 * DAY);
    expect(run(end).cutAt).toBeNull();
    expect(run(end).tonnes).toBe(30);
  });

  it('uses the owned Prospector exclusively and records its sale on the fleet ledger', () => {
    const c = structuredClone(opening);
    c.credits = 12000;
    let m = quiet(c);
    const purchase = m.advance(0, {
      kind: 'purchase',
      port: 'shackleton',
      hull: 'Prospector',
      price: 7600,
      name: 'Pickaxe',
    });
    const id = purchase.purchased!;
    command(m, { action: 'scan' });
    expect(launch(m, 0, id).message).toContain('Dock');
    const positioned = structuredClone(purchase.career);
    positioned.ships[1].dockedAt = 'rheasilvia';
    m = quiet(positioned);
    command(m, { action: 'scan' });
    const launchReport = launch(m, 0, id);
    expect(launchReport.career.ships[1].dockedAt).toBeNull();
    expect(belt(launchReport).loanUsed).toBe(false);
    m = reload(launchReport);
    expect(
      m.advance(0, { kind: 'fly', from: 'rheasilvia', to: 'highport', shipId: id, drive: 1, longCoast: true }).message,
    ).toContain('Belt run');
    const at = run(launchReport).flight!.arrival;
    m.advance(at, { kind: 'belt', action: 'stake' });
    m.advance(at, { kind: 'belt', action: 'mine', goal: 6 });
    const haul = m.advance(at + STAKE, { kind: 'belt', action: 'haul', port: 'shackleton' });
    expect(haul.beltCourse, haul.message).toBeTruthy();
    const dock = m.advance(haul.beltCourse!.arrival);
    m = reload(dock);
    const ore = m.markets[terminalIndex('shackleton')].find((b) => b.good === 'Ore')!;
    const total = totalPrice(ore, 'sell', 6);
    const sale = valid(m.advance(m.time, { kind: 'belt', action: 'sell', tonnes: 6, total }).career);
    expect(sale.ships[1].dockedAt).toBe('shackleton');
    expect(sale.trade!.fleet[1]).toMatchObject({ delivered: 6, profit: total });
    expect(sale.trade!.records!.sales.at(-1)?.slice(1)).toEqual([1, 1, 6, total, 0]);
    expect(sale.trade!.belt!.loanUsed).toBe(false);
  }, 15000);

  it('stops cuts, refuses overlapping work and never mines past exhaustion', () => {
    const m = quiet(opening);
    command(m, { action: 'scan' });
    const at = run(launch(m)).flight!.arrival;
    m.advance(at, { kind: 'belt', action: 'stake' });
    const stake = command(m, { action: 'stake' });
    expect(belt(stake).claims[0].staked).toBe(at);
    expect(run(command(m, { action: 'scan' })).phase).toBe('alongside');
    const start = m.advance(at, { kind: 'belt', action: 'mine', goal: 30 });
    expect(run(start).goal).toBe(30);
    const stop = m.advance(at + 1.5 * PER_TONNE, { kind: 'belt', action: 'stop' });
    expect(run(stop).tonnes).toBe(1);
    expect(run(m.advance(at + STAKE)).tonnes).toBe(1);
    const rival = m.advance(at + STAKE + DAY);
    expect(belt(rival).claims[0].left).toBe(belt(stake).claims[0].left - 2);
    const resumed = m.advance(m.time, { kind: 'belt', action: 'mine', goal: 30 });
    const end = reload(resumed).advance(at + 30 * DAY);
    expect(run(end).cutAt).toBeNull();
    expect(run(end).tonnes).toBeLessThanOrEqual(30);
    expect(belt(end).claims[0].left).toBe(0);
    const invalid = structuredClone(end.career);
    invalid.trade!.belt!.run!.cutAt = invalid.trade!.time + 1;
    expect(parseCareer(invalid).ok).toBe(false);
    const dup = structuredClone(end.career);
    dup.trade!.belt!.claims[1] = dup.trade!.belt!.claims[0];
    expect(parseCareer(dup).ok).toBe(false);
  });
});
