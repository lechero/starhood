import { Group, Mesh, type BufferGeometry, type Material } from 'three';
import { registry } from '../../lib/flight/registry';
import { lark as sheet } from '../../lib/uncharted/ship';
import { HullBuilder } from '../aurora/mesh';
import { block, body, spin } from '../aurora/surfaces';
import { amber, ice, lamp, navy, pit, sides, silver, slate, steel, white } from '../classes/kit';
import { magpieGrip } from '../classes/magpie';
import { hullMaterial } from '../hull-material';
import { stock, taken } from '../shelf';
import type { CradleLook } from './windfall-look';
import { makeWren, rod, thruster, wrenParts, type WrenLoad } from './wren';

// The Lark, the Wren's sister for people: the same thrusters, skids and
// lifting lugs round one closed cabin from the windscreen to the after hatch.
// She has no clamps. In plain metres, as the Wren is: +X is the bow, +Y is
// port and +Z is up, about her own middle. Her doors stand where a landing
// puts its gangway.

const teal = parseInt(registry.Magpie.paint.slice(1), 16),
  glass = 0x1b5f80,
  // Lamps over the seats, warm against her white side.
  warm = 0xffb95e;
/** Half her beam, where the doors are. */
const beam = 1.85;
/** The middle of the doors, forward of her own middle. */
export const larkDoor = -6.15;

function hull() {
  const b = new HullBuilder();
  // The cabin: a teal back and a slate belly with white between them, glazed
  // round the two seats in front and lit along the seats behind.
  const screen = (x: number, rise: number) => x > 6.4 && x < 8.5 && rise > 0.52,
    quarter = (x: number, rise: number) => x > 4.6 && x < 5.9 && rise > 0.56 && rise < 0.76,
    seat = (x: number, rise: number) =>
      x > -4.9 && x < 3.5 && rise > 0.56 && rise < 0.76 && Math.floor((x + 4.9) / 0.7) % 2 === 0;
  body(
    b,
    [
      [-8.6, 1.2, 1.1, -0.9],
      [-8, 1.66, 1.68, -1.28],
      [-7.2, beam, 1.9, -1.45],
      [3.3, beam, 1.9, -1.45],
      [5.9, beam, 1.85, -1.4],
      [6.5, 1.78, 1.76, -1.36],
      [7.9, 1.5, 1.14, -1.22],
      [8.6, 1.24, 0.68, -1.08],
      [9, 1, 0.38, -0.95],
    ],
    (x, rise) =>
      x > 9 || rise < 0.24 ? slate
        : screen(x, rise) || quarter(x, rise) ? glass
        : seat(x, rise) ? warm
        : rise > 0.84 || (rise > 0.4 && rise < 0.48) ? teal : white,
    {
      n: 16,
      crown: 4.4,
      belly: 3.6,
      step: 0.7,
      fore: 0.5,
      capAft: slate,
      glow: (x, rise) => (seat(x, rise) ? 0.9 : screen(x, rise) || quarter(x, rise) ? 0.42 : 0),
    },
  );
  rod(b, [6.5, 0, 1.78], [8.55, 0, 0.74], 0.07, white);
  for (const side of sides) b.box(9.3, side * 0.5, -0.4, 0.2, 0.46, 0.3, lamp, 1.7);
  b.box(4.2, 0, 1.92, 0.4, 0.4, 0.16, ice, 1.5);
  // What keeps eight lungs going, in two low boxes on her back.
  for (const x of [-2.6, 0.6]) block(b, x, 0, 1.9, 1.9, 1.5, 0.24, steel, { n: 8, bevel: 0.08 });

  // A door to each side with its light over it, and a hatch in her after end.
  for (const side of sides) {
    b.box(larkDoor, side * (beam - 0.2), -0.08, 1.26, 0.52, 2.2, silver);
    b.box(larkDoor, side * (beam + 0.07), 0.5, 0.42, 0.06, 0.46, ice, 1.2);
    b.box(larkDoor, side * (beam + 0.02), 1.14, 1, 0.1, 0.12, amber, 1.4);
  }
  spin(
    b,
    [-8.55, 0, 0.1],
    [
      [0.86, 0.3],
      [0.86, -0.3],
      [0.66, -0.3],
      [0.6, -0.1],
      [0, -0.1],
    ],
    (k) => (k < 2 ? silver : k < 3 ? navy : pit),
    { n: 12 },
  );
  b.box(-8.68, 0, 1.06, 0.2, 0.5, 0.16, amber, 1.3);

  // The lifting lugs, where a cradle closes its clamps: her highest points.
  for (const side of sides)
    for (const x of [magpieGrip.fore, -magpieGrip.fore]) {
      b.box(x, side * magpieGrip.abeam, magpieGrip.above - 0.4, 0.5, 0.3, 0.8, steel);
      b.box(x, side * magpieGrip.abeam, magpieGrip.above - 0.03, 0.7, 0.4, 0.06, amber);
    }

  // The thrusters stand off on four stub wings, where a Wren has her outriggers.
  for (const side of sides)
    for (const x of [3.45, -8.4]) {
      const root = x > 0 ? beam : 1.3;
      block(b, x + 0.1, side * ((root + 3.75) / 2 - 0.1), 0.1, 1.5, 3.75 - root + 0.2, 0.26, white, { n: 8, bevel: 0.1 });
      b.box(x + 0.86, side * ((root + 3.7) / 2), 0.1, 0.1, 3.7 - root, 0.2, teal);
      thruster(b, x, side * 4.05, 0.1);
    }

  // The skids: a runner each side on three legs, as low as a Wren's.
  for (const side of sides) {
    block(b, -0.5, side * 1.5, -1.98, 12.6, 0.3, 0.24, slate, { n: 8, bevel: 0.1 });
    for (const x of [-5, -0.6, 4.7]) rod(b, [x, side * 1.2, -1.15], [x, side * 1.5, -1.92], 0.08, steel);
  }
  return b.geometry();
}

export const larkMetres = sheet.metres;
/** Every shape of her and of a Wren, one at a time, made ahead for so many cradles. */
export function* shuttleParts(cradles: number) {
  yield* wrenParts(cradles);
  stock('Lark/Hull', hull, cradles);
  yield;
}

/** The Lark, in metres. Give her a material of the scene she flies in, or she takes the finish of the class hulls and frees it herself. */
export function makeLark(material?: Material) {
  const skin = material ?? hullMaterial();
  const root = new Group();
  root.name = sheet.class;
  const mesh = new Mesh<BufferGeometry, Material>(taken('Lark/Hull', hull), skin);
  mesh.name = 'Hull';
  root.add(mesh);
  return {
    root,
    metres: larkMetres,
    dispose() {
      mesh.geometry.dispose();
      if (!material) skin.dispose();
    },
  };
}

/** Whichever of her shuttles a cradle holds, in one place. `load` says which, and what a Wren has on her clamps. */
export function makeShuttle(material?: Material) {
  const wren = makeWren(material),
    lark = makeLark(material);
  const root = new Group();
  root.name = 'Shuttle';
  lark.root.visible = false;
  root.add(wren.root, lark.root);
  return {
    root,
    pods: wren.pods,
    load(state: Exclude<CradleLook, 'away'>) {
      lark.root.visible = state === 'lark';
      wren.root.visible = !lark.root.visible;
      if (state !== 'lark') wren.load(state satisfies WrenLoad);
    },
    dispose() {
      wren.dispose();
      lark.dispose();
    },
  };
}
export type ShuttleModel = ReturnType<typeof makeShuttle>;
