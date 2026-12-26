import { Box3, InstancedMesh, ShaderMaterial, Texture } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { J2000 } from '../../../lib/astro/constants';
import { wingTypes } from '../../../lib/flight/aurora/grid';
import { ShipSession } from '../../ship-session';
import { deckLoad, initialFlights, securedFlights, type Flights } from '../sortie';
import { makeFlightDeck } from '../flight-deck';
import { mannedStands } from '../squadrons';
import { apron, bay, deckScale, fighterDeck, fighterPadZ, parking } from '../airframes';
import { drawn, fixtures, spec, units } from '../canon';
import { cells, missileBanks } from '../launchers';
import { letterHeight, lettering, registry } from '../paint';
import { eagleParts } from '../eagles';
import { domes, thrustPorts } from '../fittings';
import { breadth, driveOffsets, halfBeam, metresPerUnit, plating, section } from '../shell';
import { bridgeShell, cabinLift, overhead } from './bridge';
import { machinery, maintenanceGallery } from './engineering';
import { highBay, opened, parkedWing, wingFold } from './cutaway';
import { decks, roomFloor, engineSpaces, stations, well } from './layout';
import { bridgeIndex, choices, closer, parentOf, type InteriorFocus } from './navigation';
import { deckPlan, deckSlice } from './rooms';
import { instruments } from './telemetry';

it('zooms through the command deck and bridge to the captain and back to the hull', () => {
  const path: InteriorFocus[] = [
    { level: 'stack' },
    { level: 'deck', deck: 0 },
    { level: 'bridge' },
    { level: 'station', station: 0 },
  ];
  for (const [i, level] of path.entries()) {
    expect(closer(level)).toEqual(path[i + 1]);
    expect(parentOf(level)).toEqual(path[i - 1]);
  }
  expect(stations[0].name).toBe('Captain');
});

it('links every pickable room and console to its own directory entry', () => {
  const stack = { level: 'stack' } as const;
  expect(
    choices(stack)
      .map((d) => d.code)
      .join(''),
  ).toEqual('ABCDEFGH');
  let compartments = 0;
  for (const [i, d] of decks.entries()) {
    const deck = closer(stack, i)!;
    expect(choices(stack)[i].target).toEqual(deck);
    const list = choices(deck);
    expect(list).toHaveLength(d.rooms.length);
    expect(new Set(list.map((r) => r.code)).size).toBe(d.rooms.length);
    for (const [j, room] of d.rooms.entries()) {
      compartments++;
      expect(room.purpose).toBeTruthy();
      const entry = list[j];
      expect(entry.name).toBe(room.name);
      expect(entry.target).toEqual(closer(deck, j));
      expect(parentOf(entry.target)).toEqual(deck);
      expect(closer(entry.target) === undefined).toBe(room.fitting !== 'bridge');
      for (const other of d.rooms.slice(j + 1)) {
        const overlapX = Math.abs(room.x - other.x) < (room.w + other.w) / 2;
        const overlapY = Math.abs(room.y - other.y) < (room.h + other.h) / 2;
        expect(overlapX && overlapY, room.name + ' / ' + other.name).toBe(false);
      }
    }
  }
  expect(compartments).toBe(166);
  const bridge = { level: 'bridge' } as const;
  expect(new Set(stations.map((st) => st.code)).size).toBe(13);
  for (const [i, entry] of choices(bridge).entries()) {
    expect(entry.target).toEqual(closer(bridge, i));
    expect(parentOf(entry.target)).toEqual(bridge);
    expect(stations[i].action).toBeTruthy();
  }
});

it('builds finite indexed geometry including individual room close-ups centered at the origin', () => {
  for (const [i, d] of decks.entries()) {
    const rooms = d.rooms.map((r) => deckPlan(d, r));
    for (const room of rooms) {
      room.computeBoundingBox();
      const { min, max } = room.boundingBox!;
      expect(max.x + min.x).toBeCloseTo(0, 3);
      expect(max.y + min.y).toBeCloseTo(0, 3);
    }
    for (const g of [
      deckSlice(i),
      deckPlan(d),
      ...rooms,
      ...(i === 0 ? [machinery(), maintenanceGallery(1), maintenanceGallery(-1), highBay()] : []),
    ]) {
      const { position, normal, color, glow } = g.attributes;
      for (const attr of [position, normal, color, glow]) {
        expect(attr.count).toBe(position.count);
        expect(attr.array.every(Number.isFinite)).toBe(true);
      }
      expect(g.index!.array.every((n) => n < position.count)).toBe(true);
      expect(g.index!.count).toBeGreaterThan(0);
      g.dispose();
    }
  }
});

const patrol = deckLoad(initialFlights());
const docked = { ...patrol, eagles: 8, leadEagle: true, secondEagle: true };
it('fits every floor in the hull and keeps the upper islands separate', () => {
  for (const deck of decks) {
    for (const r of deck.rooms) {
      // The apron stands in the open notch, outside the pressure hull.
      if (r.name === 'Flight apron') {
        expect(r.x - r.w / 2).toBeGreaterThanOrEqual(apron.aft);
        expect(r.x + r.w / 2).toBeLessThanOrEqual(apron.fore);
        expect(Math.abs(r.y) + r.h / 2).toBeLessThanOrEqual(apron.half);
        continue;
      }
      for (let j = 0; j <= 32; j++) {
        const edge = halfBeam(r.x + r.w * (j / 32 - 0.5), roomFloor(deck, r));
        expect(edge, deck.id + ' ' + r.name).toBeGreaterThan(Math.abs(r.y) + r.h / 2);
      }
    }
  }
  // A and B decks stop at the waist, which lies below them, and resume aft.
  for (const deck of [decks[0], decks[1]]) {
    expect(halfBeam(18, deck.z)).toBe(0);
    expect(halfBeam(60, deck.z)).toBeGreaterThan(0);
    expect(halfBeam(-60, deck.z)).toBeGreaterThan(0);
  }
  expect(halfBeam(18, decks[3].z)).toBeGreaterThan(0);
});
it('keeps every room from A to G deck out of the reactor well', () => {
  for (const deck of decks.slice(0, 7)) {
    for (const r of deck.rooms) {
      if (r.fitting === 'reactor') continue;
      const clear = r.x + r.w / 2 <= well.aft || r.x - r.w / 2 >= well.fore || Math.abs(r.y) - r.h / 2 >= well.half;
      expect(clear, deck.id + ' ' + r.name).toBe(true);
    }
  }
});
it.each(['eagle', 'corinari', 'takaran'] as const)('fits the entire %s wing in two closed bays', (wing) => {
  const { stands, parked, pitch } = parking(wing);
  expect(stands).toHaveLength(wing === 'eagle' ? spec.fighters : 40);
  expect(parked).toHaveLength(stands.length - 8);
  const parts = eagleParts(),
    frame = new Box3();
  for (const g of [parts.bodies[wing], parts.struts]) {
    g.computeBoundingBox();
    frame.union(g.boundingBox!);
  }
  if (wing === 'eagle') {
    for (const [i, panel] of parts.wings.entries()) {
      panel.computeBoundingBox();
      frame.union(panel.boundingBox!.clone().applyMatrix4(wingFold[i]));
    }
  }
  const scale = deckScale(wing),
    top = fighterPadZ(wing) + frame.max.z * scale;
  // The wheels stand on the plating of B deck.
  expect(fighterPadZ(wing) + frame.min.z * scale).toBeCloseTo(decks[1].z + fighterDeck, 6);
  expect((frame.max.x - frame.min.x) * scale).toBeLessThan(pitch);
  for (const { x, y } of stands) {
    for (const dx of [frame.min.x, frame.max.x]) {
      for (const dy of [frame.min.y, frame.max.y]) {
        const px = x + dx * scale,
          py = Math.abs(y + dy * scale);
        expect(px).toBeGreaterThan(bay.aft);
        expect(px).toBeLessThan(bay.fore);
        expect(py).toBeGreaterThan(bay.inner);
        expect(py).toBeLessThan(bay.outer);
        // A clear half unit, 3 m, under the crown plating.
        expect(plating(px, py) - top).toBeGreaterThan(0.5);
      }
    }
  }
  for (const g of [...Object.values(parts.bodies), parts.struts, ...parts.wings]) g.dispose();
});
it('swaps parked aircraft with their stands when the wing changes', () => {
  const material = new ShaderMaterial();
  const wing = parkedWing(material);
  for (const type of ['eagle', 'takaran', 'corinari', 'eagle'] as const) {
    wing.equip(type);
    const meshes = wing.root.children.filter((m): m is InstancedMesh => m instanceof InstancedMesh && m.visible);
    expect(meshes.length).toBeGreaterThanOrEqual(2);
    for (const mesh of meshes) expect(mesh.count).toBe(parking(type).parked.length);
  }
  wing.dispose();
  material.dispose();
});

it.each(wingTypes)('draws and counts only the %s fighters she has, with no deck to ask', (type) => {
  const material = new ShaderMaterial();
  const parked = parkedWing(material);
  const deck = makeFlightDeck(material, new Texture());
  const full = parking(type).stands.length;
  const shown = (flights: Flights) => {
    parked.equip(type, flights.stands, true);
    deck.update(flights, 0, type);
    const body = parked.root.children.find((m): m is InstancedMesh => m instanceof InstancedMesh)!;
    const duty = deck.fighters.flatMap((f) => [f.escort.root, f.spare.root]).filter((root) => root.visible);
    // The bay boards add the eight duty stands to the rest of the wing.
    expect(parking(type).parked.length + deckLoad(flights).eagles).toBe(body.count + duty.length);
    return body.count + duty.length;
  };
  // Four are out on the replay's patrol. Then all of them stand in the bays.
  for (const strength of [full, full - 1, full - 5, full - 11]) {
    const stands = mannedStands(type, strength);
    expect(shown({ ...initialFlights(), stands })).toBe(strength - 4);
    expect(shown({ ...securedFlights, stands })).toBe(strength);
  }
  // Down to the duty fighters' own stands, and back to a full wing.
  for (const strength of [9, 1, 0, full])
    expect(shown({ ...securedFlights, stands: mannedStands(type, strength) })).toBe(strength);
  expect(shown(securedFlights)).toBe(full);
  parked.dispose();
  deck.dispose();
  material.dispose();
});

it('keeps the registry outside the cut and places each missile room under its own doors', () => {
  const run = lettering.registry;
  expect(run.y - letterHeight(run, registry.length) / 2).toBeGreaterThan(opened.plant.half);
  const rooms = decks[0].rooms.filter((r) => r.fitting === 'missile');
  expect(rooms).toHaveLength(missileBanks.length);
  for (const { x, y, bank } of cells) {
    const room = rooms[bank];
    expect(Math.abs(x - room.x)).toBeLessThan(room.w / 2);
    expect(Math.abs(y - room.y)).toBeLessThan(room.h / 2);
  }
});

it('stands the bridge at true size inside its citadel under the crown', () => {
  const cabin = new Box3();
  for (const g of [bridgeShell(), overhead()]) {
    g.computeBoundingBox();
    cabin.union(g.boundingBox!);
    g.dispose();
  }
  // The cabin's long axis lies fore and aft.
  const [length, width] = drawn.aDeck.citadel;
  expect(cabin.max.y - cabin.min.y).toBeLessThan(length);
  expect(cabin.max.x - cabin.min.x).toBeLessThan(width);
  const room = decks[0].rooms[bridgeIndex];
  expect(room.w).toBeCloseTo(units(length), 6);
  expect(room.h).toBeCloseTo(units(width), 6);
  const floor = decks[0].z + cabinLift;
  expect(floor + cabin.min.z / metresPerUnit).toBeGreaterThan(decks[0].z);
  for (const end of [cabin.min.y, cabin.max.y]) {
    const crown = plating(room.x + end / metresPerUnit, cabin.max.x / metresPerUnit);
    expect(crown - (floor + cabin.max.z / metresPerUnit)).toBeGreaterThan(1);
  }
});
it('keeps the engineering plant inside the plating, the drive cowls and the dome collars', () => {
  // How far a point stands proud of the bare plating: zero or less inside.
  const proud = (x: number, y: number, z: number) => {
    const frame = section(x);
    if (z > frame.top) return z - frame.top;
    if (z < frame.bottom) return frame.bottom - z;
    const within = Math.abs(y) < frame.w ? Math.max(z - plating(x, y), plating(x, y, true) - z) : 0;
    return Math.max(Math.abs(y) - breadth(x, z), within);
  };
  const cowled = (x: number, y: number, z: number) =>
    thrustPorts.some(
      (port) =>
        x >= port.x - 1.3 && x <= port.x + port.length && Math.abs(y - port.y) <= port.r && Math.abs(z) <= port.half,
    );
  const collar = units(fixtures.domes[0].size![0]) / 2;
  const domed = (x: number, y: number, z: number) =>
    domes.some((dome) => Math.hypot(x - dome.x, y - dome.y) <= collar && z <= dome.z);
  for (const g of [machinery(), maintenanceGallery(1), maintenanceGallery(-1)]) {
    const at = g.attributes.position;
    let outside = 0;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i),
        y = at.getY(i),
        z = at.getZ(i);
      if (!cowled(x, y, z) && !domed(x, y, z) && proud(x, y, z) > 0.05) outside++;
    }
    expect(outside).toBe(0);
    g.dispose();
  }
});
it('lines up engineering with all four external drive nozzles and radiation domes', () => {
  const spaces = engineSpaces.map((s) => s.room);
  expect(
    spaces
      .filter((r) => r.fitting === 'plant')
      .map((r) => r.y)
      .sort((a, b) => a - b),
  ).toEqual(driveOffsets);
  // A reactor stands under each of the four radiation domes.
  const order = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1];
  const reactors = spaces
    .filter((r) => r.fitting === 'reactor')
    .map((r) => [r.x, r.y])
    .sort(order);
  const crowns = domes.map((d) => [d.x, d.y]).sort(order);
  expect(reactors).toHaveLength(4);
  for (const [i, [x, y]] of reactors.entries()) {
    expect(x).toBeCloseTo(crowns[i][0], 6);
    expect(y).toBeCloseTo(crowns[i][1], 6);
  }
});

afterEach(() => vi.unstubAllGlobals());

it('derives bridge readings from the ship snapshot before a course is available', () => {
  vi.stubGlobal(
    'Worker',
    class {
      postMessage() {}
      terminate() {}
    },
  );
  const session = new ShipSession(() => {}, J2000);
  const status = session.snapshot();
  const t = instruments({ ...status, heading: -Math.PI / 2, range: 299792.458 }, patrol);
  expect(t.heading).toBe('270.0°');
  expect(t.destination).toBe('Moon');
  expect(t.metrics.course[2][1]).toBe('No plot');
  expect(t.communications[2][1]).toBe('1.00 s');
  // Forty Eagles keep their stands. The other eight fly.
  expect(t.metrics.wing[0][1]).toBe('4 Eagles');
  expect(t.metrics.wing[1][1]).toBe('44 Eagles');
  expect(instruments(status, docked).metrics.wing[1][1]).toBe('48 Eagles');
});
