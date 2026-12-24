import { Box3, DoubleSide, Mesh, Ray, Raycaster, ShaderMaterial, Texture, Triangle, Vector3, type Object3D } from 'three';
import { expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { bay } from './airframes';
import { makeDrill } from './drill';
import { launchAt, mini, miniStart, training } from './exercise';
import { boreDepth, plasmaPorts, tubes } from './launchers';
import { defenses, explorerGeometry, outfit, shutterHeight, turrets } from './fittings';
import { makeFlightDeck } from './flight-deck';
import { HullBuilder } from './mesh';
import { droneRadius, lanes, rounds, roundState } from './ordnance-flight';
import { metresPerUnit, skin, wellRadius } from './shell';
import { securedFlights } from './sortie';

// Play allowed between a fitting and whatever carries it: 3 m, as far as
// the trace can be trusted and as high as the painted trunk lines ride.
const reach = 3 / metresPerUnit;

type Part = { name: string; points: Vector3[]; box: Box3 };
const part = (name: string, points: Vector3[]): Part => ({ name, points, box: new Box3().setFromPoints(points) });

// Keeps every box, loft and lathe apart instead of merging them into one mesh.
class Survey extends HullBuilder {
  parts: Part[] = [];
  private open?: Vector3[];
  private one(kind: string, build: () => void) {
    const nested = !!this.open;
    this.open ??= [];
    build();
    if (nested) return;
    this.parts.push(part(kind, this.open));
    this.open = undefined;
  }
  override patch(...a: Parameters<HullBuilder['patch']>) {
    this.one('patch', () => {
      this.open!.push(...a[0].flat().map((p: Vec3) => new Vector3(...p)));
      super.patch(...a);
    });
  }
  override quad(...a: Parameters<HullBuilder['quad']>) {
    this.one('quad', () => super.quad(...a));
  }
  override loft(...a: Parameters<HullBuilder['loft']>) {
    this.one('loft', () => super.loft(...a));
  }
  override box(...a: Parameters<HullBuilder['box']>) {
    this.one('box', () => super.box(...a));
  }
  override lathe(...a: Parameters<HullBuilder['lathe']>) {
    this.one('lathe', () => super.lathe(...a));
  }
}

// The bare armor as a solid. Every triangle is filed under the plan squares
// it covers, for vertical soundings, and under the cubes it passes through,
// for the distance to the plating.
function armor() {
  const b = new HullBuilder();
  skin(b);
  const mesh = b.geometry();
  const at = (i: number) => new Vector3().fromBufferAttribute(mesh.attributes.position, i);
  const plan = new Map<string, Triangle[]>(),
    space = new Map<string, Triangle[]>();
  const file = (map: Map<string, Triangle[]>, key: string, t: Triangle) => map.get(key)?.push(t) ?? map.set(key, [t]);
  const cell = (v: number) => Math.floor(v / 2);
  const index = mesh.index!.array;
  for (let i = 0; i < index.length; i += 3) {
    const t = new Triangle(at(index[i]), at(index[i + 1]), at(index[i + 2]));
    const { min, max } = new Box3().setFromPoints([t.a, t.b, t.c]).expandByScalar(reach);
    for (let x = cell(min.x); x <= cell(max.x); x++)
      for (let y = cell(min.y); y <= cell(max.y); y++) {
        file(plan, x + ',' + y, t);
        for (let z = cell(min.z); z <= cell(max.z); z++) file(space, x + ',' + y + ',' + z, t);
      }
  }
  mesh.dispose();
  // Heights at which a plumb line meets the plating. The line stands a hair
  // off the point, clear of the seams that fittings are usually aligned to.
  function soundings(px: number, py: number) {
    const x = px + 0.00137,
      y = py + 0.00071;
    const hits: number[] = [];
    for (const { a, b, c } of plan.get(cell(x) + ',' + cell(y)) ?? []) {
      const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
      if (Math.abs(d) < 1e-12) continue;
      const u = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / d,
        v = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) hits.push(u * a.z + v * b.z + (1 - u - v) * c.z);
    }
    return hits;
  }
  const closest = new Vector3();
  const line = new Ray(),
    filed = (p: Vector3) => space.get(cell(p.x) + ',' + cell(p.y) + ',' + cell(p.z)) ?? [];
  return {
    soundings,
    // Whether a short line between two points passes through the plating.
    // Either end is within reach of any triangle the line can cross.
    crosses(from: Vector3, to: Vector3) {
      const span = from.distanceTo(to);
      if (span > 2 * reach) throw Error('Line too long for one sounding');
      line.set(from, to.clone().sub(from).divideScalar(span));
      return [...filed(from), ...filed(to)].some(
        ({ a, b, c }) => line.intersectTriangle(a, b, c, false, closest) && closest.distanceTo(from) <= span,
      );
    },
    inside: (p: Vector3) => soundings(p.x, p.y).filter((z) => z > p.z).length % 2 === 1,
    meets: (p: Vector3) =>
      (space.get(cell(p.x) + ',' + cell(p.y) + ',' + cell(p.z)) ?? []).some(
        (t) => t.closestPointToPoint(p, closest).distanceTo(p) <= reach,
      ),
  };
}

// Solid meshes in the scene graph, in hull coordinates, named by their group.
function solids(root: Object3D) {
  const parts: Part[] = [];
  root.updateWorldMatrix(true, true);
  root.traverseVisible((child) => {
    if (!(child instanceof Mesh) || child.material.transparent) return;
    const points = child.geometry.attributes.position;
    let named: Object3D | null = child;
    while (named && !named.name) named = named.parent;
    parts.push(
      part(
        named?.name ?? 'mesh',
        Array.from({ length: points.count }, (_, i) =>
          new Vector3().fromBufferAttribute(points, i).applyMatrix4(child.matrixWorld),
        ),
      ),
    );
  });
  return parts;
}

// A fitting holds when it cuts or meets the armor, or stands on one that
// does, bounding box to bounding box. It is swallowed when no corner of it
// is left outside. Both lists say where the part is.
function inspect(parts: Part[]) {
  const hull = armor();
  const held = parts.map((p) => p.points.some((v) => hull.inside(v) || hull.meets(v)));
  const boxes = parts.map((p) => p.box.clone().expandByScalar(reach / 2));
  for (let wave = boxes.flatMap((_, i) => (held[i] ? [i] : [])); wave.length; ) {
    const next: number[] = [];
    for (const i of wave)
      for (let j = 0; j < boxes.length; j++)
        if (!held[j] && boxes[i].intersectsBox(boxes[j])) {
          held[j] = true;
          next.push(j);
        }
    wave = next;
  }
  const adrift: string[] = [],
    swallowed: string[] = [];
  for (const [i, { name, box, points }] of parts.entries()) {
    const c = box.getCenter(new Vector3());
    const where = `${name} at ${c.x.toFixed(1)}, ${c.y.toFixed(1)}, ${c.z.toFixed(1)}`;
    if (!held[i]) {
      const gaps = hull.soundings(c.x, c.y).map((z) => Math.max(box.min.z - z, z - box.max.z, 0));
      adrift.push(where + (gaps.length ? `, ${(Math.min(...gaps) * metresPerUnit).toFixed(0)} m off` : ', beside the hull'));
    } else if (points.every(hull.inside)) swallowed.push(where);
  }
  return { adrift, swallowed };
}

function fixed(articulated: boolean) {
  const survey = new Survey();
  outfit(survey, articulated);
  return survey.parts;
}

it('leaves no exterior fitting adrift of the armor or swallowed by it', () => {
  const plain = fixed(false),
    articulated = fixed(true);
  expect(articulated.length).toBeGreaterThan(600);
  expect(plain.length).toBeGreaterThan(articulated.length);
  expect(inspect(plain)).toEqual({ adrift: [], swallowed: [] });
  expect(inspect(articulated)).toEqual({ adrift: [], swallowed: [] });
});

// The fighter bays are closed, so the Eagles on their stands and the gear
// that holds them belong inside the armor. Everything else has to show.
it('stands the guns, lifts and parked craft on fittings that reach the armor', () => {
  const material = new ShaderMaterial();
  const drill = makeDrill(new Texture(), material);
  const deck = makeFlightDeck(material, new Texture());
  drill.update(undefined, false);
  deck.update(securedFlights, 1);
  const moving = [...solids(drill.battery), ...solids(deck.root)];
  expect(moving.length).toBeGreaterThan(50);
  const stowed = ({ box }: Part) => {
    const c = box.getCenter(new Vector3());
    return c.x > bay.aft && c.x < bay.fore && Math.abs(c.y) > bay.inner && Math.abs(c.y) < bay.outer && c.z < 2;
  };
  const hull = armor();
  const inside = moving.filter(stowed);
  expect(inside.filter((p) => p.name.includes('Eagle')).length).toBeGreaterThan(8);
  for (const { name, points } of inside) expect(points.every(hull.inside), name).toBe(true);
  expect(inspect([...fixed(true), ...moving.filter((p) => !stowed(p))])).toEqual({ adrift: [], swallowed: [] });
  drill.dispose();
  deck.dispose();
});

it('keeps the complete plasma barrels above the actual armor', () => {
  const hull = armor();
  const clearance = (p: Vector3) => p.z - Math.max(...hull.soundings(p.x, p.y));
  const drill = makeDrill(new Texture(), new ShaderMaterial());
  for (const time of [0, 0.3, 0.8, 1.24]) {
    drill.update({ ...training('Plasma', false), time }, false);
    for (const [i, port] of plasmaPorts.entries()) {
      const turret = drill.battery.getObjectByName('Plasma turret ' + (i + 1))!;
      const barrel = solids(turret.children[0])[0];
      expect(Math.min(...barrel.points.map(clearance)), turret.name).toBeGreaterThan(0.05);
      const nozzle = turret.getObjectByName('Plasma ' + (i + 1))!;
      const origin = nozzle.getWorldPosition(new Vector3());
      const axis = new Vector3(0, 1, 0).transformDirection(nozzle.matrixWorld);
      const tip = Math.max(...barrel.points.map((p) => p.clone().sub(origin).dot(axis)));
      expect(tip).toBeCloseTo(0.02, 3);
      if (time > 0.7) expect(axis.y * port.side).toBeGreaterThan(0.1);
    }
  }
  drill.dispose();
});

// A torpedo door is a real opening. Sight down each bore from far ahead,
// along the outline of a round: nothing of the ship stands in the way, and
// with the leaves drawn the first thing met is the breech behind a stowed
// round. With them shut it is the door, in the plating.
it('cuts a bore behind every torpedo door, deep enough for a round and clear ahead of it', () => {
  const material = new ShaderMaterial({ side: DoubleSide });
  const open = new Mesh(explorerGeometry(true), material),
    shut = new Mesh(explorerGeometry(false), material);
  const probe = new Raycaster();
  const { span, length } = rounds.Torpedoes;
  expect(boreDepth).toBeGreaterThan(length / metresPerUnit);
  for (const tube of tubes) {
    const dir = tube.aft ? -1 : 1;
    const depth = (hull: Mesh) => (tube.x - probe.intersectObject(hull)[0].point.x) * dir;
    for (let i = 0; i < 17; i++) {
      // The axis, then sixteen points around the widest part of the round.
      const a = (i * Math.PI) / 8,
        r = i < 16 ? span / (2 * metresPerUnit) : 0;
      probe.set(new Vector3(tube.x + dir * 40, tube.y + r * Math.cos(a), tube.z + r * Math.sin(a)), new Vector3(-dir, 0, 0));
      expect(depth(open), 'open bore').toBeGreaterThan(length / metresPerUnit);
      expect(depth(open), 'breech').toBeLessThanOrEqual(boreDepth + 1e-6);
      expect(Math.abs(depth(shut)), 'door').toBeLessThan(i < 16 ? 4 : 0.2);
    }
  }
  for (const hull of [open, shut]) hull.geometry.dispose();
  material.dispose();
});

// Run a spoke from the axis of every round to its girth at seven stations
// from tail to nose, and a line along the axis between them. None may pass
// through the plating: not the liner in the bore, nor the hull beyond.
it('flies every torpedo out of its bore and past the ship without touching the armor', () => {
  const hull = armor();
  const { span, length } = rounds.Torpedoes;
  const axis = new Vector3(), u = new Vector3(), v = new Vector3(), p = new Vector3();
  const spine = Array.from({ length: 7 }, () => new Vector3());
  for (const [i, lane] of lanes.Torpedoes.entries()) {
    for (let t = 0; t < lane.impact; t += 0.02) {
      const state = roundState(lane, t);
      axis.fromArray(state.velocity).normalize();
      u.set(0, 0, 1).cross(axis).normalize();
      v.crossVectors(axis, u);
      for (const [j, centre] of spine.entries()) {
        centre.fromArray(state.position).addScaledVector(axis, (j / 6 - 0.5) * length).divideScalar(metresPerUnit);
        let touched = j > 0 && hull.crosses(spine[j - 1], centre);
        for (let k = 0; k < 8 && !touched; k++) {
          const a = (k * Math.PI) / 4;
          p.copy(centre)
            .addScaledVector(u, (span * Math.cos(a)) / (2 * metresPerUnit))
            .addScaledVector(v, (span * Math.sin(a)) / (2 * metresPerUnit));
          touched = hull.crosses(centre, p);
        }
        if (touched) throw Error(`Torpedo ${i + 1} meets the armor ${t.toFixed(2)} s after release`);
      }
    }
    // The practice target stands well off the plating too.
    p.fromArray(lane.target).divideScalar(metresPerUnit);
    expect(hull.inside(p) || hull.meets(p), 'target ' + (i + 1)).toBe(false);
  }
  const salvo = lanes.Torpedoes;
  for (const [i, a] of salvo.entries())
    for (const b of salvo.slice(0, i)) {
      expect(new Vector3(...a.target).distanceTo(new Vector3(...b.target))).toBeGreaterThan(2 * droneRadius);
      let gap = Infinity;
      for (let t = 0; t < Math.min(a.impact, b.impact); t += 0.04)
        gap = Math.min(gap, new Vector3(...roundState(a, t).position).distanceTo(new Vector3(...roundState(b, t).position)));
      expect(gap).toBeGreaterThan(span);
    }
});

it('parts both leaves of a torpedo door before its round leaves and shuts them behind it', () => {
  const drill = makeDrill(new Texture(), new ShaderMaterial());
  const play = training('Torpedoes', false);
  const doors = (i: number) => drill.battery.children.filter((o) => o.name === 'Tube door ' + (i + 1));
  const travel = (i: number) => doors(i).map((door) => door.position.length());
  drill.update({ ...play, time: 0 }, false);
  for (const i of tubes.keys()) {
    expect(doors(i)).toHaveLength(2);
    expect(travel(i)).toEqual([0, 0]);
  }
  for (const [i, tube] of tubes.entries()) {
    const start = launchAt(i, false, play.pattern);
    drill.update({ ...play, time: start }, false);
    // Each leaf has cleared its half of the oval, under the plating.
    const [a, b] = doors(i);
    for (const t of travel(i)) expect(t).toBeGreaterThan(0.99);
    expect(a.position.clone().sub(b.position).length()).toBeGreaterThan(2);
    drill.update({ ...play, time: start + 1.7 }, false);
    expect(travel(i)).toEqual([0, 0]);
    // Alongside, only the tubes that bear away from the berth open.
    drill.update({ ...play, time: start }, true);
    expect(travel(i).every((t) => t > 0.99)).toBe(tube.side < 0);
  }
  drill.dispose();
});

it('opens real quad wells before lifting and keeps the guns inside the rims until raised', () => {
  const material = new ShaderMaterial({ side: DoubleSide });
  const hull = new Mesh(explorerGeometry(true), material);
  const drill = makeDrill(new Texture(), material);
  const probe = new Raycaster();
  for (const [i, { x, y, z }] of turrets.entries()) {
    const bank = drill.battery.getObjectByName('Quad ' + (i + 1))!;
    const doors = drill.battery.children.filter((o) => o.name === 'Hatch ' + (i + 1));
    expect(doors).toHaveLength(2);
    // Probe through the collar and the original armor across the lift path.
    for (let j = 0; j < 20; j++) {
      const a = (2 * Math.PI * j) / 20;
      probe.set(new Vector3(x + Math.cos(a), y + Math.sin(a), z + 2), new Vector3(0, 0, -1));
      expect(probe.intersectObject(hull)[0].point.z).toBeLessThan(z - 2);
    }
    const play = training('Railguns', false);
    for (const time of [0, 0.06, 0.12, 0.16, 0.2, 0.24, 0.28, 0.32, 0.48, 1.77, 5.62, 5.73, 5.87, 6]) {
      drill.update({ ...play, time }, false);
      const shutter = doors.flatMap(solids).flatMap((p) => p.points);
      const gap = Math.min(...shutter.map((p) => Math.abs(p.y - y)));
      expect(Math.max(...shutter.map((p) => Math.hypot(p.x - x, p.y - y)))).toBeLessThan(1.34);
      const parts = solids(bank);
      for (const { points, box } of parts) {
        if (box.max.z >= z + shutterHeight) expect(gap).toBeGreaterThan(wellRadius);
        for (const p of points) {
          if (p.z > z + shutterHeight) continue;
          if (Math.hypot(p.x - x, p.y - y) >= wellRadius * Math.cos(Math.PI / 20))
            throw Error(bank.name + ' crosses the well at ' + time);
        }
      }
      if (time === 0.48) {
        expect(parts).toHaveLength(5);
        for (let j = 1; j <= 4; j++) {
          const label = (i + 1) + ' · ' + j;
          const muzzle = bank.getObjectByName('Muzzle ' + label)!;
          const tube = bank.getObjectByName('Rail ' + label)!;
          expect(muzzle.position.distanceTo(tube.position)).toBeLessThan(1e-6);
          expect(solids(tube)[0].box.min.z).toBeGreaterThan(z + shutterHeight);
        }
      }
    }
  }
  hull.geometry.dispose();
  drill.dispose();
  material.dispose();
});

it('clears the hull on every bearing of the point defense drill', () => {
  const b = new HullBuilder();
  skin(b);
  const hull = new Mesh(b.geometry(), new ShaderMaterial({ side: DoubleSide }));
  const drill = makeDrill(new Texture(), new ShaderMaterial());
  const ray = new Raycaster();
  ray.far = mini.reach;
  for (const i of defenses.keys()) {
    const gun = drill.battery.getObjectByName('Mini ' + (i + 1))!;
    for (let sweep = 0; sweep < mini.count; sweep++) {
      const time = miniStart(i, 'Ripple') + sweep * mini.period + 0.02;
      drill.update({ ...training('Defense', false), time }, false);
      ray.set(gun.position, new Vector3(1, 0, 0).applyQuaternion(gun.quaternion));
      expect(ray.intersectObject(hull).length, gun.name + ' sweep ' + sweep).toBe(0);
    }
  }
  hull.geometry.dispose();
  hull.material.dispose();
  drill.dispose();
});
