import type { BufferGeometry } from 'three';
import { pointShips, type PointShipId } from '../../lib/world/point-ships';
import { HullBuilder } from '../aurora/mesh';
import * as kit from '../classes/kit';
import { badger, charabanc, clydesdale, dromedary, errand, pickpocket, stork } from './trade';
import { bailiff, constable, matron, truncheon, turnkey, whistle } from './watch';
import { cream, type Yard } from './yard';

const builders: Record<PointShipId, (c: Yard, number: string) => void> = {
  constable,
  bailiff,
  whistle,
  truncheon,
  matron,
  turnkey,
  clydesdale,
  dromedary,
  charabanc,
  stork,
  errand,
  badger,
  pickpocket,
};
/** As fine as it is looked at: `display` close by, `flight` whole, `symbol` a few pixels long. */
export type Fineness = 'display' | 'flight' | 'symbol';
export interface PointHull {
  geometry: BufferGeometry;
  /** Her drives, in metres about her own middle, each with its radius. */
  bells: [x: number, y: number, z: number, r: number][];
}
/** A ship of the balance points, in metres about her own middle: +X to her bow, +Y to port, +Z up. */
export function pointShip(id: PointShipId, detail: Fineness = 'flight', number = pointShips[id].number): PointHull {
  const b = new HullBuilder(),
    yard: Yard = { ...kit.quality(detail), b, paint: cream, racks: 0, bells: [] };
  builders[id](yard, number);
  const scale = pointShips[id].metres / 240;
  return {
    geometry: b.geometry().scale(scale, scale, scale),
    bells: yard.bells.map(([y, z, r]) => [(kit.outlet - 120) * scale, y * scale, z * scale, r * scale]),
  };
}
