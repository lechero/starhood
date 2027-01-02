import { TAU } from '../lib/astro/constants';
import { hasModule, type Port } from '../lib/flight/ship-stations';
import { strobe, torch, type P, type StationKit } from './station-kit';

// The five ports beyond the belt, one design each: a roof of ice at Jupiter, a
// landers' harbour at Titan, a mast with pumps over Uranus, a dock for the long
// ships at Neptune and a lamp at Pluto. They hang on the same spine as the
// stations at the balance points, and keep to the same rule: nothing below 150
// units but the capture boom. A visitor looks along +Y, +X to the right, +Z up.

const white = 0xe4edf6,
  alloy = 0xc4d1df,
  steel = 0x647b93,
  dark = 0x1e2c43,
  rubber = 0x0c1727,
  ice = 0x71edff,
  amber = 0xff9942,
  warm = 0xffc98a,
  red = 0xff5448,
  green = 0x6aeda1,
  rust = 0x9a5b41;
const cells = [0x29508e, 0x244481];
const sides = [-1, 1];
const decks = { u: 1.6, v: 1.2 };
/** The glow of ice: the shader of the stations knows it by this and leaves it smooth. */
const ICE = 0.032;
const around = (r: number, a: number, y: number): P => [r * Math.cos(a), y, r * Math.sin(a)];
const ring = (n: number, draw: (a: number, i: number) => void, from = 0) => {
  for (let i = 0; i < n; i++) draw(from + (TAU * i) / n, i);
};
const scatter = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** A drum with two bands of windows, its flat ends in the dark. */
const drum = (k: StationKit, y: number, r: number, high: number, tone: number, trim: number) => {
  // The end that visitors see: a lit gallery, and a hoop of steel round it.
  k.lathe([0, y, 0], 'y', [[r * 0.72, -0.6, steel, 0], [r * 0.76, -2.4], [r * 0.79, -2.4, warm, 1.1], [r * 0.86, -2.4, steel, 0], [r * 0.89, -2.4], [r * 0.93, -0.6]], steel);
  ring(12, (a, i) => k.box(r * 0.62 * Math.cos(a), y - 1, r * 0.62 * Math.sin(a), r * 0.13, 1.6, r * 0.09, i % 3 ? alloy : trim, a));
  k.lathe([0, y, 0], 'y', [[0, 0, dark, 0], [r - 4, 0], [r, 4, tone, 0], [r, high * 0.24, tone, -1.1], [r, high * 0.46, trim, 0], [r, high * 0.54, tone, -1.1], [r, high * 0.78, tone, 0], [r, high - 4], [r - 4, high, dark, 0], [0, high]], tone, { cells: decks });
};

// --- Callisto: the roof ---------------------------------------------------

/** Where the roof is at so many parts of the way from its crown (0) to its rim (1). */
export const roof = (t: number): [r: number, y: number] => [262 * Math.sin(t * 1.24), 330 + 205 * (Math.cos(t * 1.24) - Math.cos(1.24)) / (1 - Math.cos(1.24))];

/**
 * Four metres of ice stops what Jupiter throws at people, so the town hangs
 * under a bowl of it, block against block, and nobody lives on the outside.
 * The blocks wear, and a crane goes round the rim all day with new ones.
 */
function iceRoof(port: Port, k: StationKit) {
  const tones = [0xcdeaf6, 0xaed6e8, 0xe4f5fb, 0x93c2da, 0xbfe2f0];
  const rows = [0.12, 0.27, 0.42, 0.57, 0.72, 0.86, 1];
  for (let j = 1; j < rows.length; j++) {
    const [r0, y0] = roof(rows[j - 1]), [r1, y1] = roof(rows[j]);
    const n = [10, 16, 20, 24, 28, 30][j - 1], span = TAU / n;
    // Outwards from the middle of the bowl: a block is as thick there as here.
    const tilt = (rows[j - 1] + rows[j]) * 0.62, ox = 15 * Math.sin(tilt), oy = 15 * Math.cos(tilt), gr = (r1 - r0) * 0.03, gy = (y1 - y0) * 0.03;
    ring(n, (a, i) => {
      const s = scatter(i * 7.3 + j * 31);
      // A few are out. The ribs show, and the light of the town comes through.
      if (j > 2 && s < 0.055) return;
      const lift = s > 0.9 ? 1.25 : 1;
      k.lathe([0, 0, 0], 'y', [[r0 + gr, y0 + gy], [r1 - gr, y1 - gy], [r1 - gr + ox * lift, y1 - gy + oy * lift], [r0 + gr + ox * lift, y0 + gy + oy * lift]], tones[Math.floor(s * 57) % 5], {
        start: a + span * 0.025, sweep: span * 0.95, steps: k.seg(Math.max(2, Math.round(70 / n)), 1), closed: true, caps: true, glow: ICE, crease: 0.3,
      });
    }, (j % 2) * span * 0.5);
  }
  // The crown is a hatch: the next lot of ice comes in from above.
  k.lathe([0, 535, 0], 'y', [[36, -8, steel, 0], [44, 0], [44, 14, port.color, 0], [36, 20], [20, 20, dark, 0], [20, 4], [0, 4]], steel, { steps: k.seg(24) });
  ring(8, (a, i) => k.ball(...around(40, a, 557), 2, i % 2 ? amber : red, strobe(i / 8)));
  // Ribs, and the hoops that tie them.
  ring(12, (a) => k.pipe(Array.from({ length: 10 }, (_, i) => { const [r, y] = roof(0.1 + 0.1 * i); return around(r - 5, a, y - 6); }), 2.6, steel, { sides: 5 }));
  for (const t of [0.42, 0.72]) { const [r, y] = roof(t); k.hoop(r - 6, y - 7, 2, steel, 0, 5); }
  const [edge, low] = roof(1);
  k.hoop(edge + 7, low + 2, 7, alloy, 0, 8);
  k.hoop(edge + 2, low - 6, 1.1, ice, 1.5, 5);
  ring(24, (a, i) => { k.box(edge * Math.cos(a) + 7 * Math.cos(a), low - 6, edge * Math.sin(a) + 7 * Math.sin(a), 9, 5, 18, i % 6 ? steel : port.color, a); k.ball(...around(edge + 15.5, a, low + 2), 1.7, i % 2 ? warm : amber, i % 2 ? 1.6 : strobe(i / 24)); });
  // The town: a tower in the middle and eight that hang from the ribs.
  k.tube([0, 318, 0], [0, 530, 0], 15, alloy, { sides: k.seg(16) });
  drum(k, 334, 66, 30, white, port.color);
  drum(k, 372, 78, 34, alloy, steel);
  drum(k, 414, 64, 30, white, port.color);
  drum(k, 452, 46, 26, alloy, steel);
  ring(8, (a, i) => {
    const [, top] = roof(0.52), long = 74 + 22 * (i % 3), r = 128, y = top - 22 - long / 2;
    k.capsule([r * Math.cos(a), y, r * Math.sin(a)], 'y', 15, long, i % 2 ? white : alloy, { head: 0.7, cells: decks });
    k.tube(around(r, a, y + long / 2), around(r, a, top - 4), 4, steel, { sides: 6 });
    k.collar([r * Math.cos(a), y - long * 0.22, r * Math.sin(a)], 'y', 15, 3.4, 1.4, i % 2 ? port.color : steel);
    k.ball(...around(r, a, y - long / 2 - 2), 2.2, warm, 2);
    // Covered ways, one to each tower.
    k.tube(around(76, a, 388), around(r - 13, a, 388 + 6 * (i % 2)), 3.4, white, { sides: k.seg(8) });
    k.tube(around(76, a, 384), around(r - 13, a, 384 + 6 * (i % 2)), 0.5, ice, { sides: 4, glow: 1.5 });
  }, TAU / 16);
  // Ice melted for the tanks: round ones in the shade of the rim, a hose to each berth.
  ring(6, (a, i) => {
    k.ball(...around(196, a, 350), 21, i % 3 ? 0x8fc4dd : white, ICE);
    k.lathe([196 * Math.cos(a), 350, 196 * Math.sin(a)], 'y', [[21.6, -2.4, port.color, 0], [21.6, 2.4]], port.color, { steps: k.seg(18) });
    k.tube(around(196, a, 330), around(196, a, 318), 3, steel, { sides: 6 });
    k.tube(around(40, a, 312), around(228, a, 318), 2.4, steel, { sides: 5 });
    for (const s of sides) k.ball(...around(228, a + s * 0.03, 316), 1.8, s > 0 ? green : red, 2);
  }, TAU / 12);
  // The crane on the rim, and the block it brings. Two of them, a half turn apart.
  k.turning(2, () => {
    for (const a of [0.3, 0.3 + Math.PI]) {
      const at = (r: number, y: number) => around(r, a, y);
      k.box(...at(edge + 10, low - 14), 26, 9, 40, amber, a);
      k.truss(at(edge + 8, low - 16), at(edge + 34, low + 62), 8, steel, { bays: 6 });
      k.truss(at(edge + 34, low + 62), at(edge - 40, low + 92), 6, steel, { bays: 7 });
      k.tube(at(edge - 40, low + 92), at(edge - 40, low + 66), 0.7, white, { sides: 3 });
      k.pod(...at(edge - 40, low + 58), 24, 15, 30, 0xe4f5fb, { angle: a, round: 0.1, glow: ICE });
      k.ball(...at(edge + 34, low + 66), 2.6, amber, strobe(a));
      k.box(...at(edge + 23, low - 14), 3, 6, 12, warm, a, 1.6);
    }
  });
}

// --- Titan: the ferries ---------------------------------------------------

/** A lander for thick air: a blunt body, a black belly for the way down and two short wings. Nose along +Y, belly to -Z. */
function lander(k: StationKit, [x, y, z]: P, a: number, tone: number, size = 1) {
  const c = Math.cos(a), s = Math.sin(a);
  const at = (u: number, v: number, w: number): P => [x + (u * c - w * s) * size, y + v * size, z + (u * s + w * c) * size];
  const body = (v: number, wide: number, high: number, low: number): P[] => [at(-wide, v, 0), at(-wide * 0.62, v, high), at(wide * 0.62, v, high), at(wide, v, 0), at(wide * 0.7, v, -low), at(-wide * 0.7, v, -low)];
  const rows = [body(-30, 11, 9, 5), body(-10, 13, 11, 6), body(12, 11, 9, 6), body(27, 5.5, 5, 4), body(33, 1.2, 1.6, 1.2)];
  for (let i = 1; i < rows.length; i++) for (let n = 0; n < 6; n++) k.quad(rows[i - 1][n], rows[i - 1][(n + 1) % 6], rows[i][(n + 1) % 6], rows[i][n], n > 2 ? rubber : tone);
  k.fan(rows[0], dark);
  for (const e of sides) {
    k.quad(at(e * 12, 6, -1), at(e * 30, -18, 1), at(e * 30, -30, 1), at(e * 11, -28, -1), e > 0 ? tone : tone);
    k.quad(at(e * 30, -18, 1), at(e * 30, -30, 1), at(e * 32, -33, 11), at(e * 32, -25, 11), amber);
    k.ball(...at(e * 31, -18, 1), 1.1 * size, e > 0 ? green : red, 2);
    k.tube(at(e * 5, -30, 1), at(e * 5, -35, 1), 3 * size, dark, { r2: 4.2 * size, sides: k.seg(9) });
  }
  k.quad(at(-4, 20, 7.6), at(4, 20, 7.6), at(3, 26, 5.6), at(-3, 26, 5.6), ice, 1.4);
}

/** Landers go out on a wheel, six at a time. Between two of them it lets one go and takes one on. */
function ferry(port: Port, k: StationKit) {
  const Y = 452, R = 150;
  k.tube([0, 318, 0], [0, 620, 0], 15, alloy, { sides: k.seg(16) });
  drum(k, 326, 74, 32, white, port.color);
  for (const y of [372, 536]) k.collar([0, y, 0], 'y', 15, 9, 6, steel);
  k.turning(5, () => {
    k.hoop(R - 26, Y, 7, alloy, 0, k.seg(10));
    k.hoop(R - 26, Y + 9, 1, warm, 1.6, 5);
    k.hoop(38, Y, 8, steel, 0, k.seg(10));
    ring(6, (a, i) => {
      k.truss(around(40, a, Y), around(R - 32, a, Y), 9, steel, { bays: 6 });
      k.tube(around(30, a, Y + 34), around(R - 28, a, Y + 5), 1, white, { sides: 4 });
      k.pod(...around(R - 14, a, Y), 12, 34, 20, dark, { angle: a, round: 0.3 });
      for (const s of sides) k.box(...around(R - 7.6, a, Y + s * 12), 1, 2, 16, amber, a, 1.5);
      // One place is empty: that one is on her way down.
      if (i !== 4) lander(k, around(R + 8, a, Y), a - Math.PI / 2, [white, port.color, 0xe6c79a][i % 3], 1);
      else for (const s of sides) k.ball(...around(R - 6, a, Y + s * 15), 2, green, strobe(s * 0.25));
    });
  });
  // Methane from the seas, in round tanks that are brown from the trip. They stand clear of the wheel, above and below it.
  const tank = (a: number, r: number, y: number, size: number, i: number) => {
    const at = around(r, a, y), skin = [0xd9924a, 0xe7b272, 0xc27a3c][i % 3];
    k.ball(...at, size, skin, ICE);
    for (const d of [-0.42, 0, 0.42]) k.lathe(at, 'y', [[size * Math.sqrt(1 - d * d) + 0.6, d * size - 1.1, d ? steel : white, 0], [size * Math.sqrt(1 - d * d) + 0.6, d * size + 1.1]], steel, { steps: k.seg(18) });
    k.tube(around(14, a, y), around(r - size + 2, a, y), 3.2, steel, { sides: 6 });
    k.ball(at[0], at[1] + size + 2, at[2], 1.8, i % 2 ? amber : red, strobe(i / 7));
  };
  ring(6, (a, i) => tank(a, 104, 322 - (i % 2) * 52 + 10, 27, i), TAU / 12);
  ring(5, (a, i) => tank(a, 74, 580, 31, i + 2));
  ring(5, (a, i) => tank(a, 46, 642, 24, i), TAU / 10);
  // The tower that talks them down, over everything.
  k.truss([0, 650, 0], [0, 716, 0], 12, steel, { bays: 6 });
  k.lathe([0, 716, 0], 'y', [[6, 0, dark, 0], [24, 6], [30, 10, white, 0], [32, 13, ice, 0.75], [34, 22, white, 0], [30, 27], [8, 31], [0, 31]], white, { steps: k.seg(26) });
  k.turning(60, () => { k.box(0, 756, 0, 46, 5, 3, white); k.box(0, 756, 2, 42, 3, 1, amber, 0, 0.8); });
  k.tube([0, 746, 0], [0, 778, 0], 1, alloy, { sides: 5, r2: 0.4 });
  k.ball(0, 780, 0, 2.8, red, strobe(0.1));
  // Two slips for the big boats, out to the sides, with one on each.
  for (const s of sides) {
    for (const z of [-15, 15]) k.truss([s * 70, 344, z], [s * 262, 344, z], 7, steel, { bays: 12 });
    k.pod(s * 264, 344, 0, 12, 20, 52, port.color, { round: 0.4 });
    for (let i = 0; i < 7; i++) for (const z of sides) k.ball(s * (92 + i * 26), 340, z * 20, 1.4, i % 2 ? warm : ice, strobe(i / 7));
    lander(k, [s * 196, 392, 0], s > 0 ? 0 : Math.PI, s > 0 ? 0xe6c79a : white, 1.35);
    k.tube([s * 196, 346, 0], [s * 196, 352, 0], 7, dark, { sides: k.seg(10) });
    k.pipe([[s * 110, 348, 8], [s * 140, 360, 24], [s * 172, 362, 20], [s * 182, 372, 10]], 1.6, amber, { sides: 5 });
  }
}

// --- Titania: the pumps ---------------------------------------------------

/** A kilometre of mast with a tank farm at either end. Skimmers hang halfway, where the gas is taken off them. */
function pumps(port: Port, k: StationKit) {
  k.truss([0, 320, 0], [0, 860, 0], 30, steel, { bays: 20 });
  k.tube([0, 318, 0], [0, 868, 0], 7, alloy, { sides: k.seg(12) });
  // Rings of slim tanks, in flasks of white felt.
  const farm = (y: number, n: number, r: number, long: number, twist: number) => {
    k.hoop(r, y - long * 0.36, 2.2, steel, 0, 5);
    k.hoop(r, y + long * 0.36, 2.2, steel, 0, 5);
    ring(n, (a, i) => {
      const at: P = around(r, a, y);
      k.capsule(at, 'y', 13.5, long, i % 4 === 1 ? port.color : i % 2 ? white : 0xd6e4ea, { head: 0.9, glow: ICE });
      for (const d of [-0.3, 0.3]) k.collar([at[0], y + d * long, at[2]], 'y', 13.5, 2, 1, steel);
      k.ball(at[0], y + long / 2 + 3, at[2], 1.7, i % 3 ? ice : amber, i % 3 ? 1.5 : strobe(i / n));
      if (i % 2) k.tube(around(8, a, y), around(r - 12, a, y), 1.6, alloy, { sides: 5 });
    }, twist);
  };
  farm(388, 12, 92, 92, 0);
  farm(388, 6, 50, 84, TAU / 12);
  farm(812, 12, 92, 92, TAU / 24);
  farm(812, 6, 50, 84, 0);
  // The line between them. Lamps run up it with the gas, one after the other.
  ring(4, (a, j) => {
    k.tube(around(23, a, 440), around(23, a, 764), 3, j % 2 ? 0x8fd0d2 : white, { sides: k.seg(8) });
    for (let i = 0; i < 18; i++) k.ball(...around(27, a, 448 + i * 18), 1.5, ice, strobe(1 - (i % 6) / 6));
  }, TAU / 8);
  // Three pump houses, each with a flywheel the size of a playing field.
  for (const [y, turns] of [[486, 24], [728, -24]] as const) {
    k.lathe([0, y, 0], 'y', [[24, -16, dark, 0], [36, -14], [40, -10, port.color, 0], [40, -4, white, -1], [40, 6, white, 0], [40, 10, port.color, 0], [36, 14], [24, 16]], white, { cells: decks });
    k.turning(turns, () => {
      k.hoop(62, y, 5, alloy, 0, k.seg(8));
      k.hoop(67.4, y, 0.8, amber, 1.3, 4);
      ring(6, (a, i) => { k.box(...around(51, a, y), 20, 4, 6, i % 2 ? steel : port.color, a); });
    });
  }
  // Skimmers: an intake wide open, a flat body, and the cold tank behind. They dip into Uranus and come back with a kilo of helium-3 in a tonne of gas.
  const skimmer = (a: number, y: number, tone: number) => {
    const c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number, w: number): P => [(118 + u) * c - w * s, y + v, (118 + u) * s + w * c];
    k.truss(around(17, a, y), at(-22, 0, 0), 7, steel, { bays: 7 });
    k.pod(...at(-18, 0, 0), 10, 26, 18, dark, { angle: a, round: 0.4 });
    const mouth = (v: number, wide: number, high: number): P[] => [at(-high, v, -wide), at(high, v, -wide), at(high * 1.2, v, 0), at(high, v, wide), at(-high, v, wide), at(-high * 1.2, v, 0)];
    const hull = [mouth(-40, 15, 8), mouth(-18, 20, 11), mouth(14, 24, 11), mouth(40, 36, 15)];
    for (let i = 1; i < hull.length; i++) for (let n = 0; n < 6; n++) k.quad(hull[i - 1][n], hull[i - 1][(n + 1) % 6], hull[i][(n + 1) % 6], hull[i][n], i === 3 ? alloy : tone);
    k.fan(hull[0], dark);
    k.fan(mouth(30, 29, 12), rubber);
    for (const w of [-18, 0, 18]) k.quad(at(-12, 38, w - 0.8), at(12, 38, w - 0.8), at(12, 38, w + 0.8), at(-12, 38, w + 0.8), steel);
    for (const e of sides) {
      k.quad(at(0, 4, e * 23), at(0, -26, e * 56), at(0, -38, e * 56), at(0, -34, e * 16), tone);
      k.ball(...at(0, -30, e * 57), 1.7, e > 0 ? green : red, 2);
      k.tube(at(0, -40, e * 7), at(0, -48, e * 7), 4, dark, { r2: 6, sides: k.seg(10) });
    }
    k.quad(at(12.4, 18, -6), at(12.4, 18, 6), at(13.6, 28, 6), at(13.6, 28, -6), ice, 1.3);
  };
  ring(3, (a, i) => skimmer(a, 606, [white, port.color, 0xd6e4ea][i]), 0.35);
  // The crew lives between the pumps, as far from both farms as there is.
  k.lathe([0, 606, 0], 'y', [[18, -34, dark, 0], [30, -32], [34, -27, white, 0], [34, -18, white, -1.1], [34, -4, port.color, 0], [34, 4, white, -1.1], [34, 18, white, 0], [34, 27], [30, 32, dark, 0], [18, 34]], white, { cells: decks });
  // No sun to speak of: two reactors stand off on a boom, behind their cooling fins.
  for (const s of sides) {
    k.truss([0, 868, 0], [s * 130, 912, 0], 8, steel, { bays: 9 });
    k.capsule([s * 142, 916, 0], 'x', 11, 34, dark, { head: 0.8 });
    k.collar([s * 130, 914, 0], 'x', 11, 4, 2, amber);
    for (const z of sides) k.quad([s * 30, 880, z * 5], [s * 112, 908, z * 5], [s * 112, 908, z * 66], [s * 30, 880, z * 66], 0x54251f, 0.35);
    k.ball(s * 162, 918, 0, 2.6, red, strobe(s * 0.25));
  }
  k.tube([0, 868, 0], [0, 940, 0], 2, alloy, { sides: 6, r2: 0.8 });
  k.ball(0, 943, 0, 3, red, strobe(0));
}

// --- Triton: the long dock ------------------------------------------------

/** One ship lies in it for a year at a time. She is built for decades: a keel, tanks for both ways, and a wheel to live in. */
function longSlip(port: Port, k: StationKit) {
  const from = 372, to = 906;
  // The dock: five open frames on four rails, and a shop on each side.
  const corners: [number, number][] = [[-104, -84], [104, -84], [104, 84], [-104, 84]];
  for (const [x, z] of corners) {
    k.truss([x * 0.3, 318, z * 0.3], [x, from, z], 9, steel, { bays: 5 });
    k.truss([x, from, z], [x, to, z], 10, steel, { bays: 26 });
    k.ball(x, to + 6, z, 2.8, red, strobe(x > 0 ? 0.2 : 0.7));
  }
  for (let i = 0; i < 6; i++) {
    const y = from + ((to - from) * i) / 5;
    corners.forEach(([x, z], n) => {
      const [u, w] = corners[(n + 1) % 4];
      k.truss([x, y, z], [u, y, w], 8, i % 5 ? steel : port.color, { bays: 9 });
    });
    for (const s of sides) for (const z of sides) k.box(s * 97, y, z * 70, 4, 3, 18, i % 2 ? warm : ice, 0, 1.8);
  }
  // Her keel, and what is strung on it from the bells to the bow.
  k.truss([0, 404, 0], [0, 868, 0], 15, alloy, { bays: 34 });
  for (const [x, z] of [[-12, -12], [12, -12], [12, 12], [-12, 12]]) k.lathe([x, 400, z], 'y', [[3, 12, steel, 0], [4, 2], [9, -12], [13, -24], [12, -24, amber, 0.16], [6, -6]], steel, { steps: k.seg(16) });
  k.lathe([0, 408, 0], 'y', [[8, 0, dark, 0], [34, 4], [34, 10], [8, 14]], dark, { steps: k.seg(24) });
  for (let i = 0; i < 5; i++) {
    const y = 452 + i * 50;
    // The last tank is not on yet: it hangs from the crane beside her place for it.
    if (i < 4) { k.ball(0, y, 0, 27, i % 2 ? 0xdfe9ef : 0xc9dbe6, ICE); for (const d of [-9, 9]) k.lathe([0, y + d, 0], 'y', [[26, -1.2, port.color, 0], [26, 1.2]], steel, { steps: k.seg(24) }); }
    else ring(6, (a) => k.pipe(Array.from({ length: 7 }, (_, n) => around(27 * Math.sin((Math.PI * n) / 6), a, y - 27 * Math.cos((Math.PI * n) / 6))), 1, amber, { sides: 4 }));
  }
  k.ball(-66, 652, 20, 27, 0xdfe9ef, ICE);
  k.truss([-104, 690, 84], [-104, 690, -84], 9, amber, { bays: 10 });
  k.truss([-104, 690, 20], [-50, 690, 20], 7, amber, { bays: 4 });
  for (const s of sides) k.tube([-66 + s * 4, 687, 20], [-66 + s * 12, 674, 20], 0.7, white, { sides: 3 });
  // The wheel turns already. People have moved in: a berth on her is a berth for ten years.
  k.turning(30, () => {
    k.lathe([0, 756, 0], 'y', [[56, -10, white, 0], [68, -10], [70, -7, white, -1.2], [70, 7, white, 0], [68, 10], [56, 10], [54, 7, port.color, 0], [54, -7]], white, { closed: true, cells: decks });
    ring(4, (a, i) => { k.tube(around(14, a, 756), around(56, a, 756), 4.2, i % 2 ? alloy : port.color, { sides: k.seg(10) }); });
    k.lathe([0, 756, 0], 'y', [[14, -13, steel, 0], [18, -10], [18, 10], [14, 13]], steel, { steps: k.seg(20) });
  });
  // The dust shield at her bow is half plated.
  k.lathe([0, 860, 0], 'y', [[8, 0, steel, 0], [44, 10], [46, 16, white, 0], [30, 26], [0, 31]], white, { start: 0.4, sweep: TAU * 0.64, steps: k.seg(24) });
  ring(12, (a) => k.pipe([around(8, a, 861), around(44, a, 871), around(30, a, 885), around(4, a, 890)], 0.9, rust, { sides: 4 }));
  for (const [x, y, z, at] of [[40, 880, 20, 0.1], [22, 888, 34, 0.5], [30, 672, 0, 0.3], [-12, 640, 24, 0.8], [0, 424, 36, 0.6], [46, 874, -12, 0.9]] as const) k.ball(x, y, z, 2.6, 0xbfe6ff, torch(at));
  // Shops and sheds along both sides, where the plates are cut.
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const y = 428 + i * 116;
      k.pod(s * 130, y, 0, 40, 78, 92, i % 2 ? alloy : white, { round: 0.2 });
      for (const z of [-30, 0, 30]) k.plate([s * 150.6, y, z], [0, 30, 0], [0, 0, 9], white, 1.2, decks);
      k.box(s * 109.4, y, 0, 1, 50, 54, 0xff8a3c, 0, 0.5);
      k.pod(s * 130, y, 50, 26, 54, 9, steel, { round: 0.3 });
    }
    // A travelling crane on each side: amber, as they all are.
    const y = s > 0 ? 560 : 800;
    k.box(s * 92, y, 0, 8, 22, 176, amber);
    k.truss([s * 88, y, 30], [s * 46, y, 22], 6, amber, { bays: 5 });
  }
  // The names of those that are out, on a board: one lamp for each ship, lit when she last called.
  k.pod(0, 612, 92, 120, 46, 5, dark, { round: 0.15 });
  for (let i = 0; i < 24; i++) k.box(-50 + (i % 12) * 9.1, 602 + Math.floor(i / 12) * 20, 95.2, 5, 7, 0.8, i % 7 === 3 ? 0x5a3230 : i % 3 ? ice : green, 0, i % 7 === 3 ? 0.1 : 1.3);
}

// --- Pluto: the lamp ------------------------------------------------------

/** A house, a mast and a lamp. The lamp goes round twice a minute, for anyone who can see it. */
function lampHouse(port: Port, k: StationKit) {
  const top = 604;
  k.truss([0, 320, 0], [0, top - 40, 0], 14, steel, { bays: 14 });
  k.tube([0, 318, 0], [0, top - 36, 0], 4, alloy, { sides: k.seg(8) });
  // The house: one drum with a porch, a shed for the spares and a glass bulge with beans in it.
  k.lathe([0, 382, 0], 'y', [[10, -22, dark, 0], [34, -18], [40, -12, 0xe8ddc9, 0], [40, -6, 0xe8ddc9, -1.3], [40, 6, 0xe8ddc9, 0], [40, 10, port.color, 0], [44, 13], [44, 16], [16, 30, dark, 0], [10, 30]], white, { cells: { u: 4.6, v: 4 } });
  k.lathe([0, 364, 0], 'y', [[25, -0.6, steel, 0], [27, -2.2], [28, -2.2, warm, 1.2], [31, -1.4, steel, 0], [33, -0.4]], steel, { steps: k.seg(28) });
  ring(6, (a, i) => k.box(19 * Math.cos(a), 359.4, 19 * Math.sin(a), 6, 1.4, 5, i % 2 ? warm : port.color, a, i % 2 ? 1.1 : 0));
  k.hoop(52, 374, 1, alloy, 0, 4);
  ring(20, (a) => k.tube(around(40, a, 372), around(52, a, 374), 0.6, steel, { sides: 3 }));
  k.ball(52, 392, 0, 15, 0x63b06c, 0.34);
  k.lathe([52, 392, 0], 'y', [[15.5, -1, alloy, 0], [15.5, 1]], alloy, { steps: k.seg(18) });
  k.tube([38, 392, 0], [42, 392, 0], 6, alloy, { sides: k.seg(10) });
  k.pod(-62, 384, 0, 40, 30, 30, rust, { round: 0.2 });
  k.tube([-38, 384, 0], [-44, 384, 0], 6, alloy, { sides: k.seg(10) });
  k.box(-62, 384, 15.4, 12, 16, 0.8, warm, 0, 1.4);
  // Lines to hang things on, and a boat.
  k.capsule([-60, 426, 0], 'y', 7, 34, amber, { head: 1.2 });
  k.tube([-60, 400, 0], [-60, 410, 0], 3, steel, { sides: 6 });
  k.ball(-60, 444, 0, 1.6, white, 1.4);
  // Berths for eight. Most of the lamps are out, and one is kept lit.
  ring(8, (a, i) => {
    k.truss(around(12, a, 466), around(104, a, 466), 5, steel, { bays: 8 });
    k.pod(...around(107, a, 466), 8, 12, 14, i === 6 ? port.color : dark, { angle: a, round: 0.4 });
    k.ball(...around(114, a, 466), 1.9, i === 6 ? green : 0x54424a, i === 6 ? 2 : 0.1);
  }, TAU / 16);
  // The reactor keeps its distance, on a boom of its own.
  k.truss([0, 510, -8], [0, 520, -150], 7, steel, { bays: 11 });
  k.capsule([0, 521, -164], 'z', 9, 28, dark, { head: 0.8 });
  for (const s of sides) k.quad([s * 5, 513, -60], [s * 5, 518, -134], [s * 46, 518, -134], [s * 46, 513, -60], 0x54251f, 0.4);
  k.ball(0, 521, -182, 2, red, strobe(0.4));
  // A great ear, for those who cannot be seen.
  k.tube([0, 500, 8], [0, 512, 46], 3, alloy, { sides: 6 });
  k.dish([0, 514, 52], [0.25, 0.35, 0.9], 42, 13, white, steel);
  // The gallery, the glass and the cap.
  k.lathe([0, top, 0], 'y', [[8, -44, dark, 0], [18, -38], [22, -33, white, 0], [22, -29], [16, -27, steel, 0], [14, -24]], white, { steps: k.seg(24) });
  k.hoop(27, top - 24, 0.9, alloy, 0, 4);
  ring(12, (a) => k.tube(around(21, a, top - 31), around(27, a, top - 24), 0.6, steel, { sides: 3 }));
  ring(6, (a) => k.pipe([around(18, a, top - 29), around(44, a, top - 16), around(44, a, top + 24), around(36, a, top + 32)], 1, steel, { sides: 4 }));
  k.lathe([0, top + 28, 0], 'y', [[40, 0, port.color, 0], [42, 4], [30, 17], [9, 26], [3, 29, alloy, 0], [0, 29]], port.color, { steps: k.seg(28) });
  k.tube([0, top + 54, 0], [0, top + 84, 0], 1.1, alloy, { sides: 5, r2: 0.4 });
  k.ball(0, top + 86, 0, 2.2, red, strobe(0));
  k.ball(0, top + 3, 0, 10, 0xfff0c4, 3);
  k.turning(24, () => {
    // Two bull's-eyes back to back, each of five rings of glass, and the dark screen between them.
    for (const s of sides) {
      for (let i = 0; i < 5; i++) k.lathe([0, top + 3, 0], [s, 0, 0], [[26 - i * 5, 20 + i * 2, 0xffe2a0, 1.9 + i * 0.35], [22 - i * 5, 24 + i * 2]], warm, { steps: k.seg(20) });
      k.quad([-15, top - 21, s * 20], [15, top - 21, s * 20], [15, top + 27, s * 20], [-15, top + 27, s * 20], dark);
    }
    for (const y of [-23, 28]) k.hoop(28, top + y, 1.8, steel, 0, 5);
  });
}

export function attachFarModules(port: Port, k: StationKit) {
  if (hasModule(port, 'iceroof')) iceRoof(port, k);
  if (hasModule(port, 'ferry')) ferry(port, k);
  if (hasModule(port, 'pumps')) pumps(port, k);
  if (hasModule(port, 'longslip')) longSlip(port, k);
  if (hasModule(port, 'lamp')) lampHouse(port, k);
}
