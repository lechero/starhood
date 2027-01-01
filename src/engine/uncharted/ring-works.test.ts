import { Box3, Quaternion, Vector3, type BufferAttribute, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { ringWorks } from '../../lib/flight/clear-of-ring';
import { livingSol } from '../../lib/world/system';
import { HARBOR } from './navy-patrol';
import { navySlip, SLIP } from './navy-slip';
import { ways } from './navy-work';
import { follow } from './navy-routes';
import { DOCK, EDGE, moorings, YARD } from './navy-yard';
import { BOB, CABLE, carAt, cars, GUIDE, liftCar, liftHead } from './ring-lift';
import { JOINT, JOINTS, JOINTS_A_BERTH, RING_DEEP, RING_RADIUS, RING_TALL } from './ring-place';
import { stages as orders } from '../../lib/uncharted/ring-orders';
import { bareAt, BESIDE, done, openSites, sites, sitesFrom, STAGES } from './ring-sites';
import { bones, depot, halfJoint, hauls, plateTug, rafts, stands, straddler, tugs } from './ring-works';

const triangles = (shape: BufferGeometry) => (shape.index?.count ?? shape.attributes.position.count) / 3;
const boxOf = (shape: BufferGeometry) => {
  shape.computeBoundingBox();
  return shape.boundingBox!.clone();
};
const sound = (shape: BufferGeometry) =>
  (Object.values(shape.attributes) as BufferAttribute[]).every(({ array }) => array.every(Number.isFinite));
const room = (name: keyof typeof ringWorks) =>
  new Box3(new Vector3(...ringWorks[name][0]), new Vector3(...ringWorks[name][1]));
/** Where the n-th of a mesh is after so many seconds, and how large. */
function seen(mover: (typeof cars)[number], seconds: number) {
  const at = new Vector3(),
    turn = new Quaternion();
  let size = 1;
  mover(
    seconds,
    {
      spot: { setXYZW: (_: number, x: number, y: number, z: number, w: number) => void (at.set(x, y, z), (size = w)) },
      turn: { setXYZW: (_: number, ...q: [number, number, number, number]) => void turn.set(...q) },
      burn: { setX: () => {} },
    } as never,
    0,
  );
  return { at, turn, size };
}

describe('the unfinished Ring', () => {
  it('has sites that lie apart, and no great tower, harbor or elevator in any of them', () => {
    const order = [...sites].sort((a, b) => a[0] - b[0]);
    order.forEach(([from, to], i) => {
      expect(to).toBeGreaterThan(from);
      if (i) expect(from).toBeGreaterThan(order[i - 1][1]);
    });
    for (let berth = 0; berth < JOINTS; berth += JOINTS_A_BERTH)
      for (let x = -1100; x <= 6050; x += 50) expect(bareAt(berth + x / JOINT), `${berth}, ${x} m`).toBe(0);
    expect(done).toBeGreaterThan(0.8);
    expect(done).toBeLessThan(0.9);
  });
  it('is open at every berth, on both sides of the great tower, close enough to be seen', () => {
    for (let berth = 0; berth < JOINTS; berth += JOINTS_A_BERTH)
      for (const [from, to] of BESIDE) {
        expect(bareAt(berth + (from + to) / 2)).toBe(1);
        expect(Math.min(Math.abs(from), Math.abs(to)) * JOINT).toBeLessThan(7000);
      }
  });
  it('tells the shader the same, from wherever it is hung', () => {
    for (const here of [0, 3, 1023, 1400, 4096, 7169, 8191]) {
      const from = sitesFrom(here);
      expect(from).toHaveLength(sites.length);
      for (const joints of [-20, -1.1, -0.4, 0, 0.3, 1.5, 12]) {
        const inside = from.some(([a, b]) => joints > a && joints < b);
        expect(bareAt(here + joints) > 0, `${here} ${joints}`).toBe(inside);
      }
    }
  });
  it('has its frames, cranes and towers only where the band is open', () => {
    const open = (joints: number) => BESIDE.some(([from, to]) => joints >= from && joints <= to);
    for (const at of [...stands.bones, ...stands.cranes, ...stands.towers]) expect(open(at), `${at}`).toBe(true);
    for (const at of stands.towers) expect(Number.isInteger(at)).toBe(true);
    // A crane never stands in a tower or on a rib of the band.
    for (const at of stands.cranes) expect(Math.abs(at - Math.round(at)) * JOINT).toBeGreaterThan(700);
  });
  it('is made of small shapes, and all of it is sound', () => {
    const made = { bones: bones(), crane: straddler(), tower: halfJoint(), raft: depot(), tug: plateTug() };
    for (const [name, shape] of Object.entries(made)) {
      expect(sound(shape), name).toBe(true);
      expect(triangles(shape), name).toBeLessThan(3000);
    }
    // The frames fit inside the skin of the band, all but a lamp on top. Their braces reach the first frame of the next length, and no further.
    const { min, max } = boxOf(made.bones);
    expect(max.x - min.x).toBeLessThan(JOINT / 8 + JOINT / 144 + 10);
    expect(Math.max(-min.y, max.y)).toBeLessThan(RING_DEEP / 2 + 5);
    expect(Math.max(-min.z, max.z)).toBeLessThan(RING_TALL / 2 + 10);
  });
  it('keeps the rafts and their tugs in the room that the planner keeps clear, and the tugs apart', () => {
    const raft = boxOf(depot());
    rafts.forEach((x, r) => {
      const keep = room(r ? 'west' : 'east');
      expect(keep.containsBox(raft.clone().translate(new Vector3(x, 0, 0)))).toBe(true);
      const here = tugs.slice((r * tugs.length) / rafts.length, ((r + 1) * tugs.length) / rafts.length);
      let apart = Infinity;
      for (let t = 0; t < 900; t += 1) {
        const all = here.map((tug) => seen(tug, t).at);
        for (const p of all) {
          // The side of the raft is where they stop, and the wall is where they bring the plates.
          expect(keep.distanceToPoint(p)).toBe(0);
          expect(p.z).toBeLessThan(-RING_TALL / 2 - 20);
        }
        all.forEach((p, i) => all.slice(i + 1).forEach((q) => (apart = Math.min(apart, p.distanceTo(q)))));
      }
      expect(apart).toBeGreaterThan(60);
    });
    for (const { route } of hauls) expect(route.seconds).toBeGreaterThan(40);
  });
});

describe('the Plumb Line', () => {
  const head = liftHead();
  it('hangs beside the band, past the harbor, in the room that the planner keeps clear', () => {
    const box = boxOf(head);
    expect(sound(head)).toBe(true);
    expect(triangles(head)).toBeLessThan(8000);
    expect(room('lift').containsBox(box)).toBe(true);
    expect(box.min.x).toBeGreaterThan(HARBOR.x + YARD.half);
    expect(CABLE.z).toBeLessThan(-RING_TALL / 2 - CABLE.tape);
    expect(room('lift').intersectsBox(room('harbor'))).toBe(false);
  });
  it('ends above the air, and not on the ground', () => {
    const ground = livingSol.bodies.find((body) => body.id === 'earth')!.radiusKm * 1000;
    expect(RING_RADIUS - CABLE.long).toBeGreaterThan(ground + BOB);
    expect(RING_RADIUS - CABLE.long).toBeLessThan(ground + BOB + 5000);
    // Two kilometres a second over the ground, where an orbit takes almost eight.
    const gm = 3.986004e14,
      speed = (Math.sqrt(gm / RING_RADIUS ** 3) - (2 * Math.PI) / 86_164) * (ground + BOB);
    expect(speed).toBeGreaterThan(1900);
    expect(speed).toBeLessThan(2200);
    expect(speed / Math.sqrt(gm / (ground + BOB))).toBeLessThan(0.3);
  });
  it('lets its cars run through the hall and the rails, down on one side and up on the other', () => {
    const car = boxOf(liftCar());
    expect(triangles(liftCar())).toBeLessThan(500);
    const wide = Math.max(-car.min.x, car.max.x, -car.min.z, car.max.z);
    for (const [i, mover] of cars.entries()) {
      const down = i < cars.length / 2;
      let last = seen(mover, 0);
      for (let t = 0.5; t < 300; t += 0.5) {
        const now = seen(mover, t),
          aside = Math.abs(now.at.x - CABLE.x);
        // Clear of the tape, and inside the rails.
        expect(aside - wide).toBeGreaterThan(CABLE.tape / 2 - 12);
        expect(aside + 18).toBeLessThan(60);
        expect(now.at.z).toBe(CABLE.z);
        // Its nose points to the Earth on the way down, and it holds the cable on its inner side.
        const arm = new Vector3(-1, 0, 0).applyQuaternion(now.turn);
        expect(arm.x * (CABLE.x - now.at.x)).toBeGreaterThan(0);
        // It turns round only where nobody can see it.
        const went = now.at.y - last.at.y;
        if (Math.abs(went) > 1e-6 && (now.at.y > 0 ? now.size > 0.01 : true) && last.size > 0.01)
          expect(Math.sign(went), `${i} at ${t}`).toBe(down ? 1 : -1);
        last = now;
      }
    }
    expect(carAt(0)).toEqual([0, 1]);
    expect(carAt(260)[1]).toBeLessThan(0.05);
    expect(GUIDE).toBeGreaterThan(RING_DEEP);
  });
  it('never brings two cars near each other', () => {
    let apart = Infinity;
    for (let t = 0; t < 300; t += 1)
      for (const way of [cars.slice(0, cars.length / 2), cars.slice(cars.length / 2)]) {
        const all = way.map((car) => seen(car, t)).filter(({ size }) => size > 0.01);
        all.forEach((p, i) => all.slice(i + 1).forEach((q) => (apart = Math.min(apart, p.at.distanceTo(q.at)))));
      }
    expect(apart).toBeGreaterThan(300);
  });
});

describe('the Hornet, which is still being built', () => {
  const slip = navySlip(EDGE),
    box = boxOf(slip);
  it('has the east end of the harbor to herself', () => {
    expect(sound(slip)).toBe(true);
    expect(triangles(slip)).toBeLessThan(12_000);
    expect(box.min.x).toBeGreaterThan(Math.max(SLIP.x0 - 12, DOCK.x1 + 36));
    expect(box.max.x).toBeLessThan(YARD.half);
    expect(box.max.y).toBeLessThan(EDGE + 1);
    expect(box.min.y).toBeGreaterThan(-YARD.south);
    for (const { at } of moorings) expect(at[0]).toBeLessThan(box.min.x - 60);
  });
  it('lies where no boat, cart or fighter comes', () => {
    const at = { at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 };
    for (const [name, { route }] of Object.entries(ways)) {
      let near = Infinity;
      for (let t = 0; t < route.seconds; t += 0.5) near = Math.min(near, box.distanceToPoint(follow(route, t, at).at));
      expect(near, name).toBeGreaterThan(20);
    }
  });
});

describe('the Ring as it closes', () => {
  it('loses the sites of a stage and keeps the others, from the berths to the last plate', () => {
    expect(STAGES).toBe(orders.length);
    const beside = (stage: number) => BESIDE.map(([from, to]) => bareAt((from + to) / 2, stage));
    expect(beside(0)).toEqual([1, 1]);
    for (let stage = 1; stage <= STAGES; stage++) {
      expect(beside(stage)).toEqual([0, 0]);
      expect(openSites(stage).length).toBeLessThan(openSites(stage - 1).length);
      expect(sitesFrom(3, stage)).toHaveLength(openSites(stage).length);
      for (const site of openSites(stage)) expect(openSites(stage - 1)).toContain(site);
    }
    expect(openSites(STAGES)).toEqual([]);
    for (const [from, to] of sites) expect(bareAt((from + to) / 2, STAGES)).toBe(0);
  });
});
