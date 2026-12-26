// node --import tsx scripts/universe-data.ts /path/to/sources
//
// Packs the catalogues behind the universe view into public/universe. The sources, what is done to
// them and what is left out are in docs/universe.md. The folder needs these four files from NASA:
//   heasarc_neargalcat.tdat.gz, heasarc_twomassrsc.tdat.gz and heasarc_milliquas.tdat.gz
//     from https://heasarc.gsfc.nasa.gov/FTP/heasarc/dbase/tdat_files/
//   wmap_ilc_9yr_v5.fits from https://lambda.gsfc.nasa.gov/data/map/dr5/dfp/ilc/
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

import { comovingMpc, localGroupVelocity } from '../src/lib/astro/cosmology';
import { galacticLonLat, mulberry32, toLonLat } from '../src/lib/astro/galaxy';
import { FLOW_STEPS, FLOW_UNIT_MPC, GALAXY_UNIT_MPC, LOOK, QUASAR_UNIT_MPC } from '../src/lib/astro/universe-pack';

const source = process.argv[2];
if (!source) throw new Error('Provide the folder with the three catalogues and the background map.');
const dest = 'public/universe';
mkdirSync(dest, { recursive: true });
const DEG = Math.PI / 180;
const C = 299_792.458;

type Row = Record<string, string>;
function* catalogue(name: string): Generator<Row> {
  const text = gunzipSync(readFileSync(join(source, `heasarc_${name}.tdat.gz`))).toString('latin1');
  const columns = /^line\[1\] = (.*)$/m.exec(text)![1].trim().split(/\s+/);
  let at = text.indexOf('<DATA>\n') + 7;
  const end = text.indexOf('\n<END>', at);
  while (at < end) {
    const stop = text.indexOf('\n', at);
    const cells = text.slice(at, stop).split('|');
    yield Object.fromEntries(columns.map((c, i) => [c, cells[i]]));
    at = stop + 1;
  }
}

interface Galaxy {
  l: number;
  b: number;
  mpc: number;
  /** Velocity seen from the Local Group, km/s. */
  v: number;
  kpc: number;
  ratio: number;
  type: number;
  /** Absolute magnitude in the near infrared, Ks. */
  mag: number;
}

// ── Nearby: distances measured one by one ───────────────────────────────
const near: Galaxy[] = [];
for (const row of catalogue('neargalcat')) {
  if (row.name.startsWith('Milky Way')) continue;
  const t = Number(row.morph_type);
  const logL = Number(row.log_ks_luminosity) || 6;
  near.push({
    l: Number(row.lii), b: Number(row.bii), mpc: Number(row.distance), v: Number(row.lg_radial_velocity) || 0,
    kpc: Number(row.linear_diameter) || 1, ratio: Number(row.axial_ratio) || 0.7,
    type: t < -3 ? 0 : t < 0 ? 1 : t < 4 ? 2 : t < 8 ? 3 : 4,
    mag: 3.28 - 2.5 * logL,
  });
}

// ── Out to a billion light years: distances from redshift ───────────────
const VIRGO = { l: 283.78, b: 74.49, mpc: 16.5 };
const angle = (a: { l: number; b: number }, b: { l: number; b: number }) => {
  const [p, q] = [galacticLonLat(a.l, a.b), galacticLonLat(b.l, b.b)];
  return Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])) / DEG;
};
const zcat = (code: string) => {
  const t = Number.parseInt(code, 10);
  if (!Number.isFinite(t) || t > 11) return 5;
  return t < -3 ? 0 : t < 0 ? 1 : t < 4 ? 2 : t < 8 ? 3 : 4;
};
const survey: (Galaxy & { k: number; arcsec: number })[] = [];
for (const row of catalogue('twomassrsc')) {
  if (!row.radial_velocity) continue;
  const [l, b] = [Number(row.lii), Number(row.bii)];
  const v = localGroupVelocity(Number(row.radial_velocity), l, b);
  if (v < 150 || v > 60_000) continue;
  survey.push({
    l, b, v, mpc: 0, kpc: 0, mag: 0, k: Number(row.ks_mag_0), arcsec: 2 * 10 ** Number(row.log_tot_semimajor_axis || 1),
    ratio: Number(row.axis_ratio) || 0.7, type: zcat(row.morph_type),
  });
}

// Groups, by friends of friends as Crook et al. 2007 did for this survey: linked if within 1.63 Mpc on
// the sky and 399 km/s at 1,000 km/s, and farther where the survey sees only the brighter galaxies.
const ALPHA = -1.02;
const M_STAR = -23.99 + 5 * Math.log10(0.6766);
const phi = (faint: number, power: number) => {
  let sum = 0;
  for (let m = -28; m < faint; m += 0.05) {
    const x = 10 ** (0.4 * (M_STAR - m));
    sum += x ** (ALPHA + 1 + power) * Math.exp(-x) * 0.05;
  }
  return sum;
};
const faintest = (mpc: number) => 11.75 - 25 - 5 * Math.log10(mpc);
const table = (power: number) => {
  const rows = Float64Array.from({ length: 800 }, (_, i) => phi(faintest(Math.max(1, i)), power));
  return (mpc: number) => rows[Math.min(799, Math.max(1, Math.round(mpc)))];
};
const seenNumber = table(0);
const seenLight = table(1);
const parent = Int32Array.from({ length: survey.length }, (_, i) => i);
const root = (i: number): number => {
  while (parent[i] !== i) i = parent[i] = parent[parent[i]];
  return i;
};
{
  const byV = survey.map((_, i) => i).sort((a, b) => survey[a].v - survey[b].v);
  const units = survey.map((g) => galacticLonLat(g.l, g.b));
  const reference = seenNumber(1000 / 67.66);
  for (let i = 0; i < byV.length; i++) {
    const p = survey[byV[i]];
    const u = units[byV[i]];
    for (let j = i + 1; j < byV.length; j++) {
      const q = survey[byV[j]];
      const mean = (p.v + q.v) / 2;
      const wider = Math.min(4, (reference / seenNumber(mean / 67.66)) ** (1 / 3));
      if (q.v - p.v > 399 * wider) break;
      const w = units[byV[j]];
      const chord = Math.hypot(u[0] - w[0], u[1] - w[1], u[2] - w[2]);
      if (chord * (mean / 67.66) < 1.63 * wider * 0.55) parent[root(byV[j])] = root(byV[i]);
    }
  }
}
const groups = new Map<number, number[]>();
survey.forEach((_, i) => {
  const r = root(i);
  if (!groups.has(r)) groups.set(r, []);
  groups.get(r)!.push(i);
});
// The members of a cluster rush about inside it, which on a map drawn from redshift stretches the
// cluster into a finger pointing at us. Each group is drawn as deep as it is wide instead.
let squeezed = 0;
for (const members of groups.values()) {
  const v = members.reduce((s, i) => s + survey[i].v, 0) / members.length;
  const at = comovingMpc(v / C);
  if (members.length < 4) {
    for (const i of members) survey[i].mpc = comovingMpc(survey[i].v / C);
    continue;
  }
  squeezed += members.length;
  const middle = [0, 0, 0];
  for (const i of members) galacticLonLat(survey[i].l, survey[i].b).forEach((c, k) => (middle[k] += c));
  const centre = toLonLat(middle);
  const spread = Math.sqrt(members.reduce((s, i) => s + angle(survey[i], centre) ** 2, 0) / members.length) * DEG * at;
  const sigma = Math.sqrt(members.reduce((s, i) => s + (survey[i].v - v) ** 2, 0) / members.length) || 1;
  // Virgo's distance is measured (Blakeslee et al. 2009), and its redshift puts it 2 Mpc short.
  const measured = angle(centre, VIRGO) < 8 && v < 2600 ? VIRGO.mpc : at;
  for (const i of members) survey[i].mpc = Math.max(1, measured + ((survey[i].v - v) / sigma) * Math.min(spread, 6) * 0.7);
}
for (const g of survey) {
  g.mag = g.k - 25 - 5 * Math.log10(g.mpc * (1 + g.v / C));
  g.kpc = Math.min(160, (g.arcsec / 3600) * DEG * g.mpc * 1000 / (1 + g.v / C));
}
// A nearby galaxy in both lists keeps its measured distance.
const doubles = new Set<number>();
survey.forEach((g, i) => {
  if (g.v < 1400 && near.some((n) => Math.abs(n.b - g.b) < 0.08 && angle(n, g) < 0.08)) doubles.add(i);
});
const far = survey.filter((g, i) => !doubles.has(i) && g.mpc < 32_000 * GALAXY_UNIT_MPC);
const clamp = (x: number) => Math.min(255, Math.max(0, Math.round(x)));
const look = (g: Galaxy) => [
  clamp(Math.log2(Math.max(0.1, g.kpc)) * LOOK.kpcSteps + LOOK.kpcZero), clamp(g.ratio * 255), g.type,
  clamp((LOOK.magZero - g.mag) * LOOK.magSteps),
];
const place = (g: { l: number; b: number; mpc: number }) => galacticLonLat(g.l, g.b, g.mpc);
writeFileSync(
  join(dest, 'near.bin'),
  Buffer.concat([
    Buffer.from(Float32Array.from(near.flatMap(place)).buffer), Buffer.from(Uint8Array.from(near.flatMap(look))),
  ]),
);
writeFileSync(
  join(dest, 'galaxies.bin'),
  Buffer.concat([
    Buffer.from(Int16Array.from(far.flatMap((g) => place(g).map((c) => Math.round(c / GALAXY_UNIT_MPC)))).buffer),
    Buffer.from(Uint8Array.from(far.flatMap(look))),
  ]),
);
console.log(`${near.length} nearby, ${far.length} surveyed; ${doubles.size} in both; ${squeezed} in groups of 4 or more`);

// ── Quasars: one in twenty of those with a spectrum ─────────────────────
{
  const rand = mulberry32(1089);
  const at: number[] = [];
  const redshift: number[] = [];
  let all = 0;
  for (const row of catalogue('milliquas')) {
    // "MQ" marks a redshift guessed from colours.
    if (row.broad_type[0] !== 'Q' || !row.redshift || !row.ref_redshift || row.ref_redshift === 'MQ') continue;
    const z = Number(row.redshift);
    if (!(z > 0.05)) continue;
    all++;
    // Beyond redshift 5 they are rare enough to keep every one.
    if (z < 5 && rand() > 0.05) continue;
    const mpc = comovingMpc(z);
    at.push(...galacticLonLat(Number(row.lii), Number(row.bii), mpc).map((c) => Math.round(c / QUASAR_UNIT_MPC)));
    redshift.push(clamp(z * LOOK.redshiftSteps));
  }
  writeFileSync(
    join(dest, 'quasars.bin'),
    Buffer.concat([Buffer.from(Int16Array.from(at).buffer), Buffer.from(Uint8Array.from(redshift))]),
  );
  console.log(`${redshift.length} quasars of ${all} with spectra`);
}

// ── Where the galaxies are drifting ─────────────────────────────────────
// Matter falls toward matter. In linear theory the drift at any place points along the summed pull of
// everything around it, so the map itself says which way each place is going. Each galaxy stands for
// its own light and for the fainter ones the survey misses at its distance.
{
  const REACH = 200;
  const SOFT = 5;
  const src: number[] = [];
  const add = (g: Galaxy, l: number, b: number, w: number) => src.push(...galacticLonLat(l, b, g.mpc), w);
  const total = seenLight(1);
  for (const g of [...near, ...survey.filter((_, i) => !doubles.has(i))]) {
    if (g.mpc > REACH) continue;
    const w = 10 ** (-0.4 * (g.mag + 24)) * Math.min(12, total / seenLight(g.mpc));
    add(g, g.l, g.b, w);
    // Dust hides what lies behind the Galaxy's plane. Its gap is filled by mirroring what is either side of it.
    const l = g.l > 180 ? 360 - g.l : g.l;
    const gap = l < 30 ? 8 : 5;
    const b = Math.abs(g.b);
    if (g.mpc > 11 && b > gap && b < 2 * gap) add(g, g.l, Math.sign(g.b) * (2 * gap - b), w);
  }
  const n = src.length / 4;
  const S = Float64Array.from(src);
  let mass = 0;
  for (let i = 0; i < n; i++) mass += S[i * 4 + 3];
  const mean = mass / REACH ** 3;
  const pull = (p: number[], out: number[]) => {
    // The pull of an even spread of matter over the same ball is taken off: only the unevenness moves anything.
    let [x, y, z] = [mean * p[0], mean * p[1], mean * p[2]];
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const dx = S[o] - p[0];
      const dy = S[o + 1] - p[1];
      const dz = S[o + 2] - p[2];
      const d2 = dx * dx + dy * dy + dz * dz + SOFT * SOFT;
      const f = S[o + 3] / (d2 * Math.sqrt(d2));
      x += dx * f;
      y += dy * f;
      z += dz * f;
    }
    out[0] = x;
    out[1] = y;
    out[2] = z;
    return Math.hypot(x, y, z);
  };
  const v = [0, 0, 0];
  const ours = pull([0, 0, 0], v);
  const way = toLonLat(v);
  // Growth rate over bias, 0.43 ± 0.02 (Carrick et al. 2015), turns the pull into a speed.
  const speed = (ours / mean) * 67.66 * 0.43 / 3;
  console.log(
    `${n} sources. The Local Group is drawn toward l ${way.l.toFixed(0)}, b ${way.b.toFixed(0)} at ${speed.toFixed(0)} km/s;` +
      ` the background says l 276, b 30 at 627 km/s: ${angle(way, { l: 276, b: 30 }).toFixed(0)} degrees apart`,
  );

  // Threads: from places spread evenly through the region, each followed downstream.
  const rand = mulberry32(520);
  const LENGTH = 1.6;
  const lines: number[] = [];
  const ends: number[][] = [];
  const follow = (start: number[]) => {
    const path = [...start];
    let p = start;
    let before = start;
    let there = false;
    for (let s = 1; s < FLOW_STEPS; s++) {
      if (there) {
        path.push(...p);
        continue;
      }
      const g = pull(p, v) || 1;
      const half = p.map((c, k) => c + (v[k] / g) * LENGTH * 0.5);
      const h = pull(half, v) || 1;
      const next = p.map((c, k) => c + (v[k] / h) * LENGTH);
      // It has arrived once a step no longer gets it anywhere: from here it would only circle the pull.
      there = s > 1 && Math.hypot(...next.map((c, k) => c - before[k])) < LENGTH * 1.2;
      before = p;
      if (!there) p = next;
      path.push(...p);
    }
    return path;
  };
  const home = follow([0, 0, 0]);
  for (let tries = 0; ends.length < 620 && tries < 4000; tries++) {
    const p = [0, 1, 2].map(() => (rand() * 2 - 1) * 110);
    if (Math.hypot(...p) > 110) continue;
    const path = follow(p);
    lines.push(...path);
    ends.push(path.slice(-3));
  }
  const homeEnd = home.slice(-3);
  const end = toLonLat(homeEnd);
  console.log(`Our own thread leads to l ${end.l.toFixed(0)}, b ${end.b.toFixed(0)}, ${end.distance.toFixed(0)} Mpc`);
  const spots = new Map<string, number>();
  for (const e of ends) {
    const at = toLonLat(e);
    const key = `l${Math.round(at.l / 15) * 15} b${Math.round(at.b / 15) * 15} d${Math.round(at.distance / 20) * 20}`;
    spots.set(key, (spots.get(key) ?? 0) + 1);
  }
  console.log([...spots].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, c]) => `${k}: ${c}`).join('; '));
  // Our own thread goes first, so it can be drawn as such.
  writeFileSync(
    join(dest, 'flows.bin'),
    Buffer.from(Int16Array.from([...home, ...lines].map((c) => Math.round(c / FLOW_UNIT_MPC))).buffer),
  );
  console.log(`${ends.length + 1} threads`);
}

// ── The microwave background ────────────────────────────────────────────
{
  const fits = readFileSync(join(source, 'wmap_ilc_9yr_v5.fits'));
  const NSIDE = 512;
  const DATA = 11_520;
  const headerEnd = (from: number) => {
    for (let at = from; ; at += 2880) {
      const block = fits.toString('latin1', at, at + 2880);
      for (let c = 0; c < 2880; c += 80) if (block.slice(c, c + 8) === 'END     ') return at + 2880;
    }
  };
  const start = headerEnd(headerEnd(0));
  if (start > DATA) throw new Error('Unexpected FITS layout');
  const spread = (v: number) => {
    let x = v & 0x3ff;
    x = (x | (x << 8)) & 0x00ff00ff;
    x = (x | (x << 4)) & 0x0f0f0f0f;
    x = (x | (x << 2)) & 0x33333333;
    return (x | (x << 1)) & 0x55555555;
  };
  /** Nested HEALPix pixel at a direction: Górski et al. 2005. */
  const pixel = (z: number, phi: number) => {
    const za = Math.abs(z);
    const tt = (((phi / (Math.PI / 2)) % 4) + 4) % 4;
    let face: number;
    let ix: number;
    let iy: number;
    if (za <= 2 / 3) {
      const a = NSIDE * (0.5 + tt);
      const b = NSIDE * z * 0.75;
      const jp = Math.floor(a - b);
      const jm = Math.floor(a + b);
      const [ifp, ifm] = [Math.floor(jp / NSIDE), Math.floor(jm / NSIDE)];
      face = ifp === ifm ? (ifp & 3) + 4 : ifp < ifm ? ifp & 3 : (ifm & 3) + 8;
      ix = jm & (NSIDE - 1);
      iy = NSIDE - (jp & (NSIDE - 1)) - 1;
    } else {
      const nt = Math.min(3, Math.floor(tt));
      const tp = tt - nt;
      const tmp = NSIDE * Math.sqrt(3 * (1 - za));
      const jp = Math.min(NSIDE - 1, Math.floor(tp * tmp));
      const jm = Math.min(NSIDE - 1, Math.floor((1 - tp) * tmp));
      if (z >= 0) [face, ix, iy] = [nt, NSIDE - jm - 1, NSIDE - jp - 1];
      else [face, ix, iy] = [nt + 8, jp, jm];
    }
    return face * NSIDE * NSIDE + spread(ix) + 2 * spread(iy);
  };
  const [W, H] = [1536, 768];
  const grey = Buffer.alloc(W * H * 3);
  let [sum, squares, weight] = [0, 0, 0];
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    for (let x = 0; x < W; x++) {
      // Longitude runs from 0 at the left edge to 360 at the right.
      const mK = fits.readFloatBE(start + 8 * pixel(Math.sin(lat), ((x + 0.5) / W) * 2 * Math.PI));
      const w = Math.cos(lat);
      sum += w * mK;
      squares += w * mK * mK;
      weight += w;
      grey.fill(clamp(127.5 + (mK / LOOK.backgroundMk) * 127.5), (y * W + x) * 3, (y * W + x) * 3 + 3);
    }
  }
  const rms = Math.sqrt(squares / weight - (sum / weight) ** 2) * 1000;
  console.log(`Background: ${rms.toFixed(0)} microkelvin rms`);
  execFileSync('cwebp', ['-quiet', '-q', '82', '-m', '6', '-o', join(dest, 'background.webp'), '--', '-'], {
    input: Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), grey]),
  });
}
