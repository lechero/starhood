import { Matrix4, Vector3 } from 'three';
import type { WeaponBay } from '../types';

// The space a bay is built in. Every bay has the same one, whether she lies
// under a belly or in a flank: +X towards the bow, +Z out through the doors,
// the skin at z = 0 and the room below it. It is measured in meters of the
// bay that the modules are made for, so a door is as thick on every craft.

/** The bays that modules are made for, in meters: length, width of one station, depth. */
export const madeFor = { XS: [4.5, 1.2, 1], S: [8, 2.4, 1.6] } as const;

export type Room = {
  /** Length, width and depth of the room in its own meters. */
  l: number;
  w: number;
  d: number;
  /** Units of the builder to one of these meters. */
  grain: number;
  /** Where each station stands across the bay. */
  lanes: number[];
};
export function roomOf({ length, width, depth, stations, size }: WeaponBay): Room {
  const [l, w] = madeFor[size],
    n = Math.max(1, stations),
    grain = Math.min(length / l, width / n / w);
  const wide = width / grain;
  return {
    l: length / grain,
    w: wide,
    d: depth / grain,
    grain,
    lanes: Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * wide),
  };
}

/** From the space of a bay to her craft. `scale` turns units of the builder into those of the picture. */
export function bayFrame(bay: WeaponBay, scale = 1) {
  const out = new Vector3(...bay.out).normalize(),
    bow = new Vector3(1, 0, 0);
  bow.addScaledVector(out, -bow.dot(out));
  if (bow.lengthSq() < 1e-6) bow.set(0, 0, 1);
  bow.normalize();
  const size = roomOf(bay).grain * scale;
  return new Matrix4()
    .makeBasis(bow, out.clone().cross(bow), out)
    .scale(new Vector3(size, size, size))
    .setPosition(...(bay.at.map((v) => v * scale) as [number, number, number]));
}
