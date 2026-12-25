import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { formations } from '../lib/story/formations';
import type { StoryShip } from '../lib/story/state';
import { squadrons } from './capital-table';
import { forceAt, forceFix, formationInSight, sailsWith, taskForce, worldFor } from './task-force';

// A ring in the plane of the charts, so a place on it can be read off.
const R = 5000;
const ringAt = (id: string) => ({
  host: { id },
  position: [1e6, 2e6, 0] as Vec3,
  velocity: [0, 0, 0] as Vec3,
  period: 7200,
  slots: [
    [R, 0, 0],
    [0, 0, 0],
    [0, R, 0],
  ] as Vec3[],
});
// Aurora on that ring, going round it the way it turns.
const flag = { position: [1e6 + R, 2e6, 0] as Vec3, velocity: [0, 4, 0] as Vec3 };
const own: Vec3 = [R, 0, 0];
const ship = (over: Partial<StoryShip> = {}): StoryShip => ({
  id: 'shackleton',
  hull: 100,
  mended: 0,
  station: 'van',
  duty: { kind: 'form' },
  ...over,
});
const force = (world: string, ...ships: StoryShip[]) => taskForce({ formation: 'screen', ships }, world, flag)!;
const hull = squadrons.find((item) => item.unit === 'shackleton')!;

describe('the task force on the charts', () => {
  it('leaves the lunar squadron alone until a ship is signalled', () => {
    expect(taskForce(null, 'moon', flag)).toBeUndefined();
    expect(taskForce({ formation: 'screen', ships: [] }, 'moon', flag)).toBeUndefined();
    expect(worldFor(undefined, hull)).toBe('moon');
  });

  it('takes a ship in formation wherever Aurora goes, and one out on an operation off the charts', () => {
    const away = ship({ id: 'clavius', duty: { kind: 'away', op: 1 } });
    const sent = force('ceres', ship(), away);
    expect(worldFor(sent, hull)).toBe('ceres');
    expect(forceAt(sent, 'ceres').map((item) => item.unit)).toEqual(['shackleton']);
    expect(forceAt(sent, 'moon')).toEqual([]);
    expect(sailsWith(sent, hull)).toBe(true);
    expect(sailsWith(sent, { unit: 'clavius' })).toBe(false);
  });

  it('keeps her at her station from Aurora, the van ahead of the bow', () => {
    const fix = forceFix(force('ceres', ship()), hull, ringAt('ceres'), 0)!;
    const off = subtract(fix.offset, own);
    const post = formations.screen.posts.van;
    expect(norm(off) * 1000).toBeCloseTo(norm(post), 3);
    // Aurora flies toward +y, so ahead of her is +y.
    expect(off[1] * 1000).toBeCloseTo(post[0], 3);
  });

  it('runs a ship from her lunar orbit to her station round the Moon, not through it', () => {
    const leg = { from: { kind: 'moon' as const }, at: 1000, due: 8000 };
    const coming = force('moon', ship({ leg }));
    const at = (elapsed: number) => forceFix(coming, hull, ringAt('moon'), elapsed)!.offset;
    expect(norm(at(leg.at))).toBeCloseTo(hull.orbit * R, 0);
    expect(norm(subtract(at(leg.due), own)) * 1000).toBeCloseTo(norm(formations.screen.posts.van), 3);
    const least = Math.min(hull.orbit * R, R) - 50;
    for (let t = leg.at; t <= leg.due; t += 250) expect(norm(at(t))).toBeGreaterThan(least);
  });

  it('shows a ship beside Aurora only once she is close, and never one on guard', () => {
    const leg = { from: { kind: 'moon' as const }, at: 0, due: 7000 };
    const guard = ship({ id: 'tranquility', duty: { kind: 'guard', claim: 'ahuna' } });
    const coming = force('ceres', ship({ leg }), guard);
    expect(formationInSight(coming, 100)).toEqual([]);
    const near = formationInSight(coming, 6700);
    expect(near.map((item) => item.ship.unit)).toEqual(['shackleton']);
    expect(near[0].post[0]).toBeLessThan(formations.screen.posts.van[0]);
    expect(formationInSight(coming, 7000)[0].post).toEqual(formations.screen.posts.van);
    expect(formationInSight(undefined, 0)).toEqual([]);
  });
});
