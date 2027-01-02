import type { Ctx } from '../kit';
import type { Collar, SpaceHull } from '../types';
import { bow, cutTubes, NECK } from './barracuda-ii-bow';
import { back, belly, flanks } from './barracuda-ii-deck';
import { body, ridge, stations, type Ridge } from './barracuda-ii-form';
import { black } from './barracuda-ii-paint';
import { sail } from './barracuda-ii-sail';
import { stern } from './barracuda-ii-stern';

const collars: Collar[] = [
  { s: 128, y: 18.7, z: -0.6, out: 'port' },
  { s: 128, y: -18.7, z: -0.6, out: 'starboard' },
];

/** The deck along her back, with the hatches and the sail on it. */
const spine: Ridge = {
  up: 1,
  knots: [
    [42, 0.3, 0.02],
    [50, 3.4, 0.5],
    [64, 8, 1],
    [140, 8.6, 1],
    [184, 7.6, 1],
    [200, 3.6, 0.5],
    [212, 0.3, 0.02],
  ],
};
/** The store along her keel that takes up her heat. */
const store: Ridge = {
  up: -1,
  knots: [
    [50, 0.3, 0.02],
    [60, 4, 0.8],
    [76, 7.6, 1.9],
    [170, 7.6, 1.9],
    [186, 4, 0.8],
    [196, 0.3, 0.02],
  ],
};

/** A number from 0 to 1 that is always the same for the same tile. */
const chance = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Her skin is laid in tiles that soak up a radar. No two batches are quite the same black. */
function tile(s: number, turn: number) {
  if (s > NECK) return black.dark;
  const row = Math.floor((turn * 96) / 3),
    column = Math.floor((s - 24 + (row % 2) * 3) / 6),
    n = chance(row, column);
  return n < 0.72 ? black.skin : n < 0.94 ? black.tile : black.worn;
}

function build(c: Ctx, number: string) {
  body(c, stations(c), c.fine ? 96 : 32, tile);
  cutTubes(c);
  ridge(c, spine, () => black.deck);
  ridge(c, store, () => black.deck);
  bow(c);
  sail(c, number);
  back(c, spine);
  flanks(c, number);
  belly(c, store);
  stern(c);
}

export const barracudaII: SpaceHull = { build, collars };
