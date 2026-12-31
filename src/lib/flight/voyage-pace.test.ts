import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { planCourse, type Course } from './navigation';
import { FlightSimulation } from './simulation';
import { terminalTime } from './terminal';
import { VOYAGE_SECONDS, voyageAt, voyageLength, voyageSeconds, voyageStep, voyageTrack } from './voyage-pace';

const ship = new FlightSimulation(sol, 'earth', J2000);
const plan = (to: string, drive = 1): Course => planCourse(sol, { ...ship.order(to, 1), drive, constantDrive: true });
const flights = { 'the Moon': plan('moon'), Mars: plan('mars'), 'Mars at a twentieth of a g': plan('mars', 0.05), 'Venus at a tenth of a g': plan('venus', 0.1) };

describe.each(Object.entries(flights))('Auto on the way to %s', (_, c) => {
  const between = (from: number, to: number) => voyageAt(c, to) - voyageAt(c, from);
  it('takes about half a minute', () => {
    expect(voyageLength(c)).toBeGreaterThan(VOYAGE_SECONDS - 0.5);
    expect(voyageLength(c)).toBeLessThan(VOYAGE_SECONDS + 6);
  });
  it('gives the turn, the brakes and the berth time to be seen', () => {
    expect(between(c.flip, c.brake)).toBeGreaterThan(voyageSeconds.turn * 0.9);
    expect(between(c.brake, c.arrival)).toBeGreaterThan(voyageSeconds.brake);
    expect(between(c.arrival - terminalTime(c.portArcs, false), c.arrival)).toBeGreaterThan(voyageSeconds.berth * 0.9);
    expect(between(c.departure, c.cutoff)).toBeGreaterThan(voyageSeconds.burn);
  });
  it('only ever runs on, and ends at the berth', () => {
    const track = voyageTrack(c);
    for (let i = 1; i < track.length; i++) expect(track[i]).toBeGreaterThan(track[i - 1]);
    expect(track.at(-1)).toBe(c.arrival);
    expect(voyageStep(c, c.arrival, 1)).toBe(0);
    expect(voyageStep(c, c.arrival - 1, 60)).toBeCloseTo(1, 6);
  });
  it('plays the same in small steps as in large ones', () => {
    let small = c.departure;
    for (let i = 0; i < 480; i++) small += voyageStep(c, small, 1 / 60);
    const large = c.departure + voyageStep(c, c.departure, 8);
    expect(Math.abs(small - large) / (c.arrival - c.departure)).toBeLessThan(1e-6);
  });
  it('changes pace without a jolt', () => {
    const track = voyageTrack(c);
    for (let i = 2; i < track.length - 1; i++) {
      const change = (track[i] - track[i - 1]) / (track[i - 1] - track[i - 2]);
      expect(Math.abs(Math.log(change))).toBeLessThan(0.45);
    }
  });
});

it('spends less of the Moon run on the coast than on what happens at its ends', () => {
  const c = flights['the Moon'];
  const coast = voyageAt(c, c.flip) - voyageAt(c, c.cutoff);
  expect(coast).toBeLessThan(voyageLength(c) * 0.4);
});
