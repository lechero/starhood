import type { BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Component } from '../../lib/fitting/components';
import type { Mount, Size } from '../../lib/fitting/hardpoints';
import { HullBuilder } from '../aurora/mesh';
import { autocannon, chainGun, laser, laserGrid } from './parts/guns';
import { bore, block, dark, drum, joint, ringRadius, shell, tube, type Detail, type Pen } from './shapes';

// Models of the parts in real metres. One builder serves each family, and
// every size of it. A part comes with the places its shots leave from.
export type PartModel = { geometry: BufferGeometry; muzzles: Vec3[] };
type Draw = (pen: Pen, part: Component, fixed: boolean) => Vec3[] | void;

const draws: Record<string, Draw> = {
  'chain-gun': (pen, part) => chainGun(pen, part.length),
  'chain-gun-twin': (pen, part) => chainGun(pen, part.length, true),
  'autocannon-50': (pen, part, fixed) => autocannon(pen, part.length, fixed),
  pdl: (pen, part) => laser(pen, part.length),
  'pdl-grid': (pen, part) => laserGrid(pen, part.length),
};

/** A plain stand-in of the right size, for a part without a model of its own. */
const standIn: Draw = (pen, part, fixed) => {
  const { length: l } = part;
  if (part.effect.kind !== 'gun') {
    block(pen, [-l / 2, l / 2], [-l * 0.28, l * 0.28], [-0.02 * l, l * 0.12], shell, { cap: dark });
    return;
  }
  const r = l * 0.045;
  if (!fixed)
    drum(
      pen,
      [
        [0, l * 0.18],
        [l * 0.12, l * 0.15],
      ],
      shell,
      { cap: dark },
    );
  tube(
    pen,
    [
      [-0.3 * l, r * 1.6],
      [0.1 * l, r * 1.6],
      [0.12 * l, r],
      [0.7 * l, r],
    ],
    shell,
    { z: l * 0.08, cap: bore },
  );
  return [[0.7 * l, 0, l * 0.08]];
};
export const hasModel = (id: string) => id in draws;

const built = new Map<string, PartModel>();
/** The model of a part. It is built once and shared, so never dispose of it. */
export function partModel(part: Component, mount: Mount = part.mounts[0], detail: Detail = 'near'): PartModel {
  const fixed = mount === 'fixed';
  const key = `${part.id}:${fixed}:${detail}`;
  let model = built.get(key);
  if (!model) {
    const b = new HullBuilder();
    const near = detail === 'near';
    const muzzles = (draws[part.id] ?? standIn)({ b, detail, near, steps: near ? 18 : 8 }, part, fixed) ?? [];
    model = { geometry: b.geometry(), muzzles };
    built.set(key, model);
  }
  return model;
}

/** The flat cap on a mount with nothing on it, in metres. */
export function capModel(size: Size): BufferGeometry {
  const key = 'cap:' + size;
  let model = built.get(key);
  if (!model) {
    const b = new HullBuilder(),
      r = ringRadius[size],
      pen: Pen = { b, detail: 'near', near: true, steps: 20 };
    drum(
      pen,
      [
        [-0.1 * r, r],
        [0.06 * r, r],
        [0.1 * r, 0.9 * r],
      ],
      dark,
    );
    drum(
      pen,
      [
        [0.1 * r, 0.62 * r],
        [0.13 * r, 0.58 * r],
      ],
      joint,
    );
    for (const a of [0.25, 0.75, 1.25, 1.75])
      b.box(
        0.77 * r * Math.cos(a * Math.PI),
        0.77 * r * Math.sin(a * Math.PI),
        0.11 * r,
        0.1 * r,
        0.1 * r,
        0.05 * r,
        shell,
      );
    model = { geometry: b.geometry(), muzzles: [] };
    built.set(key, model);
  }
  return model.geometry;
}
