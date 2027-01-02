// What one sees from the streets of the five ports beyond the belt, for `uncharted-far-grounds.ts`. Flat shapes, two
// steps of shadow and one of light, which comes from the upper left. Far things have no line round them, near ones do.

import sharp from 'sharp';
import { toLch, toRgb } from './uncharted-oklch';

/** The picture to fill: how wide it is, and how far down the window goes. */
export interface Frame { wide: boolean; w: number; floor: number }
/** The view, and the colour of what lies nearest, which also shows under the handrail. */
export interface View { body: string; shore: string }

const INK = '#050a14';
function dice(seed: number) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) >>> 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
let ids = 0;
const sky = ({ w, floor }: Frame, top: string, low: string, n: number, seed: number) => {
  const roll = dice(seed), id = 'sky' + ++ids;
  let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs><rect width="${w}" height="${floor + 10}" fill="url(#${id})"/>`;
  for (let i = 0; i < n; i++) s += `<circle cx="${(roll() * w).toFixed(1)}" cy="${(roll() * floor).toFixed(1)}" r="${(0.7 + roll() ** 4 * 1.8).toFixed(2)}" fill="#dfeaff" opacity="${(0.35 + roll() * 0.6).toFixed(2)}"/>`;
  return s;
};
const put = (x: number, y: number, k: number, body: string) => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${INK}" stroke-width="3" stroke-linejoin="round">${body}</g>`;
/** Io, which is yellow, and small from here. */
const dot = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#a8842c"/><path d="M${x + r * 0.2},${y - r * 0.98}A${r},${r} 0 1 0 ${x + r * 0.2},${y + r * 0.98}A${r * 1.5},${r * 1.5} 0 0 0 ${x + r * 0.2},${y - r * 0.98}Z" fill="#f6d65c"/><circle cx="${x - r * 0.4}" cy="${y + r * 0.2}" r="${r * 0.16}" fill="#c2602e"/>`;
const flare = (x: number, y: number, k: number, fill = '#ffcf87') => `<circle cx="${x}" cy="${y}" r="${7 * k}" fill="${fill}" opacity=".25"/><circle cx="${x}" cy="${y}" r="${2.6 * k}" fill="#fff4d8"/>`;

/** A barge with three blocks of ice behind a small cab. */
const barge = (x: number, y: number, k: number) => put(x, y, k,
  `<path d="M-120,8H92V18H-120Z" fill="#33506d"/>` + [-112, -58, -4].map((a) => `<path d="M${a},-24l8,-8h40l-8,8v32h-40z" fill="#9fd4ea"/><path d="M${a},-24h40v32h-40z" fill="#d9f3fb"/><path d="M${a + 6},-16h14M${a + 6},-8h24" stroke="#9fcbe0" stroke-width="2"/>`).join('') +
  `<path d="M52,-26h34l22,22v14H52Z" fill="#f2e8d5"/><path d="M76,-20h10l14,14H76Z" fill="#ffc777"/><path d="M-136,4h18v18h-18z" fill="#d97b4a"/><path d="M-138,7l-34,6l34,6z" fill="#8be4ff" stroke="none"/>`);
/** The ferry to the shore: a small hull under a long balloon. */
const ferry = (x: number, y: number, k: number) => put(x, y, k,
  `<path d="M-92,-40C-92,-78 -50,-92 6,-92C66,-92 104,-72 104,-44C104,-16 66,2 6,2C-50,2 -92,-8 -92,-40Z" fill="#f2e8d5"/><path d="M-92,-40C-92,-8 -50,2 6,2C66,2 104,-16 104,-44C84,-22 50,-16 6,-16C-40,-16 -80,-20 -92,-40Z" fill="#cf9a63" stroke="none"/><path d="M-30,-90C-44,-60 -44,-30 -30,0M44,-88C56,-60 56,-30 44,-2" fill="none" stroke="#8c5b34" stroke-width="2.4"/><path d="M-86,-58l-34,-20v64l34,-12z" fill="#e5484d"/>` +
  `<path d="M-40,2l10,20M40,2l-10,20M0,2v20" stroke="#26374f"/><path d="M-52,22H56l-14,26H-36Z" fill="#26374f"/><path d="M-38,29h16v9h-16zM-12,29h16v9h-16zM14,29h16v9h-16z" fill="#ffc777" stroke-width="2"/>`);
/** A tender: two round tanks in a frame, a cab, and a light. */
const tender = (x: number, y: number, k: number) => put(x, y, k,
  `<path d="M-112,12H84v10H-112z" fill="#3a5a68"/>` + [-74, 4].map((a) => `<circle cx="${a}" cy="-18" r="34" fill="#9cb9bd"/><path d="M${a - 34},-18a34,34 0 0 1 58,-24a46,46 0 0 1 -38,56a34,34 0 0 1 -20,-32z" fill="#e6efec" stroke="none"/><path d="M${a - 34},-22h68v9h-68z" fill="#4fd0c8"/>`).join('') +
  `<path d="M-40,-46V12M40,-46V12M-112,-10V12" stroke-width="7"/><path d="M50,-22h30l22,20v18H50z" fill="#f2e8d5"/><path d="M76,-16h8l14,13H76z" fill="#ffc777"/><path d="M-130,4h20v22h-20z" fill="#5f8796"/><path d="M-132,8l-38,7l38,7z" fill="#8be4ff" stroke="none"/>`) + flare(x + 66 * k, y - 30 * k, 2.2 * k + 0.5);
/** Loaded maps of `public/worlds`, a little softened, so that they come out in flat shapes. */
const maps = new Map<string, Promise<{ data: Buffer; width: number; height: number }>>();
function mapOf(name: string, soft: number) {
  const key = name + soft;
  if (!maps.has(key)) maps.set(key, sharp(`public/worlds/${name}.webp`).removeAlpha().blur(soft).raw().toBuffer({ resolveWithObject: true }).then(({ data, info }) => ({ data, width: info.width, height: info.height })));
  return maps.get(key)!;
}
interface Look {
  /** What lies in the middle of the disc, in degrees, or `up` degrees above the middle. */
  lat?: number; lon?: number; up?: number;
  /** How far its axis leans to the right. */
  lean?: number;
  soft?: number;
  /** How many steps of light there are between black and white, and what is done to the colours. */
  steps?: number; light?: number; span?: number; strong?: number; hue?: number;
  /** Where the light comes from: right, up, to us. */
  sun?: [number, number, number];
  /** How dark the two steps of shadow are, and where they begin. */
  dark?: [number, number]; from?: [number, number];
  air?: string;
}
/** A world from its map in the game, in flat tones, as far as it is inside the frame. */
async function globe({ w, floor }: Frame, name: string, cx: number, cy: number, r: number, look: Look = {}) {
  const { lat = 0, lon = 0, up = 0, lean = 0, soft = 1.2, steps = 15, light = 1, span = 1, strong = 1, hue = 0, sun = [-0.62, 0.5, 0.6], dark = [0.62, 0.36], from = [0.16, -0.14], air } = look;
  const map = await mapOf(name, soft), R = Math.PI / 180;
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(floor + 10, Math.ceil(cy + r)), W = x1 - x0, H = y1 - y0;
  const out = Buffer.alloc(W * H * 4), long = Math.hypot(...sun), [cu, su, cl, sl, ca, sa] = [Math.cos(up * R), Math.sin(up * R), Math.cos(lean * R), Math.sin(lean * R), Math.cos(lat * R), Math.sin(lat * R)];
  let mean = 0;
  for (let i = 0; i < map.data.length; i += 3 * 997) mean += toLch(map.data[i], map.data[i + 1], map.data[i + 2])[0];
  mean /= Math.ceil(map.data.length / (3 * 997));
  const pick = (u: number, v: number, c: number) => {
    const x = (((u % 1) + 1) % 1) * map.width - 0.5, y = Math.min(map.height - 1.001, Math.max(0, v * map.height - 0.5)), a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b;
    const at = (i: number, j: number) => map.data[(j * map.width + ((i + map.width) % map.width)) * 3 + c];
    return (at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q;
  };
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = (x0 + i + 0.5 - cx) / r, y = (cy - (y0 + j + 0.5)) / r, d = Math.hypot(x, y);
      if (d > 1 + 1 / r) continue;
      const z = Math.sqrt(Math.max(0, 1 - Math.min(1, d) ** 2));
      // Back to the map: first the tilt towards us, then the lean, then the place in the middle.
      const [y2, z2] = [y * cu - z * su, y * su + z * cu], [x3, y3] = [x * cl - y2 * sl, x * sl + y2 * cl];
      const north = y3 * ca + z2 * sa, out3 = z2 * ca - y3 * sa;
      const v = 0.5 - Math.asin(Math.max(-1, Math.min(1, north))) / Math.PI, u = 0.5 + (lon * R + Math.atan2(x3, out3)) / (2 * Math.PI);
      const [L, C, h] = toLch(Math.round(pick(u, v, 0)), Math.round(pick(u, v, 1)), Math.round(pick(u, v, 2)));
      const raised = Math.min(0.97, Math.max(0.05, (mean + (L - mean) * span) * light)), at = raised * steps, whole = Math.floor(at), edge = Math.min(1, Math.max(0, (at - whole - 0.5) * 5 + 0.5));
      const lit = (x * sun[0] + y * sun[1] + z * sun[2]) / long, soften = (a: number) => Math.min(1, Math.max(0, (lit - a) * Math.min(90, r / 2) + 0.5));
      const shade = dark[1] + (dark[0] - dark[1]) * soften(from[1]) + (1 - dark[0]) * soften(from[0]), rim = d > 1 - Math.min(0.035, 7 / r) && lit > from[0] ? 0.1 : 0;
      const made = toRgb(((whole + edge) / steps) * (0.3 + 0.7 * shade) + rim, C * strong * (0.5 + 0.5 * shade), h + hue + (1 - shade) * 10), k = (j * W + i) * 4;
      for (let c = 0; c < 3; c++) out[k + c] = made[c];
      out[k + 3] = Math.round(255 * Math.min(1, Math.max(0, (1 - d) * r + 0.5)));
    }
  const png = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(), id = 'g' + ++ids, thick = Math.min(r * 0.1, 34);
  return (air ? `<defs><radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r + thick}" gradientUnits="userSpaceOnUse"><stop offset="${r / (r + thick)}" stop-color="${air}" stop-opacity=".8"/><stop offset="1" stop-color="${air}" stop-opacity="0"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="${r + thick}" fill="url(#${id})"/>` : '') +
    `<image x="${x0}" y="${y0}" width="${W}" height="${H}" href="data:image/png;base64,${png.toString('base64')}"/>`;
}
/** The ground below, as a low arc. `top` is where its middle comes, and it is this much lower at the sides. */
const below = (f: Frame, name: string, top: number, drop: number, look: Look) => {
  const half = f.w / 2, r = (half * half + drop * drop) / (2 * drop);
  return globe(f, name, half, top + r, r, { up: (Math.acos(1 - (f.floor - top) * 0.5 / r) * 180) / Math.PI * -1 + 90, soft: 0.8, sun: [-0.5, 0.82, 0.42], from: [0.3, 0.12], ...look });
};
/** Streaks of cloud along an arc. */
function streaks(f: Frame, top: number, drop: number, n: number, fill: string, seed: number, k = 1) {
  const roll = dice(seed);
  return Array.from({ length: n }, () => {
    const x = roll() * f.w, q = roll() ** 1.3, y = top + drop * ((2 * x) / f.w - 1) ** 2 + 8 + q * (f.floor - top), a = (40 + roll() * 120) * (0.5 + q) * k, b = a * (0.035 + roll() * 0.03) + 1.5, lean = ((x - f.w / 2) / f.w) * drop * 0.16;
    return `<path transform="rotate(${lean.toFixed(1)} ${x.toFixed(0)} ${y.toFixed(0)})" d="M${(x - a).toFixed(1)},${y.toFixed(1)}q${(a * 0.5).toFixed(1)},${(-b * 2).toFixed(1)} ${a.toFixed(1)},${(-b).toFixed(1)}t${a.toFixed(1)},${(b * 0.6).toFixed(1)}q${(-a * 0.6).toFixed(1)},${(b * 1.4).toFixed(1)} ${(-a).toFixed(1)},${(b * 0.9).toFixed(1)}t${(-a).toFixed(1)},${(-b * 0.5).toFixed(1)}z" fill="${fill}"/>`;
  }).join('');
}
/** Craters along an arc, flatter and smaller to the horizon: the pit, and the lit wall on the far side from the light. */
function pits(f: Frame, top: number, drop: number, n: number, size: number, seed: number, [pit, lip, rim]: [string, string, string]) {
  const roll = dice(seed);
  return Array.from({ length: n }, () => {
    const x = roll() * f.w, q = roll() ** 1.2, y = top + drop * ((2 * x) / f.w - 1) ** 2 + 4 + q * (f.floor - top), a = size * (0.18 + q * 0.9) * (0.35 + roll() ** 2 * 1.3), b = a * (0.13 + q * 0.16);
    return { y, s: `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(a * 1.16).toFixed(1)}" ry="${(b * 1.2).toFixed(1)}" fill="${rim}"/><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${a.toFixed(1)}" ry="${b.toFixed(1)}" fill="${pit}"/><path d="M${(x - a * 0.5).toFixed(1)},${(y + b * 0.86).toFixed(1)}A${a.toFixed(1)},${b.toFixed(1)} 0 0 0 ${(x + a).toFixed(1)},${y.toFixed(1)}A${(a * 1.1).toFixed(1)},${(b * 1.5).toFixed(1)} 0 0 1 ${(x - a * 0.5).toFixed(1)},${(y + b * 0.86).toFixed(1)}Z" fill="${lip}"/>` };
  }).sort((a, b) => a.y - b.y).map(({ s }) => s).join('');
}
/** The rind of Triton: short ridges that bend and cross. */
function rind(f: Frame, top: number, drop: number, n: number, seed: number, [dark, lit]: [string, string]) {
  const roll = dice(seed);
  return Array.from({ length: n }, () => {
    const x = roll() * f.w, q = roll() ** 1.3, y = top + drop * ((2 * x) / f.w - 1) ** 2 + 6 + q * (f.floor - top), a = (14 + roll() * 34) * (0.35 + q), b = a * (0.1 + q * 0.2) * (roll() < 0.5 ? 1 : -1), w = 1.4 + q * 2.6;
    const d = `M${(x - a).toFixed(1)},${y.toFixed(1)}q${(a * 0.5).toFixed(1)},${(-b * 2).toFixed(1)} ${a.toFixed(1)},${(-b * 0.4).toFixed(1)}t${a.toFixed(1)},${(b * 0.5).toFixed(1)}`;
    return `<path d="${d}" transform="translate(1 ${(w * 0.9).toFixed(1)})" stroke="${dark}" stroke-width="${(w * 1.5).toFixed(1)}"/><path d="${d}" stroke="${lit}" stroke-width="${w.toFixed(1)}"/>`;
  }).join('').replace(/^/, '<g fill="none" stroke-linecap="round">') + '</g>';
}
/** The cells of the nitrogen plain on Pluto, which turns over like soup: round, pressed together, flatter to the horizon. */
function cells(f: Frame, top: number, drop: number, seed: number, colour: string) {
  const roll = dice(seed), rows = 7;
  let s = '';
  for (let row = 0; row < rows; row++) {
    const q = ((row + 0.6) / rows) ** 1.5, a = 24 + 74 * q, b = a * (0.16 + 0.16 * q);
    for (let x = -a + (row % 2) * a; x < f.w + a; x += a * 1.86) {
      const n = 9, y = top + drop * ((2 * x) / f.w - 1) ** 2 + 6 + q * (f.floor - top + 10);
      const ring = Array.from({ length: n }, (_, k) => { const t = (k / n) * 2 * Math.PI, r = 0.86 + roll() * 0.26; return [x + Math.cos(t) * a * r, y + Math.sin(t) * b * r]; });
      s += ring.map(([c, d], k) => { const [e, g] = ring[(k + 1) % n]; return `${k ? '' : `M${((c + ring[n - 1][0]) / 2).toFixed(1)},${((d + ring[n - 1][1]) / 2).toFixed(1)}`}Q${c.toFixed(1)},${d.toFixed(1)} ${((c + e) / 2).toFixed(1)},${((d + g) / 2).toFixed(1)}`; }).join('') + 'Z';
    }
  }
  return `<path d="${s}" fill="none" stroke="${colour}" stroke-width="2.4" opacity=".6"/>`;
}
/** Everything drawn on the ground stays on it. */
const on = (f: Frame, top: number, drop: number, body: string) => {
  const big = (f.w * f.w / 4 + drop * drop) / (2 * drop), id = 'on' + ++ids;
  return `<clipPath id="${id}"><circle cx="${f.w / 2}" cy="${top + big}" r="${big}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
};
/** Uneven peaks along an arc, each with a lit side, a dark side and snow. */
function peaks(f: Frame, top: number, drop: number, from: number, to: number, high: number, seed: number, [lit, dark, snow]: [string, string, string]) {
  const roll = dice(seed), all: string[] = [];
  for (let x = from; x < to; x += high * (0.3 + roll() * 0.5)) {
    const middle = 1 - Math.abs((2 * (x - from)) / (to - from) - 1) ** 2, up = high * (0.3 + roll() * 0.7) * (0.35 + 0.65 * middle), a = up * (0.55 + roll() * 0.5), y = top + drop * ((2 * x) / f.w - 1) ** 2 + 5;
    const e = x + (roll() - 0.5) * a * 0.7, m = roll() * 0.3 + 0.35, p = (n: number) => n.toFixed(1);
    const left = [[x - a, y], [x - a * 0.66, y - up * 0.34], [x - a * 0.42, y - up * 0.42], [e - a * 0.14, y - up * 0.9], [e, y - up]], right = [[e + a * 0.16, y - up * 0.78], [e + a * 0.34, y - up * m], [x + a * 0.72, y - up * 0.26], [x + a, y]];
    const line = (q: number[][]) => q.map(([c, d]) => p(c) + ',' + p(d)).join('L');
    all.push(`<path d="M${line([...left, ...right])}Z" fill="${dark}"/><path d="M${line(left)}L${p(e - a * 0.03)},${p(y - up * 0.62)}L${p(x + a * 0.1)},${p(y - up * 0.34)}L${p(x - a * 0.14)},${p(y)}Z" fill="${lit}"/><path d="M${line(left.slice(3))}L${p(right[0][0])},${p(right[0][1])}L${p(e + a * 0.04)},${p(y - up * 0.7)}L${p(e - a * 0.06)},${p(y - up * 0.8)}Z" fill="${snow}"/>`);
  }
  return all.join('');
}

export const views: Record<string, (frame: Frame) => Promise<View>> = {
  // Jupiter over the ice, with the station's own ring across the window. The rings in the ground are Valhalla's.
  async callisto(f) {
    const [cx, cy, r] = f.wide ? [1120, 196, 214] : [640, 318, 262], top = f.floor - (f.wide ? 84 : 150), drop = f.wide ? 110 : 70;
    const jupiter = await globe(f, 'jupiter', cx, cy, r, { lat: -6, lon: f.wide ? -62 : -70, lean: 4, light: 1.1, span: 1.5, strong: 1.5, air: '#ffdcae' });
    const moons = (await globe(f, 'titania', ...(f.wide ? [640, 92, 17] : [226, 236, 20]) as [number, number, number], { light: 1.3, soft: 2, strong: 1.5, hue: 20 })) + (f.wide ? dot(1404, 190, 10) : dot(930, 356, 12));
    const ground = await below(f, 'callisto', top, drop, { lat: 15, lon: -56, light: 0.84, span: 1.9, strong: 1.7, hue: -6, air: '#c9a98a' });
    const [mx, my] = f.wide ? [740, top + 50] : [420, top + 82], k = f.wide ? 1 : 0.9;
    const valhalla = `<ellipse cx="${mx}" cy="${my}" rx="${70 * k}" ry="${10 * k}" fill="#d8c8b0"/>` + [1.6, 2.3, 3.1, 4, 5].map((n, i) => `<ellipse cx="${mx}" cy="${my + i * 2}" rx="${72 * n * k}" ry="${10.5 * n * k}" fill="none" stroke="#cbb79c" stroke-width="${4.4 - i * 0.6}" stroke-dasharray="${90 + i * 30} ${7 + i * 5}" opacity="${0.85 - i * 0.12}"/>`).join('');
    const marks = on(f, top, drop, valhalla + pits(f, top, drop, f.wide ? 74 : 60, 26, 7, ['#3d312b', '#a08c78', '#8a7766']));
    const arc = (d: number, w: number, c: string) => `<path d="M380,${246 + d}Q960,${72 + d} 1540,${240 + d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
    const ring = f.wide ? arc(0, 27, INK) + arc(0, 22, '#8497ab') + arc(-4, 13, '#e9e2d3') + `<path d="M380,255Q960,81 1540,249" fill="none" stroke="#26374f" stroke-width="2" stroke-dasharray="46 4"/><path d="M380,253Q960,79 1540,247" fill="none" stroke="#ffc777" stroke-width="5" stroke-dasharray="26 124"/>` : '';
    return { body: sky(f, '#050d28', '#12305f', f.wide ? 260 : 300, 3) + jupiter + moons + ground + marks + ring + (f.wide ? barge(640, 276, 0.72) + barge(1350, 300, 0.46) + barge(950, 318, 0.3) : barge(310, 440, 0.86) + barge(830, 534, 0.6) + barge(480, 566, 0.32)), shore: '#5a4b43' };
  },
  // Saturn over the haze, a hole in it with the sea below, and the ferries on their way down.
  async titan(f) {
    const [cx, cy, r] = f.wide ? [1100, 138, 84] : [700, 250, 104], lean = 17, top = f.floor - (f.wide ? 128 : 210), drop = f.wide ? 100 : 66;
    const ring = (rx: number, w: number, c: string, o: number, front: boolean) => `<path d="M${cx - rx},${cy}A${rx},${rx * 0.16} 0 0 ${front ? 0 : 1} ${cx + rx},${cy}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`;
    const half = (front: boolean) => `<g transform="rotate(${-lean} ${cx} ${cy})">${ring(r * 2.24, r * 0.1, '#d9a866', 0.95, front)}${ring(r * 2.02, r * 0.13, '#ffe3ae', 1, front)}${ring(r * 1.78, r * 0.17, '#f0c98a', 1, front)}${ring(r * 1.5, r * 0.12, '#a9713f', 0.9, front)}</g>`;
    const saturn = half(false) + (await globe(f, 'saturn', cx, cy, r, { lat: 9, lean: -lean, light: 1.12, span: 1.9, strong: 1.5, hue: -6, air: '#ffcf8c' })) + half(true);
    const id = 'haze' + ++ids, big = (f.w * f.w / 4 + drop * drop) / (2 * drop), c = f.w / 2;
    // The air of Titan is as deep as this on the scale of the window: shell over shell, and the last one is far out.
    const shells = [[58, '#c8664a', 0.34], [42, '#ff9a5a', 0.4], [24, '#ffb46a', 0.55], [10, '#ffcf8c', 0.85]].map(([up, fill, o]) => `<circle cx="${c}" cy="${top + big}" r="${big + Number(up) * (f.wide ? 1 : 1.5)}" fill="${fill}" opacity="${o}"/>`).join('');
    const dome = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb155"/><stop offset=".45" stop-color="#e88a31"/><stop offset="1" stop-color="#a44c17"/></linearGradient><clipPath id="${id}c"><circle cx="${c}" cy="${top + big}" r="${big}"/></clipPath></defs><g clip-path="url(#${id}c)"><rect y="${top - 4}" width="${f.w}" height="${f.floor - top + 20}" fill="url(#${id})"/>${streaks(f, top, drop, 34, '#ffc36e', 71)}${streaks(f, top, drop, 40, '#c8661f', 72)}${streaks(f, top, drop, 16, '#ffdb98', 73, 0.7)}</g>`;
    const [sx, sy, k] = f.wide ? [690, f.floor - 42, 1.06] : [372, f.floor - 76, 1.24];
    const sea = `<g transform="translate(${sx} ${sy}) scale(${k})"><path d="M-196,8C-190,-12 -140,-16 -112,-26C-70,-38 -20,-26 26,-34C70,-40 96,-24 134,-22C172,-20 196,-6 190,10C186,24 140,22 112,32C76,42 40,30 2,36C-44,42 -74,30 -120,32C-160,32 -198,26 -196,8Z" fill="#8a3e15"/><path d="M-170,8C-160,-8 -116,-8 -92,-16C-56,-26 -14,-14 26,-22C62,-28 88,-14 120,-12C150,-10 168,0 162,10C154,20 124,16 100,24C66,32 36,20 2,26C-40,32 -70,20 -108,22C-140,22 -172,20 -170,8Z" fill="#241f33"/><path d="M-92,-16C-56,-26 -14,-14 26,-22C62,-28 88,-14 120,-12C94,-6 66,-14 40,-10C0,-4 -40,-12 -92,-16Z" fill="#3d3350"/><path d="M-128,4h46M-66,-2h58M20,-4h70M-40,10h84M70,8h52M-112,14h40" stroke="#f0a055" stroke-width="2.6" stroke-linecap="round"/></g>`;
    const ships = f.wide ? ferry(640, 214, 0.78) + ferry(1340, 236, 0.46) + ferry(930, 236, 0.24) : ferry(330, 350, 1.02) + ferry(826, 424, 0.56) + ferry(560, 420, 0.28);
    return { body: sky(f, '#140d2b', '#5a2634', f.wide ? 190 : 220, 5) + saturn + shells + dome + sea + ships, shore: '#a4511b' };
  },
  // The planet on its side with its rings as one thread, and the tenders with their tanks over the canyon.
  async titania(f) {
    const [cx, cy, r] = f.wide ? [1180, 142, 102] : [652, 250, 138], top = f.floor - (f.wide ? 104 : 196), drop = f.wide ? 104 : 74;
    const thread = `<g transform="rotate(12 ${cx} ${cy})"><path d="M${cx - 2},${cy}L${cx},${cy - r * 2.02}L${cx + 2},${cy}L${cx},${cy + r * 2.02}Z" fill="#e9fffc"/></g>`;
    const uranus = await globe(f, 'uranus', cx, cy, r, { lat: 30, lean: 82, light: 1.02, span: 1.6, strong: 1.25, air: '#a8f4ef' });
    const cap = `<ellipse cx="${cx - r * 0.46}" cy="${cy - r * 0.06}" rx="${r * 0.3}" ry="${r * 0.52}" fill="#eafffb" opacity=".34"/><ellipse cx="${cx - r * 0.4}" cy="${cy - r * 0.06}" rx="${r * 0.48}" ry="${r * 0.78}" fill="#eafffb" opacity=".2"/>`;
    const ground = await below(f, 'titania', top, drop, { lat: -18, lon: 20, light: 0.86, span: 2, strong: 0.8, air: '#9fc9cf' });
    // The canyon runs from the horizon to the railing. It is Messina's, and the station's name.
    const [a, b, t] = f.wide ? [900, 590, 1] : [620, 240, 1.5], roll = dice(25), left: string[] = [], right: string[] = [], lip: string[] = [];
    for (let i = 0; i <= 22; i++) {
      const q = i / 22, y = top + 3 + q ** 1.5 * (f.floor + 12 - top), x = a + (b - a) * (q ** 1.3 + 0.05 * Math.sin(q * 9)), wide = (3 + 64 * q ** 1.4) * (f.wide ? 1 : 0.9), jag = () => (roll() - 0.5) * 26 * q * t;
      left.push(`${(x - wide + jag()).toFixed(1)},${y.toFixed(1)}`);
      const far = x + wide * 0.5 + jag();
      right.unshift(`${far.toFixed(1)},${y.toFixed(1)}`);
      lip.push(`${(far + 2 + 13 * q).toFixed(1)},${y.toFixed(1)}`);
    }
    const canyon = `<path d="M${left.join('L')}L${[...lip].reverse().join('L')}Z" fill="#c3cccb"/><path d="M${left.join('L')}L${right.join('L')}Z" fill="#31414b"/><path d="M${left.join('L')}" fill="none" stroke="#4b5b64" stroke-width="5"/>`;
    const marks = on(f, top, drop, pits(f, top, drop, f.wide ? 60 : 50, 24, 23, ['#56646b', '#c6cfce', '#98a5a8']) + canyon);
    const all: [number, number, number][] = f.wide ? [[690, 226, 0.84], [1392, 262, 0.5], [930, 262, 0.34], [536, 268, 0.3]] : [[330, 420, 1.06], [820, 500, 0.66], [540, 520, 0.36]];
    return { body: sky(f, '#04121f', '#0d3347', f.wide ? 300 : 340, 6) + uranus + cap + thread + ground + marks + all.map(([x, y, k]) => tender(x, y, k)).join(''), shore: '#586a72' };
  },
  // Neptune over the nitrogen ice. The dark plumes lean with the wind, such as it is.
  async triton(f) {
    const [cx, cy, r] = f.wide ? [800, 158, 154] : [416, 300, 200], top = f.floor - (f.wide ? 108 : 212), drop = f.wide ? 112 : 76;
    const neptune = await globe(f, 'neptune', cx, cy, r, { lat: -12, lon: 30, lean: 24, light: 1.02, span: 2.2, strong: 1.25, air: '#78adff' });
    const wisps = `<g transform="rotate(-24 ${cx} ${cy})" fill="#e6f1ff" opacity=".85"><path d="M${cx - r * 0.62},${cy - r * 0.3}q${r * 0.3},${-r * 0.06} ${r * 0.62},${r * 0.01}q${-r * 0.3},${r * 0.05} ${-r * 0.62},${-r * 0.01}z"/><path d="M${cx - r * 0.34},${cy - r * 0.2}q${r * 0.2},${-r * 0.04} ${r * 0.44},0q${-r * 0.2},${r * 0.05} ${-r * 0.44},0z"/><path d="M${cx - r * 0.06},${cy + r * 0.5}q${r * 0.2},${-r * 0.03} ${r * 0.42},${r * 0.02}q${-r * 0.22},${r * 0.03} ${-r * 0.42},${-r * 0.02}z"/></g>`;
    const ground = await below(f, 'triton', top, drop, { lat: -24, lon: 10, light: 0.76, span: 2.4, strong: 1.9, hue: -46, air: '#e9c3d8' });
    const marks = on(f, top, drop, rind(f, top, drop, f.wide ? 190 : 170, 32, ['#9c7690', '#f4dbe4']));
    const plume = (x: number, k: number, up = 0) => {
      const y = top + drop * ((2 * x) / f.w - 1) ** 2 + 6 + up;
      return `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="6" cy="2" rx="40" ry="7" fill="#5b4560" opacity=".75"/><path d="M-5,2C-4,-44 -9,-76 2,-104C12,-128 52,-138 98,-138C152,-139 196,-150 272,-144C214,-136 176,-126 124,-122C74,-120 36,-120 24,-98C10,-72 10,-40 8,2Z" fill="#35284a"/><path d="M-2,2C-1,-44 -5,-76 6,-102C18,-124 56,-132 98,-132C70,-126 36,-124 20,-102C6,-74 4,-40 3,2Z" fill="#7a638e"/><path d="M60,-134q30,-10 62,-6M150,-142q34,-8 66,-4" fill="none" stroke="#7a638e" stroke-width="4" stroke-linecap="round"/></g>`;
    };
    const plumes: [number, number, number][] = f.wide ? [[1180, 1, 30], [1350, 0.72, 0], [1040, 0.42, 4], [590, 0.36, 2]] : [[690, 1.5, 70], [840, 1.04, 12], [560, 0.56, 6], [226, 0.5, 4]];
    return { body: sky(f, '#070a26', '#1d2560', f.wide ? 280 : 330, 8) + neptune + wisps + ground + marks + plumes.sort((a, b) => a[2] - b[2]).map((p) => plume(...p)).join(''), shore: '#b48fa4' };
  },
  // The white heart, the ice mountains at its edge, Charon, and the Sun, which is a star now.
  async pluto(f) {
    const [cx, cy, r] = f.wide ? [690, 158, 86] : [330, 276, 116], top = f.floor - (f.wide ? 104 : 206), drop = f.wide ? 112 : 78;
    const charon = await globe(f, 'charon', cx, cy, r, { lat: 24, lon: 0, lean: 14, light: 1.22, span: 2, strong: 1.6 });
    const [sx, sy] = f.wide ? [1226, 122] : [752, 200];
    const sun = `<circle cx="${sx}" cy="${sy}" r="44" fill="#fff1cf" opacity=".1"/><circle cx="${sx}" cy="${sy}" r="20" fill="#fff1cf" opacity=".22"/><path d="M${sx - 72},${sy}L${sx},${sy - 2.4}L${sx + 72},${sy}L${sx},${sy + 2.4}ZM${sx},${sy - 72}L${sx + 2.4},${sy}L${sx},${sy + 72}L${sx - 2.4},${sy}Z" fill="#fff7e2" opacity=".9"/><circle cx="${sx}" cy="${sy}" r="7" fill="#fffdf4"/>`;
    // Blue haze along the ground, in layers. That much air there is.
    const big = (f.w * f.w / 4 + drop * drop) / (2 * drop), air = [46, 34, 23, 13, 5].map((up, i) => `<circle cx="${f.w / 2}" cy="${top + big}" r="${big + up * (f.wide ? 1 : 1.5)}" fill="#6f9be0" opacity="${0.14 + i * 0.07}"/>`).join('');
    const ground = await below(f, 'pluto', top, drop, { lat: 22, lon: 176, light: 0.9, span: 1.7, strong: 1.1, sun: [0.5, 0.8, 0.42] });
    const marks = on(f, top, drop, cells(f, top, drop, 63, '#cfb39f'));
    const ice: [string, string, string] = ['#e3c3ac', '#8a675c', '#fff6ea'];
    const range = f.wide ? peaks(f, top, drop, 400, 760, 50, 61, ice) + peaks(f, top, drop, 1120, 1540, 66, 66, ice) + peaks(f, top + 14, drop, 1230, 1500, 40, 64, ice) : peaks(f, top, drop, 60, 400, 70, 61, ice) + peaks(f, top, drop, 640, 1040, 100, 66, ice) + peaks(f, top + 26, drop, 760, 1000, 60, 64, ice);
    return { body: sky(f, '#04060f', '#141b3a', f.wide ? 420 : 460, 9) + charon + sun + air + range + ground + marks, shore: '#cdb5a6' };
  },
};
