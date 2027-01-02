import {
  Box3,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Raycaster,
  Vector3,
  type BufferAttribute,
  type BufferGeometry,
} from 'three';
import { describe, expect, it } from 'vitest';
import { ringWorks } from '../../lib/flight/clear-of-ring';
import { everySpaceNavyId, spaceNavy, spaceNavyIds, type SpaceNavyId } from '../../lib/world/space-navy';
import { collarsOf, spaceHulls, spaceNavyGeometry } from '../space-navy/hulls';
import { HARBOR, lap, patrols, roundOf, type Patrol } from './navy-patrol';
import {
  booms,
  CEILING,
  collarsAt,
  holds,
  KEEL,
  navyRoads,
  placed,
  roadsFrame,
  roadShapes,
  SKID,
  type Hold,
} from './navy-roads';
import { crossing, DECK_SPOT, deckUnder, GUARD, LANDERS, roadPatrols, roadSquads, shuttles } from './navy-roads-work';
import { follow, route, type Route, type Sight } from './navy-routes';
import { heading, navyGeometry } from './navy-ships';
import { squads, ways } from './navy-work';
import { DOCK, EDGE, moorings, PAD, piers } from './navy-yard';
import { RING_DEEP, RING_TALL } from './ring-place';

const all = everySpaceNavyId;
const triangles = (shape: BufferGeometry) => (shape.index?.count ?? shape.attributes.position.count) / 3;
const boxOf = (shape: BufferGeometry) => {
  shape.computeBoundingBox();
  return shape.boundingBox!.clone();
};
function sound(shape: BufferGeometry) {
  let sum = 0;
  for (const { array } of Object.values(shape.attributes) as BufferAttribute[])
    for (let i = 0; i < array.length; i++) sum += Math.abs(array[i]);
  return Number.isFinite(sum);
}
const turned = (inward: boolean) => heading(new Vector3(0, inward ? 1 : -1, 0), new Vector3(0, 0, 1));
/** How far two boxes are from each other, and less than nothing when they cut. */
const gap = (a: Box3, b: Box3) => {
  const [x, y, z] = (['x', 'y', 'z'] as const).map((k) => Math.max(a.min[k] - b.max[k], b.min[k] - a.max[k]));
  return Math.max(x, y, z) < 0 ? Math.max(x, y, z) : Math.hypot(Math.max(0, x), Math.max(0, y), Math.max(0, z));
};
/** The room that is kept for a ship where she lies, whatever she looks like in the end. */
const roomOf = (hold: Hold) => {
  const { metres, room } = spaceNavy[hold.ship];
  return new Box3().setFromPoints(
    [-1, 1].flatMap((s) => [
      new Vector3(...placed(hold, [(s * metres) / 2, (s * room.beam) / 2, room.up])),
      new Vector3(...placed(hold, [(-s * metres) / 2, (s * room.beam) / 2, -room.down])),
    ]),
  );
};
const rooms = holds.map((hold) => ({ name: `${hold.ship} ${hold.number}`, hold, box: roomOf(hold) }));
// What was here before, in the frame of the harbor.
const old = moorings.map(({ ship, number, at, inward }) => ({
  name: `${ship} ${number}`,
  box: boxOf(navyGeometry(ship, 'flight', number).applyQuaternion(turned(inward))).translate(new Vector3(...at)),
}));
const jetties = piers.map(
  ({ x, long, wide }) => new Box3(new Vector3(x - wide / 2, EDGE - long, -80), new Vector3(x + wide / 2, EDGE, 25)),
);
const dock = new Box3(new Vector3(DOCK.x0 - 36, EDGE - DOCK.long, -80), new Vector3(DOCK.x1 + 36, EDGE, 30));
const see = (way: Route, t: number): Sight =>
  follow(way, t, { at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 });

describe('the Roads', () => {
  it('give every ship of the second flight a number of her own, and every kind a place', () => {
    const numbers = [...holds.map((h) => h.number), GUARD, ...moorings.map((m) => m.number), '105'];
    expect(new Set(numbers).size).toBe(numbers.length);
    const lie = (ship: SpaceNavyId) => holds.filter((h) => h.ship === ship).length;
    expect([lie('yorktown-ii'), lie('tarawa-ii'), lie('decatur-ii'), lie('barracuda-ii')]).toEqual([1, 1, 3, 2]);
  });
  it('lay each ship beside the old one of her class, and hide none of them from the berths', () => {
    // From the berths one looks down on the harbor from the south, at about this angle.
    for (const { ship, at } of [0, 2, 3, 4, 5].map((i) => holds[i])) {
      const sister = moorings
        .filter((m) => m.ship === spaceNavy[ship].before)
        .map((m) => Math.hypot(m.at[0] - at[0], m.at[1] - at[1]));
      expect(Math.min(...sister), ship).toBeLessThan(330);
      // She lies lower, so she cannot stand between an old ship and the eye.
      for (const m of moorings) expect(at[2]).toBeLessThan(m.at[2] - 150);
    }
  });
  it('keep the room of every ship free of every other ship, the piers and the dock', () => {
    rooms.forEach((a, i) => {
      for (const b of rooms.slice(i + 1)) expect(gap(a.box, b.box), `${a.name} and ${b.name}`).toBeGreaterThan(30);
      for (const b of old) expect(gap(a.box, b.box), `${a.name} and ${b.name}`).toBeGreaterThan(60);
      for (const b of [...jetties, dock]) expect(gap(a.box, b), `${a.name} and a pier`).toBeGreaterThan(25);
      // And of her own boom, of the band, and of the boats over her.
      booms.forEach(({ x, z, end }, j) =>
        expect(
          gap(a.box, new Box3(new Vector3(x - 40, end - 32, z - 27), new Vector3(x + 40, KEEL, z + 34))),
          `${a.name} and boom ${j}`,
        ).toBeGreaterThan(20),
      );
      expect(a.box.max.y, a.name).toBeLessThan(KEEL - 50);
      expect(a.box.max.z, a.name).toBeLessThan(CEILING);
    });
  });
  it('stay under the old harbor with everything but the landing spot', () => {
    for (const ships of [[], all]) {
      const at = roadsFrame(ships).attributes.position,
        p = new Vector3();
      for (let i = 0; i < at.count; i++) {
        p.fromBufferAttribute(at, i);
        if (Math.hypot(p.x - SKID[0], p.y - SKID[1]) < 60) continue;
        if (p.z > CEILING + 6 || p.y > KEEL + 7) expect.fail(`${p.toArray().map(Math.round)} is where the boats are`);
        for (const box of [...jetties, dock])
          if (box.distanceToPoint(p) < 25) expect.fail(`${p.toArray().map(Math.round)} is at a pier`);
      }
    }
  });
  it.each(holds.map((h) => [`${h.ship} ${h.number}`, h] as const))(
    'reach the collars of %s where her own file says they are',
    (_, hold) => {
      const ours = collarsAt(hold),
        boom = booms[hold.boom];
      expect(ours.length).toBeGreaterThan(0);
      expect(ours.length).toBeLessThan(collarsOf(hold.ship).length);
      const hull = spaceNavyGeometry(hold.ship, 'flight', hold.number)
          .applyQuaternion(turned(hold.inward))
          .translate(...hold.at),
        mesh = new Mesh(hull, new MeshBasicMaterial({ side: DoubleSide }));
      for (const collar of ours) {
        // The carriage stands on the boom, between the tanks at its foot and the cap at its end.
        expect(collar[1]).toBeLessThan(KEEL - 124 - 27);
        expect(collar[1]).toBeGreaterThan(boom.end + 27);
        // Out to her side, never across the boom.
        const from = new Vector3(boom.x + hold.side * 40, collar[1], boom.z),
          to = new Vector3(...collar);
        expect((to.x - from.x) * hold.side).toBeGreaterThan(20);
        // Nothing of hers is in the way, and she is there where the arm ends.
        const way = to.clone().sub(from),
          long = way.length(),
          hit = new Raycaster(from, way.normalize(), 0, long + 60).intersectObject(mesh)[0];
        expect(hit, 'an arm takes hold of nothing').toBeDefined();
        expect(hit.distance - long).toBeGreaterThan(-14);
        if (spaceNavy[hold.ship].ready) expect(Math.abs(hit.distance - long)).toBeLessThan(12);
      }
      // Two arms of one boom do not stand in each other.
      const row = holds
        .filter((h) => h.boom === hold.boom && h.side === hold.side)
        .flatMap(collarsAt)
        .map(([, y]) => y)
        .sort((a, b) => a - b);
      for (let i = 1; i < row.length; i++) expect(row[i] - row[i - 1]).toBeGreaterThan(56);
    },
  );
  it('are right with nobody there, with everybody, and with any of them', () => {
    const empty = navyRoads([]),
      full = navyRoads(all);
    for (const shape of [empty, full]) expect(sound(shape)).toBe(true);
    // The old yard has a limit of its own, which stays as it is.
    expect(triangles(roadsFrame([]))).toBeLessThan(36_000);
    expect(triangles(roadsFrame(all))).toBeLessThan(40_000);
    expect(triangles(full)).toBeLessThan(40_000 + holds.length * 8_000);
    for (const id of new Set(holds.map((h) => h.ship)))
      expect(triangles(navyRoads([id])), id).not.toBe(triangles(empty));
    expect(roadShapes([]).map(([name]) => name)).toEqual(['Navy/roads']);
    expect(new Set(roadShapes(all).map(([name]) => name)).size).toBe(holds.length + 1);
  });
  it('lie in the room that the planner keeps clear', () => {
    const [low, high] = ringWorks.roads,
      // The landing spot is on the quay, and so in the room of the harbor.
      box = rooms.reduce((sum, { box }) => sum.union(box), new Box3());
    const at = roadsFrame([]).attributes.position,
      p = new Vector3();
    for (let i = 0; i < at.count; i++) if (p.fromBufferAttribute(at, i).z < CEILING + 6) box.expandByPoint(p);
    const { min, max } = box;
    expect(HARBOR.x + min.x).toBeGreaterThanOrEqual(low[0]);
    expect(HARBOR.x + max.x).toBeLessThanOrEqual(high[0]);
    expect(HARBOR.y - max.z).toBeGreaterThanOrEqual(low[1]);
    expect(HARBOR.y - min.z).toBeLessThanOrEqual(high[1]);
    expect(HARBOR.z + min.y).toBeGreaterThanOrEqual(low[2]);
    expect(HARBOR.z + max.y).toBeLessThanOrEqual(high[2] + 12);
  });
});

/** Where the first of a round is at a number of moments, in the frame of the band. */
const roundAt = (patrol: Patrol, ship = patrol.ships[0], n = 240) =>
  Array.from({ length: n }, (_, i) => {
    const at = new Vector3();
    lap(
      patrol,
      ship,
      ((i / n) * roundOf(patrol)) / patrol.speed,
      { setXYZW: (_: number, x: number, y: number, z: number) => void at.set(x, y, z) } as never,
      { setXYZW: () => undefined } as never,
      0,
    );
    return at;
  });
const nearest = (a: Vector3[], b: Vector3[]) =>
  a.reduce((m, p) => b.reduce((k, q) => Math.min(k, p.distanceTo(q)), m), Infinity);

describe('life at the Roads', () => {
  it('sends out who is ready, and the cars run anyway', () => {
    const names = (ships: readonly SpaceNavyId[]) => roadSquads(ships).map((s) => s.name);
    expect(names([])).toEqual(['Navy/car']);
    expect(names(all)).toEqual([
      'Navy/decatur-ii on patrol',
      'Navy/yellowjacket-ii on patrol',
      'Navy/mudskipper',
      'Navy/car',
    ]);
    // A lander needs a ship to come from.
    expect(names(['mudskipper'])).toEqual(['Navy/car']);
    expect(roadSquads().length).toBe(roadSquads(spaceNavyIds).length);
    const taken = [...squads, ...roadSquads(all)].map((s) => s.name);
    expect(new Set(taken).size).toBe(taken.length);
  });
  it('draws small craft with few triangles, and all of it is sound', () => {
    let drawn = 0;
    for (const { name, build, movers } of roadSquads(all)) {
      const shape = build();
      expect(sound(shape), name).toBe(true);
      for (const key of ['position', 'normal', 'color', 'glow'])
        expect(shape.attributes[key], `${name} ${key}`).toBeDefined();
      drawn += triangles(shape) * movers.length;
    }
    expect(drawn).toBeLessThan(8_000 + 4 * 300 + LANDERS * 300 + 400);
  });
  it('keeps the destroyer and the fighters clear of the Ring, the harbor and each other', () => {
    const mine = roadPatrols.map(({ patrol }) => patrol.ships.flatMap((ship) => roundAt(patrol, ship, 200))),
      others = patrols.map((patrol) => roundAt(patrol));
    const band = new Box3(
      new Vector3(-20_000, -RING_DEEP / 2, -RING_TALL / 2),
      new Vector3(20_000, RING_DEEP / 2, RING_TALL / 2),
    );
    mine.forEach((round, i) => {
      const near = (box: Box3) => Math.min(...round.map((p) => box.distanceToPoint(p)));
      expect(near(band)).toBeGreaterThan(600);
      for (const [name, [low, high]] of Object.entries(ringWorks))
        expect(near(new Box3(new Vector3(...low), new Vector3(...high))), name).toBeGreaterThan(300);
      for (const other of [...others, ...mine.slice(i + 1)]) expect(nearest(round, other)).toBeGreaterThan(600);
      // The way of the fighters of the Yorktown.
      const { route: way } = ways.flight,
        fly = Array.from({ length: 300 }, (_, n) => see(way, (n * way.seconds) / 300).at).map(
          (p) => new Vector3(HARBOR.x + p.x, HARBOR.y - p.z, HARBOR.z + p.y),
        );
      expect(nearest(round, fly)).toBeGreaterThan(400);
    });
    // The fighters keep apart from each other.
    const { patrol } = roadPatrols[1];
    patrol.ships.forEach((a, i) =>
      patrol.ships.slice(i + 1).forEach((b) => {
        const [one, two] = [roundAt(patrol, a), roundAt(patrol, b)];
        expect(Math.min(...one.map((p, n) => p.distanceTo(two[n])))).toBeGreaterThan(35);
      }),
    );
  });

  describe('the landers of the Kearsarge', () => {
    const hold = holds.find((h) => h.ship === 'tarawa-ii')!,
      hull = spaceNavyGeometry('tarawa-ii', 'flight', hold.number),
      deck = deckUnder(hull, DECK_SPOT),
      way = route(crossing(deck));
    it('come down on her own deck, on a spot where nobody stands', () => {
      expect(deck).toBeGreaterThan(0);
      expect(deck).toBeLessThan(spaceNavy['tarawa-ii'].room.up);
      const at = hull.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const [x, y, z] = [at.getX(i) - DECK_SPOT[0], at.getY(i) - DECK_SPOT[1], at.getZ(i) - deck];
        if (z > 1.5 && Math.abs(x) < 24 && Math.abs(y) < 17)
          expect.fail(`something ${z.toFixed(1)} m high stands at ${x.toFixed(0)}, ${y.toFixed(0)} of the spot`);
      }
      expect(see(way, 5).at.distanceTo(new Vector3(...placed(hold, [...DECK_SPOT, deck])))).toBeLessThan(0.01);
    });
    it('go round without a jump', () => {
      for (const piece of way.pieces) expect(piece.long).toBeGreaterThan(-1e-6);
      let last = see(way, 0);
      for (let t = 0.05; t < way.seconds + 1; t += 0.05) {
        const now = see(way, t);
        expect(now.at.distanceTo(last.at)).toBeLessThan(60 * 0.05);
        expect(now.turn.angleTo(last.turn)).toBeLessThan(0.12);
        last = now;
      }
    });
    it('touch nothing on the way, and never meet', () => {
      const shape = boxOf(spaceHulls.mudskipper.far!()),
        half = Math.hypot(Math.max(shape.max.x, -shape.min.x), Math.max(shape.max.y, -shape.min.y));
      const tower = new Box3(new Vector3(695, -225, 0), new Vector3(905, -75, 340)),
        fixed = [...old, ...rooms.filter((r) => r.hold !== hold)].map((b) => b.box).concat(jetties, dock, tower);
      // The booms and their arms, as they are when everybody is there.
      const frame = roadsFrame(all).attributes.position,
        points = Array.from({ length: frame.count }, (_, i) => new Vector3().fromBufferAttribute(frame, i)).filter(
          (p) => Math.abs(p.x + 400) < 160 && p.y > -1000 && p.y < -450,
        );
      const boats = (t: number) =>
        (['channels', 'basin', 'west'] as const).flatMap((name) => {
          const { route: r, craft, first } = ways[name];
          return Array.from({ length: craft }, (_, i) => see(r, t + first + (i * r.seconds) / craft).at);
        });
      const ferries = (t: number) =>
        Array.from({ length: 2 }, (_, i) => see(ways.ferry.route, t + 30 + (i * ways.ferry.route.seconds) / 2).at);
      const near = { fixed: Infinity, frame: Infinity, boats: Infinity, ferries: Infinity, each: Infinity };
      // Two rounds of different length meet in every way, sooner or later: many of their rounds, in steps of a second.
      for (let t = 0; t < 12 * way.seconds; t += 1) {
        const ours = Array.from({ length: LANDERS }, (_, i) => see(way, t + 40 + (i * way.seconds) / LANDERS).at);
        near.each = Math.min(near.each, ours[0].distanceTo(ours[1]));
        const [low, high] = [boats(t), ferries(t)];
        for (const p of ours) {
          for (const q of low) near.boats = Math.min(near.boats, p.distanceTo(q));
          for (const q of high) near.ferries = Math.min(near.ferries, p.distanceTo(q));
          if (t > way.seconds) continue;
          for (const box of fixed) near.fixed = Math.min(near.fixed, box.distanceToPoint(p));
          for (const q of points) near.frame = Math.min(near.frame, p.distanceTo(q));
        }
      }
      expect(near.fixed).toBeGreaterThan(half + 20);
      expect(near.frame).toBeGreaterThan(half + 20);
      expect(near.boats).toBeGreaterThan(half + 50);
      expect(near.ferries).toBeGreaterThan(half + 50);
      expect(near.each).toBeGreaterThan(half + 40);
      // Their spot on the quay is not that of the old landers.
      expect(Math.hypot(SKID[0] - PAD[0], SKID[1] - PAD[1])).toBeGreaterThan(150);
    });
  });
  it('runs a car on every boom, and none of them off its end', () => {
    shuttles.forEach((way, i) => {
      const { x, z, end } = booms[i];
      let fastest = 0,
        last = see(way, 0).at;
      for (let t = 0.1; t < way.seconds; t += 0.1) {
        const { at } = see(way, t);
        expect(at.x).toBeCloseTo(x, 6);
        expect(at.z).toBeCloseTo(z + 23.4, 6);
        expect(at.y).toBeGreaterThan(end + 76);
        expect(at.y).toBeLessThan(KEEL - 20);
        fastest = Math.max(fastest, at.distanceTo(last) / 0.1);
        last = at;
      }
      expect(fastest).toBeGreaterThan(10);
      expect(fastest).toBeLessThan(26);
    });
  });
});
