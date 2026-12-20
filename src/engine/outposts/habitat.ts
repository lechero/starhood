import { DoubleSide, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { TAU } from '../../lib/astro/constants';
import {
  Parts,
  blue,
  dark,
  white,
  hull,
  silver,
  red,
  cyan,
  gold,
  sun,
  green,
  windows,
  tank,
  solar,
  type XYZ,
  type Shot,
} from './parts';
import { landingPad, lander, road, rover, serviceRun } from './traffic';
import { wrap, type Site } from './catalog';
import { landscape } from './terrain';
import { buildIndustry } from './industry';

function garden(root: Group, p: Parts, x: number, y: number, r: number) {
  const height = r * 0.75,
    base = 4.5;
  p.disc(x, y, 1.6, r + 1.6, 3.8, hull);
  p.disc(x, y, 3.77, r + 0.72, 1.42, white);
  windows(p, x, y, 2.38, r + 1.7, Math.round(r * 2), sun);
  p.disc(x, y, 4.52, r, 0.32, 0x437961);
  p.ring(x, y, base, r, 0.59, silver);
  p.ring(x, y, base + 0.67, r, 0.19, cyan, true);
  // Rib ends coincide on each latitude, forming a triangular pressure shell.
  const n = 16,
    steps = 6;
  function point(i: number, j: number): XYZ {
    const a = (TAU * (i + 0.5 * (j % 2))) / n,
      b = (j * Math.PI) / (steps * 2);
    return [x + r * Math.cos(a) * Math.cos(b), y + r * Math.sin(a) * Math.cos(b), base + height * Math.sin(b)];
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < steps; j++) {
      const v = point(i, j);
      p.beam(v, point(i, j + 1), 0.23, white);
      if (j < steps - 1) p.beam(v, point(i + (j % 2 ? 1 : -1), j + 1), 0.15, silver);
      if (j > 0) p.beam(v, point(i + 1, j), 0.2, silver);
    }
  for (let i = 0; i < 38; i++) {
    const a = 2.4 * i,
      d = 0.78 * r * Math.sqrt(i / 38),
      tx = x + d * Math.cos(a),
      ty = y + d * Math.sin(a);
    const size = 0.07 * r * (1.3 + 0.38 * Math.cos(7 * i));
    p.disc(tx, ty, base + size, 0.31, size * 2, dark);
    p.sphere(tx, ty, base + size * 2, size, size, size * 1.35, [green, 0x388353, 0x93bd5d][i % 3]);
  }
  const cover = new Mesh(
    new SphereGeometry(r, 48, 18, 0, TAU, 0, Math.PI / 2),
    new MeshStandardMaterial({
      color: 0x47d7dd,
      metalness: 0.28,
      roughness: 0.16,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  cover.name = 'Glazed canopy';
  cover.scale.y = 0.75;
  cover.rotation.x = Math.PI / 2;
  cover.position.set(x, y, base);
  root.add(cover);
  p.disc(x, y, base + height, 2.31, 0.77, hull);
  p.disc(x, y, base + height + 0.47, 1.31, 0.36, cyan, true);
}
export function control(p: Parts, x: number, y: number, h: number, trim: number) {
  p.disc(x, y, h / 2, 4.3, h, white);
  for (let i = 1; i < 5; i++) p.disc(x, y, (h * i) / 5, 4.57, 1.24, i === 3 ? trim : dark);
  p.disc(x, y, h, 8.35, 2, hull);
  p.disc(x, y, h + 2.86, 7.8, 4, blue);
  windows(p, x, y, h + 2.84, 7.97, 16);
  p.disc(x, y, h + 5.33, 8.37, 1.39, white);
  p.disc(x, y, h + 6.6, 6.1, 1.4, dark);
  p.disc(x, y, h + 12, 0.28, 12, silver);
  p.disc(x, y, h + 18, 0.49, 0.9, red, true);
}
function dish(p: Parts, x: number, y: number) {
  p.disc(x, y, 1, 7, 2, dark);
  p.disc(x, y, 5, 4.5, 8, white);
  p.disc(x, y, 9.3, 5, 1.82, hull);
  p.disc(x, y, 14, 2, 10, dark);
  const antenna = new Parts();
  for (let n = 0; n < 6; n++) antenna.disc(0, 0, n * 0.72, 3 + n * 1.56, 1, white);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    antenna.beam([0, 0, 0], [10.7 * Math.cos(a), 10.7 * Math.sin(a), 3.7], 0.22, hull);
    if (i % 3 === 0) antenna.beam([8 * Math.cos(a), 8 * Math.sin(a), 4.4], [0, 0, 13], 0.19, hull);
  }
  antenna.disc(0, 0, 12.5, 1.17, 2, gold);
  const pivot = new Group();
  pivot.name = 'Tracking mount';
  pivot.position.set(x, y, 19);
  const panel = antenna.build('Communications dish');
  panel.rotation.x = 0.93;
  pivot.add(panel);
  return pivot;
}

function tube(p: Parts, from: XYZ, to: XYZ) {
  p.beam(from, to, 3.07, white, false, true);
  const point = (t: number): XYZ => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
    from[2] + (to[2] - from[2]) * t,
  ];
  const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4);
  for (let i = 0; i < n; i++) p.beam(point(i / n), point((i + 0.19) / n), 3.24, i % 4 ? blue : gold, false, true);
}

export function buildSurface(site: Site) {
  const root = landscape(site);
  const p = new Parts(),
    trim = site.color;
  const moon = site.world === 'moon',
    gardens = site.id === 'tranquility';
  const shots: Shot[] = [
    {
      name: 'Overview',
      target: [0, 0, 8],
      az: gardens ? 0.48 : -0.54,
      polar: gardens ? 1.36 : 0.96,
      range: gardens ? 224 : 248,
    },
  ];
  const antenna = dish(p, -66, 46);
  root.add(antenna);
  const { ship, update } = lander(trim);
  const pad = new Group();
  pad.name = 'Pad 01';
  pad.position.set(60, -24, 0);
  pad.add(ship);
  root.add(pad);
  landingPad(p, 60, -24, trim);
  control(p, 78, 10, 19, trim);
  road(p, -56, trim);
  // Raised service route between tower, apron and utility block.
  p.box(60, 0, 0, 9, 13, 0.44, hull);
  p.box(69, 10, 0.03, 23, 10, 0.48, hull);
  for (const x of [56, 64]) p.box(x, 0, 0.26, 0.25, 12, 0.1, gold);
  for (let i = 0; i < 4; i++) {
    const x = 36 + i * 11;
    p.box(x, -1, 0.7, 1, 1, 1.6, dark);
    p.box(x, -1, 1.7, 0.86, 0.86, 0.66, sun, 0, true);
  }
  for (const x of [37, 83]) {
    for (const y of [-12, -36]) {
      p.disc(x, y, 0.43, 1.85, 1.27, hull);
      p.disc(x, y, 4, 0.43, 7.77, white);
      p.box(x, y, 8.1, 2.46, 1.34, 0.86, blue);
      p.box(x, y, 8.6, 2.11, 1.18, 0.19, sun, 0, true);
    }
  }
  const truck = rover(trim);
  root.add(truck);

  const tram = new Parts();
  if (moon) {
    const gardenSites = gardens
      ? [
          [0, 14, 25],
          [-45, 3, 17],
          [-17, -28, 13],
        ]
      : [[8, 24, 17]];
    for (const [x, y, r] of gardenSites) garden(root, p, x, y, r);
    if (gardens) {
      tube(p, [-45, 3, 3], [0, 14, 3]);
      tube(p, [-17, -28, 3], [0, 14, 3]);
      tube(p, [-45, 3, 3], [-17, -28, 3]);
      tube(p, [0, 14, 3], [51, 19, 3]);
      shots.push({ name: 'Gardens', target: [-4, 9, 10], az: -0.43, polar: 1.04, range: 90 });
    } else {
      for (let i = 0; i < 4; i++) {
        tank(p, -64 + i * 13, 1, 18 + i * 2, 5.72, cyan);
        p.beam([-64 + i * 13, 1, 3], [-64 + i * 13, -11, 3], 1.28, blue);
      }
      p.beam([-65, -11, 3], [30, -11, 3], 1.3, white);
      tube(p, [9, 21, 3], [51, 19, 3]);
      shots.push({ name: 'Tank farm', target: [-42, 0, 11], az: 0.8, polar: 1.19, range: 71 });
    }
    for (let i = 0; i < 3; i++) solar(p, -45, 50 + i * 18, 3.51, 12);
    p.box(51, 17, 0.12, 40, 26, 0.62, hull);
    for (const x of [36, 47, 58, 69]) {
      p.box(x, 16, 2, 1.45, 22, 4, hull);
      p.box(x, 4.91, 2.74, 1.22, 0.47, 1.6, gold);
    }
    for (let i = 0; i < 3; i++) {
      const x = 41 + i * 11;
      p.box(x, 17, 4.5, 10, 22, 9, white);
      p.box(x, 17, 9.37, 8, 18, 0.91, hull);
      for (let j = 0; j < 4; j++) p.box(x, 11 + j * 4, 10, 6, 2, 0.56, j % 2 ? dark : silver);
      p.box(x, 5.96, 5.5, 8, 0.35, 1.43, cyan, 0, true);
      p.box(x, 5.86, 2.31, 4.9, 0.45, 4.66, dark);
      for (const offset of [-1, 1]) p.box(x + offset * 1.07, 5.55, 2.22, 2, 0.29, 4, silver);
      p.box(x, 5.73, 7.14, 10, 0.56, 0.67, trim);
    }
    if (!gardens) {
      for (let i = 0; i < 6; i++) tank(p, -12 + 8 * i, -25, 10, 3.42, silver);
    }
    // Each tram terminus has a covered boarding platform and a lift.
    for (const x of [-55, 45]) {
      p.box(x, -49, 3.91, 26, 4, 0.87, hull);
      p.box(x, -47.18, 4.42, 26, 0.17, 0.13, gold);
      for (const post of [-11, 0, 11]) p.box(x + post, -50.5, 4.7, 0.71, 0.71, 9.8, silver);
      p.box(x, -48.9, 9.6, 26, 5, 0.88, white);
      p.box(x, -51.5, 9.63, 24, 0.23, 0.5, trim, 0, true);
      p.box(x + 6, -49, 4, 5, 3.8, 8, blue);
      for (let j = 0; j < 4; j++) p.box(x + j * 1.7 - 5, -49, 4.88, 1.32, 1, 1.11, trim);
    }
    p.box(-5, -46, 3.8, 132, 4.3, 0.76, dark);
    for (const offset of [-1.6, 1.6]) p.box(-5, -46 + offset, 4.3, 132, 0.37, 0.31, silver);
    for (let i = 0; i < 12; i++) p.box(i * 11 - 65, -46, 1.75, 1, 3, 4, white);
    for (let i = 0; i < 3; i++) {
      tram.box(i * 8 - 8, 0, 2.23, 7.76, 3.87, 4, white);
      tram.box(i * 8 - 8, 0, 2.7, 7.84, 3.92, 1.57, blue);
      tram.box(i * 8 - 8, 0, 4.32, 6.74, 3.14, 0.42, trim);
      for (let j = 0; j < 4; j++) tram.box(i * 8 - 10.68 + j * 1.77, -2, 2.81, 1.37, 0.11, 0.88, sun, 0, true);
    }
  }
  const rail = tram.build('Pressurized tram');
  if (moon) root.add(rail);
  const rig = gardens ? undefined : buildIndustry(p, root, site, shots);
  root.add(p.build(site.name));
  shots.push(
    { name: 'Landing', target: [0, 0, 3], az: 0.7, polar: 1.32, range: 64, follow: ship },
    {
      name: moon ? 'Tram' : 'Crawler',
      target: [0, 0, 2],
      az: moon ? 0.42 : 0.49,
      polar: moon ? 1.17 : 1.28,
      range: moon ? 41 : 24,
      follow: moon ? rail : truck,
    },
    { name: 'Relay', target: [-66, 46, 19], az: -0.53, polar: 1.22, range: 54 },
  );
  return {
    root,
    shots,
    update(seconds: number) {
      const t = wrap(seconds);
      antenna.rotation.z = 0.51 + 1.23 * Math.sin((t * TAU) / 36);
      update(t);
      serviceRun(truck, t, -56);
      rail.position.set(-5 - 50 * Math.cos((TAU * t) / 18), -46, 4.4);
      rig?.(t);
    },
  };
}
