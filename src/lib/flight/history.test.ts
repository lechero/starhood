import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import { ContactPlot } from './tracks';
import { type Signal, transmit } from './sensors';
import { PositionLog, runs, priorFix } from './history';

function signal(id: number, x: number): Signal {
  return { id, position: [x, 0, 0], burn: 0, pulse: null };
}

describe('observed vessel history', () => {
  it('only records measured positions, breaks tracks on loss and keeps echoes isolated', () => {
    const plot = new ContactPlot(),
      ship = signal(1, 0),
      target = signal(-7, 400000);
    const observe = (time: number) => plot.observe(time, [time, 0, 0], [ship], [target]);
    observe(0);
    expect(plot.detectedTrail(1)).toBeUndefined();
    target.position[0] = 4000;
    observe(5);
    target.position[0] = 5000;
    observe(10);
    target.position[0] = 500000;
    observe(13);
    const lost = plot.detectedTrail(1)!;
    expect(lost.latest.position[0]).toBe(5000);
    target.position[0] = 600000;
    observe(25);
    expect(plot.detectedTrail(1)).toEqual(lost);
    ship.pulse = transmit(ship, [target], 30);
    observe(30);
    observe(30);
    target.position[0] = 700000;
    observe(35);
    expect(plot.detectedTrail(1)!.latest.time).toBe(30);
    target.position[0] = 500;
    observe(40);
    expect(priorFix(plot.detectedTrail(1)!)).toBeUndefined();
    target.position[0] = 700;
    observe(45);
    const path = plot.detectedTrail(1)!;
    expect(runs(path, 45, 600).map((run) => run.map((f) => f.position[0]))).toEqual([
      [4000, 5000],
      [600000],
      [500, 700],
    ]);
    expect(priorFix(path)?.time).toBe(40);
    expect(lost.latest.position).toEqual([5000, 0, 0]);
    plot.observe(50, [0, 0, 0], [ship], []);
    expect(plot.tracks[0].live).toBe(false);
    expect(plot.detectedTrail(1)).toEqual(path);
    observe(55);
    expect(priorFix(plot.detectedTrail(1)!)).toBeUndefined();
    plot.remove(target.id);
    expect(plot.detectedTrail(1)).toBeUndefined();
    expect(plot.friendlyTrail(ship.id)!.latest.time).toBe(55);
    plot.resetFriendly(ship.id);
    expect(plot.friendlyTrail(ship.id)).toBeUndefined();
  });

  it('retains the frame of each fix and bounds history through days of time warp', () => {
    const log = new PositionLog();
    const earth: Vec3 = [1, 0, 0],
      ship: Vec3 = [1, 3, 7];
    for (let time = 0; time <= 172800; time += 5) {
      earth[0] = time;
      ship[0] = time + 19;
      log.record(time, ship, earth, true);
    }
    const trail = log.trail!;
    expect(trail.samples.length).toBeLessThan(600);
    expect(trail.samples[0].time).toBeLessThan(90000);
    expect(trail.samples.every((f) => f.position[0] - f.earthAtFix[0] === 19)).toBe(true);
    for (const duration of [600, 3600, 86400] as const) {
      const samples = runs(trail, 172800, duration).flat();
      expect(samples[0].time).toBeGreaterThanOrEqual(172800 - duration);
      expect(samples.at(-1)).toBe(trail.latest);
    }
    expect(runs(trail, 172800 + 601, 600)).toEqual([]);
    expect(runs(trail, 172795, 600)[0].at(-1)?.time).toBe(172795);
  });
});
