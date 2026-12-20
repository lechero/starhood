import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, ShaderMaterial, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { training, weapons, drillDuration, drillReport, patterns } from './exercise';
import { trajectory, launchAt, flightTime, projectile } from './ordnance';
import { makeDrill } from './drill';
import { parse, safeParse } from 'valibot';
import { gridSchema, initialGrid } from '../../lib/flight/aurora/grid';
import { interceptorGeometry } from './interceptors';
import { eagleGeometry } from './eagles';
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
import { driveOffsets, launchTubes, metresPerUnit, section, sides } from './shell';

it('keeps the Explorer silhouette and scale across the flight and chart meshes', () => {
  expect(236 * metresPerUnit).toBeCloseTo(1477);
  expect(2 * section(-66).w * metresPerUnit).toBeCloseTo(500, -1);
  expect(section(12).w).toBeLessThan(section(65).w);
  expect(driveOffsets).toHaveLength(4);
  for (const [geometry, limit] of [
    [explorerGeometry(), 45000],
    [explorerSymbol(), 2500],
    [eagleGeometry(), 2200],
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
      expect(escort.root.children.slice(2, 4).every((p) => p.visible === (model === 'eagle'))).toBe(true);
      expect((escort.root.children[0] as Mesh).geometry).toBe((spare.root.children[0] as Mesh).geometry);
    }
  }
  deck.dispose();
});

it.each(['corinari', 'takaran'] as const)(
  'fits the fixed wings of the %s through the open launch shutters',
  (model) => {
    const geometry = interceptorGeometry(model);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(Math.max(-min.y, max.y) * 0.52).toBeLessThan(2.48);
    expect(Math.max(-min.z, max.z) * 0.52).toBeLessThan(1.89);
    expect((max.x - min.x) * 0.52).toBeLessThan(8.94);
    geometry.dispose();
  },
);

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
    expect(escort.root.position.z).toBeCloseTo(7.6);
    expect(spare.root.position.z).toBeCloseTo(7.6);
  }
  for (const { ship } of deck.shuttles) expect(ship.root.position.z).toBeCloseTo(5.558);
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
  for (let i = 1; i <= 4; i++) expect(part('Cell ' + i).rotation.x).toBeCloseTo(0);
  for (let i = 1; i <= 6; i++) expect(part('Ordnance ' + i).visible).toBe(false);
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
    for (let i = 0; i < (vertical ? 4 : 6); i++) {
      const a = trajectory(vertical, i, 0, new Vector3()),
        b = trajectory(vertical, i, 0.5, new Vector3());
      expect(a.y).toBe(b.y);
      if (vertical) expect(b.z - a.z).toBeGreaterThan(8);
      else expect(Math.abs(b.x - a.x)).toBeGreaterThan(7);
      const hit = trajectory(vertical, i, flightTime, new Vector3());
      expect(hit.distanceTo(a)).toBeGreaterThan(80);
      expect(launchAt(i, vertical) + flightTime + 0.69).toBeLessThan(6);
    }
  }
  for (const weapon of weapons) expect(training(weapon, true).paused).toBe(true);
});

it('drives rail recoil per barrel and keeps the dock side safe in either pattern', () => {
  const drill = makeDrill(new Texture(), new ShaderMaterial());
  const slider = (bank: number, n: number) => drill.battery.getObjectByName('Rail ' + bank + ' · ' + n)!.position.y;
  const play = { ...training('Railguns', false), time: 0.48 };
  drill.update(play, true);
  expect(slider(1, 1)).toBeLessThan(13);
  expect(slider(1, 2)).toBe(14);
  expect(drillReport(play, true).fired).toBe(1);
  const salvo = { ...play, pattern: 'Salvo' as const };
  drill.update(salvo, true);
  expect(drillReport(salvo, true).fired).toBe(8);
  for (let i = 1; i <= 4; i++) {
    expect(slider(1, i)).toBeLessThan(13);
    expect(slider(2, i)).toBeLessThan(13);
    expect(slider(3, i)).toBe(14);
    expect(slider(4, i)).toBe(14);
  }
  drill.update({ ...salvo, time: 5.8 }, false);
  drill.update(play, true);
  expect(slider(1, 1)).toBeLessThan(13);
  expect(slider(1, 2)).toBe(14);
  drill.update(undefined, false);
  expect(slider(1, 1)).toBe(14);
  drill.dispose();
});

it('counts only the simulated targets in the active sector, including when seeking backward', () => {
  const totals = {
    Flak: [24, 24],
    Plasma: [3, 3],
    Railguns: [24, 6],
    Defense: [64, 64],
    Missiles: [4, 4],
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
  const missile = projectile(true),
    torpedo = projectile(false);
  expect(missile.attributes.position.count).not.toBe(torpedo.attributes.position.count);
  for (const g of [missile, torpedo]) {
    for (const a of Object.values(g.attributes)) expect(a.array.every(Number.isFinite)).toBe(true);
    g.dispose();
  }
  const drill = makeDrill(new Texture(), new ShaderMaterial());
  for (const vertical of [true, false]) {
    drill.update({ ...training(vertical ? 'Missiles' : 'Torpedoes', false), time: 0.5, pattern: 'Salvo' }, true);
    for (let i = 0; i < 6; i++) {
      const body = drill.battery.getObjectByName('Ordnance ' + (i + 1))!;
      expect(body.visible).toBe(i < (vertical ? 4 : 3));
      if (body.visible) expect(body.children[0].children[vertical ? 0 : 1].visible).toBe(true);
    }
  }
  drill.dispose();
});
