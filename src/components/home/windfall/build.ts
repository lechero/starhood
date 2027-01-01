import type { BufferGeometry, Mesh } from 'three';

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
import { inked, joined } from '../inked';
import { plain, type Shape } from '../plain-shape';
import { SCALE, SEATS, type Boat } from './points';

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
  /** Her small craft, each about its own middle: the Wren, the Wren with a drill pack under her, and the Lark. */
  boats: Record<Boat, Shape>;
  /** Where the two of them hang: the Wren to port, and the Lark. */
  cradles: (readonly [number, number, number])[];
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

/** The guns she comes with, in hull units. */
function guns() {
  const ship = classShip('Magpie'),
    shape = partsGeometry(ship.frame, loadoutOf(ship, { fit: { ...magpieStart.fit } }), { caps: false });
  return shape?.scale(238 / 400, 238 / 400, 238 / 400);
}

/** What hangs in her cradles, and can leave them. */
function boats(): Record<Boat, Shape> {
  const small = SCALE / magpieMetresPerUnit,
    wren = makeWren(),
    lark = makeLark();
  const shapes = ({ children }: { children: unknown[] }) =>
    joined(
      (children as Mesh<BufferGeometry>[])
        .filter(({ visible }) => visible)
        .map(({ geometry }) => inked(geometry.clone(), small)),
    );
  wren.load('empty');
  const plainWren = shapes(wren.root);
  wren.load('drill');
  const made = { wren: plainWren, drill: shapes(wren.root), lark: shapes(lark.root) };
  wren.dispose();
  lark.dispose();
  return made;
}

/** A green lamp over each of her cradles. */
function cradleLamps() {
  const b = new HullBuilder(),
    { level, half, from, berth } = magpieCradleRig;
  for (const [x, y] of magpieCradles) {
    const side = Math.sign(y);
    b.box(x, y, level - 0.72, 1.7, 1.7, 0.56, green, 2.2);
    b.box(x, y + side * (half + 0.8), level, 2.4, 0.4, 1, green, 2.2);
    b.box(x - (berth - from) - 0.2, y, level, 0.4, 2.4, 1, green, 2.2);
  }
  return b.geometry();
}

const shared = (a: Stowed, b: Stowed) =>
  a.side === b.side && a.level === b.level && a.outer === b.outer && a.bay < b.bay + b.size && b.bay < a.bay + a.size;

export function buildWindfall(): ShipParts {
  const b = new HullBuilder(),
    { lights } = magpie(context(b));
  const hull = [b.geometry(), nameBoards(sheet.name), guns(), cradleLamps()].filter((shape) => !!shape);
  // Her racks are full, but for the places that are worked at the dock.
  const taken = Object.values(SEATS),
    { size, goods } = SEATS.drop;
  const load = stowage(mixedLoad(sheet.pods), 0)
    .flat()
    .filter((pod) => !taken.some((seat) => shared(seat, pod)));
  load.push({ ...SEATS.aft, bay: 5, size: 1, goods: 'filters' });
  return {
    hull: joined(hull.map((shape) => inked(shape, SCALE))),
    load: plain(
      inked(
        drawn((c) => drawCargo(c, load)),
        SCALE,
      ),
    ),
    pod: plain(
      inked(
        drawn((c) => drawPod(c, [0, 0, 0], size, goods)),
        SCALE,
      ),
    ),
    arm: Object.fromEntries(
      armParts.map((part) => [
        part,
        plain(
          inked(
            drawn((c) => drawArmPart(c, part)),
            SCALE,
          ),
        ),
      ]),
    ) as ShipParts['arm'],
    boats: boats(),
    cradles: magpieCradles.map(([x, y, z]) => [-y * SCALE, z * SCALE, -x * SCALE] as const),
    lamps: lights.map(([x, y, z]) => [-y * SCALE, z * SCALE, -x * SCALE] as const),
  };
}
export const shapesOf = ({ hull, load, pod, arm, boats }: ShipParts) => [
  hull,
  load,
  pod,
  ...Object.values(arm),
  ...Object.values(boats),
];
