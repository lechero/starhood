import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { emptyFleet, type Fleet } from './ship-dispatch';
import { account, exchangeSchema, rollMarkets, shiftMs } from './ship-economy';
import { buildPart, buyIssue, buyShare, loadStock, partIssue, sellIssue, sellShare } from './ship-estate';
import { haulBoard, haulCraft, sendHaul } from './ship-hauls';
import {
  awayShifts,
  binOf,
  buyPrice,
  dividendOf,
  holdingAt,
  incomeOf,
  noHolding,
  oreOf,
  oreRate,
  partBill,
  parts,
  sellPrice,
  takingsOf,
  worthOf,
} from './ship-holdings';
import { capacity, openIndustry, room, type Industry } from './ship-industry';
import { facilitiesFor, facilityKey, stationWorlds } from './ship-stations';

const now = 1_800_000_000_000;
const key = 'station/earth/0';
const rich = (credits = 1_000_000): Fleet => {
  const fleet = emptyFleet();
  return { ...fleet, exchange: { ...fleet.exchange, rewards: credits, nextMs: now } };
};
const stocked = (): Industry => ({
  ...openIndustry(),
  stores: { ice: 900, basalt: 900, hydrate: 900, metal: 900, pgm: 50 },
  tiers: { ...openIndustry().tiers, bunkers: 3 },
});
const held = (fleet: Fleet, at = key) => holdingAt(fleet.exchange.holdings, at);
const balance = (fleet: Fleet) => account(fleet, {}).balance;

describe('the station book', () => {
  it('prices every station of every world so that a share pays for itself in time', () => {
    for (const world of stationWorlds)
      for (const port of facilitiesFor(world)) {
        const at = facilityKey(port);
        const shifts = worthOf(at, noHolding) / takingsOf(at, noHolding);
        expect(shifts, at).toBeGreaterThan(35);
        expect(shifts, at).toBeLessThan(90);
      }
  });
});

describe('shares', () => {
  it('buys a part or the whole, and charges for it', () => {
    const price = buyPrice(key, noHolding, 10);
    const part = buyShare(rich(), {}, key, 10);
    expect(held(part).share).toBe(10);
    expect(balance(part)).toBe(1_000_000 - price);
    expect(part.exchange.history[0]).toMatchObject({ kind: 'Station', change: -price });
    const whole = buyShare(part, {}, key, 90);
    expect(held(whole).share).toBe(100);
    expect(buyIssue(whole, {}, key, 1)).toBe('Wholly owned');
    expect(buyShare(whole, {}, key, 1)).toBe(whole);
  });

  it('refuses a share she cannot pay for, or one that is not there', () => {
    const poor = rich(10);
    expect(buyIssue(poor, {}, key, 10)).toContain('Short of');
    expect(buyShare(poor, {}, key, 10)).toBe(poor);
    for (const points of [0, -10, 2.5, 101]) expect(buyShare(rich(), {}, key, points).exchange.holdings).toEqual({});
    expect(buyIssue(rich(), {}, 'station/earth/77', 10)).toBe('No such station');
  });

  it('never makes money by trading a share back and forth', () => {
    let fleet = rich();
    for (let i = 0; i < 10; i++) fleet = sellShare(buyShare(fleet, {}, key, 20), key, 20);
    expect(balance(fleet)).toBeLessThan(1_000_000);
    expect(held(fleet).share).toBe(0);
    expect(sellIssue(fleet, key, 1)).toBe('No such share to sell');
  });
});

describe('dividends', () => {
  it('pays each shift by the share held, on the market clock', () => {
    const fleet = buyShare(rich(), {}, key, 30);
    const income = incomeOf(fleet.exchange.holdings);
    expect(income).toBe(Math.floor(takingsOf(key, noHolding) * 0.3));
    const before = balance(fleet);
    const one = { ...fleet, exchange: rollMarkets(fleet.exchange, now) };
    expect(balance(one)).toBe(before + income);
    expect(rollMarkets(one.exchange, now + 1)).toBe(one.exchange);
    const five = { ...one, exchange: rollMarkets(one.exchange, now + 4 * shiftMs) };
    expect(balance(five)).toBe(before + 5 * income);
    // The ledger adds them up on one line.
    expect(five.exchange.history.filter((row) => row.kind === 'Dividend')).toHaveLength(1);
    expect(five.exchange.history[0].change).toBe(5 * income);
  });

  it('holds back what falls due over a long absence', () => {
    const fleet = buyShare(rich(), {}, key, 100);
    const year = rollMarkets(fleet.exchange, now + 365 * 86_400_000);
    expect(year.rewards - fleet.exchange.rewards).toBe(awayShifts * dividendOf(key, held(fleet)));
  });
});

describe('building', () => {
  it('needs control for the first tiers and the whole station for the last', () => {
    const industry = stocked();
    const minor = buyShare(rich(), {}, key, 50);
    expect(partIssue({ fleet: minor, industry }, {}, key, 'docks')).toBe('Needs a 51% share');
    let books = { fleet: buyShare(minor, {}, key, 1), industry };
    for (const level of [1, 2]) {
      books = { ...buildPart(books, {}, key, 'docks')!, industry };
      expect(held(books.fleet).tiers.docks).toBe(level);
    }
    expect(partIssue(books, {}, key, 'docks')).toBe('Needs sole ownership');
    books = { fleet: buyShare(books.fleet, {}, key, 49), industry };
    books = buildPart(books, {}, key, 'docks')!;
    expect(partIssue(books, {}, key, 'docks')).toBe('Fully built');
  });

  it('spends credits and material, and raises the takings and the worth', () => {
    const fleet = buyShare(rich(), {}, key, 100);
    const industry = stocked();
    const { credits, cost } = partBill(key, held(fleet), 'docks');
    const built = buildPart({ fleet, industry }, {}, key, 'docks')!;
    expect(balance(built.fleet)).toBe(balance(fleet) - credits);
    expect(built.industry.stores.metal).toBe(900 - cost.metal!);
    expect(built.industry.stores.basalt).toBe(900 - cost.basalt!);
    expect(dividendOf(key, held(built.fleet))).toBeGreaterThan(dividendOf(key, held(fleet)));
    expect(sellPrice(key, held(built.fleet), 100)).toBeGreaterThan(sellPrice(key, held(fleet), 100));
    // Building to sell loses money too.
    expect(worthOf(key, held(built.fleet)) - worthOf(key, held(fleet))).toBeLessThan(credits);
    const bare = { ...industry, stores: { ...industry.stores, metal: 0 } };
    for (const part of parts) expect(partIssue({ fleet, industry: bare }, {}, key, part)).toBe('Short of iron–nickel');
    expect(buildPart({ fleet, industry: bare }, {}, key, 'docks')).toBeUndefined();
  });

  it('adds a lighter that takes a job of its own, and keeps the station while it is out', () => {
    const fleet = buyShare(rich(), {}, key, 60);
    const built = buildPart({ fleet, industry: stocked() }, {}, key, 'hangar')!;
    const lighter = haulCraft(built.fleet, 'earth').find((c) => c.kind === 'lighter')!;
    expect(lighter).toMatchObject({ name: 'Meridian 01 · L1', cut: 0 });
    expect(haulCraft(built.fleet, 'mars').some((c) => c.kind === 'lighter')).toBe(false);
    const [offer] = haulBoard('earth', built.fleet.haulage, 0);
    const sent = sendHaul(built, { offer, crew: [lighter.id] }, now)!;
    expect(sellIssue(sent.fleet, key, 10)).toBe('Its lighters are out on a job');
    expect(sellIssue(sent.fleet, key, 9)).toBeUndefined();
    // Below control its lighters are no longer hers.
    expect(haulCraft(sellShare(built.fleet, key, 10), 'earth').some((c) => c.kind === 'lighter')).toBe(false);
  });

  it('fills a store by the shift, up to its bin, for Aurora to load', () => {
    const fleet = buyShare(rich(), {}, key, 100);
    const { fleet: built } = buildPart({ fleet, industry: stocked() }, {}, key, 'plant')!;
    const once = { ...built, exchange: rollMarkets(built.exchange, now) };
    expect(held(once).stock).toBe(oreRate(key, 1));
    const full = { ...built, exchange: rollMarkets(built.exchange, now + 80 * shiftMs) };
    expect(held(full).stock).toBe(binOf(held(full)));
    const industry = openIndustry();
    const loaded = loadStock({ fleet: full, industry }, key)!;
    expect(loaded.industry.stores[oreOf(key)]).toBe(industry.stores[oreOf(key)] + held(full).stock);
    expect(held(loaded.fleet).stock).toBe(0);
    expect(loadStock(loaded, key)).toBeUndefined();
    // Nearly full bunkers take what fits and leave the rest.
    const brim = { ...industry, stores: { ...industry.stores, pgm: capacity(industry) - 640 } };
    expect(room(brim)).toBe(80);
    expect(held(loadStock({ fleet: full, industry: brim }, key)!.fleet).stock).toBe(held(full).stock - 80);
  });
});

it('reads holdings back from a save, and loses only them if they do not read', () => {
  const { exchange } = buyShare(rich(), {}, key, 25);
  expect(v.parse(exchangeSchema, JSON.parse(JSON.stringify(exchange)))).toEqual(exchange);
  const { holdings: _, ...old } = exchange;
  expect(v.parse(exchangeSchema, old).holdings).toEqual({});
  const odd = v.parse(exchangeSchema, { ...exchange, holdings: { 'station/earth/77': exchange.holdings[key] } });
  expect(odd.holdings).toEqual({});
  expect(odd.rewards).toBe(exchange.rewards);
});
