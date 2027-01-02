// Run with node --import tsx scripts/uncharted-visitors.ts [--only=annealer,scout] [--sheet=/tmp/visitors.jpg]
//
// Dresses the painted captains of `public/uncharted/captains` for the ships at
// the other berths. Each of the 28 figures gives three people, with other cloth
// and other hair, so nobody in the Lounge is one of the captains in the orbit.
// Writes public/uncharted/visitors/<figure>-<a|b|c>.webp, and a square of the head
// and shoulders next to it with -small in the name.
//
// The people who speak for the powers and the heads of the other companies are
// dressed the same way, one each, into public/uncharted/envoys/<id>.webp:
// --only=envoys makes those alone.
//
// The skin, the ink line, the metal and the two steps of shadow are the
// painter's. Only the colours named under `figures` move, in OKLCH: the hue and
// the strength become the new ones, and light and dark keep their distance.
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp, { type OutputInfo } from 'sharp';

const args = process.argv.slice(2);
const flag = (name: string) => args.find((a) => a.startsWith('--' + name + '='))?.split('=').slice(1).join('=');
const from = 'public/uncharted/captains', to = flag('out') ?? 'public/uncharted/visitors';
const HEIGHT = 420, SMALL = 200;

/** In parts of the picture. Four numbers are a box: left, top, right, bottom. More are the corners of a shape, x and y in turn. */
type Shape = number[];
/** How light, how strong, which hue. */
type Tone = readonly [light: number, chroma: number, hue: number];
interface Part {
  /** The range of hues it has now, in degrees. It may pass 360. */
  hue?: [number, number];
  /** The ranges of strength and light it has now. */
  c?: [number, number];
  l?: [number, number];
  /** Where it is, in parts of the picture, and the places in there that are something else. */
  at?: Shape[];
  not?: Shape[];
  /** What it becomes on a, b and c. Left out: as painted. */
  to: [Tone?, Tone?, Tone?];
}

const navy: Tone = [.33, .065, 262], steel: Tone = [.47, .055, 246], slate: Tone = [.38, .025, 255], burgundy: Tone = [.37, .095, 18];
const teal: Tone = [.43, .06, 195], forest: Tone = [.39, .055, 152], olive: Tone = [.47, .06, 112], leather: Tone = [.43, .065, 52];
const ochre: Tone = [.61, .11, 76], rust: Tone = [.5, .115, 42], plum: Tone = [.38, .075, 340], sand: Tone = [.7, .045, 78], sky: Tone = [.6, .055, 236];
const black: Tone = [.27, .014, 275], brown: Tone = [.38, .055, 50], chestnut: Tone = [.43, .085, 42], auburn: Tone = [.41, .1, 30];
const ginger: Tone = [.58, .13, 50], blond: Tone = [.73, .09, 84], silver: Tone = [.68, .012, 250], iron: Tone = [.47, .012, 255];

/** Cloth with hardly any colour of its own, dark or light. */
const dark = { c: [0, .04], l: [.18, .5] } satisfies Partial<Part>;
const pale = { c: [0, .055], l: [.42, 1] } satisfies Partial<Part>;
const below = (y: number): Shape[] => [[0, y, 1, 1]];
const above = (y: number, left = 0, right = 1): Shape[] => [[left, 0, right, y]];

const figures: Record<string, Part[]> = {
  annealer: [
    { ...dark, at: [[.2, 0, .62, .27]], to: [brown, auburn, chestnut] },
    { ...dark, at: below(.29), to: [steel, teal, olive] },
    { hue: [358, 36], c: [.05, .3], at: below(.42), to: [navy, slate, leather] },
  ],
  aureole: [
    { hue: [5, 62], c: [.02, .1], l: [.17, .46], at: [[0, .05, .42, .58], [.3, .05, .72, .2]], to: [black, auburn, ginger] },
    { hue: [50, 95], c: [.06, .3], at: below(.32), not: [[.66, .5, .72, .45, .92, .46, .9, .72, .84, .95, .6, .95, .6, .85, .655, .7], [.77, .33, .97, .48], [.45, .3, .6, .352], [.36, .74, .52, .88], [.86, .76, .97, .85]], to: [steel, teal, rust] },
  ],
  avendahl: [
    { ...pale, at: [[.22, 0, .76, .12], [.1, .08, .52, .45], [.7, .1, .78, .27]], not: [[.3, .27, .8, .45]], to: [iron, black, chestnut] },
    { hue: [245, 312], c: [.03, .3], to: [burgundy, teal, forest] },
  ],
  battleship: [{ hue: [250, 318], c: [.03, .3], to: [burgundy, teal, olive] }],
  brinicle: [
    { ...pale, at: [[.18, 0, .72, .3]], not: [[.38, .118, .58, .15]], to: [iron, ginger, brown] },
    { hue: [170, 265], c: [.008, .2], l: [.28, 1], at: below(.3), to: [navy, rust, olive] },
  ],
  capstan: [
    { hue: [25, 68], c: [.108, .3], l: [.2, .74], at: above(.35, .28, .84), to: [black, blond, brown] },
    { hue: [225, 285], c: [.018, .2], at: below(.3), to: [burgundy, teal, olive] },
  ],
  clavius: [
    { c: [0, .07], l: [.3, 1], at: [[.22, 0, .8, .17], [.22, .1, .42, .3], [.66, .1, .8, .3]], to: [black, ginger, brown] },
    { hue: [285, 350], c: [.035, .3], at: below(.32), to: [sky, ochre, rust] },
    { ...dark, l: [.18, .42], at: below(.34), to: [navy, forest, leather] },
  ],
  cruiser: [
    { ...dark, at: [[.15, 0, .76, .38]], not: [[.3, .28, .8, .4]], to: [chestnut, iron, ginger] },
    { hue: [245, 312], c: [.03, .3], to: [burgundy, slate, olive] },
    { c: [0, .065], l: [.5, 1], at: below(.27), not: [[.72, .33, .98, .58], [.27, .8, .56, 1]], to: [sky, sand, [.5, .065, 55]] },
  ],
  defender: [
    { ...pale, l: [.3, 1], at: [[.36, 0, .72, .1], [.36, .05, .48, .2], [.5, .19, .7, .26]], to: [black, silver, brown] },
    { c: [0, .1], hue: [235, 310], l: [.18, .45], at: below(.3), to: [burgundy, teal, olive] },
  ],
  'ev-01': [
    { c: [.02, .16], hue: [15, 75], l: [.16, .5], at: above(.32, .22, .7), not: [[.374, .256, .444, .29, .515, .32, .515, .37, .34, .3]], to: [black, [.35, .08, 28], [.47, .012, 70]] },
    { hue: [125, 200], c: [.018, .1], at: below(.3), not: [[.52, .49, 1, .83]], to: [navy, plum, rust] },
  ],
  intrepid: [
    { ...dark, at: [[.08, 0, .68, .31]], to: [auburn, chestnut, [.45, .09, 300]] },
    { hue: [0, 40], c: [.055, .3], at: below(.33), to: [steel, teal, ochre] },
  ],
  jackdaw: [
    { ...pale, l: [.3, 1], at: [[.18, 0, .72, .33]], not: [[.38, .13, .5, .19], [.5, .17, .56, .21]], to: [black, ginger, blond] },
    { hue: [318, 22], c: [.045, .3], at: below(.28), to: [navy, forest, leather] },
  ],
  karuzara: [
    { hue: [8, 58], c: [.05, .3], l: [.16, .84], at: [[0, 0, .4, .6]], to: [brown, blond, plum] },
    { hue: [8, 40], c: [.06, .3], l: [.16, .7], at: [[.4, 0, .54, .12], [.66, .14, .76, .4]], to: [brown, blond, plum] },
    { hue: [48, 98], c: [.06, .3], at: below(.36), not: [[.84, .5, 1, .76], [.18, .8, .34, 1]], to: [steel, teal, rust] },
  ],
  lamplighter: [
    { hue: [230, 300], c: [.018, .2], at: above(.42, .18, .72), to: [burgundy, [.52, .1, 74], forest] },
    { hue: [48, 98], c: [.06, .3], at: below(.34), to: [steel, teal, rust] },
  ],
  'lee-shore': [
    { hue: [62, 100], c: [.07, .3], at: above(.25, .18, .72), to: [navy, teal, rust] },
    { hue: [150, 215], c: [.018, .2], at: below(.26), to: [steel, burgundy, leather] },
  ],
  lodestone: [
    { ...pale, at: [[.26, .1, .62, .3]], to: [black, ginger, iron] },
    { hue: [240, 318], c: [.016, .2], to: [burgundy, teal, forest] },
  ],
  penumbra: [
    { ...pale, at: [[0, 0, .75, .85]], not: [[.475, .16, .65, .235], [.44, .36, .65, .8], [.65, .5, .8, .8]], to: [black, chestnut, blond] },
    { ...dark, l: [.18, .45], at: below(.42), to: [navy, forest, plum] },
  ],
  riveter: [
    { hue: [8, 38], c: [.1, .3], at: above(.31, 0, .66), to: [navy, ochre, forest] },
    { hue: [22, 52], c: [.085, .3], at: below(.33), not: [[.36, .625, .545, .58, .69, .615, .76, .66, .69, .69, .55, .75, .45, .84, .37, .85, .335, .75], [.675, .72, .85, .715, .93, .77, .945, .87, .9, .88, .68, .83], [.37, .29, .64, .29, .6, .39, .42, .37]], to: [steel, teal, plum] },
  ],
  scout: [
    { hue: [350, 36], c: [.05, .3], at: above(.37), not: [[.53, .225, .66, .28]], to: [black, blond, brown] },
    { hue: [285, 345], c: [.03, .3], at: below(.33), to: [navy, teal, rust] },
    { c: [0, .065], l: [.5, 1], at: below(.34), not: [[.1, .7, .47, .96], [.66, .84, .9, 1]], to: [undefined, sky, [.52, .065, 55]] },
  ],
  shackleton: [
    { ...pale, l: [.3, 1], at: above(.35), not: [[.56, .11, .715, .28]], to: [black, chestnut, blond] },
    { c: [0, .065], l: [.34, 1], at: below(.38), to: [steel, sand, [.52, .08, 48]] },
  ],
  'spare-hand': [
    { ...dark, at: [[.2, 0, .88, .33]], to: [iron, brown, auburn] },
    { hue: [318, 30], c: [.025, .3], l: [.18, .58], at: below(.28), not: [[0, .32, .22, .62]], to: [navy, teal, olive] },
  ],
  'takaran-picket': [
    { hue: [225, 290], c: [.02, .3], at: above(.26), to: [black, blond, auburn] },
    { hue: [255, 318], c: [.03, .3], at: below(.28), to: [burgundy, forest, slate] },
  ],
  talus: [
    { ...dark, at: [[0, 0, .56, .44], [.5, 0, .72, .1]], to: [brown, auburn, iron] },
    { hue: [8, 48], c: [.075, .3], at: [[.34, .42, .86, 1]], not: [[.42, .3, .68, .44], [.805, .45, 1, .69]], to: [navy, teal, forest] },
  ],
  thawline: [
    { hue: [160, 235], c: [.02, .3], at: above(.38), to: [black, ginger, chestnut] },
    { hue: [165, 235], c: [.02, .3], at: below(.34), not: [[.04, .62, .5, .9]], to: [navy, burgundy, rust] },
  ],
  tranquility: [
    { hue: [5, 52], c: [.03, .2], l: [.18, .56], at: [[.1, 0, .66, 0, .68, .17, .65, .17, .63, .11, .592, .085, .504, .095, .45, .118, .44, .165, .4, .17, .36, .2, .34, .42, .1, .42]], to: [black, blond, iron] },
    { hue: [56, 100], c: [.055, .3], l: [.14, .72], at: below(.34), to: [steel, teal, plum] },
  ],
  verdancy: [
    { ...dark, l: [.17, .42], at: [[.08, 0, .58, .42]], to: [auburn, iron, brown] },
    { hue: [100, 175], c: [.014, .2], at: below(.34), not: [[.68, .15, 1, .46]], to: [navy, burgundy, rust] },
    { hue: [58, 92], c: [.04, .2], l: [.45, 1], at: [[.44, .56, .84, 1]], to: [sky, undefined, [.5, .05, 200]] },
  ],
  vigil: [
    { hue: [25, 68], c: [.1, .3], l: [.2, .72], at: [[.24, 0, .62, .15], [.24, .1, .36, .25]], to: [black, blond, brown] },
    { c: [0, .06], l: [.18, .46], at: below(.33), not: [[.62, .2, .82, .4]], to: [navy, burgundy, olive] },
  ],
  wayfarer: [
    { ...dark, at: above(.3, .28, .72), to: [iron, brown, chestnut] },
    { hue: [28, 66], c: [.1, .3], at: below(.34), not: [[.19, .5, .24, .5, .285, .6, .33, .6, .485, .63, .485, .7, .37, .735, .29, .79, .21, .72, .2, .61], [.78, .71, .86, .7, .95, .66, 1, .68, 1, .76, .97, .83, .93, .88, .8, .86, .77, .78], [.69, .54, .98, .73]], to: [steel, teal, olive] },
  ],
};

/** Who speaks for a power or runs another company: the figure, and a tone for each of its parts. */
const envoys: Record<string, [figure: string, ...(Tone | undefined)[]]> = {
  'hadiza-fairweather': ['shackleton', [.3, .02, 40], [.6, .085, 245]],
  'torvald-nakagawa': ['defender', [.6, .012, 250], [.45, .13, 32]],
  'anneke-sorrentino': ['takaran-picket', [.82, .03, 90], [.57, .014, 250]],
  'oriel-castagna': ['clavius', [.45, .07, 45], [.72, .1, 190], [.36, .06, 215]],
  'brannock-steyn': ['lodestone', [.55, .02, 60], [.5, .085, 62]],
  'idris-bello': ['wayfarer', [.3, .012, 250], [.58, .1, 225]],
  'ulrike-quist': ['intrepid', [.78, .07, 84], [.42, .03, 250]],
  'tove-adeleke': ['verdancy', [.32, .03, 30], [.66, .13, 72], [.8, .05, 95]],
  'keziah-marrable': ['jackdaw', [.34, .07, 30], [.42, .08, 145]],
  'ansgar-olufemi': ['avendahl', [.8, .012, 60], [.55, .12, 2]],
  'solveig-anand': ['aureole', [.25, .014, 275], [.55, .12, 48]],
  'farrow-vanterpool': ['ev-01', [.55, .09, 70], [.56, .12, 128]],
  'hollis-amundrud': ['brinicle', [.9, .01, 90], [.72, .012, 255]],
  'imara-roke': ['tranquility', [.28, .03, 20], [.45, .14, 15]],
  'ravindra-lisle': ['cruiser', [.25, .014, 275], [.3, .02, 275], [.72, .12, 88]],
  'tamar-oduba': ['talus', [.3, .03, 40], [.6, .1, 238]],
};

/** Where the middle of the head is, from the left, and the chin, from the top. */
const heads: Record<string, [middle: number, chin: number]> = {
  annealer: [.43, .31], aureole: [.55, .27], avendahl: [.55, .28], battleship: [.48, .28], brinicle: [.46, .3], capstan: [.57, .32], clavius: [.51, .34],
  cruiser: [.53, .28], defender: [.54, .28], 'ev-01': [.5, .3], intrepid: [.43, .34], jackdaw: [.47, .3], karuzara: [.53, .33], lamplighter: [.5, .3],
  'lee-shore': [.47, .3], lodestone: [.41, .28], penumbra: [.5, .31], riveter: [.5, .28], scout: [.49, .33], shackleton: [.57, .31], 'spare-hand': [.48, .33],
  'takaran-picket': [.45, .33], talus: [.49, .28], thawline: [.5, .37], tranquility: [.46, .31], verdancy: [.45, .32], vigil: [.5, .35], wayfarer: [.5, .31],
};

// Björn Ottosson's OKLab, on linear light.
const linear = Float64Array.from({ length: 256 }, (_, i) => (i / 255 <= .04045 ? i / 255 / 12.92 : ((i / 255 + .055) / 1.055) ** 2.4));
const byte = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)));
function toLch(r: number, g: number, b: number) {
  const R = linear[r], G = linear[g], B = linear[b];
  const l = Math.cbrt(.4122214708 * R + .5363325363 * G + .0514459929 * B), m = Math.cbrt(.2119034982 * R + .6806995451 * G + .1073969566 * B),
    s = Math.cbrt(.0883024619 * R + .2817188376 * G + .6299787005 * B);
  const a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, z = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(a, z), ((Math.atan2(z, a) * 180) / Math.PI + 360) % 360] as const;
}
function toRgb(L: number, C: number, h: number) {
  const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(byte);
}

/** 1 inside a range, 0 outside it, and a short slope at each end, so no speckles are left at an edge. */
function inside(value: number, [low, high]: readonly [number, number], slope: number) {
  const up = Math.min(1, Math.max(0, (value - low) / slope + .5)), down = Math.min(1, Math.max(0, (high - value) / slope + .5));
  return up * down;
}
function within(shape: Shape, x: number, y: number) {
  if (shape.length === 4) return x >= shape[0] && x < shape[2] && y >= shape[1] && y < shape[3];
  let odd = false;
  for (let i = 0, j = shape.length - 2; i < shape.length; j = i, i += 2) {
    if (shape[i + 1] > y !== shape[j + 1] > y && x < ((shape[j] - shape[i]) * (y - shape[i + 1])) / (shape[j + 1] - shape[i + 1]) + shape[i]) odd = !odd;
  }
  return odd;
}
function share(part: Part, x: number, y: number, [L, C, h]: readonly [number, number, number]) {
  if (part.at && !part.at.some((shape) => within(shape, x, y))) return 0;
  if (part.not?.some((shape) => within(shape, x, y))) return 0;
  let w = inside(L, part.l ?? [.14, 1.1], .06) * inside(C, [part.c![0] || -1, part.c![1]], .02);
  if (part.hue && w) {
    const [low, high] = part.hue, wide = (high - low + 360) % 360;
    w *= inside(((h - low + 540) % 360) - 180 < -90 ? 999 : ((h - low + 360) % 360 > 300 ? (h - low + 360) % 360 - 360 : (h - low + 360) % 360), [0, wide], 8);
  }
  return w;
}

/** A square cut from a standing figure can catch the tip of a hand or a tool. What is cut off from the head and shoulders goes. */
function dropScraps(px: Buffer, side: number) {
  const piece = new Int32Array(side * side);
  const sizes = [0];
  for (let start = 0; start < piece.length; start++) {
    if (piece[start] || px[start * 4 + 3] < 24) continue;
    const id = sizes.length, todo = [start];
    let n = 0;
    piece[start] = id;
    while (todo.length) {
      const i = todo.pop()!, x = i % side;
      n++;
      for (const j of [x ? i - 1 : -1, x < side - 1 ? i + 1 : -1, i - side, i + side]) {
        if (j < 0 || j >= piece.length || piece[j] || px[j * 4 + 3] < 24) continue;
        piece[j] = id;
        todo.push(j);
      }
    }
    sizes.push(n);
  }
  const body = sizes.indexOf(Math.max(...sizes));
  for (let i = 0; i < piece.length; i++) if (piece[i] !== body) px[i * 4 + 3] = 0;
}

type Dress = (Tone | undefined)[];
/** One figure in other colours, a picture for each dress. */
async function dress(figure: string, dresses: Dress[]) {
  const parts = figures[figure];
  const { data, info } = await sharp(join(from, figure + '.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const count = info.width * info.height;
  const lch = Array.from({ length: count }, (_, i) => toLch(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]));
  const masks = parts.map((part) => {
    const mask = new Float32Array(count);
    let n = 0, light = 0, strong = 0;
    for (let i = 0; i < count; i++) {
      if (!data[i * 4 + 3]) continue;
      const w = (mask[i] = share(part, (i % info.width) / info.width, Math.floor(i / info.width) / info.height, lch[i]));
      n += w; light += w * lch[i][0]; strong += w * lch[i][1];
    }
    return { mask, light: light / n, strong: strong / n };
  });
  return { data, info, outs: dresses.map((tones) => {
    const out = Buffer.from(data);
    parts.forEach((_, p) => {
      const tone = tones[p];
      if (!tone) return;
      const { mask, light, strong } = masks[p], gain = tone[0] / light;
      for (let i = 0; i < count; i++) {
        const w = mask[i];
        if (w < .02) continue;
        const [L, C] = lch[i];
        // A strong colour keeps its own stronger and weaker places. A grey gets the new one evenly.
        const colour = tone[1] * (strong > .05 ? Math.min(1.5, Math.max(.45, C / strong)) : .8 + .2 * L);
        const made = toRgb(Math.min(.97, L * gain), colour, tone[2]);
        for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(out[i * 4 + c] * (1 - w) + made[c] * w);
      }
    });
    return out;
  }) };
}
/** Writes the figure and the square of the head. Gives back their weight. */
async function write(folder: string, name: string, figure: string, out: Buffer, info: OutputInfo) {
  const raw = { width: info.width, height: info.height, channels: 4 as const };
  const { size } = await sharp(out, { raw }).resize({ height: HEIGHT, kernel: 'lanczos3' }).webp({ quality: 74, alphaQuality: 80, effort: 6 }).toFile(join(folder, name + '.webp'));
  const side = Math.min(Math.round(heads[figure][1] * 1.5 * info.height), info.width);
  const left = Math.min(info.width - side, Math.max(0, Math.round(heads[figure][0] * info.width - side / 2)));
  const face = await sharp(out, { raw }).extract({ left, top: 0, width: side, height: side }).raw().toBuffer();
  dropScraps(face, side);
  const small = await sharp(face, { raw: { width: side, height: side, channels: 4 } }).resize(SMALL, SMALL, { kernel: 'lanczos3' })
    .webp({ quality: 74, alphaQuality: 80, effort: 6 }).toFile(join(folder, name + '-small.webp'));
  return size + small.size;
}

const only = flag('only')?.split(',');
const known = (await readdir(from)).map((f) => f.replace('.webp', ''));
const missing = known.filter((f) => !figures[f]);
if (missing.length) console.warn('No dress for ' + missing.join(', '));
const sheet: Buffer[][] = [];
let weight = 0;
const tall = (data: Buffer, info: OutputInfo) => sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).resize({ height: 300 }).png().toBuffer();
if (!only?.includes('envoys')) await mkdir(to, { recursive: true });
for (const [figure, parts] of Object.entries(figures)) {
  if (only && !only.includes(figure)) continue;
  const { data, info, outs } = await dress(figure, [0, 1, 2].map((k) => parts.map((part) => part.to[k])));
  const row = [await tall(data, info)];
  for (const [k, letter] of ['a', 'b', 'c'].entries()) {
    weight += await write(to, figure + '-' + letter, figure, outs[k], info);
    row.push(await tall(outs[k], info));
  }
  sheet.push(row);
}
if (!only || only.includes('envoys')) {
  const folder = flag('out') ?? 'public/uncharted/envoys', rows: Buffer[] = [];
  await mkdir(folder, { recursive: true });
  for (const [id, [figure, ...tones]] of Object.entries(envoys)) {
    const { info, outs } = await dress(figure, [tones]);
    weight += await write(folder, id, figure, outs[0], info);
    rows.push(await tall(outs[0], info));
  }
  while (rows.length) sheet.push(rows.splice(0, 4));
}
console.log(`${sheet.flat().length} pictures on the sheet, ${Math.round(weight / 1024)} kB written`);

const path = flag('sheet');
if (path) {
  const W = 250, H = 300, across = 2;
  const tiles = sheet.flatMap((row, r) => row.map((input, c) => ({ input, left: ((r % across) * 4 + c) * W, top: Math.floor(r / across) * H })));
  const cut = await Promise.all(tiles.map(async (t) => ({ ...t, input: await sharp(t.input).resize(W, H, { fit: 'cover' }).toBuffer() })));
  await sharp({ create: { width: across * 4 * W, height: Math.ceil(sheet.length / across) * H, channels: 3, background: '#24272e' } }).composite(cut).jpeg({ quality: 84 }).toFile(path);
}
