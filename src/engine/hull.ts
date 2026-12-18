import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { lines } from '../lib/flight/hulls';
import type { Design } from '../lib/flight/shipyard';

export function makeShip({ hull, battery }: Design) {
  const ship = new Group();
  ship.scale.setScalar(0.01);
  const plumes = new Group();
  const box = new BoxGeometry();
  const cone = new ConeGeometry(1, 1, 10);
  const paint = (color: number) => new MeshBasicMaterial({ color, side: DoubleSide });
  const upper = paint(0xdce9f4),
    plate = paint(0x899fba),
    shade = paint(0x43526c),
    dark = paint(0x172b3b);
  const lights = paint(0x6ff6ff),
    stripe = paint(0xf4a358);
  const block = (material: MeshBasicMaterial, x: number, y: number, z: number, w: number, d: number, h: number) => {
    const part = new Mesh(box, material);
    part.position.set(x - 120, y, z);
    part.scale.set(w, d, h);
    ship.add(part);
  };
  const face = (material: MeshBasicMaterial, a: Vec3, b: Vec3, c: Vec3, d: Vec3) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([a, b, c, a, c, d].flat()), 3));
    ship.add(new Mesh(geometry, material));
  };
  const stations = lines[hull];
  const height = hull === 'Cruiser' ? 16 : 11;
  for (const sign of [-1, 1]) {
    const section = ([x, y]: [number, number]): Vec3[] => [
      [x - 120, 0, height],
      [x - 120, sign * y * 0.78, height - 4],
      [x - 120, sign * y, 0],
      [x - 120, sign * y * 0.82, -8],
      [x - 120, 0, -height],
    ];
    for (let i = 1; i < stations.length; i++) {
      const a = section(stations[i - 1]),
        b = section(stations[i]);
      const colors = [sign === 1 ? upper : plate, sign === 1 ? plate : shade, dark, shade];
      colors.forEach((m, j) => face(m, a[j], b[j], b[j + 1], a[j + 1]));
    }
    const stern = section(stations[0]),
      bow = section(stations.at(-1)!);
    for (const edge of [stern, bow]) {
      face(shade, edge[0], edge[1], edge[2], edge[4]);
      face(dark, edge[2], edge[3], edge[4], edge[4]);
    }
    const y = sign * stations[0][1] * 0.55;
    block(dark, 14, y, 0, 20, 16, 15);
    block(lights, 3, y, 0, 3, 13, 11);
    const jet = new Mesh(cone, lights);
    jet.rotation.z = Math.PI / 2;
    jet.position.y = y;
    plumes.add(jet);
    if (hull === 'Carrier') {
      block(shade, 107, sign * 32, 10, 205, 28, 8);
      block(dark, 107, sign * 32, 15, 204, 21, 3);
      block(stripe, 107, sign * 40, 17, 200, 1.8, 1);
      for (let j = 0; j < 11; j++) block(lights, 16 + 18 * j, sign * 31, 17, 8, 1, 1);
    } else {
      block(shade, 54, sign * 15, height, 46, 9, 5);
      for (let j = 0; j < 5; j++) block(dark, 38 + j * 8, sign * 15, height + 3, 4, 7, 3);
      block(stripe, 29, sign * 15, height + 2, 5, 9, 2);
    }
    if (battery === 'mac') {
      block(dark, 164, sign * 5, height + 3, 112, 5, 6);
      block(lights, 180, sign * 5, height + 7, 51, 2, 1);
    }
    if (battery === 'torpedo') {
      for (let j = 0; j < 3; j++) {
        block(dark, 130 + j * 19, sign * 8, height + 2, 15, 11, 6);
        block(stripe, 134 + j * 19, sign * 8, height + 6, 3, 10, 2);
      }
    }
  }
  block(shade, 89, 0, height + 2, 43, 22, 10);
  block(upper, 82, 0, height + 9, 21, 17, 6);
  block(lights, 94, 0, height + 8, 4, 19, 3);
  block(dark, 81, 0, height + 16, 4, 3, 12);
  ship.add(plumes);
  return { ship, plumes, hull, battery };
}
