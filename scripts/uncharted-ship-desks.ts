// Run with node --import tsx scripts/uncharted-ship-desks.ts [folder with the masks]
// Makes the pictures of our own ship's desks:
//   desks/<desk>.webp        the cutaway of a room for the inner ring of the fan, in the shape of a station's pod
//   crew/<id>.webp, -small   everybody who can sign on, without the ground behind them. Needs the masks of uncharted-lift.swift.
// The rooms are cut from the bridges and the people from their portraits, so a new painting of either reaches both.
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import sharp from 'sharp';
import { hires, officers } from '../src/lib/uncharted/crew';

const root = 'public/uncharted/';
const kB = (file: string) => (statSync(file).size / 1024).toFixed(1).padStart(6) + ' kB  ' + file;

/** The room, and the square of it that the cutaway shows: left, top and side on a picture of 830 × 464. */
const rooms = {
  helm: ['scout', 330, 105, 345],
  navigation: ['research', 352, 70, 345],
  tactical: ['watch', 455, 5, 345],
  engineer: ['tender', 5, 55, 345],
  operations: ['salvage', 255, 40, 345],
  crew: ['garden', 15, 110, 345],
} as const;

/** Dark metal and gold where a station's pods are ivory, on the same 420 canvas. */
const shell = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420" viewBox="0 0 420 420" stroke="#08090c" stroke-width="6" stroke-linejoin="round">
  <path fill="#6d727c" d="M30 265V143Q30 128 46 118L210 32l164 86q16 10 16 25v122h-26V142L210 63 56 142v123Z"/>
  <path fill="#a7abb3" stroke="none" d="M34 143q0-13 14-21L210 37l162 85q14 8 14 21l-8 1q0-8-11-14L210 49 53 130q-11 6-11 14Z"/>
  <path fill="#3b3f47" stroke="none" d="M35 263V146l15 4v113Zm350 0V146l-15 4v113Z"/>
  <path fill="#5c616b" d="m25 269 31-15 54 52 52 26h96l52-26 54-52 31 15v31l-126 77H151L25 300Z"/>
  <path fill="#30343b" d="m55 279 102 66h106l102-66v36l-100 62H155L55 315Z"/>
  <path fill="#7b808a" d="M158 333h104l11 46H147Z"/>
  <path fill="#24272d" d="M24 266 65 284v42l-41-20Zm372 0-41 18v42l41-20Z"/>
  <path fill="#ffc35c" d="m32 277 23 10v24l-23-10Zm356 0-23 10v24l23-10ZM182 381l6-17h44l6 17Z"/>
</svg>`;
const inside = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"><path d="M52 140 210 59l158 81v136l-108 70H160L52 276Z"/></svg>`;
const shade = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"><defs><linearGradient id="d" x2="0" y2="1"><stop offset=".5" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></linearGradient></defs><path fill="url(#d)" d="M52 140 210 59l158 81v136l-108 70H160L52 276Z"/></svg>`;

mkdirSync(root + 'desks', { recursive: true });
for (const [desk, [room, left, top, side]] of Object.entries(rooms)) {
  const view = await sharp(await sharp(root + 'bridges/' + room + '.webp').resize(830, 464).png().toBuffer()).extract({ left, top, width: side, height: side }).resize(330, 330).png().toBuffer();
  const room420 = await sharp({ create: { width: 420, height: 420, channels: 4, background: '#0000' } })
    .composite([{ input: view, left: 45, top: 40 }, { input: Buffer.from(inside), blend: 'dest-in' }, { input: Buffer.from(shade) }, { input: Buffer.from(shell) }]).png().toBuffer();
  const to = root + 'desks/' + desk + '.webp';
  await sharp(room420).resize(240, 240).webp({ quality: 82, alphaQuality: 90, effort: 6, smartSubsample: true }).toFile(to);
  console.log(kB(to));
}

const masks = process.argv[2];
if (masks) {
  mkdirSync(root + 'crew', { recursive: true });
  for (const { id } of [...officers, ...hires]) {
    const { data, info } = await sharp(root + 'people/' + id + '.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width, height } = info, n = width * height;
    const soft = await sharp(readFileSync(masks + '/' + id + '-mask.png')).resize(width, height).toColourspace('b-w').extractChannel(0).blur(0.9).raw().toBuffer();
    // Half a pixel inside the line, so nothing of the old ground comes along.
    const alpha = new Float32Array(n);
    for (let i = 0; i < n; i++) alpha[i] = Math.min(1, Math.max(0, (soft[i] / 255 - 0.42) / 0.45));
    // The portrait ends at its frame. There the shoulder fades out instead of standing there cut off.
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const edge = Math.min(x, width - 1 - x) / 20, crown = (y + 1) / 5;
      alpha[y * width + x] *= Math.min(1, edge, crown);
    }
    // On the line itself the colour is half ground: take it from the nearest pixels well inside.
    const inner = Buffer.alloc(n * 4);
    for (let i = 0; i < n; i++) {
      const keep = soft[i] > 250 ? 255 : 0;
      for (let c = 0; c < 3; c++) inner[i * 4 + c] = data[i * 3 + c];
      inner[i * 4 + 3] = keep;
    }
    const spread = await sharp(inner, { raw: { width, height, channels: 4 } }).blur(2.2).raw().toBuffer();
    const out = Buffer.alloc(n * 4);
    for (let i = 0; i < n; i++) {
      const own = soft[i] > 250 || spread[i * 4 + 3] < 12;
      for (let c = 0; c < 3; c++) out[i * 4 + c] = own ? data[i * 3 + c] : spread[i * 4 + c];
      out[i * 4 + 3] = Math.round(alpha[i] * 255);
    }
    for (const [tail, tall, quality] of [['', 640, 76], ['-small', 300, 82]] as const) {
      const to = root + 'crew/' + id + tail + '.webp';
      await sharp(out, { raw: { width, height, channels: 4 } }).resize({ height: tall }).webp({ quality, alphaQuality: 92, effort: 6, smartSubsample: true }).toFile(to);
      console.log(kB(to));
    }
  }
}
