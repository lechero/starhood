import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import { jdFromIso } from '../astro/time';
import { BodyPaths } from './body-paths';
import { engineSeconds, steer } from './climb';
import { G } from './controls';
import { burnDeltaV } from './fuel';
import {
  FLIP_SECONDS,
  NoCourseError,
  norm,
  planCourse,
  resumeStationCourse,
  sampleCourse,
  stationAt,
  type Course,
  type Order,
} from './navigation';
import { Propagator, subtract } from './propagator';
import { flightSystem } from './ship-belt';
import { coursePose } from './steering';
import { engineAim, thrustAt } from './terminal';

const epoch = jdFromIso('2026-12-31T04:08:00Z');
const unit = (v: Vec3) => v.map((x) => x / norm(v)) as Vec3;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function order(origin: string, target: string, drive: number, more: Partial<Order> = {}): Order {
  const gravity = new Propagator(flightSystem({ origin, target }), epoch);
  return {
    epoch,
    origin,
    target,
    drive,
    constantDrive: true,
    longCoast: false,
    stationSlot: 0,
    destinationSlot: 0,
    state: stationAt(gravity, origin, 0, [0, 0, 0], 0).state,
    fuel: 20_000,
    ...more,
  };
}
const fly = (o: Order) => planCourse(flightSystem(o), o);
const poweredShare = (c: Course) => 1 - (c.brake - c.cutoff) / (c.arrival - c.departure);

describe('steering through a gravity well', () => {
  it('follows the orbit where gravity wins, then turns to the course', () => {
    const mu = 398600;
    const aim: Vec3 = [1, 0, 0];
    const deep = steer([0, 14000, 0], [0, 5.3, 0.1], aim, mu, 0.05 * G, 1);
    const clear = steer([0, 200000, 0], [0, 5.3, 0.1], aim, mu, 0.05 * G, 1);
    expect(deep[1]).toBeGreaterThan(0.9);
    expect(clear[0]).toBeGreaterThan(0.999);
    // The same burn flown backwards brakes: it points against the motion.
    expect(steer([0, 14000, 0], [0, 5.3, 0.1], aim, mu, 0.05 * G, -1)[1]).toBeLessThan(-0.9);
    // A strong drive has nothing to wait for.
    expect(steer([0, 14000, 0], [0, 5.3, 0.1], aim, mu, 3 * G, 1)[0]).toBeGreaterThan(0.99);
    expect(norm(deep)).toBeCloseTo(1, 12);
  });
});

it('reads the same paths from the splines as from the ephemeris', () => {
  const gravity = new Propagator(flightSystem({ origin: 'earth', target: 'moon' }), epoch);
  const moon = gravity.layout.indexOf('moon');
  const paths = new BodyPaths(gravity, 0, 200 * 3600, [moon]);
  for (const t of [0, 12345, 98765, 200 * 3600]) {
    const velocity = gravity.velocity(3 * moon, t);
    expect(norm(subtract(paths.position(paths.index(moon), t), gravity.position(3 * moon)))).toBeLessThan(0.05);
    expect(norm(subtract(paths.velocity(paths.index(moon), t), velocity))).toBeLessThan(2e-5);
  }
});

describe('a share of the trip with the engine on', () => {
  it.each([
    ['earth', 'moon', 0.05],
    ['earth', 'moon', 1],
    ['moon', 'earth', 0.05],
    ['moon', 'earth', 0.25],
  ])('burns half the way from %s to %s at %d G and brakes the other half', (from, to, drive) => {
    const c = fly(order(from, to, drive, { plan: { share: 1, nodes: [] } }));
    const total = c.arrival - c.departure;
    expect(poweredShare(c)).toBeGreaterThan(0.97);
    expect(c.brake - c.cutoff).toBeGreaterThanOrEqual(FLIP_SECONDS);
    expect((c.cutoff - c.departure) / total).toBeGreaterThan(0.38);
    expect((c.arrival - c.brake) / total).toBeGreaterThan(0.38);
    // The engine stays at the setting that was asked for throughout.
    for (let i = 1; i < 40; i++) {
      const t = c.departure + 201 + ((total - 402) * i) / 40;
      if (t > c.cutoff && t < c.brake) continue;
      expect(norm(thrustAt(c, t)) / G).toBeCloseTo(drive, 9);
    }
    expect(burnDeltaV(c, c.arrival)).toBeCloseTo(c.deltaV, 6);
  });

  it('gets there sooner and spends more the longer the engine stays on', () => {
    const flights = [0.25, 0.5, 0.75, 1].map((share) =>
      fly(order('earth', 'moon', 0.05, { plan: { share, nodes: [] } })),
    );
    flights.forEach((c, i) => {
      const total = c.arrival - c.departure;
      expect(poweredShare(c)).toBeCloseTo(engineSeconds(total, [0.25, 0.5, 0.75, 1][i]) / total, 3);
      if (!i) return;
      expect(c.arrival - c.departure).toBeLessThan(flights[i - 1].arrival - flights[i - 1].departure);
      expect(c.deltaV).toBeGreaterThan(flights[i - 1].deltaV);
    });
  });

  it.each([
    [0.25, 1],
    [0.25, 7],
    [0.5, 1],
    [1, 4],
  ])('takes the cheapest exit at a share of %s to berth %s', (share, destinationSlot) => {
    // These once missed the best exit: the search for the time of flight got
    // stuck where the far berth swings round to the wrong side.
    const best = fly(order('earth', 'moon', 0.05, { destinationSlot, plan: { share, nodes: [] } }));
    for (const beside of [best.window! - 1, best.window! + 1]) {
      try {
        const other = fly(
          order('earth', 'moon', 0.05, { destinationSlot, plan: { share, nodes: [], window: (beside + 8) % 8 } }),
        );
        expect(best.deltaV).toBeLessThan(other.deltaV * 1.005);
      } catch (error) {
        expect(error).toBeInstanceOf(NoCourseError);
      }
    }
  });

  it('says what the tank is short of', () => {
    expect(() => fly(order('earth', 'mars', 1, { plan: { share: 1, nodes: [] } }))).toThrow(/Insufficient fuel/);
  });

  it('refuses a share together with times of its own', () => {
    expect(() => fly(order('earth', 'moon', 1, { plan: { share: 0.5, duration: 50_000, nodes: [] } }))).toThrow(
      NoCourseError,
    );
    expect(() => fly(order('earth', 'moon', 1, { plan: { share: 1.2, nodes: [] } }))).toThrow(NoCourseError);
  });
});

describe('an economy flight on Auto', () => {
  const c = fly(order('earth', 'moon', 0.05));

  it('picks an exit along her own orbit', () => {
    // From the first exit that worked she paid 12.9 km/s for the same trip.
    expect(c.deltaV).toBeLessThan(8);
    const start = c.samples.findIndex((s) => s.elapsed >= c.departure);
    const ahead = unit(subtract(c.samples[start].velocity, new Propagator(flightSystem(c), epoch).velocity(0, 0)));
    expect(norm(ahead)).toBeCloseTo(1);
    const relative = (i: number) => {
      const a = subtract(c.samples[i].position, c.originPath[i]),
        b = subtract(c.samples[i + 1].position, c.originPath[i + 1]);
      return unit(subtract(b, a));
    };
    expect(dot(unit(engineAim(c, 'release')), relative(start + 40))).toBeGreaterThan(0.8);
  });

  it('winds outwards and never dips below the berth', () => {
    const heights = c.samples.flatMap((s, i) =>
      s.elapsed >= c.departure && s.elapsed <= c.cutoff ? [norm(subtract(s.position, c.originPath[i]))] : [],
    );
    expect(Math.min(...heights)).toBeGreaterThan(heights[0] * 0.99);
    expect(heights.at(-1)).toBeGreaterThan(heights[0] * 1.8);
  });

  it('plays back smoothly and meets the berth', () => {
    for (let i = 1; i < c.samples.length; i++) {
      const just = sampleCourse(c, c.samples[i].elapsed - 1e-3);
      expect(norm(subtract(just.position, c.samples[i].position))).toBeLessThan(0.1);
    }
    const berth = stationAt(new Propagator(flightSystem(c), epoch), 'moon', c.arrival, [0, 0, 0], 0).state;
    const end = c.samples.at(-1)!;
    expect(norm(subtract(end.position, berth.position))).toBeLessThan(0.01);
    expect(norm(subtract(end.velocity, berth.velocity))).toBeLessThan(1e-6);
  });

  it('is flown again exactly from its saved burns', () => {
    const o = order('earth', 'moon', 0.05);
    const { departure, arrival, cutoff, brake, outbound, inbound, portArcs } = c;
    const again = resumeStationCourse(new Propagator(flightSystem(o), epoch), o, {
      departure,
      arrival,
      cutoff,
      brake,
      outbound,
      inbound,
      portArcs,
      lateral: true,
      steered: true,
    });
    expect(again.steered).toEqual(c.steered);
    expect(norm(subtract(sampleCourse(again, cutoff).position, sampleCourse(c, cutoff).position))).toBeLessThan(1e-3);
    expect(() =>
      resumeStationCourse(new Propagator(flightSystem(o), epoch), o, {
        departure,
        arrival,
        cutoff,
        brake,
        outbound,
        inbound,
        portArcs,
        lateral: true,
      }),
    ).toThrow();
  });

  it('keeps the bow on the thrust, without a jump', () => {
    const bow = new Vector3(),
      pose = new Quaternion(),
      before = new Quaternion();
    const terminal = 200;
    for (const [from, until] of [
      [c.departure + terminal, c.cutoff],
      [c.brake, c.arrival - terminal],
    ]) {
      coursePose(c, from, before);
      for (let i = 1; i <= 400; i++) {
        const t = from + ((until - from) * i) / 400 - (i === 400 ? 0.01 : 0);
        coursePose(c, t, pose);
        expect(pose.angleTo(before)).toBeLessThan(0.12);
        before.copy(pose);
        bow.set(1, 0, 0).applyQuaternion(pose);
        expect(bow.dot(new Vector3(...unit(thrustAt(c, t))))).toBeGreaterThan(0.99);
      }
    }
  });
});
