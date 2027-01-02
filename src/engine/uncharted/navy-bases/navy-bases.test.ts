import { Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { lagrangePoint } from '../../../lib/flight/lagrange';
import { designFor, orbitalPort, type Port } from '../../../lib/flight/ship-stations';
import { navyBaseIds, navyBases } from '../../../lib/world/navy-bases';
import { stationGeometry } from '../../orbital-station';
import { OrbitalPorts } from '../../ship-ports';
import { collarsOf } from '../../space-navy/hulls';
import { StationKit } from '../../station-kit';
import { follow, route, type Route, type Sight } from '../navy-routes';
import { pointRounds } from '../point-rounds';
import { baseModels, baseShapes, navyBase } from './index';
import { aboard, berthed, type Squad } from './kit';

const CELL = 40;
const key = (x: number, y: number, z: number) =>
  Math.floor(x / CELL) + ',' + Math.floor(y / CELL) + ',' + Math.floor(z / CELL);
type Grid = Map<string, number[]>;
/** Points all over the faces of a shape, no farther apart than this, in cells. */
function grid(shape: BufferGeometry, gap = 12, into: Grid = new Map()): Grid {
  const p = shape.attributes.position,
    index = shape.index!,
    [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(p, index.getX(i));
    b.fromBufferAttribute(p, index.getX(i + 1));
    c.fromBufferAttribute(p, index.getX(i + 2));
    const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / gap));
    for (let u = 0; u <= n; u++)
      for (let v = 0; u + v <= n; v++) {
        const [s, t] = [u / n, v / n],
          r = 1 - s - t,
          [x, y, z] = [a.x * r + b.x * s + c.x * t, a.y * r + b.y * s + c.y * t, a.z * r + b.z * s + c.z * t],
          name = key(x, y, z),
          here = into.get(name);
        if (here) here.push(x, y, z);
        else into.set(name, [x, y, z]);
      }
  }
  return into;
}
/** How far it is to the nearest point, if that is less than `most`. What is flat counts heights for more. */
function near(points: Grid, at: Vector3, most: number, flat = 1) {
  let best = most;
  const n = Math.ceil(most / CELL);
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++)
      for (let k = -n; k <= n; k++) {
        const here = points.get(key(at.x + i * CELL, at.y + j * CELL, at.z + k * CELL));
        if (here)
          for (let q = 0; q < here.length; q += 3)
            best = Math.min(best, Math.hypot(here[q] - at.x, here[q + 1] - at.y, (here[q + 2] - at.z) * flat));
      }
  return best;
}
const sight = (): Sight => ({ at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 });
/** Half of what she measures across, and how much flatter than that she is. */
const sizes = { fighter: [9, 2.6], lander: [19, 1.8], boat: [7, 1.4] };
const size = (shape: Squad['shape']) => sizes[shape as 'fighter'] ?? [0, 1];
/** Where each craft of a squad is, all the way round, but not while she lands or takes off. */
function* places({ plan, flyers, shape }: Squad, way: Route = route(plan)) {
  const seen = sight(),
    stands = plan.stops
      .filter(({ wait, speed, size: s }) => wait !== undefined || s === 0 || (speed ?? 99) < 11)
      .map(({ at }) => new Vector3(...at)),
    [r, flat] = size(shape),
    step = Math.max(0.3, way.seconds / 1600);
  for (const [, port, up] of new Map(flyers.map((f) => [f[1] + '/' + f[2], f])).values())
    for (let t = 0; t < way.seconds; t += step) {
      follow(way, t, seen);
      if (seen.size < 0.9) continue;
      const at = new Vector3(0, port, up).applyQuaternion(seen.turn).add(seen.at);
      // Right over or in front of a place where she stands she may come as near as she likes.
      if (stands.some((s) => Math.hypot(s.x - at.x, s.y - at.y) < 60 && at.z > s.z - 12 && at.z < s.z + 140)) continue;
      yield { at, r, flat, t };
    }
}
const inStation = (id: (typeof navyBaseIds)[number], lean = 0) => {
  const { at, turn, level = 0 } = baseModels[id];
  return new Matrix4().makeRotationY(level * lean).multiply(new Matrix4().makeRotationZ(turn).setPosition(...at));
};
/** How far the stations of a world lean at the most, in radians: the plane that they go round in. */
function leanOf(world: string) {
  const { slots } = new OrbitalPorts(2461408).ringAt(world, 0, [0, 0, 0]),
    pole = new Vector3(...slots[0]).cross(new Vector3(...slots[2])).normalize();
  return Math.acos(Math.min(1, Math.abs(pole.z)));
}

describe.each(navyBaseIds)('%s', (id) => {
  const base = baseModels[id],
    { world, ships } = navyBases[id];
  const k = new StationKit(1);
  base.build(k);
  const structure = k.geometry(),
    whole = navyBase(id),
    faces = grid(structure);

  it('is whole, light enough to draw, and has the ships that it says', () => {
    const shape = whole,
      { position, normal, color, glow, cell } = shape.attributes;
    for (const { array } of [position, normal, color, glow, cell]) expect(array.every(Number.isFinite)).toBe(true);
    expect(shape.index!.count / 3).toBeGreaterThan(15_000);
    expect(shape.index!.count / 3).toBeLessThan(62_000);
    const here = base.ships.map(({ ship, number }) => ship + ' ' + number);
    // One that moves about, or is not finished, is not at a berth.
    const away = ships
      .filter(({ note }) => /comes and goes|being built/i.test(note ?? ''))
      .map(({ ship, number }) => ship + ' ' + number);
    expect([...here, ...away].sort()).toEqual(ships.map(({ ship, number }) => ship + ' ' + number).sort());
  });

  it('touches its ships only at their collars', () => {
    const touched: string[] = [];
    const hulls = base.ships.map((ship) => {
      const shape = berthed(ship);
      shape.computeBoundingBox();
      // Only what is this close can touch her.
      return { ship, points: grid(shape, 10), box: shape.boundingBox!.expandByScalar(15) };
    });
    const at = new Vector3();
    for (const { ship, points: hull, box } of hulls) {
      const ports = collarsOf(ship.ship).map((collar) => new Vector3(...aboard(ship, collar.at)));
      const struck = new Set<string>();
      for (const points of faces.values())
        for (let i = 0; i < points.length; i += 3) {
          if (!box.containsPoint(at.fromArray(points, i)) || ports.some((p) => p.distanceTo(at) < 34)) continue;
          if (near(hull, at, 7) < 7)
            struck.add(
              at
                .toArray()
                .map((v) => Math.round(v / 20) * 20)
                .join(),
            );
        }
      // The crosses of the Mercy are painted on her.
      if (struck.size && ship.number !== '19') touched.push(`${ship.number} at ${[...struck].slice(0, 5).join(' ')}`);
      for (const other of hulls) {
        if (other.ship === ship || !other.box.intersectsBox(box)) continue;
        let gap = 14;
        for (const points of other.points.values())
          for (let i = 0; i < points.length; i += 3)
            if (box.containsPoint(at.fromArray(points, i))) gap = near(hull, at, gap);
        if (gap < 14) touched.push(`${ship.number} and ${other.ship.number} are ${gap.toFixed(1)} m apart`);
      }
    }
    expect(touched).toEqual([]);
  });

  it('lets its small craft fly without hitting anything', () => {
    const all = grid(whole),
      hits: string[] = [];
    for (const squad of base.squads) {
      if (!size(squad.shape)[0]) continue;
      const seen = new Set<string>();
      for (const { at, r, flat, t } of places(squad))
        if (near(all, at, r, flat) < r)
          seen.add(`${Math.round(t)}s ${at.toArray().map((v) => Math.round(v / 30) * 30)}`);
      if (seen.size) hits.push(`${squad.name}: ${seen.size}, ${[...seen].slice(0, 4).join(' | ')}`);
    }
    expect(hits).toEqual([]);
  });

  const lean = leanOf(world);
  it('levels itself out where the stations lean', () => {
    expect(!!base.level).toBe(lean > 0.1);
  });
  it.each(base.level ? [-lean, 0, lean] : [0])(
    'stands clear of the stations at all of its berths, and so does whoever flies there, leaning by %f',
    (leans) => {
      const stand = inStation(id, leans),
        shape = whole.clone().applyMatrix4(stand);
      shape.computeBoundingBox();
      const box = shape.boundingBox!.expandByScalar(60);
      // The ships of a company have their lanes ahead of the berths, no lower than this.
      expect(box.max.z).toBeLessThan(-1250);
      const kinds = new Map<string, Port>();
      for (let slot = 0; slot < 8; slot++) kinds.set(designFor(orbitalPort(world, slot)), orbitalPort(world, slot));
      const hits: string[] = [];
      for (const [kind, port] of kinds) {
        if (kind === 'buoy') continue;
        const spots = stationGeometry(port, false, true, 0.5, 204),
          p = spots.attributes.position,
          at = new Vector3();
        for (let i = 0; i < p.count; i++)
          if (box.containsPoint(at.fromBufferAttribute(p, i))) hits.push(kind + ' reaches in');
        spots.computeBoundingBox();
        const reach = spots.boundingBox!.expandByScalar(40);
        let points: Grid | undefined;
        for (const squad of base.squads)
          for (const { at: spot, r } of places(squad))
            if (
              reach.containsPoint(spot.applyMatrix4(stand)) &&
              near((points ??= grid(spots, 20)), spot, r + 15) < r + 15
            ) {
              hits.push(`${squad.name} hits the ${kind} at ${spot.toArray().map(Math.round)}`);
              break;
            }
        // Whoever goes round a balance point keeps away from the base.
        if (lagrangePoint(world)) {
          const seen = sight();
          let own: Grid | undefined;
          for (const { way, name, flyers } of pointRounds(port))
            round: for (const { port: abeam, up } of flyers)
              for (let t = 0; t < way.seconds; t += Math.max(0.4, way.seconds / 1500)) {
                follow(way, t, seen);
                seen.at.add(new Vector3(0, abeam, up).applyQuaternion(seen.turn));
                if (box.containsPoint(seen.at) && near((own ??= grid(shape, 20)), seen.at, 45) < 45) {
                  hits.push(`${name} hits the base at ${seen.at.toArray().map(Math.round)} (${kind})`);
                  break round;
                }
              }
        }
      }
      expect([...new Set(hits)]).toEqual([]);
    },
  );
});

describe('the shapes of a base', () => {
  it('can be made one at a time ahead of the view', () => {
    const { still, squads } = baseShapes('mars');
    expect(still).toHaveLength(2 + navyBases.rota.ships.length);
    expect(squads).toHaveLength(baseModels.rota.squads.length);
    expect(new Set([...still, ...squads].map(([name]) => name)).size).toBe(still.length + squads.length);
    expect(baseShapes('venus')).toEqual({ still: [], squads: [] });
  });
});
