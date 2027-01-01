import { Group, InstancedMesh, Matrix4, Vector3, type ShaderMaterial } from 'three';
import { hasModule, type Port } from '../lib/flight/ship-stations';
import { pointShips, type PointShipId } from '../lib/world/point-ships';
import { axial, stationScale } from './docking';
import { pointShip } from './point-ships';
import { stock, taken } from './shelf';
import type { P } from './station-kit';

// The ships that lie at the stations of the balance points. They are the same
// ships that fly there, at their own size, and every one of a class is drawn
// from one shape.

/** The same scatter on every visit. */
const scatter = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const sides = [-1, 1];

/** One berth of a mooring field, in the units of the station kit: a finger, a place on it, and the face it is on. */
export interface FieldBerth {
  x: number;
  y: number;
  face: number;
  /** Who lies there. Nobody means a green lamp. */
  ship?: PointShipId;
  /** Her bow points up the spine or down it. */
  way: 1 | -1;
}
export const field = { first: 346, pitch: 92, fingers: 4 };
// Who stays at a mooring field for long: those that wait for a cargo, and those that wait for anything.
const lodgers: PointShipId[] = [
  'clydesdale',
  'dromedary',
  'clydesdale',
  'charabanc',
  'stork',
  'constable',
  'badger',
  'turnkey',
  'errand',
  'matron',
  'dromedary',
  'charabanc',
];
export function fieldBerths(slot: number): FieldBerth[] {
  const berths: FieldBerth[] = [];
  for (let i = 0; i < field.fingers; i++)
    for (const s of sides)
      for (let j = 0; j < 3; j++)
        for (const face of sides) {
          const n = i * 16 + j * 4 + (s + 1) + (face + 1) / 2;
          const ship =
            scatter(n + slot * 7.3) < 0.66
              ? lodgers[Math.floor(scatter(n * 3.1 + slot + 2) * lodgers.length)]
              : undefined;
          berths.push({
            x: s * (60 + j * 56),
            y: field.first + i * field.pitch,
            face,
            ship,
            way: scatter(n + 9) > 0.3 ? 1 : -1,
          });
        }
  return berths;
}

export interface Moored {
  ship: PointShipId;
  /** In metres, in the frame of the station. */
  at: P;
  bow: P;
  up: P;
}
// How far what hangs under her lies from her middle, of the 240 units she is long.
const keels: Partial<Record<PointShipId, number>> = { stork: 40, turnkey: 31, matron: 25 };
const draught = (ship: PointShipId) => (pointShips[ship].metres / 240) * (keels[ship] ?? 28);

/** Everyone who lies at a station. */
export function mooredAt(port: Port): Moored[] {
  if (port.slot === null) return [];
  const scale = stationScale(port);
  const at = (x: number, y: number, z: number): P => [x * scale, axial(y, scale), z * scale];
  const here: Moored[] = [];
  if (hasModule(port, 'moorings'))
    for (const { x, y, face, ship, way } of fieldBerths(port.slot))
      if (ship) {
        const [mx, my, mz] = at(x, y, face * 13.4);
        here.push({ ship, at: [mx, my, mz + face * draught(ship)], bow: [0, way, 0], up: [0, 0, face] });
      }
  if (hasModule(port, 'spheres'))
    // Two tankers take on what they bring elsewhere, nose to the drogue.
    for (const a of [Math.PI / 4, (3 * Math.PI) / 4]) {
      const [x, y, z] = at(140 * Math.cos(a), 177, 140 * Math.sin(a));
      here.push({
        ship: 'dromedary',
        at: [x, y - pointShips.dromedary.metres / 2, z],
        bow: [0, 1, 0],
        up: [Math.cos(a), 0, Math.sin(a)],
      });
    }
  if (hasModule(port, 'torus'))
    for (const s of sides) {
      const [x, y, z] = at(s * 58, 338, 0);
      here.push({ ship: 'charabanc', at: [x, y, z], bow: [0, -1, 0], up: [s, 0, 0] });
    }
  if (hasModule(port, 'raft')) {
    const [x, y, z] = at(178, 470, 0);
    here.push({ ship: 'badger', at: [x, y, z + 30], bow: [0, 1, 0], up: [0, 0, 1] });
  }
  if (hasModule(port, 'watchhouse')) {
    // Two cutters at the house, and a row of fighters on its roof.
    for (const s of sides)
      here.push({ ship: s > 0 ? 'constable' : 'turnkey', at: at(-78, 258, s * 34), bow: [0, -1, 0], up: [0, 0, s] });
    for (let i = 0; i < 4; i++)
      here.push({
        ship: i % 4 === 3 ? 'truncheon' : 'whistle',
        at: at(-78 - 15 + i * 10, 289.5, 0),
        bow: [0, 0, 1],
        up: [0, 1, 0],
      });
  }
  return here;
}

const shelf = (ship: PointShipId) => 'Moored/' + ship;
const build = (ship: PointShipId) => pointShip(ship, 'symbol').geometry;
/** Makes the shapes a station needs before it is shown, one at a time. */
export function* stockMoored(port: Port) {
  for (const ship of new Set(mooredAt(port).map((m) => m.ship))) {
    stock(shelf(ship), () => build(ship));
    yield;
  }
}

export function makeMoored(material: ShaderMaterial) {
  const root = new Group();
  root.name = 'Ships at their moorings';
  const shapes = new Map<PointShipId, ReturnType<typeof build>>();
  const clear = () => {
    for (const mesh of root.children as InstancedMesh[]) mesh.dispose();
    root.clear();
  };
  return {
    root,
    show(port: Port) {
      clear();
      const here = new Map<PointShipId, Moored[]>();
      for (const one of mooredAt(port)) here.set(one.ship, [...(here.get(one.ship) ?? []), one]);
      for (const [ship, all] of here) {
        let shape = shapes.get(ship);
        if (!shape) shapes.set(ship, (shape = taken(shelf(ship), () => build(ship))));
        const mesh = new InstancedMesh(shape, material, all.length);
        mesh.name = pointShips[ship].name;
        all.forEach(({ at, bow, up }, i) => mesh.setMatrixAt(i, stance(at, bow, up)));
        root.add(mesh);
      }
    },
    dispose() {
      clear();
      for (const shape of shapes.values()) shape.dispose();
    },
  };
}
const x = new Vector3(),
  y = new Vector3(),
  z = new Vector3();
/** Where she is and how she lies: her bow is +X, port is +Y and up is +Z. */
export function stance(at: P, bow: P, up: P, out = new Matrix4()) {
  x.fromArray(bow).normalize();
  y.fromArray(up).cross(x).normalize();
  z.crossVectors(x, y);
  return out.makeBasis(x, y, z).setPosition(...at);
}
