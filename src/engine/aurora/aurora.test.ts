import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, ShaderMaterial, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { makeDrill } from './drill';
import { eagleGeometry } from './eagles';
import { makeFlightDeck } from './flight-deck';
import { petrelGeometry } from './petrel';
import {
  initialFlights,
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
import { driveOffsets, launchTubes, metresPerUnit, section, sides } from './shell';

it('keeps the Explorer silhouette and scale across the flight and chart meshes', () => {
  expect(236 * metresPerUnit).toBeCloseTo(1477);
  expect(2 * section(-66).w * metresPerUnit).toBeCloseTo(500, -1);
  expect(section(12).w).toBeLessThan(section(65).w);
  expect(driveOffsets).toHaveLength(4);
  for (const [geometry, limit] of [
    [explorerGeometry(), 45000],
    [explorerSymbol(), 2500],
    [eagleGeometry(), 650],
    [petrelGeometry(), 3000],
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

it('leaves both fighter alleys open all the way to the parking pads', () => {
  const vessel = new Mesh(explorerGeometry(), new MeshBasicMaterial({ side: DoubleSide }));
  const deck = makeFlightDeck(new ShaderMaterial({ side: DoubleSide }), new Texture());
  deck.update(initialFlights(), 1);
  vessel.add(deck.root);
  vessel.updateMatrixWorld(true);
  const probe = new Raycaster();
  for (const s of sides) {
    for (const x of [42, 51.85, 61.7, 71.55]) {
      probe.set(new Vector3(x, s * 15.4, 24), new Vector3(0, 0, -1));
      const hit = probe.intersectObjects([vessel, ...deck.fighters.map((f) => f.lift.platform)], false)[0];
      expect(hit.point.z).toBeCloseTo(6.78, 2);
    }
  }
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
      if (outbound && i < 72) {
        const { escort, lift } = deck.fighters[0];
        expect(escort.root.position.z - lift.platform.position.z).toBeCloseTo(1);
      }
    }
    expect(ships.filter((s) => s.position.z < 8)).toHaveLength(outbound ? 4 : 8);
  }
  expect(separation).toBeGreaterThan(8 * 2 * 0.52);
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
        if (p.z < 13) {
          expect(p.y).toBeCloseTo(side * 5.8);
          expect(p.x).toBeCloseTo(21.3);
          expect(p.gear).toBeGreaterThan(0.88);
          expect(p.z - 1.868 + 0.895 * (1 - p.gear)).toBeGreaterThanOrEqual(3.68);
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
  expect(deckLoad(flights)).toEqual({ eagles: 6, leadEagle: true, secondEagle: false, petrels: 1, leadPetrel: false });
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

it('fires four quads in open space and keeps the station side clear when docked', () => {
  expect(turrets).toHaveLength(4);
  expect(muzzles).toHaveLength(4);
  const drill = makeDrill(new Texture());
  expect(drill.update(0.01, false, false)).toBe(false);
  drill.start();
  expect(drill.update(0.4, true, false)).toBe(true);
  const banks = drill.battery.children;
  expect(banks.filter((b) => b.visible).map((b) => b.position.y)).toEqual([-14, -14]);
  expect(drill.update(0.02, false, false)).toBe(true);
  expect(banks.every((b) => b.visible)).toBe(true);
  expect(drill.update(2, false, false)).toBe(false);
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
