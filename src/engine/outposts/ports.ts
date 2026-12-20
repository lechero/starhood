import { Group } from 'three';
import { TAU } from '../../lib/astro/constants';
import {
  Parts,
  black,
  blue,
  cyan,
  dark,
  gold,
  hull,
  red,
  sides,
  silver,
  sun,
  white,
  tank,
  windows,
  type Shot,
} from './parts';
import { ramp, wrap, type Site } from './catalog';

function concourse(radius: number, trim: number) {
  const p = new Parts();
  for (const s of sides) {
    p.ring(0, 0, s * 5.7, radius, 2.2, silver);
    p.ring(0, 0, s * 4.4, radius - 6, 0.64, cyan, true);
  }
  p.ring(0, 0, 0, radius, 5.4, dark);
  const n = 48,
    w = (TAU * radius) / n;
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n;
    p.radial(0, 0, 0, radius, a, 13, w * 0.91, 10.8, i % 6 === 0 ? trim : i % 3 === 0 ? white : hull);
    p.radial(0, 0, 6, radius, a, 7, w * 0.68, 2, dark);
    p.radial(0, 0, 7, radius, a, 2, w * 0.56, 0.6, i % 4 ? cyan : gold, true);
    p.radial(0, 0, 0, radius + 6.6, a, 0.45, w * 0.88, 4.7, black);
    for (let j = 0; j < 3; j++)
      p.radial(0, 0, 0, radius + 7.13, a + (j - 1) * 0.025, 0.71, w * 0.14, 2, i % 5 ? sun : cyan, true);
    if (i % 8 === 0) {
      p.radial(0, 0, 0, radius * 0.55, a, radius * 0.88, 7, 5, hull);
      for (const s of sides) p.radial(0, 0, s * 2.7, radius * 0.55, a, radius * 0.77, 2.1, 1.3, white);
      p.radial(0, 0, 0, radius * 0.55, a, 14, 12, 10, silver);
      p.radial(0, 0, 0, radius, a, 21, 17, 18, white);
      p.radial(0, 0, 0, radius + 10, a, 3, 14, 15, trim);
      p.radial(0, 0, 0, radius + 12, a, 1.3, 8, 2, cyan, true);
    }
  }
  return p.build('Rotating concourse');
}
function ferry(trim: number, kind: 'Lighter' | 'Tanker' | 'Ferry') {
  const b = new Parts();
  b.beam([-16, 0, 0], [16, 0, 0], 4.74, white, false, true);
  b.sphere(15, 0, 0, 6, 4.7, 4.7, white);
  b.sphere(18, 0, 1.77, 3.2, 4.16, 2.54, blue);
  b.disc(0, 0, -4.77, 2.4, 1.3, dark);
  b.disc(0, 0, -5.51, 2.66, 0.25, trim);
  for (const x of [-14, -11, 11, 14]) b.beam([x - 0.25, 0, 0], [x + 0.25, 0, 0], 4.84, trim, false, true);
  b.beam([-17, 0, 0], [-15, 0, 0], 4.09, dark, false, true);
  b.beam([-17.2, 0, 0], [-17, 0, 0], 3.53, cyan, true, true);
  for (const s of sides) {
    b.box(-6, s * 5.45, -1, 22, 3.66, 4.91, hull);
    b.box(-14, s * 5.45, -1, 4, 4.13, 5.19, trim);
    b.box(-17.2, s * 5.45, -1, 0.71, 2.65, 3, cyan, 0, true);
    b.box(-4, s * 5.45, 1.51, 13, 1.3, 0.32, white);
    b.box(6, s * 5.45, -1, 1, 3.55, 3.56, trim);
    for (let i = 0; i < 5; i++) b.box(i * 2.7 - 10, s * 7.33, -1, 1.91, 0.37, 2.48, blue);
    if (kind === 'Tanker') {
      const y = s * 3.47;
      b.beam([-10, y, 5], [8, y, 5], 3.1, silver, false, true);
      for (const x of [-10, 8]) b.sphere(x, y, 5, 2.52, 3.1, 3.1, white);
      for (const x of [-9, -3, 1, 7]) b.beam([x, y, 5], [x + 0.89, y, 5], 3.29, trim, false, true);
    } else if (kind === 'Lighter') {
      b.box(-1, s * 3, 5, 21, 5, 6, trim);
      for (let i = -2; i <= 2; i++) b.box(-1 + i * 4, s * 3, 5, 0.75, 5.54, 6.53, slate);
    } else {
      b.box(1, s * 4, 2.14, 25, 0.75, 1.9, dark);
      for (let j = 0; j < 13; j++) b.box(j * 1.91 - 10, s * 4.47, 2.2, 1.15, 0.42, 0.9, sun, 0, true);
    }
  }
  return b.build(kind === 'Ferry' ? 'Passenger ferry' : kind === 'Tanker' ? 'Fuel tanker' : 'Cargo lighter');
}
const slate = 0x293853;
function crate(p: Parts, x: number, y: number, z: number, trim: number) {
  p.box(x, y, z, 16, 10, 9, trim);
  for (const k of sides) {
    p.box(x + k * 7.45, y, z, 1.37, 10.8, 9.78, dark);
    p.box(x + k * 8.15, y, z, 0.42, 8, 7.8, hull);
    for (let j = -2; j <= 2; j++) p.box(x + j * 2.81, y + k * 5.06, z, 0.47, 0.32, 8.5, silver);
  }
}
export function buildPort(site: Site) {
  const gateway = site.id === 'gateway',
    gas = site.id === 'ares';
  const root = new Group();
  const p = new Parts(),
    trim = site.color;
  const shots: Shot[] = [
    { name: 'Overview', target: [0, 0, 0], az: 0.68, polar: gateway ? 1.09 : 0.86, range: gateway ? 384 : 389 },
  ];
  const rings: Group[] = [];
  for (let i = -3; i <= 3; i++) {
    const r = 18 + (i === 0 ? 8 : i === 3 ? 4 : 0);
    p.disc(0, 0, i * 17, r, 17, i % 2 ? white : hull);
    p.disc(0, 0, i * 17 + 2, r + 1.5, 4, trim);
    windows(p, 0, 0, i * 17 - 4, r + 1, 36);
    p.disc(0, 0, i * 17 + 6, r + 1, 2.4, dark);
  }
  p.disc(0, 0, 65, 13, 25, blue);
  p.disc(0, 0, 74, 19, 6, white);
  windows(p, 0, 0, 76, 19.5, 32, sun);
  p.disc(0, 0, 82, 9, 14, trim);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU,
      x = 9 * Math.cos(a),
      y = 9 * Math.sin(a);
    const h = i % 3 === 0 ? 19 : 11;
    p.disc(x, y, 81 + h / 2, 0.67, h, silver);
    p.disc(x, y, 81 + h, 0.93, 2, red, true);
  }
  const wharf = gateway ? 33 : 0;
  for (const s of sides) {
    if (gateway) {
      const ring = concourse(s === 1 ? 101 : 77, s === 1 ? trim : gold);
      ring.position.z = s === 1 ? 0 : -43;
      root.add(ring);
      rings.push(ring);
    }
    for (const z of [-3, 3]) p.box(s * 71, 0, z + wharf, 123, 14, 3.5, white);
    for (const sy of sides) {
      const y = sy * 34;
      if (gateway) {
        p.box(s * 71, y, wharf, 10, 62, 7, blue);
        p.box(s * 71, y, wharf + 4, 3, 57, 1.2, silver);
        for (let i = 0; i < 8; i++) p.box(s * 71, sy * (12 + 6 * i), wharf + 4, 11, 2, 2, white);
      } else p.box(s * 71, y, -9, 10, 64, 5, silver);
      // The ferry's underside collar seats on this matching transfer lock.
      p.box(s * 71, sy * 75, wharf, 9, 16, 5.5, dark);
      p.disc(s * 71, sy * 78, wharf + 5, 3.23, 9, hull);
      p.disc(s * 71, sy * 78, wharf + 9, 3.5, 0.7, cyan, true);
      for (let i = 0; i < 6; i++) p.box(s * 71, sy * (54 + i * 2.9), wharf + 1, 19.5, 1.5, 2.8, i % 2 ? white : blue);
      p.box(s * 71, y * 1.83, wharf, 19, 17, 11, hull);
      p.box(s * 71, y * 1.83, wharf + 6, 10, 11, 3, white);
      p.box(s * 71, y * 1.83, wharf + 8, 7, 1, 1, cyan, 0, true);
      for (const i of [-1, 1]) {
        p.box(71 * s + 8 * i, sy * 79, wharf, 2.9, 22, 3, gold);
        p.box(71 * s + 8 * i, sy * 90, wharf, 2.9, 1, 3, cyan, 0, true);
      }
      if (gas) {
        for (let j = 0; j < 4; j++) tank(p, s * (35 + 16 * j), sy * 28, 49, 7, trim, -24);
        p.beam([s * 35, sy * 28, 29], [s * 95, sy * 28, 29], 1.7, gold);
        p.beam([s * 95, sy * 28, 29], [s * 95, 0, 0], 1.7, gold);
      } else if (!gateway) {
        p.box(s * 60, sy * 32, -10, 69, 48, 4, slate);
        for (let row = 0; row < 3; row++)
          for (let col = 0; col < 3; col++)
            for (let j = 0; j < ((row + col) % 3) + 1; j++)
              crate(
                p,
                s * (34 + col * 18),
                sy * (14 + row * 13),
                -3 + j * 10,
                [white, trim, red, blue][(col + j + row) % 4],
              );
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = s * (25 + i * 18);
      p.box(x, 0, wharf, 7, 19, 16, i % 2 ? blue : white);
      p.box(x, 0, wharf + 9, 4, 12, 2, trim);
    }
    for (const side of sides) {
      const x = s * 127;
      p.box(x, side * 46, wharf, 4, 95, 5, silver);
      for (let j = 0; j < 5; j++) {
        const y = side * (15 + 17 * j);
        p.box(x, y, wharf, 32, 15.8, 1, blue);
        for (let k = 0; k < 8; k++) p.box(x - 14 + k * 4, y, wharf + 1, 0.32, 15.6, 1, silver);
        p.box(x, y, wharf + 1.36, 31, 0.45, 0.68, gold);
      }
    }
  }
  const kind = gateway ? 'Ferry' : gas ? 'Tanker' : 'Lighter';
  const moving = ferry(trim, kind),
    second = ferry(gold, 'Ferry');
  root.add(moving, second);
  const crane = new Parts(),
    cargo = new Parts(),
    hoist = new Parts();
  if (site.id === 'selene') {
    for (const y of [-55, -10]) {
      for (const x of [25, 100]) p.box(x, y, 15, 3.1, 4, 65, trim);
      p.box(62.5, y, 47, 83, 4, 4, silver);
      p.box(62.5, y, 49.5, 83, 1, 1, cyan, 0, true);
    }
    crane.box(0, 0, 49, 6, 55, 5, gold);
    crane.box(0, 0, 47, 14, 6, 3, dark);
    crane.box(0, 0, 50, 12, 8, 4, white);
    for (let i = 0; i < 8; i++) crane.box(0, -14 + i * 4, 51.57, 5, 2, 0.61, slate);
    for (const y of [-55, -10]) {
      p.box(62.5, y, 41, 81, 1.4, 1.4, gold);
      for (let j = 0; j < 12; j++) p.beam([26 + j * 6, y, 41], [32 + j * 6, y, 47], 0.68, hull);
    }
    p.box(88, -32, -7.42, 17, 13, 1.53, trim);
    for (const s of sides) crane.box(0, s * 22, 49, 10, 6, 7, dark);
    for (const s of sides) hoist.box(s * 5, 0, -0.5, 0.49, 0.5, 1, silver);
    crate(cargo, 0, 0, 31, trim);
    cargo.box(0, 0, 36, 14, 6, 1.6, dark);
  }
  const carriage = crane.build('Crane bridge'),
    bin = cargo.build('Container');
  const cables = hoist.build('Hoist cables');
  if (site.id === 'selene') {
    cables.position.z = 47;
    carriage.add(bin, cables);
    root.add(carriage);
  }
  root.add(p.build(site.name));
  shots.push(
    gateway
      ? { name: 'Rings', target: [32, -77, 0], az: 0.88, polar: 1.04, range: 152 }
      : gas
        ? { name: 'Tanks', target: [64, -23, 14], az: -0.7, polar: 1.13, range: 141 }
        : { name: 'Crane', target: [64, -31, 20], az: 1.24, polar: 1.19, range: 135 },
    { name: kind, target: [0, 0, 0], az: 0.87, polar: 1.15, range: 82, follow: moving },
    { name: 'Control', target: [0, 0, 68], az: 1.3, polar: 1.29, range: 114 },
  );
  function run(g: Group, t: number, side: number) {
    const u = wrap(t),
      v = 1 - ramp(u, 0, 12) + ramp(u, 21, 33);
    g.position.set(side * (71 + v * 45), -side * (78 + v * 60), wharf + 15 + v * 26);
    g.rotation.z = (side * Math.PI) / 2 + 0.24 * v;
  }
  return {
    root,
    shots,
    update(t: number) {
      run(moving, t, 1);
      run(second, t + 18, -1);
      rings.forEach((g, i) => (g.rotation.z = ((i ? 1 : -1) * t * TAU) / 36));
      // Keep a suspended load above the tallest stack until it reaches the clear bay.
      if (site.id === 'selene') {
        const u = wrap(t);
        carriage.position.set(38 + 50 * (ramp(u, 0, 12) - ramp(u, 24, 36)), -32, 0);
        bin.position.z = -32.74 * (ramp(u, 12, 17) - ramp(u, 19, 24));
        cables.scale.z = 11 - bin.position.z;
      }
    },
  };
}
