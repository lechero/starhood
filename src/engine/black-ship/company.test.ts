import { Box3, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Vector3, type BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { blackShip, type BlackShipHull } from '../black-ship-fleet';
import { maxWounds } from '../aurora/mesh';
import { rayTree } from '../ray-tree';
import { plating } from '../ship-stage/damage';
import { company, places, type Company, type Guest } from './company';
import { wings } from './hangars';
import { hulls } from './hulls';
import { hurt } from './wounds';

const shapes = new Map<BlackShipHull, Promise<BufferGeometry>>();
/** A hull in her own units, 400 long. */
const shape = (hull: BlackShipHull) => {
  if (!shapes.has(hull))
    shapes.set(
      hull,
      hulls[hull]!.load().then((built) => built.geometry()),
    );
  return shapes.get(hull)!;
};
/** The paint of a ship shows both sides of a plate, so a ray has to meet both. */
const solid = (geometry: BufferGeometry) => new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
const metres = (hull: BlackShipHull) => new Matrix4().makeScale(...cube(blackShip[hull].metres / 400));
const cube = (v: number): [number, number, number] => [v, v, v];
/** A guest at `at`, in metres from the middle of the host. */
async function stand({ hull, at, turn = 0 }: Guest) {
  const turned = new Matrix4().makeRotationZ((turn * Math.PI) / 180).setPosition(...at);
  return (await shape(hull)).clone().applyMatrix4(turned.multiply(metres(hull)));
}
/** The box of every ship of a row. */
async function boxes(guest: Guest) {
  const geometry = await stand({ ...guest, at: [0, 0, 0] });
  geometry.computeBoundingBox();
  return places(guest).map((at) => geometry.boundingBox!.clone().translate(new Vector3(...at)));
}
type Row = [BlackShipHull, Company];
/** Every group of the hosts that are built. */
const rows = (Object.entries(company) as [BlackShipHull, readonly Company[]][]).flatMap(([host, groups]) =>
  hulls[host] ? groups.map((group): Row => [host, group]) : [],
);
/** Their guests lie inside them. */
const docks = new Set<BlackShipHull>(['tbs-exalted-virtue', 'tbs-asteroid-station', 'tbs-wood-shaft']);

it('brings only ships that are built, and none that would give a later book away', () => {
  for (const [host, { guests }] of rows)
    for (const { hull } of [{ hull: host }, ...guests]) {
      expect(hulls[hull], hull).toBeDefined();
      expect('spoiler' in blackShip[hull], hull).toBe(false);
    }
  const count = (host: BlackShipHull) =>
    company[host]!.map(({ guests }) => 1 + guests.reduce((sum, row) => sum + places(row).length, 0));
  expect([count('tbs-beak'), count('tbs-drazzan-pod')]).toEqual([[3], [200]]);
  // Squadron, wedge, wing and talon.
  expect(count('tbs-raptor')).toEqual(Object.values(wings));
});

it('keeps every ship clear of the others, and puts the same swarm in the same places', async () => {
  for (const [host, { guests }] of rows) {
    const all = (await Promise.all(guests.map(boxes))).flat();
    if (!docks.has(host)) all.push(...(await boxes({ hull: host, at: [0, 0, 0] })));
    const touching = all.flatMap((box, i) => all.slice(i + 1).filter((other) => box.intersectsBox(other)));
    expect(touching.length, host).toBe(0);
  }
  const [swarm] = company['tbs-drazzan-pod']![0].guests;
  expect(places(swarm)).toEqual(places(swarm));
});

it('fits the yacht and the hauler side by side in the mouth of the hangar', async () => {
  // The clear opening, 142 by 38 m, over the fighters on the floor.
  const mouth = new Box3(new Vector3(-886, -Infinity, -33), new Vector3(-744, Infinity, 5));
  const guests = await Promise.all(company['tbs-exalted-virtue']![0].guests.map(boxes));
  for (const [box] of guests) expect(mouth.containsBox(box)).toBe(true);
});

it('lets no guest stand in a wall of her host', async () => {
  for (const [host, { guests }] of rows.filter(([hull]) => docks.has(hull))) {
    const meets = rayTree((await shape(host)).clone().applyMatrix4(metres(host)));
    for (const guest of guests) {
      const { attributes, index } = await stand(guest),
        [from, to] = [new Vector3(), new Vector3()];
      let through = 0;
      for (let i = 0; i < index!.count; i++) {
        const next = i % 3 === 2 ? i - 2 : i + 1;
        from.fromBufferAttribute(attributes.position, index!.getX(i));
        to.fromBufferAttribute(attributes.position, index!.getX(next)).sub(from);
        const long = to.length();
        if (long > 1e-6 && meets(from, to.divideScalar(long), long) !== undefined) through++;
      }
      // The clamps of the dock hold a ship by a few plates.
      expect(through / index!.count, `${guest.hull} in ${host}`).toBeLessThan(0.001);
    }
  }
}, 30_000);

it('puts every wound on plating', async () => {
  for (const [hull, { wounds, label }] of Object.entries(hurt) as [BlackShipHull, (typeof hurt)['tbs-beak'] & {}][]) {
    const mesh = solid(await shape(hull));
    expect(label.length, hull).toBeLessThan(24);
    expect(wounds.length, hull).toBeLessThanOrEqual(maxWounds);
    for (const wound of wounds) expect(plating(mesh, wound), `${hull} at ${wound.join()}`).toBeDefined();
  }
});

it('shoots the Drazzan destroyer clean through', async () => {
  const mesh = solid(await shape('tbs-drazzan-destroyer'));
  const [port, starboard] = hurt['tbs-drazzan-destroyer']!.wounds.map((wound) => plating(mesh, wound)!);
  expect(port.y).toBeGreaterThan(20);
  expect(starboard.y).toBeLessThan(-20);
  expect(Math.hypot(port.x - starboard.x, port.z - starboard.z)).toBeLessThan(0.01);
});
