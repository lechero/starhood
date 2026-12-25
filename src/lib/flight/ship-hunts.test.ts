import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { raidReport } from '../vessel/raid-report';
import { FACTIONS } from '../world/factions';
import { emptyFleet } from './ship-dispatch';
import { account } from './ship-economy';
import {
  QUIET_SECONDS,
  SHARED_SWEEP_SECONDS,
  SWEEP_SECONDS,
  atLarge,
  beginSweep,
  dropHunt,
  huntAt,
  huntStage,
  huntsSchema,
  leaveHunts,
  loseFix,
  lyingLow,
  maxHunts,
  quietUntil,
  signHunt,
  signIssue,
  subdue,
  sweepFix,
  sweepIssue,
  sweepSeconds,
} from './ship-hunts';

const report = (world = 'jupiter', names = ['Black Kestrel', 'Cinder Jack'], cutters = ['Outrider']) =>
  raidReport({
    world,
    name: world[0].toUpperCase() + world.slice(1),
    haven: 'Carme Roost',
    raiders: names.map((name) => ({
      id: 'raider/' + name.toLowerCase().replace(' ', '-'),
      name,
      hulls: 1,
      doing: 'Prowling',
    })),
    cutters,
    shipping: [],
    holdings: {},
  });
const signed = (now = 1000) => signHunt(emptyFleet(), report(), now);
const fixed = () => beginSweep(signed(), 'jupiter', 'jupiter', 2000, 1);

describe('signing a bounty', () => {
  it('takes the terms as the report gives them', () => {
    const fleet = signed();
    const hunt = huntAt(fleet.hunts, 'jupiter')!;
    expect(hunt.place).toBe('Jupiter');
    expect(hunt.haven).toBe('Carme Roost');
    expect(hunt.reporter).toBe('Outrider');
    expect(hunt.issuer).toBe('earth-accord');
    expect(hunt.bounty).toBe(report().bounty);
    expect(hunt.signed).toBe(1000);
    expect(hunt.quarry.map((ship) => ship.name)).toEqual(['Black Kestrel', 'Cinder Jack']);
    expect(atLarge(hunt)).toHaveLength(2);
    // Nothing is paid for a signature.
    expect(fleet.exchange).toEqual(emptyFleet().exchange);
    expect(v.is(huntsSchema, fleet.hunts)).toBe(true);
  });

  it('is signed once for a world, and only while a raider is at large', () => {
    const fleet = signed();
    expect(signIssue(fleet.hunts, report())).toBe('This contract is in hand');
    expect(signHunt(fleet, report(), 2000)).toBe(fleet);
    expect(signIssue(emptyFleet().hunts, report('jupiter', []))).toBe('No raider is at large there');
    expect(signHunt(emptyFleet(), report(), -1).hunts.open).toHaveLength(0);
    expect(signHunt(emptyFleet(), report(), Number.NaN).hunts.open).toHaveLength(0);
  });

  it('holds no more contracts than the ship can work', () => {
    let fleet = emptyFleet();
    const worlds = ['jupiter', 'saturn', 'uranus', 'neptune', 'mars'];
    for (const world of worlds) fleet = signHunt(fleet, report(world), 0);
    expect(fleet.hunts.open).toHaveLength(maxHunts);
    expect(signIssue(fleet.hunts, report('mars'))).toBe('Finish a contract in hand first');
  });

  it('can be given up, at no cost', () => {
    const fleet = dropHunt(signed(), 'jupiter');
    expect(fleet.hunts.open).toHaveLength(0);
    expect(fleet.hunts.done).toBe(0);
    expect(dropHunt(fleet, 'jupiter')).toBe(fleet);
  });
});

describe('finding the crews', () => {
  it('needs the flagship at the world', () => {
    const fleet = signed();
    const hunt = huntAt(fleet.hunts, 'jupiter')!;
    expect(huntStage(hunt, 'earth', 1500)).toBe('away');
    expect(huntStage(hunt, undefined, 1500)).toBe('away');
    expect(sweepIssue(hunt, 'earth', 1500)).toBe('Aurora has to lie at Jupiter');
    expect(beginSweep(fleet, 'jupiter', 'earth', 1500)).toBe(fleet);
    expect(huntStage(hunt, 'jupiter', 1500)).toBe('arrived');
    expect(sweepIssue(hunt, 'jupiter', 1500)).toBeUndefined();
    expect(sweepIssue(undefined, 'jupiter', 1500)).toBe('No contract is in hand there');
    expect(beginSweep(fleet, 'saturn', 'saturn', 1500)).toBe(fleet);
  });

  it('takes six hours alone, and four from a cutter’s plot', () => {
    expect(sweepSeconds(0)).toBe(SWEEP_SECONDS);
    expect(sweepSeconds(1)).toBe(SHARED_SWEEP_SECONDS);
    expect(SHARED_SWEEP_SECONDS).toBeLessThan(SWEEP_SECONDS);
    const alone = huntAt(beginSweep(signed(), 'jupiter', 'jupiter', 2000).hunts, 'jupiter')!;
    expect(alone.sweep).toEqual({ from: 2000, until: 2000 + SWEEP_SECONDS });
    const shared = huntAt(fixed().hunts, 'jupiter')!;
    expect(shared.sweep).toEqual({ from: 2000, until: 2000 + SHARED_SWEEP_SECONDS });
  });

  it('runs on the voyage clock until the crews are fixed', () => {
    const fleet = fixed();
    const hunt = huntAt(fleet.hunts, 'jupiter')!;
    expect(huntStage(hunt, 'jupiter', 2000)).toBe('sweeping');
    expect(sweepFix(hunt, 2000 + SHARED_SWEEP_SECONDS / 2)).toEqual({ progress: 0.5, left: SHARED_SWEEP_SECONDS / 2 });
    expect(sweepIssue(hunt, 'jupiter', 3000)).toBe('A sweep is running');
    expect(beginSweep(fleet, 'jupiter', 'jupiter', 3000)).toBe(fleet);
    const done = 2000 + SHARED_SWEEP_SECONDS;
    expect(huntStage(hunt, 'jupiter', done)).toBe('fixed');
    expect(sweepFix(hunt, done + 500)).toEqual({ progress: 1, left: 0 });
    expect(sweepIssue(hunt, 'jupiter', done)).toBe('The crews are fixed');
    expect(sweepFix(huntAt(signed().hunts, 'jupiter')!, 5000)).toEqual({ progress: 0, left: 0 });
    expect(v.is(huntsSchema, fleet.hunts)).toBe(true);
  });

  it('is given up when she leaves the world, or when the crews break off', () => {
    const fleet = fixed();
    expect(leaveHunts(fleet, 'jupiter')).toBe(fleet);
    const left = leaveHunts(fleet, undefined);
    expect(huntAt(left.hunts, 'jupiter')!.sweep).toBeUndefined();
    expect(huntAt(leaveHunts(fleet, 'saturn').hunts, 'jupiter')!.sweep).toBeUndefined();
    // The contract stands. Only the fix is gone.
    expect(left.hunts.open).toHaveLength(1);
    expect(leaveHunts(left, undefined)).toBe(left);
    const lost = loseFix(fleet, 'jupiter');
    expect(huntAt(lost.hunts, 'jupiter')!.sweep).toBeUndefined();
    expect(loseFix(lost, 'jupiter')).toBe(lost);
  });
});

describe('subduing them', () => {
  const now = 50_000;

  it('pays the bounty once the last crew is brought in', () => {
    const before = fixed();
    const bounty = huntAt(before.hunts, 'jupiter')!.bounty;
    const fleet = subdue(before, 'jupiter', 'all', now, 'Aurora');
    expect(fleet.hunts.open).toHaveLength(0);
    expect(fleet.hunts.done).toBe(1);
    expect(fleet.hunts.earned).toBe(bounty);
    expect(account(fleet, {}).balance - account(before, {}).balance).toBe(bounty);
    const [entry] = fleet.exchange.history;
    expect(entry.kind).toBe('Bounty');
    expect(entry.change).toBe(bounty);
    expect(entry.text).toBe('Raiders subdued · Jupiter · 2 hulls · ' + FACTIONS['earth-accord'].name);
    for (const id of ['raider/black-kestrel', 'raider/cinder-jack']) {
      expect(lyingLow(fleet.hunts, id, now)).toBe(true);
      expect(lyingLow(fleet.hunts, id, now + QUIET_SECONDS)).toBe(false);
    }
    expect(v.is(huntsSchema, fleet.hunts)).toBe(true);
  });

  it('keeps the contract open while one of them is still at large', () => {
    const part = subdue(signed(), 'jupiter', ['raider/cinder-jack'], now, 'Defender');
    const hunt = huntAt(part.hunts, 'jupiter')!;
    expect(atLarge(hunt).map((ship) => ship.name)).toEqual(['Black Kestrel']);
    expect(hunt.quarry.find((ship) => ship.id === 'raider/cinder-jack')!.by).toBe('Defender');
    expect(part.hunts.done).toBe(0);
    expect(part.exchange.history).toHaveLength(0);
    expect(lyingLow(part.hunts, 'raider/cinder-jack', now)).toBe(true);
    expect(lyingLow(part.hunts, 'raider/black-kestrel', now)).toBe(false);
    // The flagship brings in the other, and the whole bounty is paid.
    const whole = subdue(part, 'jupiter', 'all', now + 100, 'Aurora');
    expect(whole.hunts.done).toBe(1);
    expect(whole.hunts.earned).toBe(hunt.bounty);
    expect(whole.exchange.history[0].text).toContain('2 hulls');
  });

  it('strikes a raider with no contract in hand, and pays nothing for her', () => {
    const fleet = subdue(emptyFleet(), 'jupiter', ['raider/cinder-jack'], now, 'Defender');
    expect(lyingLow(fleet.hunts, 'raider/cinder-jack', now)).toBe(true);
    expect(fleet.hunts.done).toBe(0);
    expect(fleet.exchange).toEqual(emptyFleet().exchange);
    // With no contract there is nobody to bring in by "all".
    expect(subdue(emptyFleet(), 'jupiter', 'all', now, 'Aurora')).toEqual(emptyFleet());
    expect(subdue(signed(), 'jupiter', [], now, 'Aurora').hunts.quiet).toEqual({});
  });

  it('lets a haven be worked again, and forgets the crews that are back', () => {
    const first = subdue(emptyFleet(), 'jupiter', ['raider/cinder-jack'], now, 'Defender');
    expect(quietUntil(first.hunts, ['raider/cinder-jack', 'raider/black-kestrel'], now)).toBe(now + QUIET_SECONDS);
    expect(quietUntil(first.hunts, ['raider/cinder-jack'], now + QUIET_SECONDS)).toBeUndefined();
    expect(quietUntil(first.hunts, ['raider/black-kestrel'], now)).toBeUndefined();
    const later = subdue(first, 'saturn', ['raider/long-knife'], now + QUIET_SECONDS + 1, 'Aurora');
    expect(Object.keys(later.hunts.quiet)).toEqual(['raider/long-knife']);
  });
});

describe('the save', () => {
  it('refuses two contracts for one world, and a sweep that ends before it starts', () => {
    const hunt = huntAt(fixed().hunts, 'jupiter')!;
    const book = { open: [hunt], quiet: {}, done: 0, earned: 0 };
    expect(v.is(huntsSchema, book)).toBe(true);
    expect(v.is(huntsSchema, { ...book, open: [hunt, hunt] })).toBe(false);
    expect(v.is(huntsSchema, { ...book, open: [{ ...hunt, sweep: { from: 10, until: 10 } }] })).toBe(false);
    expect(v.is(huntsSchema, { ...book, open: [{ ...hunt, quarry: [] }] })).toBe(false);
    expect(v.is(huntsSchema, { ...book, open: [{ ...hunt, issuer: 'nobody' }] })).toBe(false);
  });
});
