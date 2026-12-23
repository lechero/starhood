import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import type { Wing } from '../../../lib/flight/aurora/grid';
import type { Vec3 } from '../../../lib/astro/kepler';
import { black, slate, gold, steel, ice, pearl, bronze, navy, silver, auroraMaterial, HullBuilder } from '../mesh';
import {
  apron,
  bay,
  deckScale,
  fighterPadZ,
  launchTubes,
  lift,
  liftTop,
  locks,
  slot,
  parking,
  standRows,
} from '../airframes';
import { eagleParts } from '../eagles';
import { makeFlightDeck } from '../flight-deck';
import { registryPaint } from '../paint';
import { explorerGeometry, hangars } from '../fittings';
import { halfBeam, plating, section, sides } from '../shell';
import { cabinMaterial } from './rooms';
import { citadel, decks, driveBank, hangar, island } from './layout';

// The flight level is B deck. The hangar is 27 m high under the crown deck.
const deck = decks[1].z,
  headroom = decks[0].z - deck - 0.4;
// Bay walls are drawn as low kerbs so the stands show over them.
const kerb = 1;
const plate = 0x152637;
// The plating the cutaway removes over the flight level and the plant. The
// same figures stand in the CUTAWAY block of the hull shader in mesh.ts.
export const opened = {
  flight: { aft: 40.6, fore: 80.2, half: 16.5 },
  bridge: { fore: 81.4, half: 3 },
  plant: { aft: -114, fore: -40.5, half: 27.3 },
};

// The main hangar, its three locks, the two fighter bays, the recovery
// lift shafts and the launch tubes, all standing on B deck.
export function highBay() {
  const b = new HullBuilder();
  const span = hangar.fore - hangar.aft,
    mid = (hangar.fore + hangar.aft) / 2;
  const shaft = [lift.x - lift.half, lift.x + lift.half];
  // One continuous B deck, just below the floor plan. Join adjacent
  // waterlines so there are no internal faces or steps at the curved rim.
  const floorRings = Array.from({ length: 79 }, (_, i): Vec3[] => {
    const x = 28 + i, w = halfBeam(x, deck) - 0.15;
    return [
      [x, -w, deck - 0.23],
      [x, w, deck - 0.23],
      [x, w, deck - 0.03],
      [x, -w, deck - 0.03],
    ];
  });
  b.loft(floorRings, plate);
  // Three lanes run from the locks down the length of the hangar.
  for (const { y, w } of locks) {
    b.box(mid, y, deck + 0.02, span - 0.8, w - 0.3, 0.06, navy);
    for (let x = hangar.aft + 1.2; x < hangar.fore - 1; x += 1.9) b.box(x, y, deck + 0.07, 1.2, 0.14, 0.03, pearl, 0.39);
    for (const s of sides) b.box(mid, y + s * (w / 2 - 0.2), deck + 0.07, span - 1, 0.1, 0.03, gold, 0.75);
  }
  for (const s of sides) {
    // Each side wall opens where its recovery lift comes down.
    for (const [from, to] of [
      [hangar.aft, shaft[0] - 0.3],
      [shaft[1] + 0.3, hangar.fore],
    ]) {
      const length = to - from,
        x = (from + to) / 2;
      b.box(x, s * (hangar.half + 0.14), deck + headroom / 2, length, 0.28, headroom, navy);
      b.box(x, s * (hangar.half - 0.4), deck + 2.7, length, 0.8, 0.14, silver);
      b.box(x, s * (hangar.half - 0.8), deck + 2.8, length, 0.08, 0.1, ice, 1.35);
      b.box(x, s * (hangar.half - 0.8), deck + 3.34, length, 0.05, 0.07, gold, 0.43);
      for (let n = 0, px = from + 0.5; px < to - 0.3; px += 2.15, n++) {
        b.box(px, s * (hangar.half - 0.8), deck + 3.07, 0.07, 0.07, 0.6, steel);
        b.box(px, s * (hangar.half - 0.06), deck + headroom / 2, 0.3, 0.3, headroom, steel);
        if (px + 1.7 > to) continue;
        b.box(px + 1.07, s * (hangar.half - 0.12), deck + 1.3, 1.5, 0.2, 1.6, slate);
        b.box(px + 1.07, s * (hangar.half - 0.25), deck + 1.5, 0.9, 0.08, 0.7, n % 3 ? black : ice, n % 3 ? 0 : 1.55);
      }
    }
    // The lift lands half in the hangar and half in the bay beside it.
    const cy = s * lift.y,
      rise = liftTop - deck;
    b.box(lift.x, cy, deck + 0.02, 2 * lift.half, 2 * lift.half, 0.06, black);
    for (const a of sides) {
      b.box(lift.x + a * (lift.half - 0.12), cy, deck + 0.07, 0.1, 2 * lift.half - 0.5, 0.03, gold, 0.8);
      b.box(lift.x, cy + a * (lift.half - 0.12), deck + 0.07, 2 * lift.half - 0.5, 0.1, 0.03, gold, 0.8);
      for (const c of sides) {
        const px = lift.x + a * (lift.half + 0.2),
          py = cy + c * (lift.half + 0.2);
        b.box(px, py, deck + rise / 2, 0.12, 0.12, rise, steel);
        b.box(px + a * 0.1, py + c * 0.1, deck + rise / 2, 0.05, 0.05, rise - 0.5, ice, 1.2);
      }
    }
  }
  // The forward bulkhead carries the handling boards.
  b.box(hangar.fore + 0.16, 0, deck + headroom / 2, 0.32, 2 * hangar.half + 0.56, headroom, slate);
  for (let j = -2; j <= 2; j++) {
    const y = 1.85 * j;
    b.box(hangar.fore - 0.1, y, deck + 2, 0.2, 1.5, 3, navy);
    for (let i = 0; i < 5; i++) b.box(hangar.fore - 0.24, y, deck + 0.9 + i * 0.5, 0.1, 1.3, 0.36, i === 3 ? steel : slate);
    b.box(hangar.fore - 0.26, y, deck + 3.6, 0.1, 1.3, 0.14, ice, 1.85);
  }
  // The aft bulkhead stands between the lock doors and over them.
  const lockLength = hangar.aft - apron.fore,
    lockMid = (hangar.aft + apron.fore) / 2;
  const piers = [-hangar.half - 0.28, ...locks.flatMap(({ y, w }) => [y - w / 2, y + w / 2]), hangar.half + 0.28];
  for (let n = 0; n < piers.length; n += 2) {
    const [lo, hi] = [piers[n], piers[n + 1]];
    b.box(hangar.aft - 0.16, (lo + hi) / 2, deck + headroom / 2, 0.32, hi - lo, headroom, slate);
  }
  for (const { y, w, h } of locks) {
    b.box(hangar.aft - 0.16, y, deck + (h + headroom) / 2, 0.32, w, headroom - h, slate);
    b.box(hangar.aft + 0.06, y, deck + h + 0.1, 0.12, w, 0.12, ice, 2);
    b.box(lockMid, y, deck + 0.02, lockLength, w, 0.06, navy);
    for (const s of sides) {
      b.box(hangar.aft + 0.05, y + s * (w / 2 + 0.05), deck + h / 2, 0.14, 0.12, h, bronze);
      b.box(lockMid, y + s * (w / 2 + 0.07), deck + (h + 0.3) / 2, lockLength - 0.5, 0.12, h + 0.3, steel);
      b.box(lockMid, y + s * (w / 2 - 0.16), deck + 0.07, lockLength - 0.6, 0.08, 0.03, gold, 0.75);
    }
    for (let x = apron.fore + 0.9; x < hangar.aft - 0.5; x += 1.4) {
      b.box(x, y, deck + h + 0.24, 0.16, w + 0.26, 0.12, bronze);
      b.box(x, y, deck + h + 0.16, 0.08, w * 0.7, 0.04, ice, 1.4);
    }
  }
  // Two travelling cranes work the open length abaft the crown deck.
  for (const [n, x] of [hangar.aft + 5, hangar.aft + 13.5].entries()) {
    b.box(x, 0, deck + headroom - 0.32, 1, 2 * hangar.half, 0.6, bronze);
    b.box(x, 0, deck + headroom - 0.1, 0.6, 2 * hangar.half, 0.2, gold, 0.42);
    const y = n ? 2.6 : -2.6;
    b.box(x, y, deck + headroom - 0.75, 1.7, 1.9, 0.9, steel);
    b.box(x, y, deck + headroom - 1.8, 0.18, 0.2, 1.2, black);
    b.box(x, y, deck + headroom - 2.5, 1.5, 0.7, 0.45, gold, 0.8);
  }
  const [{ floor }] = launchTubes;
  const length = bay.fore - bay.aft,
    middle = (bay.fore + bay.aft) / 2,
    taxi = (standRows[0] + standRows[1]) / 2,
    run = slot.aft - bay.fore,
    tubeMid = (slot.aft + bay.fore) / 2;
  for (const s of sides) {
    const wall = (x: number, y: number, l: number, w: number) => {
      b.box(x, s * y, deck + kerb / 2, l, w, kerb, navy);
      b.box(x, s * y, deck + kerb + 0.03, l, w, 0.06, ice, 1.1);
    };
    wall(middle, bay.outer + 0.1, length, 0.2);
    wall((bay.aft + shaft[0] - 0.3) / 2, bay.inner - 0.1, shaft[0] - 0.3 - bay.aft, 0.2);
    wall((bay.fore + shaft[1] + 0.3) / 2, bay.inner - 0.1, bay.fore - shaft[1] - 0.3, 0.2);
    wall(bay.aft - 0.1, (bay.inner + bay.outer) / 2, 0.2, bay.outer - bay.inner + 0.4);
    // The forward wall leaves the mouths of the two launch tubes open.
    wall(bay.fore + 0.1, (bay.inner - 0.2 + slot.inner) / 2, 0.2, slot.inner - bay.inner + 0.2);
    wall(bay.fore + 0.1, (bay.outer + 0.2 + slot.outer) / 2, 0.2, bay.outer - slot.outer + 0.2);
    for (let x = bay.aft + 1; x < bay.fore - 0.5; x += 2) b.box(x, s * taxi, deck + 0.04, 1, 0.1, 0.04, gold, 0.6);
    // Each tube runs level from the bay to its door in the bow plating.
    for (const { y, z } of launchTubes) {
      const hoop = z + 0.95;
      b.box(tubeMid, s * y, (deck + floor) / 2, run, 2.06, floor - deck, navy);
      for (const a of sides) b.box(tubeMid, s * y + a * 0.9, floor + 0.03, run, 0.1, 0.05, ice, 1.24);
      for (let x = bay.fore + 0.5; x < slot.aft; x += 1.25) {
        b.box(x, s * y, hoop, 0.16, 2.3, 0.12, steel);
        for (const a of sides) b.box(x, s * y + a * 1.09, (deck + hoop) / 2, 0.16, 0.12, hoop - deck, steel);
      }
    }
  }
  return b.geometry();
}

function standMarkings(type: Wing) {
  const b = new HullBuilder();
  const { pitch, stands } = parking(type);
  for (const { x, y } of stands) {
    b.box(x, y, deck + 0.02, pitch - 0.17, 2.1, 0.05, black);
    b.box(x, y, deck + 0.04, pitch - 0.34, 1.9, 0.05, slate);
    for (const a of sides) b.box(x, y + a * 0.98, deck + 0.08, pitch - 0.46, 0.05, 0.03, gold, 0.7);
    b.box(x + pitch / 2 - 0.14, y, deck + 0.08, 0.07, 1.2, 0.03, ice, 1.1);
  }
  return b.geometry();
}

// The same hinge and fold as an Eagle rigged with its wings up.
export const wingFold = sides.map((s) =>
  new Matrix4().makeTranslation(0, s * 3, 0).multiply(new Matrix4().makeRotationX(s * 1.13)),
);
// One folded airframe drawn on every stand that keeps its fighter.
export function parkedWing(material: Material) {
  const root = new Group();
  const parts = eagleParts();
  const count = parking('eagle').parked.length;
  const marks = new Mesh(standMarkings('eagle'), material);
  const body = new InstancedMesh(parts.bodies.eagle, material, count),
    gear = new InstancedMesh(parts.struts, material, count),
    wings = parts.wings.map((panel) => new InstancedMesh(panel, material, count));
  root.add(marks, body, gear, ...wings);
  const stand = new Matrix4(),
    panel = new Matrix4(),
    level = new Quaternion(),
    at = new Vector3(),
    size = new Vector3();
  let wing: Wing | undefined;
  function equip(type: Wing) {
    if (wing === type) return;
    if (wing && parking(wing) !== parking(type)) {
      marks.geometry.dispose();
      marks.geometry = standMarkings(type);
    }
    const berths = parking(type).parked;
    wing = type;
    body.geometry = parts.bodies[type];
    for (const mesh of wings) mesh.visible = type === 'eagle';
    for (const [i, { x, y }] of berths.entries()) {
      stand.compose(at.set(x, y, fighterPadZ(type)), level, size.setScalar(deckScale(type)));
      body.setMatrixAt(i, stand);
      gear.setMatrixAt(i, stand);
      for (const [j, mesh] of wings.entries()) mesh.setMatrixAt(i, panel.multiplyMatrices(stand, wingFold[j]));
    }
    for (const mesh of [body, gear, ...wings]) {
      mesh.count = berths.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  equip('eagle');
  return {
    root,
    equip,
    dispose() {
      marks.geometry.dispose();
      for (const geometry of [...Object.values(parts.bodies), parts.struts, ...parts.wings]) geometry.dispose();
      for (const mesh of [body, gear, ...wings]) mesh.dispose();
    },
  };
}

// Liners close the gap between a cut edge of the plating and the deck
// below, so an opened panel shows a finished well instead of the shell.
function liner(b: HullBuilder, from: number[], to: number[], floor: number, paint: number) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 2));
  const post = (t: number): Vec3[] | undefined => {
    const x = from[0] + (to[0] - from[0]) * t,
      y = from[1] + (to[1] - from[1]) * t;
    if (section(x).w < Math.abs(y) + 0.3) return;
    const top = plating(x, y) - 0.05;
    return top > floor + 0.2
      ? [
          [x, y, floor],
          [x, y, top],
        ]
      : undefined;
  };
  for (let i = 0; i < steps; i++) {
    const a = post(i / steps),
      c = post((i + 1) / steps);
    if (!a || !c) continue;
    b.quad(a[0], c[0], c[1], a[1], paint);
    b.box((a[1][0] + c[1][0]) / 2, (a[1][1] + c[1][1]) / 2, Math.min(a[1][2], c[1][2]) - 0.22, 0.3, 0.3, 0.18, gold, 0.83);
  }
}

// What an opened hull needs around its wells: coamings for the plant and
// the flight level, and the island that carries the bridge citadel.
function coamings() {
  const b = new HullBuilder();
  const { flight, bridge, plant } = opened;
  const hallFloor = decks[6].z - 0.2,
    driveFloor = decks[3].z - 0.2;
  for (const s of sides) {
    liner(b, [plant.aft, s * plant.half], [driveBank, s * plant.half], driveFloor, slate);
    liner(b, [driveBank, s * plant.half], [plant.fore, s * plant.half], hallFloor, slate);
    liner(b, [flight.aft, s * flight.half], [flight.fore, s * flight.half], deck, slate);
    liner(b, [flight.aft, s * apron.half], [flight.aft, s * flight.half], deck, slate);
    liner(b, [flight.fore, s * bridge.half], [flight.fore, s * flight.half], deck, slate);
    liner(b, [flight.fore, s * bridge.half], [bridge.fore, s * bridge.half], deck, slate);
  }
  liner(b, [plant.fore, -plant.half], [plant.fore, plant.half], hallFloor, navy);
  liner(b, [bridge.fore, -bridge.half], [bridge.fore, bridge.half], deck, slate);
  // A deck as drawn: a short island on four pillars over B deck, with the
  // sill of the citadel around the bridge.
  const top = decks[0].z,
    length = island.fore - island.aft,
    mid = (island.fore + island.aft) / 2;
  b.box(mid, 0, top - 0.15, length, 2 * island.half, 0.3, navy);
  for (const s of sides) {
    b.box(mid, s * island.half, top + 0.06, length, 0.12, 0.12, ice, 1.61);
    for (const x of [island.aft + 0.4, island.fore - 0.4])
      b.box(x, s * (island.half - 0.3), (deck + top - 0.3) / 2, 0.4, 0.4, top - 0.3 - deck, slate);
    b.box(citadel.x, s * (citadel.width / 2 + 0.09), top + 0.18, citadel.length + 0.3, 0.1, 0.36, steel);
    b.box(citadel.x + s * (citadel.length / 2 + 0.09), 0, top + 0.18, 0.1, citadel.width + 0.1, 0.36, steel);
  }
  return b.geometry();
}

// The bay views keep only the forebody of the hull, cut at B deck. This
// bulkhead closes the open end of that tub at the waist.
function waistBulkhead() {
  const b = new HullBuilder();
  const x = 24.2,
    top = deck - 0.08,
    bottom = section(x).bottom;
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const lo = bottom + ((top - bottom) * i) / steps,
      hi = bottom + ((top - bottom) * (i + 1)) / steps,
      a = halfBeam(x, lo + 0.01),
      c = halfBeam(x, hi - 0.01);
    b.quad([x, -a, lo], [x, a, lo], [x, c, hi], [x, -c, hi], i % 3 ? plate : slate);
  }
  return b.geometry();
}

// The open ship and the deck plans use the flight renderer's full shell.
// The flight deck beside it carries the lifts, the lane doors and the
// aircraft that fly. The rest of the wing stays parked on its stands.
export function cutaway(dot: Texture) {
  const root = new Group();
  const paint = registryPaint(),
    armor = auroraMaterial(paint, true),
    skin = cabinMaterial(),
    // Deck fixtures drawn under a cut lose whatever stands on the crown.
    low = cabinMaterial(false, decks[0].z - 0.2);
  const hull = new Mesh(explorerGeometry(false, 'separate'), armor);
  const bay = new Mesh(highBay(), skin);
  const floor = new HullBuilder();
  hangars(floor, true);
  const apronDeck = new Mesh(floor.geometry(), low);
  const craft = makeFlightDeck(skin, dot);
  const parked = parkedWing(skin);
  const frames = new Mesh(coamings(), skin);
  const tub = new Mesh(waistBulkhead(), skin);
  // The lane doors lie in the bow plating, so they go when it is cut away.
  const doors: Object3D[] = [];
  craft.root.traverse((o) => {
    if (o.name.startsWith('Lane door')) doors.push(o);
  });
  root.add(hull, craft.root, parked.root, bay, frames, apronDeck, tub);
  return {
    root,
    hull,
    craft,
    equip: parked.equip,
    show(level: number | undefined, open: boolean, hangar: boolean) {
      const overview = level === undefined && !hangar;
      // A bay stands on B deck, so its view cuts the hull there too.
      const flight = hangar || (level !== undefined && level <= 1);
      const cut = hangar ? 1 : level;
      armor.uniforms.openPanels.value = overview && open;
      armor.uniforms.flightSection.value = hangar || level === 0;
      armor.uniforms.ceiling.value = cut === undefined ? 40 : decks[cut].z - 0.08;
      frames.visible = overview && open;
      tub.visible = hangar;
      bay.visible = parked.root.visible = flight || (overview && open);
      apronDeck.visible = overview || flight;
      apronDeck.material = flight ? low : armor;
      craft.root.visible = overview || flight;
      for (const door of doors) door.visible = cut === undefined || cut === 0;
    },
    dispose() {
      craft.dispose();
      parked.root.removeFromParent();
      parked.dispose();
      paint.dispose();
      armor.dispose();
      skin.dispose();
      low.dispose();
      root.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          if (o.material !== skin && o.material !== armor && o.material !== low) o.material.dispose();
        }
      });
    },
  };
}
