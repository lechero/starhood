import {
  Box3,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  ShaderMaterial,
  Texture,
  Triangle,
  Vector3,
  type Object3D,
} from 'three';
import { expect, it } from 'vitest';
import { training, weapons, drillDuration, drillReport, patterns, launchAt } from './exercise';
import { roundGeometry } from './ordnance';
import { lanes, roundState } from './ordnance-flight';
import { makeDrill } from './drill';
import { parse, safeParse } from 'valibot';
import { gridSchema, initialGrid } from '../../lib/flight/aurora/grid';
import { fighters } from '../capitals';
import {
  apronDeck,
  apronX,
  apronY,
  breech,
  deckScale,
  fighterDeck,
  fighterPadZ,
  lift,
  liftTop,
  shuttlePadZ,
  parking,
  tubeBore,
  tubeNumber,
} from './airframes';
import { eagleGeometry } from './eagles';
import { plantLights } from './power-lights';
import { BattleField } from '../battle-field';
import { physicsStep } from './flight-physics';
import { plasmaFoot, plasmaPorts } from './launchers';
import { railState, releaseTime } from './catapult';
import { Sortie, transfer } from './live-sortie';
import { laneStagger } from './squadrons';
import { makeFlightDeck } from './flight-deck';
import { petrelGeometry } from './petrel';
import {
  initialFlights,
  securedFlights,
  atBerth,
  readyToDepart,
  recoverFlight,
  dispatchFlight,
  deckLoad,
  duration,
  eaglePose,
  petrelPose,
  advanceFlight,
  localTime,
  flightStage,
} from './sortie';
import { explorerGeometry, explorerSymbol, muzzles, turrets } from './fittings';
import { HullBuilder } from './mesh';
import { hullNumber, letterHeight, lettering, registry } from './paint';
import { driveOffsets, launchTubes, metresPerUnit, plating, section, sides, skin } from './shell';

it('keeps the Explorer silhouette and scale across the flight and chart meshes', () => {
  for (const hull of [explorerGeometry(), explorerGeometry(true), explorerSymbol()]) {
    hull.computeBoundingBox();
    const size = hull.boundingBox!.getSize(new Vector3()).multiplyScalar(metresPerUnit);
    expect(size.x).toBeCloseTo(1477, 2);
    expect(size.y).toBeCloseTo(500, 2);
    hull.dispose();
  }
  expect(2 * section(-54).w * metresPerUnit).toBeCloseTo(500, 6);
  expect(section(12).w).toBeLessThan(section(65).w);
  expect(driveOffsets).toHaveLength(4);
  for (const [geometry, limit] of [
    [explorerGeometry(), 45000],
    [explorerSymbol(), 2500],
    // Close up, then as she flies off the deck. A parked row draws the same airframe through fewer points.
    [eagleGeometry(), 30000],
    [eagleGeometry(false, 0.65), 16000],
    [eagleGeometry(false, 0.45), 6500],
    [petrelGeometry(), 15000],
  ] as const) {
    const { position, normal, color, glow } = geometry.attributes;
    expect(geometry.index!.count / 3).toBeLessThan(limit);
    for (const a of [position, normal, color, glow]) {
      expect(a.count).toBe(position.count);
      expect(a.array.every(Number.isFinite)).toBe(true);
    }
    expect(geometry.index!.array.every((i) => i < position.count)).toBe(true);
  }
});

it('loads pre-refit saves with Eagles and keeps the larger Falcon out of the tube system', () => {
  const legacy = { ...initialGrid(), wing: undefined };
  expect(parse(gridSchema, legacy).wing).toBe('eagle');
  expect(safeParse(gridSchema, { ...legacy, wing: 'falcon' }).success).toBe(false);
  const deck = makeFlightDeck(new ShaderMaterial(), new Texture());
  for (const model of ['corinari', 'takaran', 'eagle'] as const) {
    const state = parse(gridSchema, { ...legacy, wing: model });
    deck.update(securedFlights, 1, state.wing);
    for (const { escort, spare } of deck.fighters) {
      expect(escort.root.name.toLowerCase()).toContain(model);
      expect(spare.root.name).toBe('Reserve ' + escort.root.name);
      expect(escort.root.children.slice(2, 6).every((p) => p.visible === (model === 'eagle'))).toBe(true);
      expect((escort.root.children[0] as Mesh).geometry).toBe((spare.root.children[0] as Mesh).geometry);
    }
  }
  deck.dispose();
});

// Only measure solid geometry, excluding billboards, exhaust and lights.
function airframeBounds(object: Object3D) {
  const box = new Box3();
  object.updateWorldMatrix(true, true);
  object.traverseVisible((child) => {
    if (!(child instanceof Mesh) || child.material.transparent) return;
    const points = child.geometry.attributes.position;
    for (let i = 0; i < points.count; i++)
      box.expandByPoint(new Vector3().fromBufferAttribute(points, i).applyMatrix4(child.matrixWorld));
  });
  return box;
}

it('holds catalog length through refits, launch and recovery, with the feet on the metal', () => {
  const deck = makeFlightDeck(new ShaderMaterial(), new Texture());
  for (const type of ['eagle', 'corinari', 'takaran'] as const) {
    const length = fighters.find((f) => f.hull === type)!.span;
    deck.update(securedFlights, 1, type);
    for (const { escort, spare } of deck.fighters)
      for (const craft of [escort, spare]) {
        const box = airframeBounds(craft.root);
        expect((box.max.x - box.min.x) * metresPerUnit).toBeCloseTo(length, 4);
        expect(box.min.z).toBeCloseTo(fighterDeck, 5);
      }
    for (const outbound of [false, true]) {
      const flight = { outbound, time: 4.8, paused: true };
      deck.update({ ...securedFlights, eagles: flight }, 0.6, type);
      for (const { escort } of deck.fighters) expect(escort.root.scale.x).toBeCloseTo(deckScale(type), 6);
    }
  }
  for (const { ship } of deck.shuttles) {
    const box = airframeBounds(ship.root);
    expect((box.max.x - box.min.x) * metresPerUnit).toBeCloseTo(42, 4);
    expect(box.min.z).toBeCloseTo(apronDeck, 5);
  }
  deck.dispose();
});

it.each(['eagle', 'corinari', 'takaran'] as const)('clears the launch lane with the %s rigged', (type) => {
  const deck = makeFlightDeck(new ShaderMaterial(), new Texture());
  for (const lead of [true, false]) {
    const tube = launchTubes[lead ? 0 : 1];
    // The moment the catapult carries the airframe across the middle of her
    // tube's door, found on the reel: the stroke only ever runs forward.
    let before = 0.3,
      after = 0.5;
    for (let i = 0; i < 30; i++) {
      const t = (before + after) / 2;
      if (eaglePose(1, lead, t, true, type).x < tube.x) before = t;
      else after = t;
    }
    const time = before * 9 + (lead ? 0 : 2);
    deck.update({ ...securedFlights, eagles: { outbound: true, time, paused: false } }, 1, type);
    for (const fighter of deck.fighters.filter((f) => f.lead === lead)) {
      const box = airframeBounds(fighter.escort.root);
      expect(fighter.escort.root.visible).toBe(true);
      expect(box.min.x).toBeLessThan(tube.x);
      expect(box.max.x).toBeGreaterThan(tube.x);
      expect(box.min.y).toBeGreaterThan(fighter.side * tube.y - 1.2);
      expect(box.max.y).toBeLessThan(fighter.side * tube.y + 1.2);
      expect(box.min.z).toBeGreaterThan(tube.floor);
      expect(box.max.z).toBeLessThan(tube.z + 1.2);
    }
  }
  deck.dispose();
});

// The attached craft travels in a straight line. Sweep the entire folded
// bounding box, including the tail and wing tips, against actual triangles.
// Sampling the centre of the slot alone misses both solid end walls.
function obstruction(mesh: Mesh, box: Box3) {
  mesh.updateWorldMatrix(true, false);
  const { index, attributes } = mesh.geometry;
  const triangle = new Triangle();
  const point = (v: Vector3, i: number) =>
    v.fromBufferAttribute(attributes.position, index!.getX(i)).applyMatrix4(mesh.matrixWorld);
  for (let i = 0; i < index!.count; i += 3) {
    point(triangle.a, i);
    point(triangle.b, i + 1);
    point(triangle.c, i + 2);
    if (box.intersectsTriangle(triangle)) return triangle.getMidpoint(new Vector3());
  }
}

it.each(['eagle', 'corinari', 'takaran'] as const)(
  'has an unobstructed passage for the folded %s from breech to free flight',
  (wing) => {
    const material = new MeshBasicMaterial();
    const vessel = new Mesh(explorerGeometry(false, true), material);
    const deck = makeFlightDeck(material, new Texture());
    const flight = new Sortie('eagles', wing, true, new BattleField());
    for (const second of [false, true]) {
      // The launch controller has started the stroke. The other tube
      // stays closed, including during individual Admiral launches.
      const eagles = flight.advance((second ? laneStagger : 0) + transfer + releaseTime / 2 - flight.elapsed);
      deck.update({ ...securedFlights, eagles }, 1, wing);
      for (const { escort, side, lead, door } of deck.fighters) {
        if (lead === second) continue;
        // Folded on the catapult, and in sight down the tube.
        expect(flight.member(side, second).stage).toBe('Catapult');
        expect(escort.root.visible).toBe(true);
        const box = airframeBounds(escort.root).expandByScalar(0.02);
        expect(box.isEmpty()).toBe(false);
        const start = railState(side, second, 0).position[0] / metresPerUnit;
        const end = railState(side, second, releaseTime).position[0] / metresPerUnit;
        box.min.x += start - escort.root.position.x;
        const waiting = box.clone();
        box.max.x += end - escort.root.position.x;
        expect(obstruction(vessel, box), escort.root.name).toBeUndefined();
        for (const other of deck.fighters) {
          other.door.update(other.door === door ? 0.32 : 0);
          expect(obstruction(other.door.door, box), other.door.door.name).toBeUndefined();
        }
        for (let i = 0; i <= 16; i++) {
          door.update(0.2 + i * 0.005);
          expect(obstruction(door.door, waiting), door.door.name).toBeUndefined();
        }
      }
    }
    deck.dispose();
    vessel.geometry.dispose();
    material.dispose();
  },
);

it.each(['eagle', 'corinari', 'takaran'] as const)(
  'keeps live %s launches clear of the plasma mounts in all four lanes',
  (wing) => {
    const deck = makeFlightDeck(new ShaderMaterial(), new Texture());
    const flight = new Sortie('eagles', wing, true, new BattleField());
    const passed = new Set<string>();
    let margin = Infinity;
    // At release the nose is already alongside the turntable. Follow the
    // rendered airframe through the first bank until its tail clears the gun.
    while (flight.elapsed < 30 && passed.size < flight.members.length) {
      const eagles = flight.advance(physicsStep);
      deck.update({ ...securedFlights, eagles }, 1, wing);
      for (const { escort, lead, side } of deck.fighters) {
        const unit = flight.member(side, !lead);
        if (unit.stage !== 'Clear bow' || passed.has(unit.name)) continue;
        const gun = plasmaPorts.find((p) => p.side === side)!;
        const box = airframeBounds(escort.root);
        expect(box.isEmpty()).toBe(false);
        if (box.min.x > gun.x) passed.add(unit.name);
        const inboard = side > 0 ? box.min.y : -box.max.y;
        margin = Math.min(margin, inboard - Math.abs(gun.y) - plasmaFoot);
      }
    }
    deck.dispose();
    expect(passed.size).toBe(4);
    expect(margin * metresPerUnit).toBeGreaterThan(3);
  },
);

it('opens the four lane doors before release and closes them behind the departing fighters', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const vessel = new Mesh(explorerGeometry(false, true), material);
  const deck = makeFlightDeck(material, new Texture());
  const probe = new Raycaster();
  for (const { door, side, lead } of deck.fighters) {
    const tube = launchTubes[lead ? 0 : 1];
    // Sound the lane from above. The lead reaches its floor only while the
    // door is drawn back under the deck.
    for (const t of [0, 0.32, 0.37, 0.52]) {
      door.update(t);
      door.root.updateMatrixWorld(true);
      for (const dy of [-0.5, 0, 0.5]) {
        const y = side * tube.y + dy;
        probe.set(new Vector3(tube.x, y, 30), new Vector3(0, 0, -1));
        const first = probe.intersectObjects([vessel, door.root], true).find((hit) => hit.object.visible)!;
        if (t === 0 || t === 0.52) expect(first.point.z).toBeCloseTo(plating(tube.x, y), 0);
        else expect(first.point.z - tube.floor).toBeLessThan(0.1);
      }
    }
    expect(plating(tube.x, tube.y) - tube.floor).toBeGreaterThan(1);
  }
  deck.dispose();
  vessel.geometry.dispose();
  material.dispose();
});

it('bores four numbered launch tubes on one level, each roofed from its airlock to a staggered door', () => {
  // Sheet six: 1 and 2 to port, 3 and 4 to starboard, the outboard tube first.
  const order = [
    [1, false],
    [1, true],
    [-1, false],
    [-1, true],
  ] as const;
  expect(order.map(([side, lead]) => tubeNumber(side, lead))).toEqual([1, 2, 3, 4]);
  const [inboard, outboard] = launchTubes;
  expect(outboard.floor).toBe(inboard.floor);
  expect(outboard.z).toBe(inboard.z);
  // The crown falls away outboard, so a level tube breaks out further aft there.
  expect(outboard.x).toBeLessThan(inboard.x - 2);
  for (const tube of launchTubes) {
    expect(tube.door.aft[1]).toBeLessThan(tube.door.aft[0]);
    expect(tube.door.fore[1]).toBeLessThan(tube.door.fore[0]);
    for (const i of [0, 1]) {
      // The laid plating is within a few centimetres of the drawn crown.
      expect(plating(tube.door.aft[i], tube.walls[i])).toBeCloseTo(tubeBore.roof, 2);
      expect(plating(tube.door.fore[i], tube.walls[i])).toBeCloseTo(tubeBore.floor, 2);
      // From airlock door to tube door is some sixty to a hundred metres.
      const length = (tube.door.fore[i] - breech) * metresPerUnit;
      expect(length).toBeGreaterThan(55);
      expect(length).toBeLessThan(105);
    }
  }
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const vessel = new Mesh(explorerGeometry(false, true), material);
  const probe = new Raycaster();
  const first = (from: Vector3, to: Vector3) => {
    probe.set(from, to.clone().sub(from).normalize());
    return probe.intersectObject(vessel)[0]?.point;
  };
  for (const side of sides)
    for (const tube of launchTubes) {
      const y = side * tube.y;
      // Armor lies over the launch airlock and over the bore abaft the door.
      const mouth = Math.min(...tube.door.aft);
      for (const x of [breech, (breech + mouth) / 2, mouth - 0.3]) {
        expect(first(new Vector3(x, y, 30), new Vector3(x, y, 0)).z).toBeCloseTo(plating(x, tube.y), 0);
        const roof = first(new Vector3(x, y, tube.z), new Vector3(x, y, 30));
        expect(roof.z).toBeGreaterThan(tube.z + 0.9);
        expect(roof.z).toBeLessThan(tubeBore.roof);
      }
      // Under the open door there is only the floor.
      expect(first(new Vector3(tube.x, y, 30), new Vector3(tube.x, y, 0)).z).toBeLessThan(tube.floor + 0.1);
      // A wall stands on either hand, the one between the pair included.
      for (const [i, wall] of tube.walls.entries()) {
        const out = first(new Vector3(breech, y, tube.z), new Vector3(breech, side * (wall + (i ? 3 : -3)), tube.z));
        expect(Math.abs(Math.abs(out.y) - wall)).toBeLessThan(0.1);
      }
    }
  vessel.geometry.dispose();
  material.dispose();
});

it('letters the registry and the hull number on clear crown plating', () => {
  expect(registry).toBe('UES-AURORA-CV-01');
  expect(registry.endsWith(hullNumber)).toBe(true);
  const hull = explorerGeometry(),
    at = hull.attributes.position;
  const runs = [
    [lettering.registry, registry.length],
    [lettering.number, hullNumber.length],
  ] as const;
  // The registry lies abaft the waist and the number ahead of it.
  expect(lettering.registry.x + lettering.registry.length / 2).toBeLessThan(0);
  expect(lettering.number.x - lettering.number.length / 2).toBeGreaterThan(0);
  for (const [run, letters] of runs) {
    const half = letterHeight(run, letters) / 2,
      aft = run.x - run.length / 2,
      fore = run.x + run.length / 2;
    // The crown is painted and the keel under it is not.
    for (const x of [aft, run.x, fore])
      for (const y of [run.y - half, run.y + half]) {
        expect(plating(x, y)).toBeGreaterThan(run.above + 1);
        expect(plating(x, y, true)).toBeLessThan(run.above - 1);
      }
    // No fitting stands in the run: all that is there is plating.
    let plates = 0;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i),
        y = Math.abs(at.getY(i)),
        z = at.getZ(i);
      if (x < aft || x > fore || Math.abs(y - run.y) > half || z < run.above) continue;
      expect(Math.abs(z - plating(x, y))).toBeLessThan(0.05);
      plates++;
    }
    expect(plates).toBeGreaterThan(0);
  }
  hull.dispose();
});

it('closes the fighter bays under the foredeck and opens a lift shaft down to B deck on each side', () => {
  const bare = new HullBuilder();
  skin(bare);
  const armor = new Mesh(bare.geometry(), new MeshBasicMaterial({ side: DoubleSide }));
  const deck = makeFlightDeck(new ShaderMaterial({ side: DoubleSide }), new Texture());
  deck.update(initialFlights(), 1);
  deck.root.updateMatrixWorld(true);
  const probe = new Raycaster();
  const sound = (x: number, y: number, objects: Object3D[]) => {
    probe.set(new Vector3(x, y, 40), new Vector3(0, 0, -1));
    return probe.intersectObjects(objects, false)[0].point.z;
  };
  const { stands } = parking('eagle');
  expect(stands).toHaveLength(48);
  expect(stands.filter((stand) => stand.flying)).toHaveLength(8);
  // Every stand is roofed, with at least 12 m between the deck and the plating.
  for (const { x, y } of stands) expect(sound(x, y, [armor])).toBeGreaterThan(fighterDeck + 2);
  for (const { platform, side } of new Set(deck.fighters.map((f) => f.lift))) {
    expect(sound(lift.x, side * lift.y, [armor, platform])).toBeCloseTo(liftTop, 1);
    expect(sound(lift.x, side * lift.y, [armor])).toBeCloseTo(0, 1);
    // The platform sits in the plating, no higher than the deck around it.
    for (const dx of sides)
      for (const dy of sides) {
        const rim = plating(lift.x + dx * lift.half, lift.y + dy * lift.half);
        expect(rim).toBeGreaterThanOrEqual(liftTop - 1e-9);
        expect(rim - liftTop).toBeLessThan(1.3);
      }
  }
  deck.dispose();
  armor.geometry.dispose();
});

it('launches through four distinct bow tubes and recovers onto the same pads', () => {
  for (const side of sides)
    for (const lead of [false, true]) {
      const slot = launchTubes[lead ? 0 : 1];
      const out = eaglePose(side, lead, 0.4, true);
      expect(out.x).toBeGreaterThan(slot.x);
      expect(out.y).toBeCloseTo(side * slot.y);
      for (const t of [0, 1]) {
        const a = eaglePose(side, lead, t, true),
          b = eaglePose(side, lead, 1 - t, false);
        expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-6);
        expect(a.spread).toBeCloseTo(b.spread);
        expect(a.gear).toBeCloseTo(b.gear);
      }
    }
});

it('keeps all eight Eagles clear and synchronizes the lifts, gear and chart visibility', () => {
  const deck = makeFlightDeck(new ShaderMaterial(), new Texture());
  const flights = initialFlights();
  const ships = deck.fighters.flatMap((f) => [f.escort.root, f.spare.root]);
  let separation = Infinity;
  for (const outbound of [false, true]) {
    for (let i = 0; i <= 660; i++) {
      flights.eagles = { outbound, time: i / 60, paused: false };
      deck.update(flights, 1);
      const visible = ships.filter((s) => s.visible);
      for (const [j, a] of visible.entries())
        for (const other of visible.slice(j + 1)) {
          separation = Math.min(separation, a.position.distanceTo(other.position));
        }
      // The lead rides the lift from the deck down to its stand level.
      const local = i / 60 / 9;
      if (!outbound && local > 0.72 && local < 0.83) {
        const { escort, lift } = deck.fighters[0];
        expect(escort.root.position.z - 1.575 * escort.root.scale.z).toBeCloseTo(lift.platform.position.z);
      }
    }
    expect(ships.filter((s) => s.position.z < 8)).toHaveLength(outbound ? 4 : 8);
  }
  expect(separation * metresPerUnit).toBeGreaterThan(2 * 23);
  deck.update(flights, 0);
  expect(ships.filter((s) => s.visible)).toHaveLength(4);
  deck.dispose();
});

it('stages the Petrels clear of the turrets and lands both on the same gear contact points', () => {
  for (const side of [-1, 1]) {
    for (const end of [0, 1]) {
      const a = petrelPose(side, end, true),
        b = petrelPose(side, 1 - end, false);
      for (const k of ['x', 'y', 'z', 'yaw', 'bank', 'pitch', 'thrust', 'gear', 'tilt'] as const)
        expect(a[k]).toBeCloseTo(b[k]);
    }
    for (const outbound of [false, true])
      for (let i = 0; i <= 1000; i++) {
        const p = petrelPose(side, i / 1000, outbound);
        if (p.z < apronDeck + 9.3) {
          expect(p.y).toBeCloseTo(side * apronY);
          expect(p.x).toBeCloseTo(apronX);
          expect(p.gear).toBeGreaterThan(0.88);
          const feet = p.z - (1.868 - 0.895 * (1 - p.gear)) * deckScale('petrel');
          expect(feet).toBeGreaterThanOrEqual(apronDeck - 1e-6);
        }
      }
  }
});

it('keeps the two approach lanes apart even when their clocks are scrubbed independently', () => {
  let separation = Infinity;
  for (const side of [-1, 1]) {
    for (const outbound of [false, true])
      for (const leaving of [false, true]) {
        const shuttles = Array.from({ length: 101 }, (_, i) => petrelPose(side, i / 100, leaving));
        for (const lead of [false, true])
          for (let i = 0; i <= 100; i++) {
            const f = eaglePose(side, lead, i / 100, outbound);
            for (const p of shuttles) separation = Math.min(separation, Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z));
          }
      }
  }
  expect(separation).toBeGreaterThan(12);
});

it('staggered departures and landings give the deck plan the actual occupied stands', () => {
  const flights = initialFlights();
  expect(deckLoad(flights)).toMatchObject({ eagles: 4, petrels: 2 });
  flights.eagles = { time: 9, outbound: false, paused: false };
  flights.petrels = { time: 2, outbound: true, paused: false };
  expect(deckLoad(flights)).toEqual({
    eagles: 6,
    out: 2,
    leadEagle: true,
    secondEagle: false,
    petrels: 1,
    leadPetrel: false,
  });
  flights.eagles = { time: 3, outbound: true, paused: false };
  flights.petrels = { time: 10, outbound: false, paused: false };
  expect(deckLoad(flights)).toMatchObject({
    eagles: 6,
    leadEagle: false,
    secondEagle: true,
    petrels: 1,
    leadPetrel: true,
  });
});

it('honors pause and reduced motion and can rejoin a flight without jumping to another path', () => {
  for (const craft of ['eagles', 'petrels'] as const) {
    const parked = initialFlights()[craft];
    const start = dispatchFlight(parked, craft, false);
    const mid = advanceFlight(start, craft, 1.25);
    expect(localTime(mid, craft)).toBeGreaterThan(0);
    expect(localTime(mid, craft, true)).toBe(0);
    expect(dispatchFlight(mid, craft, false)).toBe(mid);
    expect(advanceFlight({ ...mid, paused: true }, craft, 5).time).toBe(mid.time);
    const end = dispatchFlight(parked, craft, true);
    expect(end.time).toBe(duration[craft]);
    expect(advanceFlight(mid, craft, 60)).toEqual(end);
    expect(flightStage(craft, end)).toBe(end.outbound ? 'On station' : 'Secured');
    expect(dispatchFlight(end, craft, true)).toEqual(parked);
  }
});

it('finishes interrupted launches, recalls both groups and waits for the final clamp', () => {
  const fleet = initialFlights();
  fleet.petrels = { time: 1, paused: true, outbound: true };
  expect(readyToDepart(fleet)).toBe(false);
  const step = (dt: number) => {
    for (const c of ['eagles', 'petrels'] as const) fleet[c] = recoverFlight(fleet[c], c, dt);
  };
  step(0.1);
  expect(fleet.petrels).toMatchObject({ outbound: true, paused: false });
  expect(fleet.eagles).toMatchObject({ outbound: false, time: 0 });
  step(12);
  expect(fleet.petrels).toMatchObject({ outbound: false, time: 0 });
  expect(readyToDepart(fleet)).toBe(false);
  fleet.petrels.paused = true;
  step(12.99);
  expect(deckLoad(fleet)).toMatchObject({ eagles: 8, petrels: 2 });
  expect(readyToDepart(fleet)).toBe(false);
  step(0.1);
  expect(fleet).toEqual(securedFlights);
  expect(readyToDepart(fleet)).toBe(true);
  expect(recoverFlight({ outbound: true, time: 0, paused: true }, 'petrels', 0.1)).toEqual(securedFlights.petrels);
});

it('permits launches only at a berth and renders all ten craft on deck in transit', () => {
  expect(atBerth('parked')).toBe(true);
  expect(atBerth('arrived')).toBe(true);
  for (const phase of ['waiting', 'accelerating', 'coasting', 'flipping', 'braking'] as const)
    expect(atBerth(phase)).toBe(false);
  const deck = makeFlightDeck(new ShaderMaterial(), new Texture());
  deck.update(initialFlights(), 1);
  deck.update(securedFlights, 1);
  for (const { escort, spare } of deck.fighters) {
    expect(escort.root.position.z).toBeCloseTo(fighterPadZ('eagle'));
    expect(spare.root.position.z).toBeCloseTo(fighterPadZ('eagle'));
  }
  for (const { ship } of deck.shuttles) expect(ship.root.position.z).toBeCloseTo(shuttlePadZ);
  deck.dispose();
});

it('keeps the dock side cold, articulates the hardware and resets after a drill', () => {
  expect(turrets).toHaveLength(4);
  expect(muzzles).toHaveLength(4);
  const drill = makeDrill(new Texture(), new ShaderMaterial());
  const part = (name: string) => drill.battery.getObjectByName(name)!;
  const play = (weapon: (typeof weapons)[number], time: number, docked = true) =>
    drill.update({ ...training(weapon, false), time }, docked);
  play('Railguns', 0.87);
  expect(part('Quad 1').children[0].position.y).toBeLessThan(0);
  expect(part('Quad 3').rotation.z).toBe(0);
  play('Railguns', 0.87, false);
  for (let i = 1; i <= 4; i++) expect(part('Quad ' + i).rotation.z).not.toBe(0);
  play('Defense', 1.8);
  expect(part('Quad 1').rotation.z).toBe(0);
  expect(part('Mini 1').rotation.z).toBeLessThan(0);
  expect(part('Mini 9').rotation.z).toBe(0);
  play('Torpedoes', 2);
  for (let i = 1; i <= 6; i++) expect(part('Ordnance ' + i).visible).toBe(i <= 3);
  play('Torpedoes', 2, false);
  for (let i = 1; i <= 6; i++) expect(part('Ordnance ' + i).visible).toBe(true);
  play('Missiles', 0.46);
  expect(Math.abs(part('Cell 1').rotation.x)).toBeGreaterThan(1.5);
  expect(part('Cell 4').rotation.x).toBeCloseTo(0);
  play('Missiles', 2);
  const first = part('Ordnance 1').children[0].position.clone();
  play('Missiles', 4);
  play('Missiles', 2);
  expect(part('Ordnance 1').children[0].position).toEqual(first);
  drill.update(undefined, false);
  for (let i = 1; i <= 12; i++) expect(part('Cell ' + i).rotation.x).toBeCloseTo(0);
  for (let i = 1; i <= 12; i++) expect(part('Ordnance ' + i).visible).toBe(false);
  drill.dispose();
});

it('tracks airborne escorts and shuttles without counting spares or recovered craft', () => {
  const deck = makeFlightDeck(new ShaderMaterial(), new Texture());
  const flights = initialFlights();
  const counts = () => [deck.fighters.filter((f) => f.airborne).length, deck.shuttles.filter((f) => f.airborne).length];
  deck.update(flights, 1);
  expect(counts()).toEqual([4, 0]);
  flights.eagles = dispatchFlight(flights.eagles, 'eagles', true);
  flights.petrels = dispatchFlight(flights.petrels, 'petrels', true);
  deck.update(flights, 1);
  expect(counts()).toEqual([0, 2]);
  deck.dispose();
});

it('clears the tube before turning away and finishes every intercept inside the timeline', () => {
  for (const vertical of [true, false]) {
    for (let i = 0; i < (vertical ? 12 : 6); i++) {
      const lane = (vertical ? lanes.Missiles : lanes.Torpedoes)[i];
      const a = roundState(lane, 0);
      const b = roundState(lane, 0.5);
      expect(a.position[1]).toBe(b.position[1]);
      const axis = vertical ? 2 : 0;
      expect(Math.abs(b.position[axis] - a.position[axis])).toBeGreaterThan(lane.spec.length);
      const hit = roundState(lane, lane.impact);
      expect(new Vector3(...hit.position).distanceTo(new Vector3(...a.position))).toBeGreaterThan(500);
      expect(launchAt(i, vertical) + lane.impact + 0.52).toBeLessThan(drillDuration);
    }
  }
  for (const weapon of weapons) expect(training(weapon, true).paused).toBe(true);
});

it('drives rail recoil per barrel and keeps the dock side safe in either pattern', () => {
  const drill = makeDrill(new Texture(), new ShaderMaterial());
  const slider = (bank: number, n: number) => drill.battery.getObjectByName('Rail ' + bank + ' · ' + n)!.position.y;
  const play = { ...training('Railguns', false), time: 0.48 };
  drill.update(play, true);
  const [[, rest]] = muzzles,
    recoiled = rest - 0.25;
  expect(slider(1, 1)).toBeLessThan(recoiled);
  expect(slider(1, 2)).toBe(rest);
  expect(drillReport(play, true).fired).toBe(1);
  const salvo = { ...play, pattern: 'Salvo' as const };
  drill.update(salvo, true);
  expect(drillReport(salvo, true).fired).toBe(8);
  for (let i = 1; i <= 4; i++) {
    expect(slider(1, i)).toBeLessThan(recoiled);
    expect(slider(2, i)).toBeLessThan(recoiled);
    expect(slider(3, i)).toBe(rest);
    expect(slider(4, i)).toBe(rest);
  }
  drill.update({ ...salvo, time: 5.8 }, false);
  drill.update(play, true);
  expect(slider(1, 1)).toBeLessThan(recoiled);
  expect(slider(1, 2)).toBe(rest);
  drill.update(undefined, false);
  expect(slider(1, 1)).toBe(rest);
  drill.dispose();
});

it('counts only the simulated targets in the active sector, including when seeking backward', () => {
  const totals = {
    Flak: [24, 24],
    Plasma: [3, 3],
    Railguns: [24, 6],
    Defense: [64, 64],
    Missiles: [12, 12],
    Torpedoes: [3, 3],
  };
  for (const weapon of weapons)
    for (const pattern of patterns)
      for (const docked of [true, false]) {
        const play = { ...training(weapon, false), pattern };
        const factor = docked || weapon === 'Missiles' ? 1 : 2;
        const [fired, hit] = totals[weapon].map((n) => n * factor);
        expect(drillReport({ ...play, time: drillDuration }, docked)).toEqual({ fired, hits: hit, total: hit });
        expect(drillReport(play, docked)).toEqual({ fired: 0, hits: 0, total: hit });
      }
});

it('uses distinct launch bodies and synchronizes every cell in a salvo', () => {
  const missile = roundGeometry('Missiles'),
    torpedo = roundGeometry('Torpedoes');
  expect(missile.attributes.position.count).not.toBe(torpedo.attributes.position.count);
  for (const g of [missile, torpedo]) {
    for (const a of Object.values(g.attributes)) expect(a.array.every(Number.isFinite)).toBe(true);
    g.dispose();
  }
  const drill = makeDrill(new Texture(), new ShaderMaterial());
  for (const vertical of [true, false]) {
    drill.update({ ...training(vertical ? 'Missiles' : 'Torpedoes', false), time: 0.5, pattern: 'Salvo' }, true);
    for (let i = 0; i < 12; i++) {
      const body = drill.battery.getObjectByName('Ordnance ' + (i + 1))!;
      expect(body.visible).toBe(i < (vertical ? 12 : 3));
      if (body.visible) expect(body.children[0].children[vertical ? 0 : 1].visible).toBe(true);
    }
  }
  drill.dispose();
});

it('writes the power-light zones as GLSL that compiles', () => {
  // The zones are printed from the fittings. A negative height once came
  // out as "p.z--0.65" and the ship stopped drawing.
  expect(plantLights).not.toMatch(/[-+]\s*-\d/);
  expect(plantLights).not.toMatch(/NaN|undefined|Infinity/);
  // GLSL ES 1.0 has no implicit conversion, so every number carries a point.
  for (const [number] of plantLights.matchAll(/(?<![\w.])\d+(?![\w.])/g)) expect.fail('integer literal ' + number);
});
