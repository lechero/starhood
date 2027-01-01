import { Box3, Quaternion, Vector3, type BufferAttribute, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { navy, navyIds } from '../../lib/world/navy';
import { BRIDGE } from './earth-ring';
import { HARBOR, lap, patrols, roundOf, type Patrol } from './navy-patrol';
import { navyGeometry, navyWing } from './navy-ships';
import { moorings, navyShapes, navyYard, YARD } from './navy-yard';
import { RING_ASIDE, RING_DEEP, RING_TALL } from './ring-place';

const triangles = (shape: BufferGeometry) => (shape.index?.count ?? shape.attributes.position.count) / 3;
const boxOf = (shape: BufferGeometry) => {
  shape.computeBoundingBox();
  return shape.boundingBox!.clone();
};
/** Nothing in it that a graphics card cannot draw. */
function sound(shape: BufferGeometry) {
  let sum = 0;
  for (const { array } of Object.values(shape.attributes) as BufferAttribute[])
    for (let i = 0; i < array.length; i++) sum += Math.abs(array[i]);
  return Number.isFinite(sum);
}

/** Where a ship is after so many seconds, which way her bow points and which way is up. */
function seen(patrol: Patrol, n: number, seconds: number) {
  const at = new Vector3(),
    turn = new Quaternion();
  lap(
    patrol,
    patrol.ships[n],
    seconds,
    { setXYZW: (_: number, x: number, y: number, z: number) => void at.set(x, y, z) } as never,
    { setXYZW: (_: number, ...q: [number, number, number, number]) => void turn.set(...q) } as never,
    0,
  );
  return { at, bow: new Vector3(1, 0, 0).applyQuaternion(turn), up: new Vector3(0, 0, 1).applyQuaternion(turn) };
}

describe('the ships of the Navy', () => {
  it.each(navyIds)('has %s whole, and as long as her page says', (id) => {
    for (const [detail, most] of [
      ['display', 12_000],
      ['flight', 6_000],
    ] as const) {
      const shape = navyGeometry(id, detail),
        { min, max } = boxOf(shape);
      expect(sound(shape)).toBe(true);
      expect((max.x - min.x) / navy[id].metres).toBeGreaterThan(0.97);
      expect((max.x - min.x) / navy[id].metres).toBeLessThan(1.01);
      expect(triangles(shape)).toBeLessThan(most);
    }
  });
  it('flies a fighter that costs next to nothing', () => {
    expect(sound(navyWing())).toBe(true);
    expect(triangles(navyWing())).toBeLessThan(100);
  });
});

describe('Norfolk, the harbor on the Ring', () => {
  const berths = moorings.map(({ ship, number, at, inward }) => {
    const box = boxOf(navyGeometry(ship, 'flight', number));
    // Bow to the quay is north, so the length of her lies along y.
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), inward ? Math.PI / 2 : -Math.PI / 2);
    const corners = [box.min, box.max].map((p) => p.applyQuaternion(turn).add(new Vector3(...at)));
    return { name: `${ship} ${number}`, box: new Box3().setFromPoints(corners) };
  });
  it('gives every ship a number and a berth of her own', () => {
    expect(new Set(berths.map((b) => b.name)).size).toBe(moorings.length);
    expect(new Set(navyShapes.map(([name]) => name)).size).toBe(navyShapes.length);
    for (const [i, a] of berths.entries()) {
      expect(a.box.max.y, a.name).toBeLessThan(-YARD.quay);
      expect(a.box.min.y, a.name).toBeGreaterThan(-YARD.south);
      for (const b of berths.slice(i + 1)) expect(a.box.intersectsBox(b.box), `${a.name}, ${b.name}`).toBe(false);
    }
  });
  it('is one shape that hangs on the side of the band', () => {
    const yard = navyYard(),
      { min, max } = boxOf(yard);
    expect(sound(yard)).toBe(true);
    expect(triangles(yard)).toBeLessThan(52_000);
    expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(YARD.half);
    // Its floor is outside the wall of the band, and its quay no wider than that wall is tall.
    expect(HARBOR.y).toBeLessThan(-RING_DEEP / 2);
    expect(HARBOR.z - YARD.quay).toBeLessThan(-RING_TALL / 2);
    expect(HARBOR.z + max.y).toBeLessThan(RING_TALL / 2);
  });
});

describe('the rounds of the Navy', () => {
  // What stands still, in the frame of the band: a box or a thick line, and how near a ship may come to it.
  const yard = boxOf(navyYard());
  const harbor = new Box3(
    new Vector3(HARBOR.x + yard.min.x, HARBOR.y - yard.max.z, HARBOR.z + yard.min.y),
    new Vector3(HARBOR.x + yard.max.x, HARBOR.y - yard.min.z, HARBOR.z + yard.max.y),
  );
  const band = new Box3(
    new Vector3(-20_000, -RING_DEEP / 2, -RING_TALL / 2),
    new Vector3(20_000, RING_DEEP / 2, RING_TALL / 2),
  );
  const station = new Vector3(0, -RING_ASIDE.inward, -RING_ASIDE.north),
    foot = new Vector3(0, 0, BRIDGE);
  const toLine = (p: Vector3, a: Vector3, b: Vector3) => {
    const way = b.clone().sub(a),
      t = Math.max(0, Math.min(1, p.clone().sub(a).dot(way) / way.lengthSq()));
    return p.distanceTo(a.clone().addScaledVector(way, t));
  };

  it.each(patrols.map((patrol, i) => [['the destroyer', 'the fighters'][i], patrol] as const))(
    'keep %s clear of the band, the harbor, the tower, the bridge and the station',
    (_, patrol) => {
      // The nearest that any of them comes to each, all the way round, every 20 m.
      const near = { band: Infinity, harbor: Infinity, tower: Infinity, bridge: Infinity, station: Infinity };
      const top = new Vector3(0, 0, 3000);
      for (let t = 0; t < roundOf(patrol) / patrol.speed; t += 20 / patrol.speed)
        for (const n of patrol.ships.keys()) {
          const { at } = seen(patrol, n, t);
          near.band = Math.min(near.band, band.distanceToPoint(at));
          near.harbor = Math.min(near.harbor, harbor.distanceToPoint(at));
          near.tower = Math.min(near.tower, toLine(at, foot, top));
          near.bridge = Math.min(near.bridge, toLine(at, foot, station));
          near.station = Math.min(near.station, at.distanceTo(station));
        }
      expect(near.band).toBeGreaterThan(400);
      expect(near.harbor).toBeGreaterThan(250);
      expect(near.tower).toBeGreaterThan(700);
      expect(near.bridge).toBeGreaterThan(500);
      expect(near.station).toBeGreaterThan(900);
    },
  );
  it('never bring the fighters near the destroyer or each other', () => {
    const [guard, flight] = patrols;
    // Both rounds are closed, and one is no multiple of the other, so look at every pair of places.
    const places = (patrol: Patrol) =>
      Array.from({ length: 150 }, (_, i) => seen(patrol, 0, ((i / 150) * roundOf(patrol)) / patrol.speed).at);
    const way = places(flight);
    let apart = Infinity,
      wing = Infinity;
    for (const p of places(guard)) for (const q of way) apart = Math.min(apart, p.distanceTo(q));
    expect(apart).toBeGreaterThan(400);
    for (let t = 0; t < roundOf(flight) / flight.speed; t += 0.5) {
      const all = [...flight.ships.keys()].map((n) => seen(flight, n, t).at);
      all.forEach((p, i) => all.slice(i + 1).forEach((q) => (wing = Math.min(wing, p.distanceTo(q)))));
    }
    expect(wing).toBeGreaterThan(35);
  });
  it('run on without a jump, bow first and deck up', () => {
    for (const patrol of patrols) {
      const step = 0.1;
      let last = seen(patrol, 0, 0),
        slip = 0,
        yaw = 0,
        tilt = 0,
        roll = 0;
      // A little more than one round, so that it is seen to close.
      for (let t = step; t < roundOf(patrol) / patrol.speed + 1; t += step) {
        const now = seen(patrol, 0, t),
          went = now.at.clone().sub(last.at);
        slip = Math.max(slip, Math.abs(went.length() / step / patrol.speed - 1));
        yaw = Math.max(yaw, went.angleTo(now.bow));
        tilt = Math.max(tilt, Math.abs(now.up.dot(now.bow)));
        roll = Math.max(roll, last.up.angleTo(now.up));
        last = now;
      }
      expect(slip).toBeLessThan(0.01);
      expect(yaw).toBeLessThan(0.03);
      expect(tilt).toBeLessThan(1e-6);
      expect(roll).toBeLessThan(0.1);
    }
    // Level on a straight leg: up is away from the Earth.
    expect(seen({ ...patrols[0], ships: [[0, 0, 0]] }, 0, patrols[0].leg / patrols[0].speed).up.y).toBeCloseTo(-1, 6);
  });
});
