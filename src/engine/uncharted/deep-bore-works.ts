import { TAU } from '~/lib/astro/constants';
import { Parts, sides } from '../outposts/parts';
import { amber, copper, dark, door, floor, hull, pale, pipe, post, red, slate, steel, warm, yellow, type Kit } from './works-kit';

// What the deep bore of a gallery shows above the ground: three pressure
// columns that hold the string between them over a hole with light in it, the
// drum its pipe comes off, and the spent heads in a row before the door.

const COLUMN = 3.5, TOP = 14.6;

export function deepbore(k: Kit) {
  const { p, beacon, ember, spark } = k;
  floor(p, 0x3a3f4a);
  // The mouth, and the heat that comes up it.
  p.disc(0, 1, 0.9, 5.4, 0.9, slate);
  p.ring(0, 1, 1.5, 4.9, 0.5, yellow);
  p.disc(0, 1, 1.42, 2.3, 0.2, dark);
  ember.ring(0, 1, 1.6, 2.1, 0.34, 0xff8a3a, true);
  ember.disc(0, 1, 1.56, 1.2, 0.12, 0xffd08a, true);
  for (let i = 0; i < 3; i++) {
    const a = (TAU * (i + 0.25)) / 3, x = Math.cos(a) * COLUMN, y = 1 + Math.sin(a) * COLUMN;
    p.disc(x, y, 1.2 + TOP / 2, 1.05, TOP, pale);
    for (const z of [2.2, 6.4, 10.6, 14.8]) p.disc(x, y, z, 1.34, 0.44, z > 14 ? yellow : steel);
    ember.disc(x, y, 4.4, 1.1, 0.24, amber, true);
    // A foot that takes the push down into the rock.
    p.beam([x * 1.9, 1 + (y - 1) * 1.9, 0.5], [x * 1.12, 1 + (y - 1) * 1.12, 7.6], 0.42, hull, false, true);
    p.disc(x * 1.9, 1 + (y - 1) * 1.9, 0.8, 1.1, 0.7, yellow);
    pipe(p, [[x * 1.3, 1 + (y - 1) * 1.3, 15.2], [x * 0.5, 1 + (y - 1) * 0.5, 16.4]], 0.26, copper);
  }
  // The crown, and the string that hangs from it.
  p.disc(0, 1, 16, 4.7, 0.9, slate);
  p.ring(0, 1, 16.5, 4.6, 0.24, yellow);
  p.disc(0, 1, 17.4, 2.1, 2, hull);
  p.disc(0, 1, 18.6, 1.3, 0.6, steel);
  p.disc(0, 1, 8.8, 0.52, 14.6, 0xbfd0dd);
  for (let z = 3.4; z < 15; z += 1.9) p.disc(0, 1, z, 0.68, 0.3, z > 9 ? steel : amber);
  // The block between the columns that pushes it.
  p.disc(0, 1, 9.4, 2.3, 1.7, 0x4a5b6c);
  p.ring(0, 1, 9.4, 2.32, 0.2, warm, true);
  beacon.sphere(0, 1, 19.5, 0.44, 0.44, 0.44, red, true);
  // The house of whoever minds it, with the gauges lit.
  p.box(7.2, 2.6, 2.2, 4.4, 5, 3.6, pale);
  p.box(7.2, 2.6, 4.2, 4.8, 5.4, 0.4, slate);
  p.box(7.2, 0.06, 2.8, 3, 0.1, 0.9, warm, 0, true);
  door(p, 8.4, 0.02, 1, 1.9);
  // Heads that have done their sixty pods, and the next one on its cradle.
  for (let i = 0; i < 5; i++) {
    const x = -4.4 + i * 2.1;
    p.box(x, -7.2, 0.9, 1.5, 1.7, 0.6, hull);
    p.disc(x, -7.2, 1.7, 0.66, 1, i === 4 ? pale : 0x6b6258);
    for (let t = 0; t < 5; t++) p.radial(x, -7.2, 2.3, 0.44, (TAU * t) / 5, 0.24, 0.24, 0.5, i === 4 ? yellow : 0x8a7a66);
  }
  spark.disc(4, -7.2, 2.66, 0.2, 0.16, 0xfff0c0, true);
  post(p, 7.8, -5.4, 4.4);
  post(p, -7.8, -5.6, 3.8);
  // The drum, in its stand.
  for (const s of sides) {
    p.beam([-7.6 - 2.4, 2 + s * 1.9, 0.5], [-7.6, 2 + s * 1.9, 4.8], 0.34, yellow);
    p.beam([-7.6 + 2.4, 2 + s * 1.9, 0.5], [-7.6, 2 + s * 1.9, 4.8], 0.34, yellow);
  }
  p.beam([-7.3, 2, 8.2], [-0.4, 1.1, 16.1], 0.22, 0xbfd0dd, false, true);
  const drum = new Parts();
  for (const s of sides) {
    drum.beam([0, s * 1.5, 0], [0, s * 1.34, 0], 3.3, slate, false, true);
    for (let i = 0; i < 6; i++) drum.beam([0, s * 1.56, 0], [Math.cos((TAU * i) / 6) * 3, s * 1.56, Math.sin((TAU * i) / 6) * 3], 0.24, i % 3 ? pale : yellow);
  }
  drum.beam([0, -1.34, 0], [0, 1.34, 0], 2.7, 0xaebdca, false, true);
  for (let i = -2; i <= 2; i++) drum.beam([0, i * 0.5 - 0.1, 0], [0, i * 0.5 + 0.1, 0], 2.84, 0xd4e0ea, false, true);
  k.turns = { parts: drum, at: [-7.6, 2, 4.8], axis: 'y', speed: 0.35 };
}
