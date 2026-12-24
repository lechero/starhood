import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { fleetFor, fleetKey, fleetPositions, fleetRuns } from './capitals';
import { fleetObserver } from './fleet-observer';
import { harbour } from './harbour';
import { ShipSession } from './ship-session';

const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function deck() {
  const session = new ShipSession(() => {}, J2000);
  // Parked at the yard with the clock held. Let it run.
  session.toggleOrbit();
  return session;
}

it('follows a hull of the ring from the fix the chart draws, a sister of her class as her leader', () => {
  const session = deck();
  session.advance(4_000);
  const s = session.snapshot();
  for (const host of ['earth', 'moon']) {
    const ring = s.orbitFor(host);
    const drawn = fleetPositions(s, ring);
    for (const ship of fleetFor(host).filter((c) => c.hull !== 'vigil')) {
      const seen = fleetObserver(s, ship)!;
      const { offset, period } = drawn.find((p) => p.ship === ship)!;
      expect(seen.ship).toBe(ship);
      expect(seen.doing).toBeUndefined();
      expect(seen.status.reference).toBe(host);
      expect(gap(seen.status.state.position, ring.position.map((x, i) => x + offset[i]) as Vec3)).toBeLessThan(1e-6);
      expect(seen.altitude).toBeCloseTo(Math.hypot(...offset) - ring.host.radiusKm, 6);
      expect(seen.speed).toBeCloseTo((2 * Math.PI * Math.hypot(...offset)) / period, 6);
    }
  }
});

it("follows a ship on a run by the traffic's timetable: at the world she lies at, and across to the other without a jump", () => {
  const session = deck();
  const step = 600;
  const last = new Map<string, Vec3>();
  const met = new Map(fleetRuns.map((ship) => [fleetKey(ship), new Set<string>()]));
  for (let n = 0; n < 500; n++) {
    session.advance(step);
    const s = session.snapshot();
    const earth = s.orbitFor('earth').position;
    for (const ship of fleetRuns) {
      const key = fleetKey(ship);
      const seen = harbour(s).sightings.find((sighting) => sighting.id === key)!;
      const followed = fleetObserver(s, ship)!;
      // She is the same ship wherever she lies, and her deck is at the world the timetable gives.
      expect(followed.ship).toMatchObject({ name: ship.name, hull: ship.hull, unit: ship.unit, id: seen.host });
      expect(followed.doing).toBe(seen.label);
      expect(followed.underWay).toBe(seen.moving);
      const ring = s.orbitFor(seen.host);
      expect(followed.status).toMatchObject({ reference: seen.host, course: null, local: null });
      expect(followed.status.orbit?.host.id).toBe(seen.host);
      const offset = followed.status.state.position.map((x, i) => x - ring.position[i]) as Vec3;
      expect(gap(offset, seen.offset)).toBeLessThan(1e-3);
      expect(followed.altitude).toBeCloseTo(Math.hypot(...seen.offset) - ring.host.radiusKm, 3);
      met.get(key)!.add(seen.between ? 'run' : 'station/' + seen.host);
      if (seen.stage === 'berthed') {
        // On station she goes round at the speed of her orbit.
        const orbit = seen.host === ship.id ? ship.orbit : ship.run.orbit;
        expect(followed.speed / ((2 * Math.PI * ring.radius) / ring.period / Math.sqrt(orbit)), ship.name).toBeCloseTo(
          1,
          1,
        );
      } else if (seen.between) expect(followed.speed).toBeGreaterThan(0);
      // From Earth her place moves no faster than a ship can, also where her deck changes worlds.
      const fromEarth = followed.status.state.position.map((x, i) => x - earth[i]) as Vec3;
      const before = last.get(key);
      if (before) expect(gap(fromEarth, before) / step, ship.name).toBeLessThan(150);
      last.set(key, fromEarth);
    }
  }
  for (const [key, saw] of met) expect([...saw].sort(), key).toEqual(['run', 'station/earth', 'station/moon']);
});
