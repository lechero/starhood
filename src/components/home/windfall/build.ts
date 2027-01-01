import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, SRGBColorSpace, Vector3 } from 'three';

import { HullBuilder } from '~/engine/aurora/mesh';
import { green, quality, type Ctx } from '~/engine/classes/kit';
import { magpie, magpieCradleRig, magpieCradles, magpieMetresPerUnit } from '~/engine/classes/magpie';
import { armParts, drawArmPart, type ArmPart } from '~/engine/classes/magpie-arm';
import { drawCargo, drawPod } from '~/engine/classes/magpie-cargo';
import { partsGeometry } from '~/engine/fitting/mount';
import { nameBoards } from '~/engine/uncharted/windfall-dress';
import { makeLark } from '~/engine/uncharted/lark';
import { makeWren } from '~/engine/uncharted/wren';
import { classShip, magpieStart } from '~/lib/fitting/class-frames';
import { loadoutOf } from '~/lib/fitting/locker';
import { registry } from '~/lib/flight/registry';
import { mixedLoad, stowage, type Stowed } from '~/lib/uncharted/pods';
import { magpie as sheet } from '~/lib/uncharted/ship';
import { plain, type Shape } from '../plain-shape';
import { SCALE, SEATS } from './points';

// Windfall as a captain first takes her over, from the yard that builds her for
// the game: the hull with her name on it, the two guns on her mounts, the Wren
// and the Lark in the cradles, a full load in the racks and the arm that stowed it.

/** What shows of her. Everything lies in her own frame: nose along -z, port along -x. */
export interface ShipParts {
  hull: Shape;
  /** The pods that stay where they are, and one of those that are moved, about its own middle. */
  load: Shape;
  pod: Shape;
  /** The parts of her arm, each about the joint it turns on. */
  arm: Record<ArmPart, Shape>;
  /** The running lights, red to port and green to starboard. */
  lamps: (readonly [number, number, number])[];
}

const teal = parseInt(registry.Magpie.paint.slice(1), 16);
const context = (b: HullBuilder): Ctx => ({ ...quality('display'), b, paint: teal, racks: 6, live: true });
const drawn = (draw: (c: Ctx) => void) => {
  const b = new HullBuilder();
  draw(context(b));
  return b.geometry();
};

/** A shape of the yard, ready for the ink. */
function inked(hull: BufferGeometry, size = SCALE): BufferGeometry {
  const from = hull.getAttribute('position'),
    facing = hull.getAttribute('normal'),
    paint = hull.getAttribute('color'),
    glow = hull.getAttribute('glow'),
    index = hull.index;
  const n = index?.count ?? from.count,
    at = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    tint = new Float32Array(n * 3),
    mark = new Float32Array(n * 3),
    color = new Color(),
    rgb = { r: 0, g: 0, b: 0 };
  const corner = (i: number) => index?.getX(i) ?? i;
  for (let i = 0; i < n; i++) {
    const k = corner(i),
      first = corner(i - (i % 3));
    at.set([-from.getY(k) * size, from.getZ(k) * size, -from.getX(k) * size], i * 3);
    normal.set([-facing.getY(k), facing.getZ(k), -facing.getX(k)], i * 3);
    color.fromBufferAttribute(paint, first).getRGB(rgb, SRGBColorSpace);
    tint.set([rgb.r, rgb.g, rgb.b], i * 3);
    // One paint is one piece: the ink runs where two meet, and along the creases.
    mark.set([Math.round(rgb.r * 97 + rgb.g * 57 + rgb.b * 31) % 89, Math.min(1, glow.getX(k)), 0.16], i * 3);
  }
  hull.dispose();
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(at, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  shape.setAttribute('tint', new Float32BufferAttribute(tint, 3));
  shape.setAttribute('mark', new Float32BufferAttribute(mark, 3));
  return shape;
}

/** Several of them as one. */
function joined(shapes: BufferGeometry[]): Shape {
  const parts = Object.entries(shapes[0].attributes).map(([name, { itemSize }]) => {
    const all = shapes.map((shape) => shape.getAttribute(name).array as Float32Array),
      array = new Float32Array(all.reduce((sum, one) => sum + one.length, 0));
    let at = 0;
    for (const one of all) {
      array.set(one, at);
      at += one.length;
    }
    return { name, size: itemSize, array, each: false };
  });
  return { parts };
}

/** The guns she comes with, in hull units. */
function guns() {
  const ship = classShip('Magpie'),
    shape = partsGeometry(ship.frame, loadoutOf(ship, { fit: { ...magpieStart.fit } }), { caps: false });
  return shape?.scale(238 / 400, 238 / 400, 238 / 400);
}

/** The Wren in the port cradle and the Lark in the other, with a green lamp over each. */
function cradled() {
  const small = 1 / magpieMetresPerUnit;
  const craft = [makeWren(), makeLark()].map((boat, i) => {
    const [hull] = boat.root.children as unknown as { geometry: BufferGeometry }[];
    const shape = hull.geometry.clone().applyMatrix4(new Matrix4().makeScale(small, small, small).setPosition(new Vector3(...magpieCradles[i])));
    boat.dispose();
    return shape;
  });
  const b = new HullBuilder(),
    { level, half, from, berth } = magpieCradleRig;
  for (const [x, y] of magpieCradles) {
    const side = Math.sign(y);
    b.box(x, y, level - 0.72, 1.7, 1.7, 0.56, green, 2.2);
    b.box(x, y + side * (half + 0.8), level, 2.4, 0.4, 1, green, 2.2);
    b.box(x - (berth - from) - 0.2, y, level, 0.4, 2.4, 1, green, 2.2);
  }
  return [...craft, b.geometry()];
}

const shared = (a: Stowed, b: Stowed) =>
  a.side === b.side && a.level === b.level && a.outer === b.outer && a.bay < b.bay + b.size && b.bay < a.bay + a.size;

export function buildWindfall(): ShipParts {
  const b = new HullBuilder(),
    { lights } = magpie(context(b));
  const hull = [b.geometry(), nameBoards(sheet.name), guns(), ...cradled()].filter((shape) => !!shape);
  // Her racks are full, but for the places that are worked at the dock.
  const taken = Object.values(SEATS),
    { size, goods } = SEATS.drop;
  const load = stowage(mixedLoad(sheet.pods), 0)
    .flat()
    .filter((pod) => !taken.some((seat) => shared(seat, pod)));
  load.push({ ...SEATS.aft, bay: 5, size: 1, goods: 'filters' });
  return {
    hull: joined(hull.map((shape) => inked(shape))),
    load: plain(inked(drawn((c) => drawCargo(c, load)))),
    pod: plain(inked(drawn((c) => drawPod(c, [0, 0, 0], size, goods)))),
    arm: Object.fromEntries(
      armParts.map((part) => [part, plain(inked(drawn((c) => drawArmPart(c, part))))]),
    ) as ShipParts['arm'],
    lamps: lights.map(([x, y, z]) => [-y * SCALE, z * SCALE, -x * SCALE] as const),
  };
}
export const shapesOf = ({ hull, load, pod, arm }: ShipParts) => [hull, load, pod, ...Object.values(arm)];
