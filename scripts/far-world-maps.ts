// Draws the surfaces of the worlds beyond the belt: a map and, for those
// without air, its slopes. Nothing here is a photograph. What is large and
// well known lies where it lies on the real world (the rings of Valhalla, the
// canyon of Messina, the cap of Triton, the heart of Pluto); the small craters
// and the grain are made up.
//
//   node --import tsx scripts/far-world-maps.ts [callisto titan titania triton pluto charon]
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const sharp = createRequire(import.meta.url)('sharp') as typeof import('sharp').default;
const W = 2048, H = 1024, RAD = Math.PI / 180;
type Rgb = [number, number, number];
type V = [number, number, number];

const hex = (n: number): Rgb => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Value noise in space, so that a map has neither a seam nor a pinch at its poles. */
function noise3(seed: number) {
  const at = (x: number, y: number, z: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ seed;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  return (x: number, y: number, z: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let fx = x - xi, fy = y - yi, fz = z - zi;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); fz *= fz * (3 - 2 * fz);
    const line = (j: number, k: number) => { const a = at(xi, yi + j, zi + k); return a + (at(xi + 1, yi + j, zi + k) - a) * fx; };
    const near = line(0, 0) + (line(1, 0) - line(0, 0)) * fy, far = line(0, 1) + (line(1, 1) - line(0, 1)) * fy;
    return near + (far - near) * fz;
  };
}
const place = (lat: number, lon: number): V => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const arc = (a: V, b: V) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) / RAD;

class Land {
  height = new Float32Array(W * H);
  color = new Float32Array(W * H * 3);
  private seeds = 1;
  readonly id: string;
  constructor(id: string) { this.id = id; for (const c of id) this.seeds = (Math.imul(this.seeds, 31) + c.charCodeAt(0)) >>> 0; }
  random = () => { this.seeds = (Math.imul(1664525, this.seeds) + 1013904223) >>> 0; return this.seeds / 4294967296; };
  /** Octaves of noise about 0, from -1 to 1 or so. */
  grain(octaves: number, scale: number, seed: number) {
    const n = noise3(seed * 7919 + this.id.length);
    return ([x, y, z]: V) => {
      let sum = 0, amp = 1, all = 0, f = scale;
      for (let o = 0; o < octaves; o++, amp *= 0.52, f *= 2.03) { sum += amp * (n(x * f + 31, y * f + 17, z * f + 5) - 0.5) * 2; all += amp; }
      return (sum / all) * 1.7;
    };
  }
  /** Height and colour of every spot. */
  paint(spot: (at: V, lat: number, lon: number) => { c: Rgb; h?: number }) {
    for (let y = 0; y < H; y++) {
      const lat = 90 - ((y + 0.5) * 180) / H;
      for (let x = 0; x < W; x++) {
        const lon = ((x + 0.5) * 360) / W - 180, i = y * W + x, { c, h = 0 } = spot(place(lat, lon), lat, lon);
        this.height[i] = h;
        this.color.set(c, i * 3);
      }
    }
  }
  /** Round holes: a bowl, a rim and what was thrown out. `each` is called for every pixel with the distance in radii. */
  crater(lat: number, lon: number, size: number, each: (i: number, d: number, turn: number) => void, reach = 2.4) {
    const middle = place(lat, lon), span = size * reach;
    const top = Math.max(0, Math.floor(((90 - lat - span) / 180) * H)), low = Math.min(H - 1, Math.ceil(((90 - lat + span) / 180) * H));
    for (let y = top; y <= low; y++) {
      const at = 90 - ((y + 0.5) * 180) / H, wide = Math.min(180, span / Math.max(0.03, Math.cos(at * RAD)) * 1.15);
      const from = Math.floor(((lon - wide + 180) / 360) * W), to = Math.ceil(((lon + wide + 180) / 360) * W);
      for (let k = from; k <= Math.min(to, from + W - 1); k++) {
        const x = ((k % W) + W) % W, along = ((x + 0.5) * 360) / W - 180, d = arc(place(at, along), middle) / size;
        if (d < reach) each(y * W + x, d, Math.atan2(at - lat, (((along - lon + 540) % 360) - 180) * Math.cos(lat * RAD)));
      }
    }
  }
  /** A field of craters in which the small ones are many. `floor` and `rim` are colours, and fresh ones have rays. */
  field(count: number, small: number, large: number, deep: number, floor: Rgb, rim: Rgb, fresh: number, where: (lat: number, lon: number) => number = () => 1) {
    for (let n = 0; n < count; n++) {
      const lat = Math.asin(2 * this.random() - 1) / RAD, lon = this.random() * 360 - 180;
      const size = Math.min(large, small / Math.sqrt(Math.max(1e-4, this.random()))), bright = (this.random() < fresh ? 0.45 + 0.55 * this.random() : 0.16 * this.random()) * clamp(1.25 - size / 4, 0.18), rays = this.random() * 20;
      if (this.random() > where(lat, lon)) continue;
      // A large one is shallow for its size.
      const depth = deep * size ** 0.72;
      this.crater(lat, lon, size, (i, d, turn) => {
        const bowl = d < 1 ? -(1 - d * d) * (size > 2.4 ? Math.min(1, 1.6 * (1 - d * d)) ** 0.2 : 1) : 0, lip = Math.exp(-(((d - 1) / 0.13) ** 2)) * 0.45 + (d > 1 ? 0.14 * Math.exp(-(d - 1) * 3) : 0);
        const peak = size > 1.4 && d < 0.22 ? 0.35 * (1 - d / 0.22) : 0;
        this.height[i] = d < 0.96 ? this.height[i] * 0.35 + depth * (bowl + lip + peak) : this.height[i] + depth * lip;
        const inside = d < 0.9 ? 0.34 * (1 - bright) : 0, ring = Math.exp(-(((d - 1) / 0.2) ** 2)) * (0.22 + 0.7 * bright), spray = d > 1 ? bright * 0.6 * Math.max(0, 1 - (d - 1) / 1.4) ** 2 * (0.55 + 0.45 * Math.sin(turn * 11 + rays) * Math.sin(turn * 17 + rays * 2)) : 0;
        this.tint(i, floor, inside);
        this.tint(i, rim, clamp(ring + spray + (d < 0.9 ? bright * 0.5 : 0)));
      });
    }
  }
  tint(i: number, c: Rgb, t: number) {
    if (t <= 0) return;
    for (let k = 0; k < 3; k++) this.color[i * 3 + k] += (c[k] - this.color[i * 3 + k]) * t;
  }
  async save(slopes: boolean) {
    mkdirSync('public/worlds', { recursive: true });
    const raw = Buffer.alloc(W * H * 3);
    for (let i = 0; i < raw.length; i++) raw[i] = clamp(Math.round(this.color[i]), 0, 255);
    const picture = () => sharp(raw, { raw: { width: W, height: H, channels: 3 } });
    await picture().webp({ quality: 84, effort: 6 }).toFile(`public/worlds/${this.id}.webp`);
    await picture().resize(512, 256).webp({ quality: 80, effort: 6 }).toFile(`public/worlds/${this.id}-small.webp`);
    if (!slopes) return;
    // Uphill to the east and to the north, as `planet-assets.mjs` writes those of Mars.
    const out = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) {
      const wide = Math.max(0.12, Math.cos((90 - ((y + 0.5) * 180) / H) * RAD));
      for (let x = 0; x < W; x++) {
        const at = (dx: number, dy: number) => this.height[clamp(y + dy, 0, H - 1) * W + ((x + dx + W) % W)];
        const i = (y * W + x) * 3;
        out[i] = clamp(Math.round(128 + (240 * (at(1, 0) - at(-1, 0))) / (2 * wide)), 0, 255);
        out[i + 1] = clamp(Math.round(128 + (240 * (at(0, -1) - at(0, 1))) / 2), 0, 255);
        out[i + 2] = 128;
      }
    }
    await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 78, effort: 6 }).toFile(`public/worlds/${this.id}-slopes.webp`);
  }
}

/** How near a place is to a crooked line of places, in degrees, and how far along it that is. */
function lineAt(points: [number, number][]) {
  const fine: V[] = [];
  for (let n = 1; n < points.length; n++) for (let t = 0; t < 1; t += 0.05) fine.push(place(points[n - 1][0] + (points[n][0] - points[n - 1][0]) * t, points[n - 1][1] + (points[n][1] - points[n - 1][1]) * t));
  return (at: V) => { let best = 999, along = 0; fine.forEach((p, n) => { const d = arc(p, at); if (d < best) { best = d; along = n / fine.length; } }); return { d: best, along }; };
}

const worlds: Record<string, () => Promise<void>> = {
  // The oldest face in Sol: dark ice and dust, holes upon holes, and the frost that gathers on their rims.
  async callisto() {
    const land = new Land('callisto'), big = land.grain(4, 2.1, 1), fine = land.grain(5, 11, 2), speck = land.grain(3, 70, 3);
    const valhalla = place(14.7, -56), asgard = place(32.2, -139.8), wave = land.grain(3, 5, 4);
    land.paint((at) => {
      let t = 0.44 + 0.2 * big(at) + 0.2 * fine(at) + 0.2 * speck(at), h = 0.5 * fine(at) + 0.25 * speck(at);
      for (const [middle, size] of [[valhalla, 1], [asgard, 0.44]] as const) {
        const d = (arc(at, middle) + 1.1 * wave(at)) / size;
        // A bright palimpsest in the middle, and some twenty rings about it like those round a stone in a pond.
        t += 0.34 * (1 - step(5.5, 10.5, d));
        if (d > 8 && d < 46) { const ring = Math.cos(d * 2.75) ** 2, fade = (1 - step(24, 46, d)) * step(8, 12, d); t += fade * (0.24 * ring ** 3 - 0.07); h += fade * 1.1 * ring ** 2; }
      }
      return { c: mix(hex(0x3c342c), hex(0xa8998a), clamp(t)), h };
    });
    land.field(5200, 0.3, 4.6, 1.25, hex(0x352d26), hex(0xf0e9dc), 0.13);
    await land.save(true);
  },
  // Nobody has seen the ground from up here. What there is to see is smog, in bands, with a dark hood in the north.
  async titan() {
    const land = new Land('titan'), soft = land.grain(3, 1.6, 1), band = land.grain(2, 2.4, 2), veil = land.grain(4, 5, 3);
    land.paint((at, lat) => {
      const l = lat + 3 * band(at), stripes = 0.05 * Math.sin(l * 0.16) + 0.035 * Math.sin(l * 0.41 + 1);
      let c = mix(hex(0xb8702a), hex(0xf0b356), clamp(0.55 + stripes + 0.08 * soft(at) + 0.045 * veil(at) - 0.0016 * l));
      c = mix(c, hex(0x8d5420), 0.55 * step(54, 78, l) * (1 - 0.35 * step(80, 88, l)));
      c = mix(c, hex(0xffd08a), 0.2 * step(-40, -75, l));
      return { c };
    });
    await land.save(false);
  },
  // Grey ice with a breath of pink, and a canyon from the equator nearly to the pole.
  async titania() {
    const land = new Land('titania'), big = land.grain(4, 2, 1), fine = land.grain(5, 12, 2), speck = land.grain(3, 64, 3), crook = land.grain(4, 7, 4);
    const canyons = [lineAt([[16, 6], [2, -2], [-14, -10], [-30, -18], [-47, -33], [-60, -60]]), lineAt([[-8, -8], [-20, 14], [-36, 30], [-44, 52]]), lineAt([[30, 130], [12, 146], [-6, 150], [-22, 168]])];
    land.paint((at) => {
      let t = 0.5 + 0.17 * big(at) + 0.17 * fine(at) + 0.13 * speck(at), h = 0.6 * fine(at) + 0.25 * speck(at), frost = 0;
      canyons.forEach((line, n) => {
        const { d, along } = line(at), off = d + 0.9 * crook(at), wide = (n ? 1.15 : 2.1) * (0.45 + Math.sin(Math.PI * clamp(along * 0.92 + 0.04)));
        const floor = 1 - step(wide * 0.55, wide, Math.abs(off)), wall = Math.exp(-(((Math.abs(off) - wide) / (wide * 0.3)) ** 2));
        h -= floor * 5; t -= floor * 0.13; frost = Math.max(frost, wall * (off > 0 ? 0.75 : 0.25));
      });
      return { c: mix(mix(hex(0x6a615b), hex(0xc9bcb0), clamp(t)), hex(0xf4eee8), frost * 0.7), h };
    });
    land.field(2600, 0.34, 5, 1.15, hex(0x6f655f), hex(0xf6f0ea), 0.16);
    await land.save(true);
  },
  // A pink cap of nitrogen with the soot of its geysers blown across it, and north of it the skin of a melon.
  async triton() {
    const land = new Land('triton'), big = land.grain(4, 2, 1), fine = land.grain(5, 9, 2), speck = land.grain(3, 60, 3), edge = land.grain(5, 4, 4), warp = land.grain(3, 7, 6);
    const melon = noise3(991);
    land.paint((at, lat) => {
      const cap = 1 - step(-16, -7, lat + 11 * edge(at)), t = clamp(0.5 + 0.16 * big(at) + 0.18 * fine(at) + 0.1 * speck(at));
      // Dimples thirty kilometres across, each with a raised rim: the nearest of some scattered points and the one after it.
      const k = 19, x = at[0] * k + 0.5 * warp(at), y = at[1] * k, z = at[2] * k + 0.5 * warp(at);
      let one = 9, two = 9;
      if (cap < 0.99) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) {
        const a = Math.floor(x) + i, b = Math.floor(y) + j, c = Math.floor(z) + l;
        const d = Math.hypot(a + melon(a * 7.3, b * 3.1, c * 5.7) - x, b + melon(b * 7.3, c * 3.1, a * 5.7) - y, c + melon(c * 7.3, a * 3.1, b * 5.7) - z);
        if (d < one) { two = one; one = d; } else if (d < two) two = d;
      }
      const rim = 1 - step(0.02, 0.24, two - one);
      const rind = mix(mix(hex(0x7d8a86), hex(0xbcc0ae), t), hex(0xdfe0d2), 0.5 * rim), ice = mix(hex(0xd3a79a), hex(0xfbe9df), t);
      const fringe = Math.exp(-(((cap - 0.5) / 0.28) ** 2));
      return { c: mix(mix(rind, ice, cap), hex(0xdbe9f2), 0.42 * fringe), h: (1 - cap) * (0.8 * rim - 0.5 * step(0.5, 0, one)) + 0.45 * fine(at) + 0.2 * speck(at) };
    });
    // The streaks all lie one way, as the thin wind blows.
    for (let n = 0; n < 130; n++) {
      const lat = -14 - 52 * land.random() ** 0.8, lon = land.random() * 360 - 180, long = 2 + 8 * land.random() ** 2, wide = 0.35 + 0.5 * land.random(), dark = 0.35 + 0.4 * land.random();
      for (let s = 0; s < 1; s += 0.02) land.crater(lat + s * long * 0.55, lon + (s * long) / Math.cos(lat * RAD), wide * (0.45 + 1.5 * s), (i, d) => land.tint(i, hex(0x5f4a48), dark * 0.16 * (1 - s) ** 1.2 * Math.exp(-d * d * 1.6)), 1.8);
    }
    land.field(130, 0.28, 1.1, 1, hex(0x8a8a82), hex(0xf7f4ec), 0.4);
    await land.save(true);
  },
  // The heart, and the dark coast to the west of it.
  async pluto() {
    const land = new Land('pluto'), big = land.grain(4, 2, 1), fine = land.grain(5, 10, 2), speck = land.grain(3, 60, 3), edge = land.grain(5, 5, 4), cells = noise3(4242);
    const whale = lineAt([[-4, 30], [-10, 58], [-14, 84], [-9, 112], [-2, 142], [2, 158]]), spots = [[4, -150, 8], [0, -122, 7], [-3, -96, 8], [2, -70, 7], [-2, -42, 6]] as const;
    land.paint((at, lat, lon) => {
      const t = clamp(0.5 + 0.15 * big(at) + 0.18 * fine(at) + 0.13 * speck(at)), rough = 4.5 * edge(at);
      let c = mix(hex(0x9a7c62), hex(0xdcc3a2), t), h = 0.8 * fine(at) + 0.35 * speck(at);
      c = mix(c, mix(hex(0xc2a475), hex(0xe9d3a4), t), 0.7 * step(52, 72, lat + rough));
      c = mix(c, hex(0xc9b199), 0.35 * step(-38, -60, lat + rough));
      const night = 1 - step(9, 15, whale(at).d + rough), knuckles = Math.max(...spots.map(([a, b, s]) => 1 - step(s * 0.7, s * 1.15, arc(at, place(a, b)) + rough * 0.7)));
      c = mix(c, mix(hex(0x3a2018), hex(0x6e4130), t), Math.max(night, 0.85 * knuckles));
      // Two lobes that meet in a point in the south. The western one is a glacier, flat as a pond, in cells like soup on a stove.
      const x = (((lon - 176 + 540) % 360) - 180) * Math.cos(lat * RAD), y = lat - 20;
      const west = Math.hypot((x + 8) / 14.5, (y - 4) / 21) + (y < -2 ? (Math.max(0, -x - 4) / 26) * Math.min(1, -(y + 2) / 9) - (y + 2) / 60 : 0) + 0.05 * rough;
      const east = Math.hypot((x - 15) / 16, (y - 9) / 15) + 0.045 * rough, tail = Math.hypot((x - 3) / 12, (y + 12) / 15) + 0.04 * rough;
      c = mix(c, mix(hex(0xd9c3a8), hex(0xf6e6cf), t), 1 - step(0.8, 1.12, Math.min(east, tail)));
      const pond = 1 - step(0.9, 1.03, west);
      if (pond > 0) {
        let one = 9, two = 9;
        for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
          const a = Math.floor(x / 1.7) + i, b = Math.floor(y / 1.7) + j, d = Math.hypot(a + cells(a * 7.1, b * 3.3, 1.5) - x / 1.7, b + cells(b * 7.1, a * 3.3, 8.5) - y / 1.7);
          if (d < one) { two = one; one = d; } else if (d < two) two = d;
        }
        const seam = 1 - step(0.02, 0.1, two - one);
        c = mix(c, mix(mix(hex(0xf2e2c8), hex(0xfff8ea), clamp(0.5 + 0.3 * big(at) + 0.1 * speck(at))), hex(0xd6c2a4), 0.45 * seam), pond);
        h = h * (1 - pond) - pond * (3 + 0.16 * seam);
      }
      return { c, h };
    });
    const outside = (lat: number, lon: number) => { const x = (((lon - 178 + 540) % 360) - 180) * Math.cos(lat * RAD); return Math.hypot(x / 27, (lat - 20) / 26) < 1 ? 0 : 1; };
    land.field(1500, 0.32, 3.2, 1.1, hex(0x7b5c47), hex(0xf0dcc2), 0.1, outside);
    await land.save(true);
  },
  // Grey, with a canyon round its middle and a red cap of what Pluto lost.
  async charon() {
    const land = new Land('charon'), big = land.grain(4, 2, 1), fine = land.grain(5, 11, 2), speck = land.grain(3, 60, 3), edge = land.grain(4, 4, 4);
    const belt = lineAt([[18, -80], [10, -45], [14, -10], [4, 20], [-4, 55], [6, 90]]);
    land.paint((at, lat) => {
      const t = clamp(0.5 + 0.18 * big(at) + 0.18 * fine(at) + 0.14 * speck(at)), cleft = 1 - step(0.9, 2, belt(at).d + 1.3 * edge(at));
      return { c: mix(mix(hex(0x716c68), hex(0xbdb7b0), t), hex(0x7b4636), 0.72 * step(58, 78, lat + 9 * edge(at))), h: 0.8 * fine(at) + 0.3 * speck(at) - 5 * cleft };
    });
    land.field(1900, 0.36, 4, 1.15, hex(0x6b6662), hex(0xe9e5df), 0.13);
    await land.save(true);
  },
};
const asked = process.argv.slice(2);
for (const id of asked.length ? asked : Object.keys(worlds)) { const began = Date.now(); await worlds[id](); console.log(id, Math.round((Date.now() - began) / 1000) + ' s'); }
