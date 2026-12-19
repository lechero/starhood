import { beforeAll, describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { createMarkets } from '../economy/traffic';
import { BUILD_PRICE, BUILD_TIME, DRILL_TIME, STAKE, STORAGE, keyOf, type OutpostCommand } from './belt';
import { newCareer, parseCareer, type Career } from './career';
import { terminalIndex } from './fleet';
import { industryReport } from './industry';
import { performanceReport, priceSeries } from './intelligence';
import { LivingMarket, type Report } from './market';
import { availableOre, inboundFreight, marketsFor, totalPrice } from './trading';

const at = (r: Report) => r.career.trade!;
const site = (r: Report) => at(r).belt!.outposts![0];
function reload(c: Career) {
  const saved = parseCareer(JSON.parse(JSON.stringify(c)));
  if (!saved.ok) throw Error(saved.error);
  const m = new LivingMarket(saved.career);
  // Keep the buyer unchanged by third-party bids when comparing exact sale receipts.
  m.bestOffer = () => undefined;
  return m;
}
const post = (m: LivingMarket, order: OutpostCommand) => m.advance(m.time, order);
const build = { kind: 'outpost', action: 'build', index: 3, batch: 0 } as const;
const assign = {
  kind: 'outpost',
  action: 'assign',
  site: '0-3',
  shipId: 'ship-1',
  buyer: 'terminator',
  limit: 8,
} as const;
let claimed: Career;
beforeAll(() => {
  const m = reload(newCareer(Date.UTC(2026, 11, 19, 12), 'miner'));
  m.advance(0, { kind: 'belt', action: 'scan' });
  const launch = m.advance(0, { kind: 'belt', action: 'approach', index: 3, batch: 0, shipId: null });
  claimed = m.advance(launch.beltCourse!.arrival, { kind: 'belt', action: 'stake' }).career;
  claimed.trade!.stocks = createMarkets().map((row) => row.map((b) => b.target));
  claimed.trade!.stocks[terminalIndex('terminator')] = [0, 90, 0];
});

describe('Mining outposts', () => {
  it('requires an active idle claim and charges only once, then protects the original reserve', () => {
    const poor = reload({ ...claimed, credits: BUILD_PRICE - 1 });
    expect(post(poor, build).message).toContain('Insufficient');
    const m = reload(claimed);
    expect(post(m, { ...build, index: 2 }).message).toContain('current claim');
    m.advance(m.time, { kind: 'belt', action: 'mine', goal: 5 });
    expect(post(m, build).message).toContain('Stop');
    m.advance(m.time, { kind: 'belt', action: 'stop' });
    const made = post(m, build);
    expect(site(made).initial).toBe(claimed.trade!.belt!.claims[3].left);
    expect(at(made).belt!.claims[3].left).toBe(0);
    const again = post(m, build);
    expect(again.career.credits).toBe(claimed.credits - BUILD_PRICE);
    expect(at(again).belt!.outposts).toHaveLength(1);
    const expired = reload(claimed);
    expect(expired.advance(expired.time + STAKE, build).message).toContain('exclusive');
    expect(post(expired, assign).message).toContain('No unassigned');
  });
  it('builds before cutting, respects storage and survives a new field and offline time', () => {
    const m = reload(claimed);
    const built = post(m, build);
    const start = m.time;
    const early = reload(built.career).advance(start + BUILD_TIME + DRILL_TIME - 1);
    expect(site(early).stock).toBe(0);
    expect(site(m.advance(start + BUILD_TIME + DRILL_TIME)).stock).toBe(1);
    const home = m.advance(m.time, { kind: 'belt', action: 'haul', port: 'rheasilvia' });
    expect(home.beltCourse).toBeTruthy();
    const scan = m.advance(start + 40 * DAY, { kind: 'belt', action: 'scan' });
    expect(at(scan).belt!.batch).toBe(1);
    expect(site(scan)).toMatchObject({
      batch: 0,
      stock: STORAGE,
      next: null,
      remaining: site(built).initial - STORAGE,
    });
    const same = reload(early.career);
    same.advance(at(home).time, { kind: 'belt', action: 'haul', port: 'rheasilvia' });
    expect(site(same.advance(at(scan).time))).toEqual(site(scan));
    expect(post(m, { kind: 'outpost', action: 'retire', site: '0-3' }).message).toContain('Complete');
    const bad = structuredClone(scan.career);
    bad.trade!.belt!.outposts![0].remaining++;
    expect(parseCareer(bad).ok).toBe(false);
  }, 15000);
  it('keeps the Prospector’s manual cuts and the outpost stock separate across two claims', () => {
    const m = reload({ ...claimed, credits: 18000 });
    const first = m.advance(m.time, {
      kind: 'purchase',
      port: 'shackleton',
      hull: 'Prospector',
      name: 'Pioneer',
      price: 7600,
    });
    const second = structuredClone(first.career);
    second.ships[1].dockedAt = 'rheasilvia';
    const market = reload(second);
    market.advance(market.time, { kind: 'belt', action: 'mine', goal: 2 });
    const built = market.advance(market.time + (2 * DAY) / 3, build);
    expect(at(built).belt!.run?.tonnes).toBe(2);
    expect(site(built).initial).toBe(claimed.trade!.belt!.claims[3].left - 2);
    const flight = market.advance(market.time, { kind: 'belt', action: 'haul', port: 'terminator' });
    const dock = market.advance(flight.beltCourse!.arrival);
    const ore = marketsFor(at(dock))[terminalIndex('terminator')].find((b) => b.good === 'Ore')!;
    market.advance(market.time, { kind: 'belt', action: 'sell', tonnes: 2, total: totalPrice(ore, 'sell', 2) });
    const scan = market.advance(market.time, { kind: 'belt', action: 'scan' });
    const batch = at(scan).belt!.batch;
    expect(batch).toBeGreaterThan(0);
    const again = market.advance(market.time, {
      kind: 'belt',
      action: 'approach',
      index: 3,
      batch,
      shipId: first.purchased!,
    });
    market.advance(again.beltCourse!.arrival, { kind: 'belt', action: 'stake' });
    const sites = post(market, { ...build, batch });
    expect(at(sites).belt!.outposts?.map(keyOf)).toEqual(['0-3', batch + '-3']);
    const loaded = reload(sites.career).advance(market.time + 2 * DAY);
    expect(at(loaded).belt!.outposts?.map((o) => o.stock)).toEqual([STORAGE, 3]);
  }, 20000);

  it('flies both legs, reserves actual inbound ore, reprices on arrival and releases on request', () => {
    let m = reload(claimed);
    const built = post(m, build);
    expect(post(m, { ...assign, limit: 9 }).message).toContain('limit');
    const assigned = post(m, assign);
    const pickup = at(assigned).fleet[0].shuttle!;
    expect(pickup.phase).toBe('pickup');
    expect(assigned.career.ships[0].dockedAt).toBeNull();
    expect(inboundFreight(at(assigned))).toHaveLength(0);
    expect(post(m, assign).message).toContain('empty');
    expect(
      m.advance(m.time, { kind: 'fly', from: 'shackleton', to: 'highport', drive: 1, longCoast: true }).message,
    ).toContain('outpost');
    const mid = m.advance((m.time + pickup.next) / 2);
    m = reload(mid.career);
    const loaded = m.advance(pickup.next);
    const shuttle = at(loaded).fleet[0].shuttle!;
    expect(shuttle.phase).toBe('delivery');
    expect(loaded.changes.find((s) => s.owned)?.course?.mass?.cargoKg).toBe(8000);
    expect(site(loaded).stock).toBe(STORAGE - 8);
    expect(site(loaded).next).toBe(m.time + DRILL_TIME);
    expect(industryReport(at(loaded)).flows).toContainEqual(
      expect.objectContaining({ outpost: '0-3', good: 'Ore', tonnes: 8 }),
    );
    const index = terminalIndex('terminator');
    const ore = (r: Report) => marketsFor(at(r))[index].find((b) => b.good === 'Ore')!;
    expect(ore(loaded).inbound).toBe(8);
    const late = m.advance(shuttle.next - DAY);
    expect(priceSeries(at(late), 'terminator', 'Ore', 7).due).toBe(8);
    m = reload(late.career);
    const stop = post(m, { kind: 'outpost', action: 'release', shipId: 'ship-1' });
    expect(at(stop).fleet[0].shuttle?.stop).toBe(true);
    const revenue = totalPrice(ore(late), 'sell', 8);
    const sold = m.advance(shuttle.next);
    expect(ore(sold)).toMatchObject({ stock: 8, inbound: 0 });
    expect(sold.career.credits).toBe(built.career.credits + revenue);
    expect(sold.career.ships[0].dockedAt).toBe('terminator');
    expect(at(sold).fleet[0].shuttle).toBeUndefined();
    expect(site(sold)).toMatchObject({ sold: 8, revenue });
    expect(performanceReport(at(sold), 7).total).toMatchObject({ profit: revenue, tonnes: 8, sales: 1 });
    const settled = reload(sold.career).advance(at(sold).production);
    expect(ore(settled).stock).toBe(7);
    expect(site(settled).sold).toBe(8);
  }, 20000);
  it('coordinates competing carriers, repeats, clears a partial final load and retires without double payment', () => {
    const m = reload({ ...claimed, credits: 20000 });
    const bought = m.advance(m.time, {
      kind: 'purchase',
      port: 'shackleton',
      hull: 'Hauler',
      name: 'Tern',
      price: 9000,
    });
    const built = post(m, build);
    post(m, assign);
    const second = post(m, { ...assign, shipId: bought.purchased!, limit: 11, buyer: 'shackleton' });
    expect(availableOre(site(second), at(second).fleet)).toBe(site(built).initial - 19);
    const duplicate = structuredClone(second.career);
    duplicate.trade!.fleet[1].shuttle!.site = '2-0';
    expect(parseCareer(duplicate).ok).toBe(false);
    const end = reload(second.career).advance(m.time + 1100 * DAY);
    expect(at(end).fleet.every((s) => !s.shuttle)).toBe(true);
    expect(site(end)).toMatchObject({ stock: 0, remaining: 0, sold: site(built).initial });
    expect(at(end).fleet.every((s) => s.delivered > 0)).toBe(true);
    expect(at(end).fleet.reduce((n, s) => n + s.delivered, 0)).toBe(site(built).initial);
    expect(at(end).fleet.reduce((n, s) => n + s.profit, 0)).toBe(site(end).revenue);
    expect(end.career.credits).toBe(built.career.credits + site(end).revenue);
    const retired = post(reload(end.career), { kind: 'outpost', action: 'retire', site: keyOf(site(end)) });
    expect(at(retired).belt!.outposts).toEqual([]);
  }, 45000);
});
