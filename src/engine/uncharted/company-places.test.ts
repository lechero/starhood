import { Box3, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Quaternion, ShaderMaterial, Texture, Vector3, type Object3D } from 'three';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { RING_ASIDE, ringWorks } from '../../lib/flight/clear-of-ring';
import { lagrangePoints } from '../../lib/flight/lagrange';
import { designFor, facilitiesFor, orbitalPort, stationWorlds, type Port } from '../../lib/flight/ship-stations';
import { approachMetres, merchantArms, type Arm } from '../../lib/flight/ship-docking';
import { hullClasses, hullIds, type HullId } from '../../lib/uncharted/old-hulls';
import { pointShips } from '../../lib/world/point-ships';
import { overWorks, plots, terraced } from '../../lib/uncharted/base-ground';
import { rockForm, roomScale } from '../../lib/uncharted/rock-form';
import { regionIds, rockOf, rocksIn } from '../../lib/uncharted/rocks';
import type { Caller } from '../../lib/uncharted/company-callers';
import { armContacts, dockPose, stationScale } from '../docking';
import { makeMiningYard } from '../mining-yard';
import { miningBerth, shiftSeconds } from '../mining-shift';
import { makeMoored } from '../moored-ships';
import { stationGeometry } from '../orbital-station';
import { makeBase } from './base-works';
import { companyCraft } from './company-craft';
import { bellsOf, companyHull, nameBoards } from './company-hull';
import { showCompany } from './company-look';
import { apart, FAST, fitsArm, gazeOf, isVast, LANE_HOLDS, passages, piers, PLAIN, roads, roadsOff, seenOffAt, SIGHT, VAST_HOLDS, wayOut, type Gaze, type Place } from './company-places';
import { girthOf } from './hull-girth';
import { makeScouts } from './scouts';
import { SLIP_REACH, slipPlace } from './slip-works';
import { portHands, spit, torches, torchesAt, TRACK, tracks } from './port-hands';
import { patrols, lap, roundOf } from './navy-patrol';
import { follow } from './navy-routes';
import { pointRounds } from './point-rounds';
import { windfallHull } from './windfall';
import { showPier } from './windfall-look';
import { castOff } from '../../lib/uncharted/shots';
import { poseIn } from '../ship-shot';

const gazes = ['low', 'high', 'lee', 'under'] as const;
/** Every place in the roads once: at the ports, at the balance points. */
const once = (list: readonly Place[]) => [...new Map(list.map((place) => [place.at.join(), place])).values()];
const seats = { port: once(gazes.flatMap((gaze) => roads.port[gaze])), way: once(gazes.flatMap((gaze) => roads.way[gaze])) };
const pier = windfallHull.pier!, highport = orbitalPort('earth', null);
/** One station of every kind, where we trade and at the balance points. */
const stations = new Map<string, Port>();
for (const { id } of lagrangePoints)
  for (let slot = 0; slot < 8; slot++) {
    const port = orbitalPort(id, slot), kind = designFor(port) + (id.startsWith('sun-jupiter') ? '/wild' : '') + (slot ? '' : '/first');
    if (!stations.has(kind)) stations.set(kind, port);
  }
for (const world of stationWorlds) for (const port of facilitiesFor(world)) if (!stations.has(designFor(port) + '/port')) stations.set(designFor(port) + '/port', port);

/** Every hull in everything she can be, as the yard has her, and with every refit to the last step. */
const full = { engine: 3, hold: 3, crew: 3, guard: 3 };
const shapes = hullIds.flatMap((hull) => [undefined, ...hullClasses[hull].uses.flatMap((use) => [{ use }, { use, fit: full }])].map((look) => {
  const use = look?.use, g = companyHull({ hull, use, fit: look && 'fit' in look ? look.fit : undefined, sound: 90 }, 0.5);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  return { hull, use, long: max.y - min.y, beam: max.x - min.x, deep: max.z - min.z };
}));
const vast = shapes.filter((s) => isVast(s.long, s.beam, s.deep)), sizes = shapes.filter((s) => !vast.includes(s));
/** What a place promises to hold is what is looked at, whoever lies there. */
const room = ([long, beam, deep]: readonly [number, number, number]) => ({ long, beam, deep }), giant = room(VAST_HOLDS), most = room(LANE_HOLDS);
const held = sizes.filter((s) => fitsArm(s.long, s.beam, s.deep));
/** The room a ship takes at a moment of her way: her own box, at the place her middle has. */
const boxAt = (place: Place, out: number, { long, beam, deep } = place.vast ? giant : most) => {
  const { off } = wayOut(place, out), at = new Vector3(...place.at).add(new Vector3(...off));
  if (place.arm) at.y -= beam / 2;
  else at.x += long / 2;
  return new Box3().setFromCenterAndSize(at, new Vector3(long, beam, deep));
};
const along = (place: Place) => Array.from({ length: 161 }, (_, i) => boxAt(place, i / 160, place.arm ? { long: 125, beam: 58, deep: 34 } : undefined)).filter((box) => box.min.x < 4200);

/** All the room of a lane: one box for the roads, and for an arm a few more as she slides in. */
const swept = (place: Place) => {
  const boxes = along(place), group = place.arm ? 6 : boxes.length, out: Box3[] = [];
  for (let i = 0; i < boxes.length; i += group) out.push(boxes.slice(i, i + group).reduce((all, box) => all.union(box), new Box3()));
  return out;
};

describe('where the company lies', () => {
  it('has an arm for every small hull, and room in the roads for the largest', () => {
    expect(held.map((s) => s.hull)).toEqual(expect.arrayContaining(['mule', 'pelican', 'starling']));
    expect(held.every((s) => hullClasses[s.hull as HullId].metres <= 130)).toBe(true);
    for (const s of vast) expect([s.long < giant.long, s.beam < giant.beam, s.deep < giant.deep], s.hull + ' ' + s.use).toEqual([true, true, true]);
    // With every arm taken and only the largest hulls there is still a place for each of nine, whichever way we look.
    for (const kind of ['port', 'way'] as const) for (const gaze of gazes) {
      const used: Place[] = [];
      for (const place of roads[kind][gaze]) if (!place.vast && used.every((u) => apart(u, place))) used.push(place);
      expect(used.length, kind + ' ' + gaze).toBeGreaterThanOrEqual(9);
      // The same for nine with masts or a ring.
      const wide = roads[kind][gaze].filter((place) => place.vast);
      expect(wide.length).toBeGreaterThanOrEqual(9);
      for (const [i, a] of wide.entries()) for (const b of wide.slice(i + 1)) expect(apart(a, b), [a.at, b.at].join(' and ')).toBe(true);
    }
  });
  it('gives each a lane that no other crosses', () => {
    for (const list of Object.values(seats)) for (const [i, a] of [...piers, ...list].entries())
      for (const b of [...piers, ...list].slice(i + 1)) {
        if (!apart(a, b)) continue;
        // Any two of them at any moment: one may come while the other lies.
        const [p, q] = [a, b].map(swept);
        const near = (Math.min(...p.flatMap((m) => q.map((n) => Math.hypot(...(['x', 'y', 'z'] as const).map((k) => Math.max(0, m.min[k] - n.max[k], n.min[k] - m.max[k])))))));
        expect(near, [a.at, b.at].join(' and ')).toBeGreaterThan(18);
      }
  });
  it('keeps them out of the way Windfall comes and goes', () => {
    for (const arm of merchantArms) {
      const { x, y, z } = dockPose(highport, arm, windfallHull.halfBeam);
      // Into the arm from abreast of it, and away along her bow.
      const ways = [
        new Box3(new Vector3(x - 75, y - approachMetres(arm) - 34, z - 21), new Vector3(x + 75, y + 34, z + 23)),
        new Box3(new Vector3(x, y - 30, z - 21), new Vector3(x + 9000, y + 30, z + 23)),
      ];
      for (const place of [...seats.port, ...seats.way]) for (const box of swept(place)) for (const way of ways) expect(box.intersectsBox(way), place.at + ' ' + arm).toBe(false);
    }
  });
  it('leaves the trains a track of their own', () => {
    for (const rails of trains) {
      for (const place of [...piers, ...seats.port, ...seats.way]) for (const box of swept(place)) expect(box.clone().expandByScalar(4).intersectsBox(rails), place.at.join()).toBe(false);
      for (const arm of merchantArms) {
        const { x, y, z } = dockPose(highport, arm, windfallHull.halfBeam);
        for (const way of [new Box3(new Vector3(x - 75, y - approachMetres(arm) - 34, z - 21), new Vector3(x + 75, y + 34, z + 23)), new Box3(new Vector3(x - 75, y - 30, z - 21), new Vector3(x + 9000, y + 30, z + 23))]) expect(way.intersectsBox(rails), arm).toBe(false);
      }
    }
  });
  it('comes in at the very second and stands still there', () => {
    for (const place of [...piers, ...seats.port, ...seats.way]) {
      expect(wayOut(place, 0).burn + new Vector3(...wayOut(place, 0).off).length()).toBe(0);
      const near = new Vector3(...wayOut(place, 0.01).off), far = new Vector3(...wayOut(place, 1, SIGHT, { off: [0, 0, 0], burn: 0 }).off);
      expect(near.length()).toBeLessThan(2);
      expect(far.length()).toBeGreaterThan(SIGHT - 1);
      // Nobody lights an engine at the pier.
      for (let out = 0; out < 0.3; out += 0.01) if (wayOut(place, out).off[0] < 30) expect(wayOut(place, out).burn).toBe(0);
    }
  });
});

const cell = 100, at = (v: number) => Math.floor(v / cell);
/** What stands or flies somewhere, as balls, in cells of a hundred metres. */
function field() {
  const cells = new Map<string, { p: Vector3; r: number; who: string }[]>();
  return {
    add(p: Vector3, r: number, who: string) {
      if (p.x < -TRACK - 200 || p.x > 4400 || Math.abs(p.y) > 1400 || Math.abs(p.z) > 1400) return;
      const key = [at(p.x), at(p.y), at(p.z)].join(), here = cells.get(key);
      if (here) here.push({ p: p.clone(), r, who });
      else cells.set(key, [{ p: p.clone(), r, who }]);
    },
    hits(box: Box3, room: number) {
      const found = new Set<string>();
      for (let i = at(box.min.x - 150); i <= at(box.max.x + 150); i++)
        for (let j = at(box.min.y - 150); j <= at(box.max.y + 150); j++)
          for (let k = at(box.min.z - 150); k <= at(box.max.z + 150); k++)
            for (const { p, r, who } of cells.get([i, j, k].join()) ?? []) if (box.distanceToPoint(p) < r + room) found.add(who + ' ' + p.toArray().map(Math.round));
      return [...found];
    },
  };
}
const point = new Vector3(), m = new Matrix4();
function solid(root: Object3D, add: (p: Vector3, r: number, who: string) => void, who: string) {
  root.updateMatrixWorld(true);
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const g = part.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (part instanceof InstancedMesh)
      for (let i = 0; i < part.count; i++) {
        part.getMatrixAt(i, m);
        m.premultiply(part.matrixWorld);
        add(point.copy(g.boundingSphere!.center).applyMatrix4(m), g.boundingSphere!.radius * m.getMaxScaleOnAxis() * 0.6, who);
      }
    else {
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i += 3) add(point.fromBufferAttribute(p, i).applyMatrix4(part.matrixWorld), 1, who);
    }
  });
}

/** All the room of a train, from one end of its track to the other. */
const trains = Object.values(tracks).map(([y, z]) => new Box3(new Vector3(-TRACK, y - 4, z - 4), new Vector3(TRACK, y + 4, z + 4)));
describe('what is in the way of them', () => {
  const lanes = (list: readonly Place[]) => list.map((place) => ({ place, boxes: place.arm ? along(place) : swept(place) })), arms = lanes(piers), ours = { port: lanes(seats.port), way: lanes(seats.way) };
  it.each([...stations])('is nothing of the station at %s, nor of anybody who flies round it', (kind, port) => {
    const all = field();
    const g = stationGeometry(port, false, true, 0.5, pier.setback), p = g.getAttribute('position'), corner = [0, 1, 2].map(() => new Vector3());
    for (let i = 0; i < p.count; i++) all.add(point.fromBufferAttribute(p, i), 2, 'the station');
    // A large plate has nothing between its corners, so there it is looked at more closely.
    for (let i = 0; i < g.index!.count; i += 3) {
      const [a, b, c] = corner.map((v, k) => v.fromBufferAttribute(p, g.index!.getX(i + k))), n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 40);
      for (let j = 0; n > 1 && j <= n; j++) for (let k = 0; j + k <= n; k++) all.add(point.set(0, 0, 0).addScaledVector(a, j / n).addScaledVector(b, k / n).addScaledVector(c, 1 - (j + k) / n), 2, 'the station');
    }
    g.dispose();
    const moored = makeMoored(new ShaderMaterial());
    moored.show(port);
    solid(moored.root, all.add, 'a ship that is moored');
    const mine = miningBerth(port);
    if (mine) {
      const yard = makeMiningYard(mine, stationScale(port));
      for (let t = 0; t < shiftSeconds; t += shiftSeconds / 12) {
        yard.update(t);
        solid(yard.root, all.add, 'the mining yard');
      }
      yard.dispose();
    }
    const seen = { at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 };
    for (const { way, flyers, name } of pointRounds(port))
      for (const { ship, behind, port: abeam, up } of flyers) {
        const long = (ship === 'tow' ? hullClasses.mule : pointShips[ship]).metres;
        for (let t = 0; t < way.seconds; t += Math.max(0.25, way.seconds / 900)) {
          follow(way, t - behind, seen);
          for (const d of long > 60 ? [-0.3, 0, 0.3] : [0]) all.add(point.set(d * long, abeam, up).applyQuaternion(seen.turn).add(seen.at), long * 0.27, name);
        }
      }
    for (const { place, boxes } of [...ours[kind.endsWith('/port') ? 'port' : 'way'], ...arms]) for (const box of boxes) expect(all.hits(box, 4).slice(0, 3), 'from ' + place.at).toEqual([]);
    for (const rails of trains) expect(all.hits(rails, 4).slice(0, 3), 'a train').toEqual([]);
  });
  it('is not the Navy, nor the Ring', () => {
    const all = field(), spot = { setXYZW: (_: number, x: number, y: number, z: number) => { point.set(x, y, z); } }, turn = { setXYZW() {} };
    for (const patrol of patrols) for (const ship of patrol.ships) for (let t = 0; t < roundOf(patrol) / patrol.speed; t += 0.5) {
      lap(patrol, ship, t, spot as never, turn as never, 0);
      const { x, y, z } = point;
      // Whichever way along the band the station's own frame looks.
      for (const s of [-1, 1]) all.add(new Vector3(s * x, y + RING_ASIDE.inward, z + RING_ASIDE.north), 110, 'the Navy');
    }
    for (const { place, boxes } of [...ours.port, ...ours.way]) for (const box of boxes) {
      expect(all.hits(box, 20), 'from ' + place.at).toEqual([]);
      for (const [low, high] of Object.values(ringWorks)) expect(box.max.z < low[2] + RING_ASIDE.north || box.max.y < low[1] + RING_ASIDE.inward || box.min.y > high[1] + RING_ASIDE.inward).toBe(true);
    }
  });
});

/** Small, middling and large. */
const solidRocks = regionIds.slice(0, 4).flatMap((region) => rocksIn({ seed: 7 }, region)).map((id) => rockOf(id)!).filter((rock) => rock.solid).sort((a, b) => a.metres - b.metres);
const rocks = [solidRocks[0], solidRocks[solidRocks.length >> 1], solidRocks.at(-1)!].map((rock) => [rock.metres + ' m', rock] as const);
describe('the lanes off a rock', () => {
  it.each(rocks)('run clear of a rock of %s, its slip, its boats and each other', (_name, rock) => {
    const bare = rockForm(rock), on = plots(bare, rock.metres), form = terraced(bare, on), lanes = roadsOff(form, SLIP_REACH).map((place) => ({ place, box: swept(place)[0] }));
    // Only a hull too large for the roads may have a slip that reaches farther, and then the lanes move with it.
    for (const hull of new Set(sizes.map((s) => s.hull))) if (!vast.some((s) => s.hull === hull && s.use === 'freighter')) expect(slipPlace(form, girthOf(companyHull({ hull, use: 'freighter', sound: 100 }, 0.5))).back, hull).toBeLessThanOrEqual(SLIP_REACH);
    const used: Place[] = [];
    for (const { place } of lanes) if (!place.vast && used.every((u) => apart(u, place))) used.push(place);
    expect(used.length).toBeGreaterThanOrEqual(9);
    const wide = lanes.filter(({ place }) => place.vast);
    expect(wide.length).toBeGreaterThanOrEqual(9);
    for (const [i, a] of wide.entries()) for (const b of wide.slice(i + 1)) expect(apart(a.place, b.place) && !a.box.intersectsBox(b.box), [a.place.at, b.place.at].join(' and ')).toBe(true);
    const nearest = Math.min(...lanes.map(({ box }) => box.min.y));
    for (let i = 0; i < 400; i++) {
      const a = i * 2.399, z = 1 - (2 * i + 1) / 400, r = Math.sqrt(1 - z * z);
      expect(form.at(r * Math.cos(a), r * Math.sin(a), z)[1]).toBeLessThan(nearest - 15);
    }
    expect(SLIP_REACH).toBeLessThan(nearest - 15);
    const dot = new Texture(), base = makeBase(form, on, roomScale(rock.metres)), scouts = makeScouts({ ...form, ...overWorks(form, on) }, dot), at = new Vector3();
    base.set({ name: 'Anvil Row', bays: [], people: 12, town: true });
    for (let t = 0; t < 240; t += 1.5) {
      base.turn(t, new Vector3(0, -1, 1).normalize(), 1, false);
      // They come from the ship, which lies before the rock.
      scouts.fly(t, new Vector3(-0.5, -0.82, 0.28).normalize(), false);
      base.root.updateMatrixWorld(true);
      scouts.root.updateMatrixWorld(true);
      for (const root of [base.root, scouts.root]) root.traverse((o) => {
        if (o instanceof InstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); expect(at.setFromMatrixPosition(m.premultiply(o.matrixWorld)).y).toBeLessThan(nearest - 10); }
        else if (o instanceof Mesh) expect(at.setFromMatrixPosition(o.matrixWorld).y).toBeLessThan(nearest - 10);
      });
    }
    base.dispose();
    scouts.dispose();
  });
});

describe('the company at the pier', () => {
  afterEach(() => { showCompany(undefined); showPier(undefined); });
  const ship = (id: string, hull: HullId = 'mule', more: Partial<Caller> = {}): Caller => ({ id, name: 'Ship ' + id, hull, use: hull === 'pelican' ? 'tanker' : 'freighter', sound: 90, ...more });
  const nine = (['mule', 'ox', 'pelican', 'mule', 'ox', 'mule', 'pelican', 'ox', 'cathedral'] as const).map((hull, i) => ship('s' + i, hull));
  it('never touches the guests, the boats or the pier itself, whichever arm Windfall has', () => {
    for (const guests of [{}, { trader: '#40c0ff', courier: '#40c0ff', cutter: '#40c0ff' }, { lighter: '#40c0ff', courier: '#40c0ff' }, { trader: '#40c0ff', lighter: '#40c0ff', courier: '#40c0ff', cutter: '#40c0ff' }]) {
      const berths = pier.make(new ShaderMaterial());
      showPier(() => guests);
      // Each of them comes, lies and goes again within the time looked at.
      const fleet = nine.map((s, i) => ({ ...s, due: 200 + i * 11, left: undefined }));
      const gone = nine.map((s, i) => ({ ...s, left: 420 + i * 11 }));
      for (const arm of merchantArms) {
        for (const [list, from, to] of [[fleet, 20, 330], [gone, 340, 700]] as const) {
          showCompany({ at: () => list, calls: () => 3, now: 0 });
          for (let t = from; t < to; t += 2.5) {
            berths.update(highport, arm, t);
            berths.root.updateMatrixWorld(true);
            const [, ships] = berths.root.children, ours = berths.root.children.at(-2)!;
            const hulls = ours.children.filter((o) => o.name.startsWith('Ship ')).map((o) => ({ name: o.name, box: new Box3().setFromObject(o) }));
            const others: { name: string; box: Box3 }[] = [];
            ships.traverseVisible((o) => { if (o instanceof Mesh) others.push({ name: o.name || o.parent!.name, box: new Box3().setFromObject(o) }); });
            for (const ship of others) for (const rails of trains) if (ship.box.intersectsBox(rails)) throw new Error(`a train meets ${ship.name} at ${t}, Windfall at ${arm}`);
            const { x, y, z } = dockPose(highport, arm, windfallHull.halfBeam);
            others.push({ name: 'Windfall', box: new Box3(new Vector3(x - 72, y - 22, z - 21), new Vector3(x + 72, y + 21, z + 22)) });
            for (const [i, one] of hulls.entries()) {
              for (const other of [...others, ...hulls.slice(i + 1)]) if (one.box.intersectsBox(other.box)) throw new Error(`${one.name} meets ${other.name} at ${t}, Windfall at ${arm}, ${JSON.stringify(Object.keys(guests))}`);
            }
          }
        }
      }
      berths.dispose();
    }
  }, 60_000);
  it('puts a small one at an arm that is free, and her side at the clamp', () => {
    const craft = companyCraft(new MeshBasicMaterial());
    craft.update([ship('a'), ship('b', 'ox')], roads.port, 1000, 0, false, (arm: Arm) => arm !== 'arm-a');
    craft.root.updateMatrixWorld(true);
    const [a, b] = ['a', 'b'].map((id) => craft.craft.get(id)!);
    expect(a.place.arm).toBe('arm-c');
    expect(b.place.arm).toBeUndefined();
    expect(new Box3().setFromObject(a.body).max.y).toBeCloseTo(armContacts['arm-c'][1]);
    // Windfall wants the arm: she goes to another, and nobody is at two.
    craft.yield('arm-c');
    craft.update([ship('a'), ship('b', 'ox')], roads.port, 1001, 0.016, false, (arm: Arm) => arm !== 'arm-c' && arm !== 'arm-a');
    expect(craft.craft.get('a')!.place.arm).toBe('arm-d');
    craft.update([ship('b', 'ox')], roads.port, 1002, 0.016);
    expect([...craft.craft.keys()]).toEqual(['b']);
    craft.dispose();
  });
  it('gives them the places behind Windfall, from where the captain looks first', () => {
    for (const gaze of gazes) {
      const craft = companyCraft(new MeshBasicMaterial()), lamps = craft.root.children[1], camera = new PerspectiveCamera();
      const big = nine.filter((s) => s.hull === 'ox' || s.hull === 'cathedral');
      craft.update(big, roads.port, 1000, 0);
      // From this side of her, and turned with the whole station.
      craft.root.rotation.set(0.4, 1.1, -0.7);
      camera.position.set(0, gaze === 'low' || gaze === 'high' ? -1 : 1, gaze === 'low' || gaze === 'lee' ? 1 : -1).applyEuler(craft.root.rotation);
      camera.lookAt(0, 0, 0);
      const draw = () => lamps.onBeforeRender(undefined as never, undefined as never, camera, undefined as never, undefined as never, undefined as never);
      draw();
      craft.update(big, roads.port, 1001, 0.016);
      const places = () => [...craft.craft.values()].map((c) => c.place);
      expect(places()[0]).toBe(roads.port[gaze][0]);
      for (const [i, a] of places().entries()) for (const b of places().slice(i + 1)) expect(apart(a, b)).toBe(true);
      // A turn of the view afterwards moves nobody.
      const before = places();
      camera.position.negate();
      camera.lookAt(0, 0, 0);
      draw();
      craft.update(big, roads.port, 1002, 0.016);
      expect(places()).toEqual(before);
      craft.dispose();
    }
    expect(gazeOf(0.3, 0.6, -0.7)).toBe('low' satisfies Gaze);
  });
  it('can be picked where she is in the picture, and two names never lie over each other', () => {
    const craft = companyCraft(new MeshBasicMaterial()), camera = new PerspectiveCamera(48, 1440 / 900, 1, 20_000);
    camera.up.set(0, 0, 1);
    camera.position.set(-182, -298, 324);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    craft.update(nine, roads.port, 1000, 0);
    craft.root.updateMatrixWorld(true);
    const hits = craft.spots(camera, 1440, 900, (id) => id), at = new Vector3();
    expect(new Set(hits.map((h) => h.id)).size).toBeGreaterThan(5);
    for (const [id, one] of craft.craft) {
      at.copy(one.now).applyMatrix4(camera.matrixWorldInverse);
      if (at.z > 0) continue;
      const { x, y } = new Box3().setFromObject(one.body).getCenter(at).project(camera);
      const hull = hits.find((h) => h.id === id)!;
      expect(Math.abs(hull.x - x * 720)).toBeLessThan(hull.w / 2);
      expect(Math.abs(hull.y + y * 450)).toBeLessThan(hull.h / 2);
    }
    const names = hits.filter((h, i) => hits.findIndex((o) => o.id === h.id) !== i);
    for (const [i, a] of names.entries()) for (const b of names.slice(i + 1)) expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2).toBe(true);
    craft.dispose();
  });
  it('draws nine of them in few draws, and gives back what they took', () => {
    const craft = companyCraft(new MeshBasicMaterial());
    craft.update(nine, roads.port, 1000, 0);
    let draws = 0, corners = 0;
    craft.root.traverse((o) => { if ((o as Mesh).geometry) { draws++; corners += (o as Mesh).geometry.getAttribute('position').count; } });
    expect(craft.craft.size).toBe(9);
    // Boards, what moves, flames, lamps and names.
    expect(draws).toBeLessThanOrEqual(9 + 5);
    expect(corners, 'corners').toBeLessThan(95_000);
    // From afar a hull goes without her small things: see onBeforeRender in company-craft.ts.
    const plain = [...craft.craft.values()].reduce((sum, { shape }) => sum + shape.plain / 3, 0);
    expect(plain, 'triangles of the hulls from afar').toBeLessThan(45_000);
    craft.clear();
    expect(craft.root.children.length).toBe(5);
    craft.dispose();
  });
});

describe('the hands of the port', () => {
  const ship = (id: string, hull: HullId, more: Partial<Caller> = {}): Caller => ({ id, name: id, hull, use: 'freighter', sound: 90, ...more });
  const seen = (mesh: InstancedMesh) => Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return new Vector3().setFromMatrixPosition(m); });
  it('keep to the lane of the ship they load, and never touch her', () => {
    const craft = companyCraft(new MeshBasicMaterial()), hands = portHands(new MeshBasicMaterial()), [pods, tugs] = hands.root.children as InstancedMesh[];
    const list = [ship('a', 'ox', { left: 500 }), ship('b', 'mule', { left: 90_000 }), ship('c', 'cathedral', { left: 90_000 })];
    for (let t = 0; t < 700; t += 1) {
      craft.update(list, roads.port, t, 1, false, () => false);
      hands.update({ craft, seconds: t, clock: t, dt: 1, still: false });
      craft.root.updateMatrixWorld(true);
      const hulls = [...craft.craft.values()].map((one) => ({ box: new Box3().setFromObject(one.body), lane: swept(one.place)[0], small: one.ship.hull !== 'cathedral' }));
      for (const at of [...seen(pods), ...seen(tugs)]) {
        // Far out the lanes go on, and the boxes of this test do not.
        if (at.x > 4000) continue;
        const own = hulls.find(({ lane }) => lane.clone().expandByScalar(12).containsPoint(at));
        expect(own?.small, at.toArray().map(Math.round).join()).toBe(true);
        expect(own!.box.distanceToPoint(at)).toBeGreaterThan(4);
      }
    }
    // Hers was loaded and she is gone. The other's is not, and nobody fits beside the largest.
    expect(craft.craft.has('a')).toBe(false);
    expect(tugs.count).toBe(2);
    expect(pods.count).toBeGreaterThan(10);
    hands.dispose();
    craft.dispose();
  });
  it('run more trains where more of our lines call, in few draws', () => {
    const craft = companyCraft(new MeshBasicMaterial()), hands = portHands(new MeshBasicMaterial()), [pods, tugs] = hands.root.children as InstancedMesh[], camera = new PerspectiveCamera();
    const run = (calls: number, seconds = 30, still = false) => hands.update({ craft, seconds, clock: 1, dt: 0.1, still, calls, sparks: [[0, 200, 0]] });
    run(3);
    // Nobody knows yet from which side they will be seen.
    expect(pods.count).toBe(0);
    camera.position.set(0, -1, 1);
    camera.lookAt(0, 0, 0);
    craft.root.children[1].onBeforeRender(undefined as never, undefined as never, camera, undefined as never, undefined as never, undefined as never);
    craft.update([], roads.port, 1, 0);
    const trains = [0, 1, 3, 9].map((calls) => { run(calls); return tugs.count; });
    expect(trains).toEqual([1, 2, 4, 4]);
    expect(hands.root.children.length).toBe(3);
    expect(pods.geometry.index!.count * pods.count + tugs.geometry.index!.count * tugs.count).toBeLessThan(60_000);
    for (const at of seen(pods)) expect([at.y, at.z]).toEqual([...tracks.low]);
    hands.dispose();
    craft.dispose();
  });
  it('weld on what stands still, and most of all in a yard', () => {
    for (const [, port] of stations) {
      const g = stationGeometry(port, false, true, 0.5, pier.setback), many = torchesAt(port), at = torches(g, many);
      expect(at.length).toBe(many);
      expect(torches(g, many)).toEqual(at);
      g.dispose();
    }
    expect(torchesAt(highport)).toBeGreaterThan(10);
    // Each of them rests, and each of them works.
    for (let n = 0; n < 16; n++) {
      const lit = Array.from({ length: 400 }, (_, i) => spit(i * 0.1, n));
      expect(lit.some(Boolean) && !lit.every(Boolean)).toBe(true);
    }
  });
});

describe('when they are seen', () => {
  it('is at the berth at the second she is due, and off it at the second she leaves', () => {
    const { step } = passages(), one = [{ id: 'a', due: 1000 }];
    expect(step(one, 1000 - PLAIN - 1, 0).size).toBe(0);
    let before = Infinity;
    for (let t = 1000 - PLAIN; t < 1000; t += 0.5) {
      const { out, way } = step(one, t, 0.5).get('a') ?? { out: 1, way: 'in' };
      expect(way).toBe('in');
      expect(out).toBeLessThanOrEqual(before);
      before = out;
    }
    expect(before).toBeLessThan(0.01);
    expect(step(one, 1000, 0.5).get('a')).toMatchObject({ way: 'lies', out: 0 });
    const leaves = [{ id: 'a', left: 5000 }];
    expect(step(leaves, 4999.5, 1).get('a')!.way).toBe('lies');
    for (let t = 5000; t < 5000 + PLAIN * 2; t += 0.5) step(leaves, t, 0.5);
    expect(step(leaves, 5400, 1).size).toBe(0);
  });
  it('takes as long to look at when a day goes by in a second', () => {
    const { step } = passages(), DAY = 86_400, due = 40 * DAY, one = [{ id: 'a', due }];
    let first: number | undefined;
    for (let t = 0, real = 0; t < due; t += DAY / 60, real += 1 / 60) if (step(one, t, 1 / 60).get('a')?.way === 'in') first ??= real;
    expect(40 - first!).toBeGreaterThan(FAST - 0.5);
    expect(40 - first!).toBeLessThan(FAST + 0.5);
    expect(step(one, due, 1 / 60).get('a')!.out).toBe(0);
    // She left, and a clock that runs faster later on does not bring her back.
    const off = [{ id: 'a', left: due + 1 }];
    for (let t = due; t < due + 400; t += 2) step(off, t, 1);
    expect(step(off, due + 401, 1).size).toBe(0);
    expect(step(off, due + 401 + DAY, 0.016).size).toBe(0);
  });
  it('goes on leaving when a skip ends, and waits when the clock that kept time is stopped', () => {
    const { step } = passages(), DAY = 86_400, one = [{ id: 'a', left: DAY }];
    let t = 0;
    for (; t < DAY * 1.5; t += DAY / 60) step(one, t, 1 / 60);
    expect(step(one, t, 1 / 60).get('a')!.way).toBe('out');
    for (let real = 0; real < FAST; real += 0.1) step(one, t, 0.1);
    expect(step(one, t, 0.1).size).toBe(0);
    const plain = passages();
    for (let s = 990; s <= 1040; s++) plain.step([{ id: 'b', left: 1000 }], s, 1);
    const { out } = plain.on.get('b')!;
    for (let i = 0; i < 100; i++) plain.step([{ id: 'b', left: 1000 }], 1040, 0.1);
    expect(plain.on.get('b')!.out).toBe(out);
  });
  it('leaps with the clock and never jumps back', () => {
    const { step } = passages(), one = [{ id: 'a', due: 50_000 }];
    step(one, 0, 0);
    // A skip of half a day: she comes in sight and gets nearer all the time.
    let before = 2;
    for (let t = 0; t < 50_000; t += 700) { const a = step(one, t, 1 / 60).get('a'); if (a) { expect(a.out).toBeLessThanOrEqual(before); before = a.out; } }
    expect(step(one, 50_001, 1 / 60).get('a')!.way).toBe('lies');
    // Straight over it in one leap.
    const over = passages();
    over.step(one, 0, 0);
    expect(over.step(one, 90_000, 0.016).get('a')!.way).toBe('lies');
  });
  it('is there or is not, for who wants nothing to move', () => {
    const { step } = passages();
    expect(step([{ id: 'a', due: 100 }], 99, 0, true).size).toBe(0);
    expect(step([{ id: 'a', due: 100 }], 100, 0, true).get('a')).toMatchObject({ way: 'lies', out: 0 });
    expect(step([{ id: 'a', left: 200 }], 200, 0, true).size).toBe(0);
  });
  it('is not before the tug has brought her', () => {
    const { step } = passages();
    expect(step([{ id: 'a', due: 100, tow: true }], 99, 0).size).toBe(0);
    expect(step([{ id: 'a', due: 100, tow: true }], 101, 1).size).toBe(1);
  });
});

describe('the colours of the company', () => {
  it('are on every hull that flies for us, with her bells found and her name on both sides', () => {
    for (const hull of hullIds) {
      const plain = companyHull({ hull, sound: 60 }), ours = companyHull({ hull, use: 'freighter', sound: 60 });
      expect(ours.getAttribute('color').array).not.toEqual(plain.getAttribute('color').array);
      const bells = bellsOf(ours);
      expect(bells.length, hull).toBeGreaterThan(0);
      ours.computeBoundingBox();
      for (const [x, y, , r] of bells) {
        expect(y).toBeCloseTo(ours.boundingBox!.min.y);
        expect(Math.abs(x) + r).toBeLessThanOrEqual(ours.boundingBox!.max.x + 1);
      }
      const boards = nameBoards('Patient Margaret', ours)!;
      boards.computeBoundingBox();
      expect(boards.boundingBox!.max.y).toBeLessThan(ours.boundingBox!.max.y);
      expect(boards.boundingBox!.max.x).toBeGreaterThan(5);
      expect(nameBoards('星', ours)).toBeUndefined();
    }
  });
});

describe('the first of them is seen off', () => {
  const ports = [...stations].filter(([kind]) => kind.endsWith('/port')), berths = pier.make(new ShaderMaterial());
  const arms = (berths.root.children[0] as Mesh).geometry.getAttribute('position');
  afterAll(() => berths.dispose());
  it('from a place where nothing stands, and nothing stands between', () => {
    const windfall = new Box3(new Vector3(-75, -34, -21), new Vector3(75, 34, 23)), eye = new Vector3(), to = new Vector3(), at = new Vector3();
    const bad = new Map<string, string>();
    for (const [kind, port] of ports) {
      const all = field(), g = stationGeometry(port, false, true, 0.5, pier.setback), p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) all.add(point.fromBufferAttribute(p, i), 2, 'the station');
      for (let i = 0; i < arms.count; i++) all.add(point.fromBufferAttribute(arms, i), 1, 'the pier');
      g.dispose();
      const she = dockPose(port, 'arm-a', windfallHull.halfBeam);
      for (const gaze of gazes) for (const { hull, long, beam, deep } of sizes) for (const place of fitsArm(long, beam, deep) ? [...piers.filter(seenOffAt), roads.port[gaze][0]] : [roads.port[gaze][0]]) {
        const stern = place.arm ? place.at[0] - long / 2 : place.at[0];
        const mid: [number, number, number] = [stern + long / 2 - she.x, place.at[1] - (place.arm ? beam / 2 : 0) - she.y, place.at[2] - she.z];
        for (const seconds of [150, 8]) {
          const shot = castOff({ ship: { id: 'a', name: 'A', hull, sound: 100 }, at: mid, long, gaze, out: 0, seconds });
          for (let t = 0; t <= shot.frames.at(-1)!.t - shot.out; t += 2) {
            const pose = poseIn(shot, t), round = (pose.round * Math.PI) / 180, rise = (pose.rise * Math.PI) / 180;
            to.set(...pose.at);
            // A wide window: how far off the eye is for the span it is to show.
            eye.set(Math.cos(round) * Math.cos(rise), Math.sin(round) * Math.cos(rise), Math.sin(rise)).multiplyScalar(pose.span * 1.15).add(to);
            for (let k = 0; k <= 5; k++) {
              at.copy(eye).lerp(to, (k / 5) * 0.7);
              const box = new Box3().setFromCenterAndSize(at, new Vector3(6, 6, 6));
              const hit = windfall.distanceToPoint(at) < 6 ? 'Windfall' : all.hits(box.translate(new Vector3(she.x, she.y, she.z)), 3)[0];
              if (hit) bad.set([kind, gaze, hull, seconds, place.arm ?? 'roads'].join(' '), `${hit} at ${t} s, ${k}`);
            }
          }
        }
      }
    }
    expect([...bad].slice(0, 30), String(bad.size)).toEqual([]);
  });
});
