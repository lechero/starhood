import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import { type Signal, transmit } from './sensors';
import { ContactPlot, chartPosition } from './tracks';

const ship = (id: number, z: number): Signal => ({ id, position: [0, 0, z], burn: 0, pulse: null });
const earth: Vec3 = [5, 6, 7];

describe('fleet fog of war', () => {
  it('only assigns a track on first detection and freezes both frames when contact drops', () => {
    const plot = new ContactPlot();
    const a = ship(1, 0),
      b = ship(2, 700000),
      enemy = ship(-4, 500000);
    plot.observe(0, earth, [a, b], [ship(-3, 1e8), enemy]);
    expect(plot.tracks).toEqual([]);
    enemy.burn = 1;
    plot.observe(1, earth, [a, b], [enemy]);
    expect(plot.tracks[0]).toMatchObject({ number: 1, source: 'Engine', live: true, observer: 2, range: 200000 });
    enemy.burn = 0;
    enemy.position[2] = 6000000;
    plot.observe(2, [1, 2, 3], [a, b], [enemy]);
    const fixed = plot.tracks[0];
    expect(fixed).toEqual({
      number: 1,
      position: [0, 0, 500000],
      earthAtFix: earth,
      time: 1,
      range: 200000,
      observer: 2,
      source: 'Engine',
      live: false,
    });
    expect(chartPosition(fixed, true)).toEqual([-5, -6, 499993]);
    expect(chartPosition(fixed, false)).toEqual([0, 0, 500000]);
    plot.observe(1200000, [0, 0, 0], [a, b], [enemy]);
    expect(plot.tracks).toEqual([fixed]);
    enemy.position[2] = 100;
    plot.observe(1200001, earth, [a, b], [enemy]);
    expect(plot.tracks).toHaveLength(1);
    expect(plot.tracks[0]).toMatchObject({
      number: 1,
      live: true,
      range: 100,
      observer: 1,
      source: 'Passive',
      time: 1200001,
    });
  });
  it('treats a pulse as a single measurement and never replays old echoes over fresher observations', () => {
    const plot = new ContactPlot(),
      a = ship(1, 0),
      enemy = ship(-1, 500000);
    a.pulse = transmit(a, [enemy], 10);
    plot.observe(10, earth, [a], [enemy]);
    expect(plot.tracks[0]).toMatchObject({ live: false, time: 10, source: 'Echo', range: 500000 });
    enemy.position[2] = 600000;
    plot.observe(11, earth, [a], [enemy]);
    expect(plot.tracks[0].position[2]).toBe(500000);
    enemy.burn = 2;
    plot.observe(12, earth, [a], [enemy]);
    enemy.burn = 0;
    plot.observe(13, earth, [a], [enemy]);
    expect(plot.tracks[0]).toMatchObject({ time: 12, range: 600000, source: 'Engine', live: false });
    enemy.position[2] = 5000000;
    enemy.pulse = transmit(enemy, [a], 14);
    plot.observe(14, earth, [a], [enemy]);
    expect(plot.tracks[0]).toMatchObject({ time: 14, source: 'Pulse', live: false, range: 5000000 });
  });
  it('shares a live observation across ships even when another receiver just pulsed', () => {
    const plot = new ContactPlot(),
      a = ship(1, 0),
      b = ship(2, 500000),
      enemy = ship(-1, 530000);
    a.pulse = transmit(a, [enemy], 100);
    plot.observe(100, earth, [a, b], [enemy]);
    expect(plot.tracks[0]).toMatchObject({ observer: 2, live: true, range: 30000, source: 'Passive' });
  });
});
