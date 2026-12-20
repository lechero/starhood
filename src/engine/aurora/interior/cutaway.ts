import { Group, Mesh, type Texture } from 'three';
import { black, slate, gold, steel, ice, pearl, bronze, navy, silver, auroraMaterial, HullBuilder } from '../mesh';
import { makeFlightDeck } from '../flight-deck';
import { registryPaint } from '../paint';
import { explorerGeometry, hangars } from '../fittings';
import { sides } from '../shell';
import { cabinMaterial } from './rooms';
import { decks } from './layout';

// The enclosed bay and exposed ramp meet the same three locks as the
// outer mesh. The overhead traverse rides above both maintenance levels.
export function highBay() {
  const b = new HullBuilder();
  b.box(42.9, 0, 3.37, 19.5, 18.9, 0.26, steel);
  for (const y of [-5.8, 0, 5.8]) {
    b.box(42.7, y, 3.56, 19.4, 5.42, 0.16, navy);
    for (let j = 0; j < 10; j++) b.box(34 + j * 1.9, y, 3.67, 1.21, 0.17, 0.08, pearl, 0.39);
    for (const s of sides) b.box(42.8, y + 2.39 * s, 3.68, 19, 0.17, 0.1, gold, 0.75);
  }
  b.box(52, 0, 7.25, 0.84, 18.9, 7.84, slate);
  for (let j = -2; j <= 2; j++) {
    const y = 3.45 * j;
    b.box(51.47, y, 7.11, 0.36, 3.2, 5.81, navy);
    for (let i = 0; i < 8; i++) b.box(51.25, y, 4.52 + i * 0.65, 0.23, 2.77, 0.5, i === 5 ? steel : slate);
    b.box(51.13, y, 9.9, 0.2, 2.77, 0.24, ice, 1.85);
  }
  for (const s of sides) {
    b.box(42.65, s * 9.37, 7.42, 19.5, 0.4, 8.15, navy);
    for (const z of [6.6, 9.1]) {
      b.box(42.33, s * 8.46, z, 18.47, 1.57, 0.32, silver);
      b.box(42.33, s * 7.68, z, 18.51, 0.18, 0.2, ice, 1.35);
      b.box(42.33, s * 7.68, z + 0.92, 18.51, 0.09, 0.13, gold, 0.43);
      for (let i = 0; i < 9; i++) {
        const x = 33.46 + i * 2.15;
        b.box(x, s * 7.68, z + 0.46, 0.11, 0.11, 0.94, steel);
        b.box(x, s * 9.04, z + 0.94, 1.85, 0.29, 1.58, slate);
        b.box(x, s * 8.84, z + 1, 0.98, 0.18, 0.91, i % 3 ? black : ice, i % 3 ? 0 : 1.55);
      }
    }
    for (let j = 0; j < 5; j++) {
      const x = 34.1 + j * 4;
      b.box(x, s * 8.63, 7.54, 0.48, 1.24, 8.21, steel);
      b.box(x, s * 7.93, 7.87, 0.25, 0.23, 1.8, gold, 1);
    }
    b.box(42.62, s * 8.89, 11.44, 19, 1, 0.65, bronze);
    for (let j = 0; j < 6; j++) {
      const y = s * (3.25 + j * 0.68);
      b.box(49.04, y, 4.16, 1.74, 0.58, 0.91, j % 3 ? steel : bronze);
      b.box(49.04, y, 4.7, 1.35, 0.17, 0.17, ice, 0.65);
    }
  }
  for (const x of [36, 47.6]) {
    b.box(x, 0, 11.9, 1.1, 18.64, 0.72, bronze);
    b.box(x, 0, 12.25, 0.69, 18.74, 0.26, gold, 0.42);
    const y = x === 36 ? -3.2 : 3.2;
    b.box(x, y, 11.59, 2.1, 2.3, 1.33, steel);
    b.box(x, y, 10.48, 0.21, 0.23, 1.57, black);
    b.box(x, y, 9.63, 1.81, 0.84, 0.59, gold, 0.8);
  }
  return b.geometry();
}

// The open ship and the deck plans use the flight renderer's full shell,
// including its actual fighter elevators, weapon mounts and pod positions.
export function cutaway(dot: Texture) {
  const root = new Group();
  const paint = registryPaint(),
    armor = auroraMaterial(paint, true),
    skin = cabinMaterial();
  const hull = new Mesh(explorerGeometry(), armor);
  const bay = new Mesh(highBay(), skin);
  const floor = new HullBuilder();
  hangars(floor);
  const apron = new Mesh(floor.geometry(), skin);
  const craft = makeFlightDeck(skin, dot);
  const rim = new HullBuilder();
  // Cut coamings and structural frames around the plant and the bridge.
  for (const side of sides) {
    rim.box(-73, side * 21.35, 5.35, 46, 0.57, 19.8, slate);
    rim.box(-73, side * 21.15, 15.08, 46, 0.66, 0.42, gold, 0.83);
    for (let i = 0; i < 11; i++) rim.box(-94 + i * 4.2, side * 21.03, 13.43, 1.08, 0.61, 2.83, steel);
    rim.box(71, side * 8.84, 10.6, 19.7, 0.36, 3.34, slate);
    rim.box(71, side * 8.65, 12.14, 19.72, 0.24, 0.31, ice, 1.61);
    rim.box(71 + side * 9.84, 0, 10.54, 0.38, 17.62, 3.43, slate);
  }
  rim.box(71, 0, 9, 20, 18, 0.5, navy);
  const frames = new Mesh(rim.geometry(), skin);
  const cradle = new HullBuilder();
  // Split-level transfer gallery below the recovery apron, with open
  // elevator pits. Gantries above the rails reach the four catapults.
  cradle.box(56, 0, 1.43, 48, 41, 0.63, navy);
  cradle.box(21.3, 0, 2.4, 19.5, 18.1, 2.1, steel);
  for (const side of sides) {
    cradle.box(55, side * 10, 3.8, 45, 0.4, 4.7, slate);
    cradle.box(60, side * 20.36, 3.74, 46, 0.55, 5.1, steel);
    cradle.box(67, side * 15.3, 4, 19.4, 9.5, 4.75, slate);
    cradle.box(66, side * 20.72, 4.12, 19, 1, 1.75, navy);
    for (let n = 0; n < 11; n++) {
      const x = 38 + 3.86 * n;
      cradle.box(x, side * 20.88, 4.12, 0.64, 0.66, 4.68, steel);
      cradle.box(x, side * 21.23, 4.12, 0.36, 0.19, 1.33, ice, 1.43);
    }
    for (const z of [1.9, 6.21]) cradle.box(57, side * 20.94, z, 39, 0.32, 0.18, gold, 1);
  }
  const hangarBase = new Mesh(cradle.geometry(), skin);
  root.add(hangarBase);
  root.add(hull, craft.root, bay, frames, apron);
  return {
    root,
    hull,
    craft,
    show(deck: number | undefined, open: boolean, hangar: boolean) {
      const overview = deck === undefined && !hangar;
      hull.visible = !hangar;
      hangarBase.visible = hangar;
      armor.uniforms.openPanels.value = overview && open;
      armor.uniforms.flightSection.value = deck !== undefined && deck <= 1;
      armor.uniforms.ceiling.value = deck === undefined ? 40 : decks[deck].z - 0.08;
      frames.visible = overview && open;
      bay.visible = overview ? open : hangar || (deck !== undefined && deck <= 2);
      apron.visible = hangar || deck === 0 || deck === 1;
      craft.root.visible = overview || hangar || apron.visible;
    },
    dispose() {
      craft.dispose();
      paint.dispose();
      armor.dispose();
      skin.dispose();
      root.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          if (o.material !== skin && o.material !== armor) o.material.dispose();
        }
      });
    },
  };
}
