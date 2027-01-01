import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { lagrangePoints } from '../../lib/flight/lagrange';
import { designFor, orbitalPort, type Design, type Port } from '../../lib/flight/ship-stations';
import { hullClasses } from '../../lib/uncharted/old-hulls';
import { pointShips } from '../../lib/world/point-ships';
import { stationGeometry } from '../orbital-station';
import { follow, type Sight } from './navy-routes';
import { pointRounds, extent, type Flyer } from './point-rounds';

/** One station of every kind, and the kinds that the Watch flies heavier at. */
const stations = new Map<string, Port>();
for (const { id } of lagrangePoints)
  for (let slot = 0; slot < 8; slot++) {
    const port = orbitalPort(id, slot);
    const kind = designFor(port) + (id.startsWith('sun-jupiter') ? '/wild' : '') + (slot ? '' : '/first');
    if (!stations.has(kind)) stations.set(kind, port);
  }
const metres = (ship: Flyer['ship']) => (ship === 'tow' ? hullClasses.mule : pointShips[ship]).metres;
/** Half of what she measures across, which is never more than this. */
const half = (ship: Flyer['ship']) => metres(ship) * 0.27;
const sight = (): Sight => ({ at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 });

/** Balls along each ship of a station, all the way round, out to where nothing is left to hit. */
function balls(port: Port) {
  const seen = sight(),
    out: { at: Vector3; r: number; round: string }[] = [];
  for (const { way, flyers, name } of pointRounds(port))
    for (const { ship, behind, port: abeam, up } of flyers) {
      const long = metres(ship),
        r = half(ship),
        step = Math.max(0.5, way.seconds / 420);
      for (let t = 0; t < way.seconds; t += step) {
        follow(way, t - behind, seen);
        if (seen.at.length() > 6500) continue;
        for (const d of long > 60 ? [-0.3, 0, 0.3] : [0])
          out.push({ at: new Vector3(d * long, abeam, up).applyQuaternion(seen.turn).add(seen.at), r, round: name });
      }
    }
  return out;
}

describe('who flies round a way station', () => {
  it('knows how far every kind of station reaches', () => {
    for (const port of stations.values()) expect(extent[designFor(port) as Design]).toBeDefined();
  });
  it('keeps the peace at all of them, and brings the mail', () => {
    for (const port of stations.values()) {
      const ships = pointRounds(port).flatMap(({ flyers }) => flyers.map(({ ship }) => ship));
      for (const ship of ['whistle', 'constable', 'errand'] as const) expect(ships).toContain(ship);
      expect(ships.length).toBeGreaterThan(5);
      expect(ships.length).toBeLessThan(22);
    }
    expect(pointRounds(orbitalPort('earth', 2))).toEqual([]);
  });
  it.each([...stations])('hits nothing at %s', (_kind, port) => {
    const all = balls(port);
    // The station itself, in cells of a hundred meters.
    const cell = 100,
      grid = new Map<string, Vector3[]>();
    const at = (v: number) => Math.floor(v / cell);
    const spots = stationGeometry(port, false, true, 0.5, 204).getAttribute('position');
    for (let i = 0; i < spots.count; i++) {
      const p = new Vector3().fromBufferAttribute(spots, i),
        key = [at(p.x), at(p.y), at(p.z)].join();
      const here = grid.get(key);
      if (here) here.push(p);
      else grid.set(key, [p]);
    }
    const hits = new Set<string>();
    for (const { at: p, r, round } of all) {
      const n = Math.ceil(r / cell);
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++)
          for (let k = -n; k <= n; k++)
            for (const q of grid.get([at(p.x) + i, at(p.y) + j, at(p.z) + k].join()) ?? [])
              if (q.distanceTo(p) < r) hits.add(round + ' hits the station at ' + q.toArray().map(Math.round));
      // The two pairs of arms with their galleries, and whoever lies at them.
      for (const level of [0, -440])
        for (const [x0, x1, y0, y1, z0, z1] of [
          [-245, 245, 60, 330, -25, 100],
          [-60, 60, -45, 60, -40, 45],
          [165, 285, -5, 60, 40, 115],
        ]) {
          const off = new Vector3(
            Math.max(x0 - p.x, 0, p.x - x1),
            Math.max(y0 - p.y, 0, p.y - y1),
            Math.max(z0 + level - p.z, 0, p.z - z1 - level),
          );
          if (off.length() < r) hits.add(round + ' hits the pier at ' + p.toArray().map(Math.round));
        }
    }
    expect([...hits].slice(0, 6)).toEqual([]);
  });
  it.each([...stations])('has a lane for everyone at %s', (_kind, port) => {
    const all = balls(port).filter(({ at }) => at.length() < 5000),
      names = [...new Set(all.map(({ round }) => round))];
    const crossed: string[] = [];
    for (const [i, a] of names.entries())
      for (const b of names.slice(i + 1)) {
        let near = Infinity;
        const [as, bs] = [a, b].map((name) => all.filter(({ round }) => round === name));
        for (const p of as) for (const q of bs) near = Math.min(near, p.at.distanceTo(q.at) - p.r - q.r);
        if (near < 0) crossed.push(a + ' and ' + b + ' by ' + Math.round(-near));
      }
    expect(crossed).toEqual([]);
  });
});
