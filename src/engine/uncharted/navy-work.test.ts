import { Box3, Quaternion, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { ringWorks } from '../../lib/flight/clear-of-ring';
import { HARBOR, lap, patrols, roundOf } from './navy-patrol';
import { follow, route, type Route, type Sight } from './navy-routes';
import { heading, navyGeometry, navyWing } from './navy-ships';
import { squads, ways } from './navy-work';
import { aboard, DOCK, EDGE, moorings, navyYard, piers, YARD } from './navy-yard';
import { RING_DEEP, RING_TALL } from './ring-place';

const see = (way: Route, t: number): Sight =>
  follow(way, t, { at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 });
const names = Object.keys(ways) as (keyof typeof ways)[];
/** Every craft of a kind at one time. */
const all = (name: keyof typeof ways, t: number) => {
  const { route, craft, first } = ways[name];
  return Array.from({ length: craft }, (_, i) => see(route, t + first + (i * route.seconds) / craft));
};
const boxOf = (shape: BufferGeometry) => {
  shape.computeBoundingBox();
  return shape.boundingBox!.clone();
};
const axis = (q: Quaternion, x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(q);

// What lies in the harbor and does not move, in its own frame.
const berths = moorings.map(({ ship, number, at, inward }) => ({
  name: `${ship} ${number}`,
  box: boxOf(
    navyGeometry(ship, 'flight', number).applyQuaternion(
      heading(new Vector3(0, inward ? 1 : -1, 0), new Vector3(0, 0, 1)),
    ),
  ).translate(new Vector3(...at)),
}));
const jetties = piers.map(
  ({ x, long, wide }) => new Box3(new Vector3(x - wide / 2, EDGE - long, -80), new Vector3(x + wide / 2, EDGE, 25)),
);
const dock = new Box3(new Vector3(DOCK.x0 - 36, EDGE - DOCK.long, -80), new Vector3(DOCK.x1 + 36, EDGE, 30));

describe('the ways of the small craft', () => {
  it.each(names)('close without a jump, and leave room for every turn: %s', (name) => {
    const way = ways[name].route;
    expect(Number.isFinite(way.seconds)).toBe(true);
    // A turn that is too wide for its legs would make a leg shorter than nothing.
    for (const piece of way.pieces) expect(piece.long).toBeGreaterThan(-1e-6);
    const step = 0.05;
    let last = see(way, 0),
      fastest = 0,
      spin = 0,
      tilt = 0;
    for (let t = step; t < way.seconds + 1; t += step) {
      const now = see(way, t);
      fastest = Math.max(fastest, now.at.distanceTo(last.at) / step);
      // Under the deck nobody sees her turn.
      if (now.size > 0.01 && last.size > 0.01) spin = Math.max(spin, now.turn.angleTo(last.turn));
      tilt = Math.max(tilt, Math.abs(now.turn.length() - 1));
      last = now;
    }
    expect(fastest).toBeLessThan(110);
    expect(spin).toBeLessThan(0.12);
    expect(tilt).toBeLessThan(1e-6);
    const [a, b] = [see(way, 0), see(way, way.seconds)];
    expect(a.at.distanceTo(b.at)).toBeLessThan(1e-3);
  });
  it('point the bow where she goes, and lean into a turn', () => {
    const way = route({
      speed: 50,
      bank: 1,
      stops: (
        [
          [0, 0, 0],
          [2000, 0, 0],
          [2000, 2000, 0],
          [0, 2000, 0],
        ] as const
      ).map((at) => ({ at: [...at], turn: 400 })),
    });
    for (let t = 0; t < way.seconds; t += 1) {
      const a = see(way, t),
        b = see(way, t + 0.01);
      expect(
        b.at
          .clone()
          .sub(a.at)
          .angleTo(axis(a.turn, 1, 0, 0)),
      ).toBeLessThan(0.01);
      expect(a.at.distanceTo(b.at)).toBeCloseTo(0.5, 3);
    }
    // In the middle of the corner to the left her deck leans to the left.
    const turning = see(way, way.pieces[2].from + way.pieces[2].lasts / 2);
    expect(axis(turning.turn, 0, 0, 1).dot(axis(turning.turn, 0, 1, 0))).toBeCloseTo(0, 6);
    expect(axis(turning.turn, 0, 1, 0).z).toBeLessThan(-0.7);
  });
});

describe('Norfolk at work', () => {
  it('keeps its boats clear of the ships, the piers and each other', () => {
    let near = Infinity,
      apart = Infinity;
    for (let t = 0; t < 400; t += 1) {
      const boats = (['channels', 'basin', 'west'] as const).flatMap((name) => all(name, t));
      for (const [i, { at }] of boats.entries()) {
        for (const box of [...berths.map((b) => b.box), ...jetties, dock])
          near = Math.min(near, box.distanceToPoint(at));
        near = Math.min(near, EDGE - at.y);
        for (const other of boats.slice(i + 1)) apart = Math.min(apart, at.distanceTo(other.at));
      }
    }
    // Half a boat is 20 m long and 7 m wide.
    expect(near).toBeGreaterThan(30);
    expect(apart).toBeGreaterThan(45);
  });
  it('keeps its carts on the quay and the piers, and apart', () => {
    const { route } = ways.carts;
    for (let t = 0; t < route.seconds; t += 0.5) {
      const { at } = see(route, t);
      const onQuay = at.y > EDGE && at.y < EDGE + 60 && Math.abs(at.x) < YARD.half;
      const pier = piers.find(({ x, wide }) => Math.abs(at.x - x) < wide / 2 - 9);
      if (!onQuay && !(pier && at.y > EDGE - pier.long + 30)) expect.fail(`a cart at ${at.toArray().map(Math.round)}`);
    }
    let apart = Infinity;
    for (let t = 0; t < route.seconds / 14; t += 0.5) {
      const carts = all('carts', t);
      carts.forEach((a, i) => carts.slice(i + 1).forEach((b) => (apart = Math.min(apart, a.at.distanceTo(b.at)))));
    }
    // They pass each other on the quay, in lanes of their own.
    expect(apart).toBeGreaterThan(13);
  });
  it('flies its landers over everything, and never two to one spot', () => {
    const tops = [...berths.map((b) => b.box), new Box3(new Vector3(695, -225, 0), new Vector3(905, -75, 340))];
    let near = Infinity,
      apart = Infinity;
    const spot = new Vector3(...aboard('tarawa', 132, 8, 16));
    for (let t = 0; t < ways.ferry.route.seconds; t += 0.25) {
      const [a, b] = all('ferry', t).map((s) => s.at);
      apart = Math.min(apart, a.distanceTo(b));
      for (const box of tops)
        if (Math.hypot(a.x - spot.x, a.y - spot.y) > 30) near = Math.min(near, box.distanceToPoint(a));
    }
    expect(apart).toBeGreaterThan(55);
    expect(near).toBeGreaterThan(45);
  });
  it('moves its cranes over the ship in the dock, each on its own half', () => {
    for (let t = 0; t < 400; t += 1) {
      const [north] = all('north', t),
        [south] = all('south', t);
      expect(north.at.y - south.at.y).toBeGreaterThan(68);
      for (const { at } of [north, south]) {
        expect(at.y).toBeLessThan(EDGE - 33);
        expect(at.y).toBeGreaterThan(EDGE - DOCK.long + 33);
      }
    }
    expect(berths.at(-1)!.box.max.z).toBeLessThan(150);
  });

  describe('the fighters of the Yorktown', () => {
    const { route: way } = ways.flight;
    const rest = new Box3(new Vector3(695, -225, 0), new Vector3(905, -75, 340));
    it('start, fly and land one after the other, and never come near each other', () => {
      let apart = Infinity,
        flying = 0;
      for (let t = 0; t < way.seconds / 4; t += 0.25) {
        const seen = all('flight', t).filter((s) => s.size > 0.5);
        flying = Math.max(flying, seen.filter((s) => s.at.y > 0 || s.at.x < -1500).length);
        seen.forEach((a, i) => seen.slice(i + 1).forEach((b) => (apart = Math.min(apart, a.at.distanceTo(b.at)))));
      }
      expect(flying).toBeGreaterThan(0);
      expect(apart).toBeGreaterThan(60);
    });
    it('keep clear of the harbor, the Ring and the patrols', () => {
      const band = ringWorks.tower.map((p) => new Vector3(...p)),
        tower = new Box3(band[0], band[1]),
        deck = new Box3(
          new Vector3(-20_000, -RING_DEEP / 2, -RING_TALL / 2),
          new Vector3(20_000, RING_DEEP / 2, RING_TALL / 2),
        );
      const guards = patrols.map((patrol) =>
        Array.from({ length: 240 }, (_, i) => {
          const at = new Vector3();
          lap(
            patrol,
            [0, 0, 0],
            ((i / 240) * roundOf(patrol)) / patrol.speed,
            { setXYZW: (_: number, x: number, y: number, z: number) => void at.set(x, y, z) } as never,
            { setXYZW: () => undefined } as never,
            0,
          );
          return at;
        }),
      );
      const near = { tower: Infinity, band: Infinity, patrols: Infinity, ships: Infinity };
      for (let t = 0; t < way.seconds; t += 0.25) {
        const { at, size } = see(way, t);
        if (size < 1) continue;
        const ring = new Vector3(HARBOR.x + at.x, HARBOR.y - at.z, HARBOR.z + at.y);
        near.tower = Math.min(near.tower, tower.distanceToPoint(ring));
        near.band = Math.min(near.band, deck.distanceToPoint(ring));
        for (const p of guards.flat()) near.patrols = Math.min(near.patrols, p.distanceTo(ring));
        for (const { name, box } of berths)
          if (!name.startsWith('yorktown')) near.ships = Math.min(near.ships, box.distanceToPoint(at));
        near.ships = Math.min(near.ships, rest.distanceToPoint(at));
      }
      expect(near.tower).toBeGreaterThan(300);
      expect(near.band).toBeGreaterThan(120);
      expect(near.patrols).toBeGreaterThan(400);
      expect(near.ships).toBeGreaterThan(100);
    });
    it('touch nothing that stands on her deck', () => {
      // Everything on the flight deck that is higher than paint, from her own shape.
      const hull = navyGeometry('yorktown', 'flight'),
        points = hull.attributes.position,
        high: Vector3[] = [];
      for (let i = 0; i < points.count; i++) {
        const z = points.getZ(i) / 4;
        if (z > 15.6 && z < 20) high.push(new Vector3(points.getX(i) / 4 + 120, points.getY(i) / 4, z));
      }
      expect(high.length).toBeGreaterThan(100);
      const wing = boxOf(navyWing());
      let near = Infinity,
        where = '';
      for (let t = 0; t < way.seconds; t += 0.25) {
        const { at, turn, size } = see(way, t);
        if (size < 1 || at.z > 22 + 21 * 4 || at.y > -410 || at.y < -1370 || Math.abs(at.x + 1240) > 150) continue;
        const back = turn.clone().invert();
        for (const p of high) {
          const q = new Vector3(...aboard('yorktown', p.x, p.y, p.z)).sub(at).applyQuaternion(back);
          // Her flames, which are out on deck, are no part of her.
          const room = Math.hypot(Math.max(0, Math.abs(q.x) - 16), Math.max(0, Math.abs(q.y) - wing.max.y));
          if (room < near) [near, where] = [room, `${t.toFixed(1)} s, at ${p.toArray().map((v) => v.toFixed(1))}`];
        }
      }
      expect(near, where).toBeGreaterThan(1);
    });
  });
  it('is made of small shapes, and all of it is sound', () => {
    let drawn = 0;
    for (const { name, build, movers } of squads) {
      const shape = build();
      for (const key of ['position', 'normal', 'color', 'glow'])
        expect(shape.attributes[key].array.every(Number.isFinite), `${name} ${key}`).toBe(true);
      drawn += ((shape.index?.count ?? shape.attributes.position.count) / 3) * movers.length;
    }
    expect(drawn).toBeLessThan(13_000);
    expect(squads.length).toBeLessThan(7);
  });
  it('lies in the room that the planner keeps clear', () => {
    const { min, max } = boxOf(navyYard()),
      [low, high] = ringWorks.harbor;
    expect(HARBOR.x + min.x).toBeGreaterThanOrEqual(low[0]);
    expect(HARBOR.x + max.x).toBeLessThanOrEqual(high[0]);
    expect(HARBOR.y - max.z).toBeGreaterThanOrEqual(low[1]);
    expect(HARBOR.y - min.z).toBeLessThanOrEqual(high[1]);
    expect(HARBOR.z + min.y).toBeGreaterThanOrEqual(low[2]);
    expect(HARBOR.z + max.y).toBeLessThanOrEqual(high[2]);
  });
});
