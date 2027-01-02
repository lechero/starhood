import { TAU } from '~/lib/astro/constants';
import { Parts, type XYZ } from '../outposts/parts';

// What every set of works on a rock is made with: its colours, the floor it
// stands on, and a lamp, a door and a pipe. Metres, the front to -Y and Z up.

export const steel = 0x8d9dae, slate = 0x33424f, hull = 0x5d6f80, dark = 0x141d27, yellow = 0xe0a02c, pale = 0xd5dee6, white = 0xe8eef3, warm = 0xffd39a, lamp = 0xfff0cf, amber = 0xffa53a,
  cold = 0x9fe8ff, red = 0xff5140, mint = 0x7df0c2, copper = 0xb8683c, brick = 0xa8583c, leaf = [0x4f9a62, 0x79c081, 0x387a4c];

/** One set of works: what stands, its lamps by the way they burn, and what turns. */
export interface Kit {
  p: Parts;
  beacon: Parts;
  ember: Parts;
  spark: Parts;
  sun: Parts;
  /** `sway`: it swings so far to both sides, and does not go round. */
  turns?: { parts: Parts; at: XYZ; axis: 'x' | 'y' | 'z'; speed: number; sway?: number };
}
export const kit = (): Kit => ({ p: new Parts(), beacon: new Parts(), ember: new Parts(), spark: new Parts(), sun: new Parts() });
/** Everything stands on a floor with a skirt that goes into the rock. */
export function floor(p: Parts, tone = slate) {
  p.disc(0, 0, -4.6, 12.6, 9.8, 0x2a333c);
  p.disc(0, 0, 0.36, 12.1, 0.3, tone);
  p.ring(0, 0, 0.42, 12.2, 0.16, yellow);
  for (let i = 0; i < 8; i++) p.radial(0, 0, 0.62, 12.1, (TAU * (i + 0.5)) / 8, 0.5, 0.9, 0.34, lamp, true);
}
/** A lamp on a pole. */
export function post(p: Parts, x: number, y: number, h: number, z = 0.4) {
  p.beam([x, y, z], [x, y, z + h], 0.14, steel);
  p.box(x, y, z + h + 0.1, 0.9, 0.9, 0.26, slate);
  p.box(x, y, z + h - 0.1, 0.7, 0.7, 0.16, lamp, 0, true);
}
export function door(p: Parts, x: number, y: number, w: number, h: number, tone = lamp) {
  p.box(x, y, 0.5 + h / 2, w + 0.8, 0.5, h + 0.5, slate);
  p.box(x, y - 0.28, 0.5 + h / 2, w, 0.1, h, tone, 0, true);
}
export const pipe = (p: Parts, path: XYZ[], r: number, tone: number) => path.slice(1).forEach((b, i) => p.beam(path[i], b, r, tone, false, true));
/** A wall of lit panes with a few dark ones: somebody is asleep. */
export const panes = [warm, 0xe3a566, 0xffe3bd, 0x3a2a17, 0xf0b87a, warm, 0x4a3a28, 0xd99a5c];
