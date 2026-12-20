import { Group } from 'three';
import { TAU } from '../../lib/astro/constants';
import { Parts, black, blue, cyan, dark, gold, hull, red, sides, silver, sun, white, windows } from './parts';
import { ramp } from './catalog';

export function landingPad(p: Parts, x: number, y: number, trim: number) {
  p.disc(x, y, 0.2, 21, 0.58, dark);
  p.disc(x, y, 0.55, 20, 0.32, hull);
  p.ring(x, y, 0.74, 15, 0.22, white);
  p.ring(x, y, 0.82, 17, 0.11, trim, true);
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    p.radial(x, y, 0.81, 18.55, a, 2.1, 1.56, 0.23, dark);
    p.radial(x, y, 0.97, 19, a, 0.87, 0.61, 0.18, i % 4 ? cyan : gold, true);
    if (!(i % 4)) p.radial(x, y, 0.82, 13, a, 2.8, 0.55, 0.12, white);
  }
  for (const s of sides) p.box(x + 3 * s, y, 0.75, 1, 10, 0.08, white);
  p.box(x, y, 0.75, 6, 1, 0.08, white);
}

// The lander's feet and bell mouths have separate ground clearances.
export function lander(trim: number) {
  const p = new Parts();
  p.disc(0, 0, 4.2, 5.1, 3.8, hull);
  p.disc(0, 0, 5.9, 5.22, 1.37, trim);
  p.disc(0, 0, 6.7, 4.4, 1.1, dark);
  p.sphere(0, 0, 7.35, 4.36, 4.36, 2.97, white);
  windows(p, 0, 0, 8.41, 4.17, 17);
  p.disc(0, 0, 10.22, 2.17, 0.71, dark);
  p.disc(0, 0, 10.64, 1.72, 0.23, silver);
  p.box(0, -5, 4.7, 2.34, 0.46, 3.4, dark);
  p.box(0, -5.3, 5.42, 1.36, 0.1, 0.54, cyan, 0, true);
  const jet = new Parts();
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = a * 4,
        y = b * 4;
      p.disc(x, y, 4.8, 1.69, 5, white);
      p.sphere(x, y, 7.3, 1.65, 1.65, 1.1, silver);
      p.disc(x, y, 6, 1.74, 1.12, trim);
      p.disc(x, y, 2, 1.5, 1.46, black);
      p.disc(x, y, 1.36, 1.54, 0.34, silver);
      p.beam([x, y, 4.7], [x * 1.6, y * 1.6, 0.33], 0.42, hull);
      p.beam([x, y, 2.81], [x * 1.59, y * 1.59, 0.66], 0.18, trim);
      p.disc(x * 1.6, y * 1.6, 0.2, 1.25, 0.4, dark);
      p.disc(x * 1.6, y * 1.6, 0.55, 0.62, 0.27, gold);
      jet.sphere(x, y, -3, 0.72, 0.72, 4.1, cyan, true);
    }
  const ship = p.build('Swift lander'),
    plume = jet.build('Descent engines');
  ship.add(plume);
  return {
    ship,
    update(t: number) {
      const altitude = 52 * (1 - ramp(t, 0, 9) + ramp(t, 21, 30));
      ship.position.z = 0.71 + altitude;
      ship.position.x = altitude * 0.35;
      plume.position.z = 1.36;
      plume.scale.z = Math.min(1, altitude / 9) * (0.93 + 0.07 * Math.cos(t * TAU * 4));
      plume.visible = altitude > 0;
    },
  };
}

export function rover(trim: number) {
  const p = new Parts();
  p.box(0, 0, 1.7, 11, 4.3, 1.6, dark);
  p.box(2.84, 0, 3.32, 4.32, 4.51, 2.9, white);
  p.box(3, 0, 3.74, 4.31, 4.66, 1.03, blue);
  p.box(5.18, 0, 3.74, 0.22, 3.89, 0.81, cyan, 0, true);
  p.box(0, 0, 2.9, 1, 4.48, 1.88, trim);
  p.box(-2.87, 0, 3.8, 4.4, 4.23, 3.16, trim);
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = -4.5 + 3 * i;
      p.beam([x, s * 1.62, 1.16], [x, s * 2.96, 1.16], 1.16, black, false, true);
      p.beam([x, s * 2.96, 1.16], [x, s * 3.1, 1.16], 0.68, steelHub, false, true);
    }
    p.box(5.52, s * 1.61, 1.86, 0.13, 0.69, 0.38, sun, 0, true);
    p.box(-3, s * 2.19, 3.7, 4.3, 0.16, 0.47, white);
  }
  p.box(1, 1, 5.75, 0.12, 0.12, 3, steelHub);
  p.sphere(1, 1, 7.28, 0.25, 0.25, 0.25, red, true);
  return p.build('Freight crawler');
}
const steelHub = 0x7890a6;

// The road runs between covered loading docks. The inner doors open onto
// either the tram platforms or a freight apron outside the excavation.
export function road(p: Parts, y: number, trim: number) {
  for (const s of sides) {
    const x = s * 69;
    p.box(x, y + 3, -0.17, 23, 23, 0.32, hull);
    p.box(x + s * 9, y, 5, 3, 14, 10, hull);
    p.box(x + s * 7.4, y, 4.7, 0.3, 11, 8, blue);
    for (let i = 0; i < 5; i++) p.box(x + s * 7.15, y, 1 + i * 1.52, 0.23, 10, 0.21, silver);
    for (const edge of sides) {
      const lane = y + edge * 6;
      for (const post of [-6, 6]) {
        p.box(x + post, lane, 5, 1.22, 1.2, 10, white);
        p.box(x + post, lane, 7, 1.3, 1.25, 2.77, trim);
        p.box(x + post, lane, 3, 1.31, 1.27, 0.55, dark);
      }
      p.beam([x - 6, lane, 8.5], [x + 6, lane, 8.5], 0.55, hull);
      p.box(x, lane, 9.52, 18, 0.61, 0.41, sun, 0, true);
    }
    p.box(x, y, 10.32, 19, 14, 1.26, hull);
    for (let i = -3; i <= 3; i++) p.box(x + i * 2.52, y, 11.1, 2.21, 12, 0.44, i === 0 ? trim : silver);
    for (let i = 0; i < 5; i++) {
      const bin = x - s * (13 + i * 5);
      p.box(bin, y - 9.2, 1.47, 4.55, 5.1, 3, i % 3 ? blue : trim);
      for (const side of sides) p.box(bin + side * 1.73, y - 9.2, 1.57, 0.32, 5.4, 3.24, hull);
    }
  }
  p.box(0, y, -0.02, 156, 10, 0.28, 0x404552);
  for (const s of sides) {
    p.box(0, y + s * 4.4, 0.15, 155, 0.13, 0.08, silver);
    for (let i = -7; i <= 7; i++) p.box(i * 10, y + s * 5, 0.25, 0.89, 0.26, 0.24, cyan, 0, true);
  }
  for (let i = -12; i <= 12; i++) p.box(i * 6, y, 0.15, 2.6, 0.18, 0.1, gold);
}

export function serviceRun(car: Group, t: number, y: number) {
  const a = (TAU * t) / 36;
  car.position.set(-69 * Math.cos(a), y, 0.13);
  // The bidirectional truck reverses along the marked lane.
}
