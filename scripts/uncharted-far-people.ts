// Run with node --import tsx scripts/uncharted-far-people.ts [--only=hedda-torvik] [--out=public/uncharted] [--sheet=/tmp/people.jpg]
//
// The thirteen keepers beyond the belt. Nobody painted them: each is a painted keeper from nearer the Sun, turned
// round and in other cloth and other hair, as `uncharted-visitors.ts` does for the people in the Lounge. The line, the
// skin and the steps of shadow are the painter's. Writes people/<id>.webp (512 × 640) and keepers/<id>.webp (480 high),
// each with its small one.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import type { KeeperId } from '../src/lib/uncharted/towns';
import { hueIn, inside, toLch, toRgb, type Lch } from './uncharted-oklch';

const args = process.argv.slice(2);
const flag = (name: string) => args.find((a) => a.startsWith('--' + name + '='))?.split('=').slice(1).join('=');
const from = 'public/uncharted', to = flag('out') ?? from, only = flag('only')?.split(',');

/** In parts of the picture, before it is turned round. Four numbers are a box: left, top, right, bottom. More are corners, x and y in turn. */
type Shape = number[];
interface Part {
  hue?: [number, number];
  /** The ranges of strength and light it has now. */
  c?: [number, number];
  l?: [number, number];
  at: Shape[];
  not?: Shape[];
  to: Lch;
  /** For dark cloth that becomes light: the steps of shadow are kept as they are, and not stretched. */
  lift?: boolean;
  /** Not the blue of the night behind them, which has as little colour as dark hair. */
  night?: boolean;
}
interface Look { base: KeeperId; face: Part[]; figure: Part[] }
const grey: [number, number] = [0, 0.034];


const red: Lch = [0.35, 0.105, 22], ice: Lch = [0.72, 0.065, 226], teal: Lch = [0.5, 0.072, 195], navy: Lch = [0.34, 0.075, 262];
const looks: Partial<Record<KeeperId, Look>> = {
  'solveig-marchbank': {
    base: 'odile-brandt',
    face: [
      { c: [0, 0.05], l: [0.36, 1], at: [[0.02, 0, 0.84, 0, 0.84, 0.5, 0.3, 0.62, 0.02, 0.5]], not: [[0.44, 0.22, 0.8, 0.34], [0.36, 0.36, 0.62, 0.56]], to: [0.56, 0.085, 48] },
      { hue: [225, 310], c: [0.012, 0.2], l: [0.1, 0.5], at: [[0, 0.84, 0.02, 0.79, 0.28, 0.73, 0.31, 0.75, 0.3, 0.63, 0.34, 0.6, 0.8, 0.59, 0.79, 0.66, 0.74, 0.72, 0.8, 0.71, 1, 0.76, 1, 1, 0, 1]], to: red },
    ],
    figure: [
      { c: [0, 0.05], l: [0.36, 1], at: [[0, 0, 1, 0.14]], not: [[0.48, 0.05, 0.7, 0.13]], to: [0.56, 0.085, 48] },
      { hue: [225, 310], c: [0.012, 0.2], l: [0.1, 0.5], at: [[0, 0.13, 1, 0.535]], to: red },
    ],
  },
  'ansgar-quaye': {
    base: 'halvard-nkemelu',
    face: [
      { hue: [22, 54], c: [0.05, 0.3], at: [[0, 0.62, 0.2, 0.6, 0.46, 0.72, 0.72, 0.74, 0.9, 0.7, 1, 0.74, 1, 1, 0, 1]], to: ice },
      { c: [0, 0.03], l: [0.26, 1], at: [[0.3, 0.3, 0.76, 0.3, 0.77, 0.45, 0.66, 0.53, 0.42, 0.52, 0.3, 0.42]], to: [0.84, 0.012, 85], lift: true },
      { c: grey, l: [0.2, 0.5], at: [[0, 0.78, 0.7, 0.78, 0.84, 0.73, 0.97, 0.69, 1, 0.84, 1, 1, 0, 1]], to: [0.4, 0.062, 240] },
    ],
    figure: [
      { hue: [22, 54], c: [0.06, 0.3], at: [[0, 0.14, 0.36, 0.14, 0.4, 0.19, 0.7, 0.19, 0.72, 0.14, 1, 0.14, 1, 0.24, 0, 0.24], [0.1, 0.55, 0.6, 0.7]], to: ice },
      { c: [0, 0.03], l: [0.26, 1], at: [[0.36, 0.06, 0.66, 0.125]], to: [0.84, 0.012, 85], lift: true },
      { c: grey, l: [0.2, 0.5], at: [[0, 0.15, 1, 0.91]], not: [[0.64, 0.26, 0.98, 0.4]], to: [0.4, 0.062, 240] },
    ],
  },
  'bettina-osei': {
    base: 'philippa-renko',
    face: [
      { c: [0, 0.04], l: [0.3, 1], at: [[0.1, 0.1, 0.25, 0, 0.7, 0, 0.9, 0.2, 0.92, 0.5, 0.8, 0.5, 0.78, 0.2, 0.48, 0.18, 0.42, 0.34, 0.4, 0.52, 0.14, 0.52]], to: [0.34, 0.05, 40], night: true },
      { hue: [26, 62], c: [0.1, 0.3], at: [[0.38, 0.66, 0.46, 0.66, 0.57, 0.84, 0.94, 0.85, 0.93, 0.72, 1, 0.72, 1, 1, 0.46, 1, 0.46, 0.82]], to: [0.42, 0.115, 20] },
    ],
    figure: [
      { c: [0, 0.04], l: [0.3, 1], at: [[0.1, 0, 0.8, 0, 0.8, 0.1, 0.62, 0.04, 0.44, 0.06, 0.42, 0.15, 0.1, 0.14]], to: [0.34, 0.05, 40] },
      { hue: [26, 62], c: [0.1, 0.3], at: [[0.24, 0.16, 0.8, 0.16, 0.9, 0.42, 0.9, 0.78, 0.2, 0.78, 0.2, 0.42, 0.3, 0.3]], to: [0.42, 0.115, 20] },
    ],
  },
  'ebbe-haugland': {
    base: 'ephraim-dunmore',
    face: [{ c: [0, 0.05], l: [0.13, 0.5], at: [[0, 0.72, 0.06, 0.66, 0.26, 0.54, 0.34, 0.6, 0.24, 0.72, 0.24, 0.86, 0.3, 1, 0, 1], [0.48, 1, 0.56, 0.84, 0.76, 0.62, 0.92, 0.535, 1, 0.6, 1, 1]], not: [[0.69, 0.76, 0.82, 0.88]], to: [0.68, 0.13, 78], lift: true, night: true }],
    figure: [{ c: [0, 0.05], l: [0.13, 0.5], at: [[0, 0.14, 0.34, 0.12, 0.32, 0.3, 0.42, 0.42, 0.34, 0.9, 0, 0.9], [0.62, 0.11, 1, 0.14, 1, 0.9, 0.62, 0.9, 0.56, 0.42, 0.58, 0.28]], not: [[0.08, 0.45, 0.28, 0.62], [0.76, 0.52, 0.92, 0.63]], to: [0.68, 0.13, 78], lift: true }],
  },
  'marisol-ekwueme': {
    base: 'rosalind-achterberg',
    face: [
      { c: grey, l: [0.15, 0.42], at: [[0.24, 0.68, 0.5, 0.76, 0.52, 1, 0.26, 1], [0.5, 0.86, 0.76, 0.8, 0.88, 0.7, 1, 0.78, 1, 1, 0.5, 1]], to: [0.55, 0.12, 62], lift: true },
      { hue: [76, 150], c: [0.016, 0.2], at: [[0.44, 0.6, 0.9, 0.62, 0.88, 1, 0.6, 1]], to: [0.42, 0.12, 24] },
      { c: [0, 0.03], l: [0.13, 0.5], at: [[0.1, 0, 0.84, 0, 0.9, 0.5, 0.8, 0.6, 0.72, 0.3, 0.42, 0.16, 0.34, 0.34, 0.34, 0.58, 0.1, 0.55]], to: [0.32, 0.07, 34], night: true },
    ],
    figure: [
      { c: grey, l: [0.15, 0.42], at: [[0.24, 0.16, 0.8, 0.43]], to: [0.55, 0.12, 62], lift: true },
      { hue: [76, 150], c: [0.016, 0.2], at: [[0.3, 0.13, 0.85, 0.3]], to: [0.42, 0.12, 24] },
      { c: [0, 0.03], l: [0.13, 0.5], at: [[0.1, 0, 0.9, 0.15]], to: [0.32, 0.07, 34] },
    ],
  },
  'fenwick-sorley': {
    base: 'old-benedikt',
    face: [
      { hue: [58, 104], c: [0.05, 0.3], at: [[0.12, 0, 0.76, 0, 0.76, 0.22, 0.56, 0.11, 0.4, 0.2, 0.3, 0.36, 0.12, 0.34]], to: [0.48, 0.1, 250] },
      { hue: [130, 285], c: [0.003, 0.2], l: [0.15, 0.56], at: [[0.14, 0.52, 0.3, 0.6, 0.34, 0.78, 0.8, 0.78, 0.8, 0.6, 0.9, 0.58, 1, 1, 0.24, 1]], to: [0.5, 0.075, 66] },
      { hue: [310, 70], c: [0.006, 0.045], l: [0.15, 0.48], at: [[0, 0.68, 0.14, 0.6, 0.18, 0.48, 0.3, 0.46, 0.46, 0.52, 0.72, 0.64, 0.9, 0.58, 1, 0.64, 1, 1, 0, 1]], not: [[0.33, 0.66, 0.46, 0.68, 0.52, 0.86, 0.68, 0.86, 0.66, 1, 0.42, 1, 0.42, 0.86]], to: [0.4, 0.085, 252] },
    ],
    figure: [
      { hue: [58, 104], c: [0.05, 0.3], at: [[0.1, 0, 0.9, 0.07]], to: [0.48, 0.1, 250] },
      { c: [0, 0.03], l: [0.15, 0.56], at: [[0.36, 0.17, 0.66, 0.17, 0.78, 0.4, 0.86, 0.45, 0.88, 0.82, 0.16, 0.82, 0.18, 0.45, 0.28, 0.4]], to: [0.5, 0.075, 66] },
      { hue: [310, 70], c: [0.006, 0.045], l: [0.15, 0.48], at: [[0, 0.13, 1, 0.5]], not: [[0.36, 0.17, 0.66, 0.17, 0.78, 0.4, 0.82, 0.5, 0.18, 0.5, 0.28, 0.4]], to: [0.4, 0.085, 252] },
    ],
  },
  'ulrike-penhallow': {
    base: 'petra-ilves',
    face: [
      { hue: [54, 108], c: [0.03, 0.099], at: [[0.02, 0.3, 0.2, 0, 0.8, 0, 0.9, 0.3, 0.86, 0.55, 0.72, 0.54, 0.74, 0.24, 0.5, 0.21, 0.42, 0.26, 0.33, 0.26, 0.34, 0.52, 0.02, 0.52]], not: [[0.27, 0.25, 0.36, 0.4]], to: [0.66, 0.008, 100] },
      { c: [0, 0.062], l: [0.3, 0.9], at: [[0, 0.72, 0.24, 0.63, 0.32, 0.64, 0.46, 0.7, 0.62, 0.64, 0.7, 0.62, 1, 0.7, 1, 1, 0, 1]], not: [[0.28, 0.82, 0.39, 0.88, 0.38, 1, 0.22, 1, 0.22, 0.88]], to: teal },
    ],
    figure: [
      { hue: [54, 108], c: [0.03, 0.099], at: [[0, 0, 1, 0.13]], not: [[0.48, 0.045, 0.72, 0.045, 0.72, 0.1, 0.6, 0.14, 0.44, 0.14, 0.44, 0.08]], to: [0.66, 0.008, 100] },
      { c: [0, 0.055], l: [0.3, 0.9], at: [[0, 0.13, 1, 0.5]], not: [[0.78, 0.36, 1, 0.5]], to: teal },
      { c: [0, 0.055], l: [0.3, 0.9], at: [[0, 0.5, 1, 0.85]], to: [0.4, 0.03, 225] },
    ],
  },
  'domingo-stensrud': {
    base: 'dragan-moyo',
    face: [{ hue: [50, 98], c: [0.06, 0.3], at: [[0.06, 0.2, 0.3, 0.04, 0.8, 0.08, 0.82, 0.24, 0.5, 0.15, 0.32, 0.18, 0.24, 0.44, 0.06, 0.44]], to: [0.55, 0.085, 192] }],
    figure: [
      { hue: [50, 98], c: [0.06, 0.3], at: [[0, 0, 1, 0.13]], to: [0.55, 0.085, 192] },
      { hue: [30, 100], c: [0.01, 0.08], l: [0.3, 0.8], at: [[0.24, 0.46, 0.86, 0.78]], not: [[0.24, 0.44, 0.52, 0.69]], to: [0.48, 0.072, 195] },
    ],
  },
  'kazimir-oduwole': {
    base: 'lucan-mbeki',
    face: [{ hue: [10, 46], c: [0.055, 0.3], at: [[0, 0.7, 0.02, 0.56, 0.24, 0.48, 0.34, 0.62, 0.5, 0.58, 0.62, 0.52, 0.8, 0.42, 0.84, 0.56, 1, 0.66, 1, 1, 0, 1]], to: navy }],
    figure: [{ hue: [10, 46], c: [0.055, 0.3], at: [[0, 0.11, 1, 0.84]], not: [[0.06, 0.54, 0.2, 0.64], [0.74, 0.53, 0.92, 0.64], [0.56, 0.2, 0.74, 0.25]], to: navy }],
  },
  'inga-batbayar': {
    base: 'ottoline-greaves',
    face: [
      { hue: [40, 96], c: [0.045, 0.3], at: [[0, 0.84, 0.04, 0.72, 0.2, 0.62, 0.3, 0.7, 0.37, 0.76, 0.34, 0.88, 0.27, 1, 0, 1], [0.58, 0.8, 0.66, 0.72, 0.82, 0.6, 1, 0.66, 1, 1, 0.5, 1]], to: [0.5, 0.095, 250] },
      { c: [0, 0.034], l: [0.13, 0.5], at: [[0.08, 0, 0.84, 0, 0.84, 0.5, 0.76, 0.5, 0.74, 0.18, 0.5, 0.14, 0.38, 0.3, 0.42, 0.6, 0.1, 0.6]], to: [0.36, 0.08, 40], night: true },
    ],
    figure: [
      { hue: [40, 96], c: [0.045, 0.3], at: [[0, 0.17, 0.3, 0.17, 0.38, 0.24, 0.38, 0.46, 0, 0.5], [0.56, 0.17, 1, 0.19, 1, 0.52, 0.66, 0.52, 0.56, 0.3]], not: [[0.5, 0.33, 0.74, 0.42]], to: [0.5, 0.095, 250] },
      { c: [0, 0.034], l: [0.13, 0.5], at: [[0.1, 0, 0.9, 0.14]], to: [0.36, 0.08, 40] },
    ],
  },
  'celestine-mwale': {
    base: 'coralie-nwosu',
    face: [
      { hue: [14, 46], c: [0.085, 0.3], at: [[0, 0.72, 0.04, 0.62, 0.24, 0.62, 0.34, 0.78, 0.7, 0.82, 0.82, 0.68, 1, 0.74, 1, 1, 0, 1]], to: [0.42, 0.13, 302] },
      { c: [0, 0.045], l: [0.13, 0.5], at: [[0, 0, 1, 0, 1, 0.56, 0.9, 0.63, 0.74, 0.62, 0.72, 0.3, 0.64, 0.2, 0.44, 0.19, 0.32, 0.34, 0.31, 0.64, 0.14, 0.62, 0, 0.5]], to: [0.4, 0.085, 46], night: true },
    ],
    figure: [
      { hue: [14, 46], c: [0.085, 0.3], at: [[0, 0.16, 1, 0.34]], to: [0.42, 0.13, 302] },
      { c: [0, 0.045], l: [0.13, 0.5], at: [[0, 0, 1, 0.18]], to: [0.4, 0.085, 46] },
    ],
  },
  'hedda-torvik': {
    base: 'hesper-vallance',
    face: [
      { c: grey, l: [0.17, 0.5], at: [[0, 0.78, 0.06, 0.48, 0.14, 0.44, 0.32, 0.56, 0.56, 0.64, 0.56, 1, 0, 1], [0.54, 0.7, 0.64, 0.5, 0.82, 0.55, 0.86, 0.62, 0.84, 0.7, 1, 0.76, 1, 1, 0.54, 1]], not: [[0.67, 0.82, 0.74, 0.81, 0.84, 0.88, 0.83, 0.97, 0.72, 0.97, 0.66, 0.9]], to: [0.68, 0.035, 78], lift: true },
      { c: [0, 0.045], l: [0.16, 0.5], at: [[0.25, 0.25, 0.28, 0.1, 0.36, 0, 0.66, 0, 0.78, 0.1, 0.82, 0.3, 0.62, 0.17, 0.46, 0.145]], to: [0.43, 0.105, 32], night: true },
    ],
    figure: [
      { c: grey, l: [0.17, 0.5], at: [[0, 0.13, 1, 0.615]], to: [0.68, 0.035, 78], lift: true },
      { c: [0, 0.045], l: [0.16, 0.5], at: [[0.3, 0, 0.8, 0.065]], to: [0.43, 0.105, 32] },
    ],
  },
  'barnaby-adisa': {
    base: 'little-anatol',
    face: [
      { hue: [28, 64], c: [0.085, 0.3], l: [0.1, 0.66], at: [[0.14, 0.2, 0.3, 0, 0.72, 0, 0.9, 0.2, 0.86, 0.45, 0.78, 0.42, 0.7, 0.2, 0.42, 0.14, 0.36, 0.3, 0.32, 0.5, 0.18, 0.4], [0.31, 0.32, 0.44, 0.28, 0.66, 0.26, 0.8, 0.28, 0.78, 0.45, 0.64, 0.56, 0.42, 0.54, 0.31, 0.46], [0.36, 0.15, 0.7, 0.22], [0.66, 0, 1, 0, 1, 0.4, 0.86, 0.42, 0.8, 0.2]], to: [0.34, 0.05, 44] },
      { hue: [44, 100], c: [0.04, 0.3], at: [[0.22, 0.52, 0.42, 0.53, 0.58, 0.8, 0.94, 0.82, 0.92, 0.62, 1, 0.68, 1, 1, 0.42, 1, 0.42, 0.84]], to: [0.45, 0.065, 158] },
      { c: [0, 0.03], l: [0.2, 0.62], at: [[0, 0.64, 0.08, 0.6, 0.28, 0.5, 0.36, 0.46, 0.6, 0.56, 0.9, 0.52, 1, 0.66, 1, 1, 0, 1]], not: [[0, 0.5, 0.44, 1], [0.44, 0.74, 0.56, 0.82]], to: [0.44, 0.06, 48] },
      { c: [0, 0.03], l: [0.2, 0.62], at: [[0, 0.66, 0.1, 0.62, 0.2, 0.84, 0.16, 1, 0, 1]], to: [0.44, 0.06, 48] },
    ],
    figure: [
      { hue: [28, 64], c: [0.085, 0.3], l: [0.1, 0.66], at: [[0, 0, 1, 0.145]], to: [0.34, 0.05, 44] },
      { hue: [44, 100], c: [0.04, 0.3], at: [[0.4, 0.175, 0.8, 0.175, 0.9, 0.44, 0.9, 0.8, 0.22, 0.8, 0.3, 0.4]], to: [0.45, 0.065, 158] },
      { c: [0, 0.03], l: [0.2, 0.62], at: [[0, 0.13, 1, 0.48]], not: [[0.16, 0.16, 0.44, 0.31], [0.24, 0.42, 0.82, 0.48]], to: [0.44, 0.06, 48] },
    ],
  },
};

function within(shape: Shape, x: number, y: number) {
  if (shape.length === 4) return x >= shape[0] && x < shape[2] && y >= shape[1] && y < shape[3];
  let odd = false;
  for (let i = 0, j = shape.length - 2; i < shape.length; j = i, i += 2)
    if (shape[i + 1] > y !== shape[j + 1] > y && x < ((shape[j] - shape[i]) * (y - shape[i + 1])) / (shape[j + 1] - shape[i + 1]) + shape[i]) odd = !odd;
  return odd;
}
/** The picture with its parts in their new colours. */
async function dyed(file: string, parts: readonly Part[]) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const count = info.width * info.height, out = Buffer.from(data);
  const lch = Array.from({ length: count }, (_, i) => toLch(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]));
  for (const part of parts) {
    const mask = new Float32Array(count);
    let n = 0, light = 0, strong = 0;
    for (let i = 0; i < count; i++) {
      const x = (i % info.width) / info.width, y = Math.floor(i / info.width) / info.height;
      if (!data[i * 4 + 3] || !part.at.some((s) => within(s, x, y)) || part.not?.some((s) => within(s, x, y))) continue;
      const [L, C, h] = lch[i], range = part.c ?? [0, 0.4];
      const w = (mask[i] = inside(L, part.l ?? [0.13, 1.1], 0.05) * inside(C, [range[0] || -1, range[1]], 0.016) * (part.hue ? hueIn(h, part.hue) : 1) * (part.night ? 1 - hueIn(h, [232, 304], 14) * Math.min(1, C / 0.016) : 1));
      n += w; light += w * L; strong += w * C;
    }
    light /= n; strong /= n;
    for (let i = 0; i < count; i++) {
      const w = mask[i];
      if (w < 0.02) continue;
      const [L, C] = lch[i], [l, c, h] = part.to;
      const made = toRgb(Math.min(0.97, part.lift ? l + (L - light) * 1.7 : (L * l) / light), c * (strong > 0.05 ? Math.min(1.5, Math.max(0.45, C / strong)) : 1), h);
      for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(out[i * 4 + k] * (1 - w) + made[k] * w);
    }
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).flop().png().toBuffer();
}

await mkdir(join(to, 'people'), { recursive: true });
await mkdir(join(to, 'keepers'), { recursive: true });
const tiles: Buffer[] = [];
for (const [id, look] of Object.entries(looks)) {
  if (only && !only.includes(id)) continue;
  const face = await dyed(join(from, 'people', look.base + '.webp'), look.face), figure = await dyed(join(from, 'keepers', look.base + '.webp'), look.figure);
  const disc = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192"><circle cx="96" cy="96" r="95" fill="#fff"/></svg>');
  const round = await sharp(face).extract({ left: 16, top: 0, width: 480, height: 480 }).resize(192, 192).composite([{ input: disc, blend: 'dest-in' }]).png().toBuffer();
  const { width = 200 } = await sharp(figure).metadata();
  await sharp(face).removeAlpha().webp({ quality: 80, effort: 6 }).toFile(join(to, 'people', id + '.webp'));
  await sharp(round).resize(96, 96).webp({ quality: 86, effort: 6 }).toFile(join(to, 'people', id + '-small.webp'));
  await sharp(figure).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(join(to, 'keepers', id + '.webp'));
  await sharp(figure).resize(Math.round(width / 2), 240).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(join(to, 'keepers', id + '-small.webp'));
  tiles.push(await sharp({ create: { width: 480, height: 440, channels: 3, background: '#6c7080' } }).composite([
    { input: await sharp(face).resize(320, 400).toBuffer(), left: 0, top: 0 }, { input: await sharp(figure).resize(150, 430, { fit: 'inside' }).toBuffer(), left: 326, top: 5 }, { input: await sharp(round).resize(64, 64).toBuffer(), left: 0, top: 374 }]).png().toBuffer());
}
console.log(tiles.length, 'keepers in', to);
const sheet = flag('sheet');
if (sheet) await sharp({ create: { width: 5 * 484, height: Math.ceil(tiles.length / 5) * 444, channels: 3, background: '#111' } }).composite(tiles.map((input, i) => ({ input, left: (i % 5) * 484, top: Math.floor(i / 5) * 444 }))).jpeg({ quality: 88 }).toFile(sheet);
