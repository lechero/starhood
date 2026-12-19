import { describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { availableDeltaV, fuelAt } from '../flight/fuel';
import { sampleCourse, stationAt } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { livingSol } from '../world/system';
import { Exchange } from './dispatch';
import { Lanes, locationAt, terminals, shortage, price, type Frame } from './traffic';

const epoch = 2461200.5;
describe('Sol freight exchange', () => {
  it('switches buyers when a competing port is short, and holds when freight is covered or unavailable', () => {
    const world = new Exchange(epoch);
    for (const bins of world.markets) for (const b of bins) if (b.rate < 0) b.stock = b.target;
    expect(world.bestOffer()).toBeUndefined();
    const [earth, moon, mars, , , ceres] = world.markets;
    const lunar = moon.find((b) => b.good === 'Water')!,
      martian = mars.find((b) => b.good === 'Water')!;
    lunar.stock = 20;
    martian.stock = 130;
    expect(world.bestOffer()?.to).toBe(1);
    lunar.inbound = 160;
    expect(world.bestOffer()?.to).toBe(2);
    expect(shortage(lunar)).toBe(0);
    for (const bins of [earth, ceres]) bins.find((b) => b.good === 'Water')!.stock = 0;
    expect(world.bestOffer()).toBeUndefined();
    const f = world.step();
    expect(f.changes).toHaveLength(0);
    expect(martian.inbound).toBe(0);
  });

  it('leaves the manifest and shelves alone when a launch window is blocked', () => {
    const world = new Exchange(epoch - 7);
    const offer = world.bestOffer()!;
    const before = structuredClone(world.markets);
    expect(world.step().changes).toHaveLength(0);
    expect(world.markets).toEqual(before);
    expect(offer.ship.course).toBeNull();
    expect(offer.ship.cargo).toBeNull();
    expect(world.bestOffer()?.buyer).not.toBe(offer.buyer);
  });

  it('uses the moving station states, loaded mass and actual integrated flight until the exact docking event', () => {
    const world = new Exchange(epoch),
      g = new Propagator(livingSol, epoch);
    const order = world.bestOffer()!;
    const stock = order.source.stock;
    const frame = world.step(),
      s = frame.changes[0],
      course = s.course!;
    expect(order.source.stock).toBe(stock - s.tonnes);
    expect(order.buyer.inbound).toBe(s.tonnes);
    expect(course.mass?.cargoKg).toBe(s.tonnes * 1000);
    expect(course.deltaV).toBeLessThanOrEqual(availableDeltaV(course.startFuel, course.mass));
    expect(fuelAt(course, course.arrival)).toBeCloseTo(course.startFuel - course.fuelUsed);
    const at = (index: number, t: number) =>
      stationAt(g, terminals[index].body, t, [0, 0, 0], terminals[index].slot).state;
    expect(sampleCourse(course, course.departure)).toEqual(at(s.from, course.departure));
    expect(sampleCourse(course, course.arrival)).toEqual(at(s.to, course.arrival));
    expect(at(s.to, course.departure).position).not.toEqual(at(s.to, course.arrival).position);
    let next = frame;
    while (next.time < course.arrival) {
      const before = order.buyer.stock,
        quote = price(order.buyer);
      next = world.step();
      if (next.time === course.arrival) {
        expect(order.buyer.inbound).toBe(0);
        expect(order.buyer.stock).toBe(before + s.tonnes);
        expect(price(order.buyer)).toBeLessThan(quote);
        expect(next.delivered).toBe(s.tonnes);
        const docked = next.changes[0];
        expect(docked.course).toBeNull();
        expect(locationAt(g, docked, next.time).position).toEqual(course.samples.at(-1)!.position);
      } else expect(next.delivered).toBe(0);
    }
    expect(world.step().delivered).toBe(s.tonnes);
  });

  it('keeps projected positions and inbound manifests deterministic through time warp and an empty buffer', () => {
    const world = new Exchange(epoch),
      g = new Propagator(livingSol, epoch);
    const frames: Frame[] = [];
    while (world.time < -41 * DAY) frames.push(world.step());
    // Replay the same real events from an opening date in the middle of the first leg.
    const a = new Lanes(),
      b = new Lanes();
    a.time = b.time = -44.75 * DAY;
    expect(a.ships).toHaveLength(163);
    for (const f of frames) {
      a.receive(f);
      b.receive(f);
    }
    a.advance(4);
    for (let i = 0; i < 64; i++) b.advance(1 / 16);
    expect(a.time).toBe(a.horizon);
    expect(b.time).toEqual(a.time);
    expect(a.markets).toEqual(b.markets);
    expect(a.ships).toEqual(b.ships);
    expect(a.ships.some((s) => s.course?.origin === 'ceres')).toBe(true);
    for (const s of a.ships) {
      const p = locationAt(g, s, a.time).position;
      expect(p.every(Number.isFinite)).toBe(true);
      if (s.course) expect(p).toEqual(sampleCourse(s.course, a.time).position);
    }
    for (const [to, bins] of a.markets.entries())
      for (const bin of bins) {
        expect(Math.min(bin.stock, bin.inbound)).toBeGreaterThanOrEqual(0);
        expect(bin.inbound).toBe(a.ships.reduce((n, s) => n + (s.to === to && s.cargo === bin.good ? s.tonnes : 0), 0));
      }
  });
});
