import { describe, expect, it } from 'vitest';
import { craftIds } from '../craft/plans';
import { arrange, type Measure } from './layout';
import { measured } from './measure';
import { deck, floor, gaps, lane, lift, metres, roof, throat } from './ship';
import { phases, sortie } from './sortie';

const box = (length: number, span: number, height: number): Measure => ({
  length,
  span,
  height,
  foot: -height / 3,
  middle: 0,
});
const wing = [
  ...craftIds.map((id): { id: string; m: Measure } => ({ id, m: measured(id) })),
  { id: 'gunship', m: box(100, 50, 20) },
];
const trips = arrange(wing).stands.map((stand) => {
  const { m } = wing.find((c) => c.id === stand.id)!;
  return { stand, m, trip: sortie(stand, m) };
});

describe('A trip from the gallery and home', () => {
  it('starts and ends on her own stand, in the same pose', () => {
    for (const { stand, trip } of trips) {
      const a = trip.at(0),
        b = trip.at(trip.end);
      expect(a.at.slice(0, 2)).toEqual([stand.x, stand.y]);
      a.at.forEach((v, i) => expect(b.at[i]).toBeCloseTo(v, 3));
      expect(b.heading).toBeCloseTo(a.heading, 3);
      expect(trip.end).toBeGreaterThan(60);
      expect(trip.end).toBeLessThan(130);
    }
  });
  it('runs through its phases in order, each long enough to read', () => {
    for (const { trip } of trips) {
      const at = [...phases.map((p) => trip.starts[p]), trip.end];
      for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1], phases[i - 1]).toBeGreaterThan(3);
      phases.forEach((p) => expect(trip.phase(trip.starts[p] + 0.01)).toBe(p));
    }
  });
  it('never jumps', () => {
    for (const { stand, trip } of trips) {
      const dt = 1 / 30;
      let last = trip.at(0);
      for (let t = dt; t < trip.end; t += dt) {
        const now = trip.at(t);
        const moved = Math.hypot(...now.at.map((v, i) => v - last.at[i]));
        expect(moved, `${stand.id} at ${t.toFixed(1)} s`).toBeLessThan(8);
        const turn = Math.abs(Math.atan2(Math.sin(now.heading - last.heading), Math.cos(now.heading - last.heading)));
        expect(turn, `${stand.id} turns at ${t.toFixed(1)} s`).toBeLessThan(0.05);
        expect(Math.abs(now.bank - last.bank), `${stand.id} leans at ${t.toFixed(1)} s`).toBeLessThan(0.12);
        last = now;
      }
    }
  });
  it('stays clear of the floor, the roof, the mouth, the lane and the lift', () => {
    for (const { stand, m, trip } of trips)
      for (let t = 0; t < trip.end; t += 0.05) {
        const { at, pitch } = trip.at(t),
          [x, y, z] = at,
          low = z - m.height / 2,
          high = z + m.height / 2,
          name = `${stand.id} at ${t.toFixed(2)} s`;
        const below = t < trip.starts.Away || t > trip.down;
        if (below) {
          expect(low, name).toBeGreaterThanOrEqual(floor - 1e-6);
          expect(high, name).toBeLessThan(x > lift.x + lift.length / 2 ? floor + throat.height : roof);
          if (x > lift.x) expect(Math.abs(y) + m.span / 2 + gaps.mouth, name).toBeLessThanOrEqual(throat.width / 2);
        } else if (t > trip.starts.Recovery && t < trip.back && Math.abs(x) < metres / 2) {
          expect(low, name).toBeGreaterThanOrEqual(deck - 1e-6);
          expect(Math.abs(y) + m.span / 2, name).toBeLessThan(lane.width / 2);
          expect(Math.abs(pitch), name).toBeLessThan(0.06);
        }
      }
  });
});
