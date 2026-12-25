import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { BattleField } from './battle-field';
import { orbitTrack } from './orbit-track';
import type { Vec3 } from '../lib/astro/kepler';
import { arena, stationSpace } from './battle-trials';

const mu = 3.986e14;
const r = 7e6;
const speed = Math.sqrt(mu / r);
const earth = (factor = 1) =>
  new BattleField({
    id: 'earth',
    name: 'Earth',
    radius: 6371000,
    mu,
    position: [r, 0, 0],
    velocity: [0, factor * speed, 0],
    pose: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2),
  });

describe('coasting orbit', () => {
  it('draws a closed, inclined orbit in chart kilometres and the tangent at metre scale', () => {
    const track = orbitTrack(earth())!;
    expect(track.points[0][0]).toBeCloseTo(7000);
    expect(track.points[32][2]).toBeCloseTo(7000);
    expect(track.points[32][1]).toBeCloseTo(0);
    expect(track.points.at(-1)![0]).toBeCloseTo(7000);
    expect(track.local(100, new Vector3()).z).toBeCloseTo(100, 5);
    expect(track.local(100, new Vector3()).x).toBeCloseTo(-(100 ** 2) / (2 * r), 6);
    expect(track.peri).toBeCloseTo(629);
    expect(track.apo).toBeCloseTo(629);
    expect(track.period).toBeCloseTo((2 * Math.PI * r) / speed);
  });
  it('uses the moving contact in the encounter frame and updates with its burn', () => {
    const game = arena('eagle', stationSpace());
    const { flag: unit, space, origin } = game;
    unit.velocity = [0, 0, 0];
    const track = () => orbitTrack(space, unit, origin)!;
    const initial = track();
    const radius = Math.hypot(...space.about(unit.position, origin).at);
    const ground = radius - initial.altitude;
    expect(ground).toBeCloseTo(6371, 0);
    expect(initial.peri).toBeCloseTo(initial.apo, -1);
    // A fifth more energy along the way she is going.
    const world = space.world('earth', space.elapsed).velocity;
    const along = space.state(unit, origin).velocity.map((x, i) => (x - world[i]) * (Math.sqrt(1.2) - 1)) as Vec3;
    unit.velocity = space.thrustIn(along);
    expect(track().peri).toBeCloseTo(radius - ground, -1);
    expect(track().apo).toBeCloseTo(1.5 * radius - ground, -2);
    expect(track().period).toBeGreaterThan(initial.period);
  });
  it('omits open space, escapes, radial falls and orbits intersecting terrain', () => {
    for (const field of [new BattleField(), earth(1.5), earth(0), earth(0.9)])
      expect(orbitTrack(field)).toBeUndefined();
  });
});
