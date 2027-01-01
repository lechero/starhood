import { TAU } from '../lib/astro/constants';
import { hasModule, type Port } from '../lib/flight/ship-stations';
import { hullIds, type HullId } from '../lib/uncharted/old-hulls';
import { oldHull, setDown, type HullLook } from './old-hulls';
import { strobe, torch, type P, type StationKit } from './station-kit';

// The second lot of stations at the balance points: the collider halls, the sun
// observatory, the farm, the dealers in old ships and the works that make
// something of them. They hang on the same spine as those in lagrange-modules.ts
// and keep to the same rule: nothing below 150 units but the capture boom.
//
// A visitor looks along +Y, with +X to the right and +Z up. Every ring of berths
// lies in the plane the worlds go round in, so the Sun is always somewhere round
// +Z. That is why whatever follows it turns on a shaft along Z, see `sunHeads`.

const white = 0xe4edf6,
  alloy = 0xc4d1df,
  steel = 0x647b93,
  magnet = 0x3f74b8,
  dark = 0x1e2c43,
  rubber = 0x0c1727,
  ice = 0x71edff,
  amber = 0xff9942,
  warm = 0xffc98a,
  red = 0xff5448,
  green = 0x6aeda1,
  leaf = 0x229683,
  lime = 0x8fd45a,
  gold = 0xe0a83c,
  sunny = 0xffd873,
  rust = 0x9a5b41,
  water = 0x3c8fb0;
const cells = [0x29508e, 0x244481];
const sides = [-1, 1];
const decks = { u: 1.6, v: 1.2 };
const around = (r: number, a: number, y: number): P => [r * Math.cos(a), y, r * Math.sin(a)];
const scatter = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const circle = (r: number, n: number) => Array.from({ length: n + 1 }, (_, i) => [Math.cos((TAU * i) / n) * r, Math.sin((TAU * i) / n) * r]);

/** Where the two beams of a collider cross, on the spine of its hall. */
export const BEAM = 470;
/** The great loop through the halls is a circle. So far along it, it has bent this far inwards. */
const bend = (x: number) => (x * x * 5.15) / 43_340;

/** The ring that gets the beams up to speed, and the two lines that hand them on. */
function injector(port: Port, k: StationKit) {
  const R = 188,
    y = 340,
    n = 28;
  k.tube([0, 300, 0], [0, 384, 0], 13, alloy, { sides: k.seg(16), caps: true });
  for (let i = 0; i < n; i++) {
    const start = (TAU * i) / n;
    const at = (r: number) => circle(r, k.seg(10, 6)).map(([a, b]) => [R + a, y + b]);
    const cavity = i % 14 === 5;
    // A bending magnet, its two end plates, and the thin stretch of pipe between it and the next.
    k.lathe([0, 0, 0], 'y', at(cavity ? 11 : 7.4), cavity ? amber : i % 7 === 2 ? white : magnet, { start: start + 0.02, sweep: TAU / n - 0.055, steps: k.seg(6, 3), crease: 4 });
    for (const e of [0.02, TAU / n - 0.035]) k.lathe([0, 0, 0], 'y', at(8.6), e < 0.03 ? white : alloy, { start: start + e - 0.006, sweep: 0.016, steps: 1, crease: 4 });
    k.lathe([0, 0, 0], 'y', at(3.2), port.color, { start: start - 0.02, sweep: 0.045, steps: 1, crease: 4, glow: 0.8 });
    if (i % 2) k.pod(...around(R, start + 0.11, y - 11), 15, 7, 11, dark, { angle: start + 0.11, round: 0.4 });
    if (i % 4 === 1) k.ball(...around(R + 11, start + 0.11, y), 2.2, i % 8 === 1 ? red : ice, 1.9);
  }
  // The first ring, a tenth as strong, inside the second.
  k.hoop(86, y - 12, 4.6, steel);
  for (let i = 0; i < 16; i++) k.pod(...around(86, (TAU * i) / 16, y - 12), 13, 12, 17, i % 4 ? alloy : port.color, { angle: (TAU * i) / 16, round: 0.35 });
  for (let i = 0; i < 6; i++) {
    const a = (TAU * (i + 0.25)) / 6;
    k.truss(around(14, a, y - 4), around(R - 8, a, y), 9, steel, { bays: 13 });
    k.tube(around(14, a, y - 13), around(84, a, y - 13), 2, amber, { sides: 5 });
  }
  k.pod(0, y + 2, 0, 58, 30, 58, white, { round: 0.5 });
  k.lathe([0, y + 2, 0], 'y', [[29.5, -6], [29.5, 6]], white, { glow: -1.2, cells: decks });
  // Helium, by the shipload: nothing else is cold enough.
  for (let i = 0; i < 4; i++) {
    const a = TAU * (i / 4 + 0.19);
    k.ball(...around(136, a, y + 23), 17, white);
    k.lathe(around(136, a, y + 23), 'y', [[17.4, -2.4], [17.8, -1.6], [17.8, 1.6], [17.4, 2.4]], port.color);
    k.pipe([around(136, a, y + 5), around(160, a + 0.1, y + 7), around(R - 5, a + 0.16, y + 2)], 1.6, ice, { sides: 5, glow: 0.35 });
    k.tube(around(136, a, y), around(136, a, y + 8), 4, steel, { sides: 6 });
  }
  for (const s of sides)
    k.pipe(
      Array.from({ length: 12 }, (_, i): P => {
        const t = i / 11,
          e = t * t * (3 - 2 * t);
        return [s * (R - 4 + 2 * t - 46 * t * t), y + (BEAM + bend(148) - y) * e, 60 * Math.sin(Math.PI * t) * s];
      }),
      3,
      magnet,
      { sides: 6 },
    );
}

/** The hall they meet in: a barrel of detectors, coils round it, and a wheel at either end. */
function detector(port: Port, k: StationKit) {
  const at = (x: number, r: number, a: number): P => [x, BEAM + r * Math.cos(a), r * Math.sin(a)];
  // From the inside out: trackers, two calorimeters and the coil. The ends stand open.
  const shells: [number, number, number, number][] = [[16, 92, ice, 0.9], [26, 84, gold, 0], [40, 76, 0xd4563f, 0], [52, 68, 0x3f9b74, 0]];
  shells.forEach(([r, half, tone, glow], i) => {
    const next = i ? shells[i - 1][0] : 5;
    k.lathe([0, BEAM, 0], 'x', [[next, -half, tone, glow], [r, -half], [r, half], [next, half]], tone, { steps: k.seg(36) });
    for (const s of sides) for (let j = 0; j < 12; j++) k.box(s * (half + 0.5), BEAM + ((next + r) / 2) * Math.cos((TAU * j) / 12), ((next + r) / 2) * Math.sin((TAU * j) / 12), 1.4, 2, 2, i % 2 ? white : warm, 0, 1);
  });
  // Eight coils as long as the hall, each a racetrack of pipe.
  for (let i = 0; i < 8; i++) {
    const a = (TAU * (i + 0.5)) / 8;
    const track: P[] = [[-86, 64], [-96, 74], [-96, 84], [-86, 94], [86, 94], [96, 84], [96, 74], [86, 64]].map(([x, r]) => at(x, r, a));
    k.pipe(track, 5.4, white, { sides: k.seg(8), closed: true });
    for (let j = 0; j < 7; j++) k.tube(at(-72 + j * 24 - 3, 94, a), at(-72 + j * 24 + 3, 94, a), 6.3, amber, { sides: k.seg(8) });
    for (const x of [-60, -20, 20, 60]) k.tube(at(x, 53, a), at(x, 90, a), 2, steel, { sides: 4 });
    // Muon chambers between the coils, outside everything.
    const b = (TAU * i) / 8;
    for (let j = -1; j < 2; j++) {
      const c = at(j * 58, 101, b),
        u: P = [26, 0, 0],
        v: P = [0, -33 * Math.sin(b), 33 * Math.cos(b)];
      k.plate(c, u, v, j ? alloy : port.color);
      k.plate(at(j * 58, 104, b), [23, 0, 0], [0, -30 * Math.sin(b), 30 * Math.cos(b)], white);
      k.box(c[0], BEAM + 105.4 * Math.cos(b), 105.4 * Math.sin(b), 3, 3, 3, j ? ice : red, 0, 1.6);
    }
  }
  for (const s of sides) {
    // The wheel: twenty-four wedges, all of them counters.
    for (const [x, R] of [[122, 92], [137, 74]]) {
      for (let i = 0; i < 24; i++)
        k.lathe([s * x, BEAM, 0], [s, 0, 0], [[14, 2], [R * 0.55, 2, i % 2 ? white : port.color, 0], [R, 2], [R, -2]], i % 2 ? steel : alloy, { start: (TAU * i) / 24 + 0.02, sweep: TAU / 24 - 0.04, steps: 2, crease: 4 });
      k.lathe([s * x, BEAM, 0], 'x', [[R, -3], [R + 3, 0], [R, 3]], steel, { steps: k.seg(40) });
      k.lathe([s * x, BEAM, 0], 'x', [[6, -4], [14, -4], [14, 4], [6, 4]], amber, { steps: k.seg(18) });
    }
    // The beams come in between magnets that squeeze them as thin as a hair.
    k.pipe(Array.from({ length: 9 }, (_, i): P => [s * (90 + i * 14.4), BEAM + bend(90 + i * 14.4), 0]), 3.4, alloy, { sides: k.seg(8) });
    for (let i = 0; i < 3; i++) {
      const x = 156 + i * 18;
      k.tube([s * x, BEAM + bend(x), 0], [s * (x + 13), BEAM + bend(x + 13), 0], 7.4, magnet, { sides: k.seg(12), caps: true });
      k.tube([s * (x + 5), BEAM + bend(x), 0], [s * (x + 8), BEAM + bend(x), 0], 8.2, white, { sides: k.seg(12) });
    }
    k.truss([s * 30, 384, 0], [s * 88, BEAM - 100, 0], 9, steel, { bays: 6 });
    k.truss([s * 88, 384, 0], [s * 150, BEAM - 8, 0], 7, steel, { bays: 9 });
    for (const z of sides) k.tube([s * 40, 374, z * 12], [s * 62, BEAM - 84, z * 62], 3.4, amber, { sides: 6 });
  }
  k.pod(0, 378, 0, 92, 18, 62, dark, { round: 0.4 });
  // Upstairs: the counting house, where somebody looks at every crash.
  k.pod(0, 590, 0, 84, 26, 42, white, { round: 0.5 });
  k.lathe([0, 590, 0], 'y', [[24, 13], [20, 24], [0, 27]], port.color, { steps: k.seg(20) });
  for (const z of sides) k.plate([0, 590, z * 21.6], [37, 0, 0], [0, 8, 0], white, 1.2, decks);
  for (const s of sides) {
    k.tube([s * 30, 578, 0], [s * 46, BEAM + 96, 0], 4, steel, { sides: 6 });
    k.dish([s * 54, 598, 0], [s * 0.6, 0.7, 0.3], 15, 4.4, white, port.color);
    k.ball(s * 42, 606, 0, 2.4, s > 0 ? green : red, 2);
  }
  k.truss([0, 616, 0], [0, 656, 0], 6, steel, { bays: 5 });
  k.ball(0, 660, 0, 3.4, red, 2);
}

/** The height of the shaft whatever follows the Sun turns on, and how far out its two heads are. */
export const SUN_SHAFT = 520;
const HEAD_OUT = 190;
export const followsSun = (port: Port) => hasModule(port, 'sunflower') || hasModule(port, 'heliographs');
/** The bar both heads hang on, which stays where it is. */
function shaft(k: StationKit, trim: number, reach: number) {
  for (const s of sides) {
    k.truss([0, SUN_SHAFT, s * 14], [0, SUN_SHAFT, s * (reach - 9)], 13, steel, { bays: 12 });
    k.tube([0, SUN_SHAFT, s * 14], [0, SUN_SHAFT, s * (reach + 26)], 4, alloy, { sides: k.seg(12), caps: true });
    k.tube([0, SUN_SHAFT, s * (reach - 9)], [0, SUN_SHAFT, s * (reach - 2)], 14, amber, { sides: k.seg(16), caps: true });
    k.ball(0, SUN_SHAFT, s * 352, 3, s > 0 ? green : red, 2);
    k.tube([0, SUN_SHAFT, s * reach], [0, SUN_SHAFT, s * 350], 1.6, trim, { sides: 5 });
  }
}
/**
 * What has to look at the Sun, all day and all year: two heads on a shaft along
 * Z, drawn about the middle of that shaft and facing -Y. The view turns them.
 */
export function sunHeads(port: Port, k: StationKit) {
  for (const s of sides) {
    if (hasModule(port, 'sunflower')) blossom(port, k, s * HEAD_OUT);
    else if (s > 0) telescopes(port, k, HEAD_OUT);
    else furnace(port, k, -HEAD_OUT);
  }
}

/** A head of glasshouses in the order of a sunflower's seeds, in a wreath of mirrors. */
function blossom(port: Port, k: StationKit, z: number) {
  const y = -24,
    R = 100,
    seeds = 144;
  const bowl = (r: number) => y - 13 * (r / R) ** 2;
  k.lathe([0, 0, z], 'y', [[10, y + 22, steel, 0], [26, y + 13], [64, y + 3, 0x57704a, 0], [R + 3, bowl(R) + 3], [R + 4, bowl(R), white, 0], [R, bowl(R) - 1.6, 0x2f4a30, 0], [60, bowl(60)], [0, y]], steel, { steps: k.seg(48, 24) });
  k.tube([0, 6, z], [0, y + 14, z], 12, alloy, { sides: k.seg(12) });
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    k.tube([14 * Math.cos(a), y + 20, z + 14 * Math.sin(a)], [(R - 2) * Math.cos(a), bowl(R) + 5, z + (R - 2) * Math.sin(a)], 1.3, alloy, { sides: 4 });
  }
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < seeds; i++) {
    const r = (R - 4) * Math.sqrt((i + 0.6) / seeds),
      a = i * golden,
      n = 2.9 + 1.5 * (r / R);
    const tone = [leaf, lime, 0x3fae62, 0xc7d65a, 0x2a8f52][Math.floor(scatter(i + z) * 5)];
    k.lathe([r * Math.cos(a), bowl(r) - 0.4, z + r * Math.sin(a)], [0, -1, 0], [[n * 1.12, 0, white, 0], [n * 1.12, 1], [n, 1.1, tone, 0.42], [n * 0.72, n * 0.62], [0, n * 0.86]], tone, { steps: 7 });
  }
  // Petals: film on a light frame, tipped in, so that what would pass by falls on the beds as well.
  for (let layer = 0; layer < 2; layer++)
    for (let i = 0; i < 21; i++) {
      const a = (TAU * (i + layer / 2)) / 21;
      const point = (r: number, off: number, lift: number): P => [
        r * Math.cos(a) - off * Math.sin(a), bowl(R) - lift + layer * 5, z + r * Math.sin(a) + off * Math.cos(a),
      ];
      const tall = layer ? 50 : 42;
      const rows = [[0, 7], [0.3, 13.4], [0.62, 12.4], [0.86, 7], [1, 0.6]].map(([t, w]) => [point(R + 5 + tall * t, -w, 30 * t * t), point(R + 5 + tall * t, 0, 30 * t * t + 2 - 2 * t), point(R + 5 + tall * t, w, 30 * t * t)]);
      k.patch(rows, layer ? 0xf2b53c : sunny, 0.34);
      k.tube(point(R + 2, 0, -2), point(R + 5 + tall, 0, 30), 0.7, steel, { sides: 3 });
      if (i % 3 === 0 && layer) k.ball(...point(R + 7 + tall, 0, 31), 1.7, amber, 1.8);
    }
  k.ball(0, y + 20, z + Math.sign(z) * 20, 5, port.color, 1);
}

/** Seven telescopes, and the black disc they look past: an eclipse, whenever one is wanted. */
function telescopes(port: Port, k: StationKit, z: number) {
  const spots = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [33 * Math.cos((TAU * i) / 6), 33 * Math.sin((TAU * i) / 6)])];
  k.pod(0, 4, z, 96, 22, 96, white, { round: 0.6 });
  spots.forEach(([x, d], i) => {
    const r = i ? 13 : 16,
      long = i ? 74 : 92;
    k.lathe([x, -4, z + d], [0, -1, 0], [[r, 0, i % 2 ? white : alloy, 0], [r, long * 0.45, port.color, 0], [r, long * 0.52, i % 2 ? white : alloy, 0], [r, long], [r + 1.6, long + 1, gold, 0], [r + 1.6, long + 4], [r - 1.6, long + 4, rubber, 0], [r - 2.4, long - 12, i % 3 ? 0x3a2450 : 0x5a2b18, 0.5], [0, long - 9]], white, { steps: k.seg(22) });
  });
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3 + 0.5;
    k.truss([46 * Math.cos(a), -4, z + 46 * Math.sin(a)], [54 * Math.cos(a), -176, z + 54 * Math.sin(a)], 4.4, steel, { bays: 22 });
  }
  k.lathe([0, -176, z], [0, -1, 0], [[0, -3, rubber, 0], [70, -3], [72, 0, gold, 0], [70, 3], [66, 3.4, 0x07090d, 0.01], [0, 4]], rubber, { steps: k.seg(56, 28) });
  k.hoop(73, -176, 1.2, amber, 0.9, 4);
}
/** A dish of gilded panes that gathers the Sun in a crucible, to see what it is made of. */
function furnace(port: Port, k: StationKit, z: number) {
  const size = 13,
    y = -4;
  const sag = (x: number, d: number) => y - 2 - (x * x + d * d) * 0.0034;
  k.lathe([0, 0, z], 'y', [[8, 14, steel, 0], [24, 8], [88, -26, alloy, 0], [90, -30], [86, -29, dark, 0], [22, -4], [8, 0]], steel, { steps: k.seg(40) });
  for (let q = -4; q <= 4; q++)
    for (let r = -4; r <= 4; r++) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (!ring || ring > 4) continue;
      const x = size * 1.77 * (q + r / 2) * 0.88,
        d = size * 1.53 * r * 0.88;
      const pane = Array.from({ length: 6 }, (_, i): P => {
        const a = (TAU * (i + 0.5)) / 6,
          px = x + size * 0.84 * Math.cos(a),
          pd = d + size * 0.84 * Math.sin(a);
        return [px, sag(px, pd) - 2.6, z + pd];
      });
      k.fan(pane, (q + r * 2) % 3 ? 0xf0bf55 : 0xffdf94, 0.3);
    }
  for (let i = 0; i < 4; i++) {
    const a = (TAU * (i + 0.5)) / 4;
    k.tube([84 * Math.cos(a), sag(84, 0), z + 84 * Math.sin(a)], [6 * Math.cos(a), -112, z + 6 * Math.sin(a)], 1.8, white, { sides: 5 });
  }
  k.pod(0, -116, z, 20, 18, 20, white, { round: 0.6 });
  k.ball(0, -104, z, 6, 0xfff1c4, 2.4);
  k.ball(0, -128, z, 3, port.color, 1.6);
}

/** The cold half of the observatory: fins that only ever show the Sun their edge, and rooms behind them. */
function radiators(port: Port, k: StationKit) {
  k.tube([0, 300, 0], [0, 640, 0], 10, alloy, { sides: k.seg(16), caps: true });
  for (const s of sides)
    for (let i = 0; i < 4; i++) {
      const x = s * (62 + i * 36);
      k.box(x, 356, 0, 32, 96 - i * 8, 2, white);
      for (let j = -3; j < 4; j++) k.box(x, 356 + j * (12.6 - i), 0, 32.6, 1.3, 3.4, j % 3 ? steel : port.color);
      k.box(x, 304 + i * 4, 0, 33, 2.4, 5, ice, 0, 0.5);
    }
  k.truss([-196, 356, 5], [196, 356, 5], 7, steel, { bays: 34 });
  k.lathe([0, 0, 0], 'y', [[10, 402, white, 0], [34, 410], [38, 418, white, -1.1], [38, 462, port.color, 0], [36, 470], [22, 478, white, 0], [10, 486]], white, { cells: decks, steps: k.seg(36) });
  for (let i = 0; i < 3; i++) k.collar([0, 424 + i * 16, 0], 'y', 38, 1.2, 1.1, steel);
  shaft(k, port.color, HEAD_OUT);
  k.pod(0, SUN_SHAFT, 0, 40, 34, 34, dark, { round: 0.5 });
  // What feels the wind from the Sun sits at the end of a long boom, away from the kettle.
  k.truss([0, 640, 0], [0, 742, 0], 5, steel, { bays: 20 });
  k.pod(0, 748, 0, 9, 12, 9, gold, { round: 0.6 });
  k.ball(0, 758, 0, 2.6, red, 2);
  for (const s of sides) {
    k.tube([0, 600, 0], [s * 88, 612, 0], 1.3, white, { sides: 5 });
    k.ball(s * 90, 612, 0, 4.2, s > 0 ? gold : ice, 0.5);
    k.tube([0, 578, 0], [s * 34, 586, 0], 2.4, steel, { sides: 6 });
    k.dish([s * 40, 590, 0], [s * 0.7, 0.7, 0], 19, 5.4, white, port.color);
  }
}

/** Where the harvest is washed, packed and loaded, and where the people live who do it. */
function packhouse(port: Port, k: StationKit) {
  k.tube([0, 300, 0], [0, 660, 0], 9, alloy, { sides: k.seg(16), caps: true });
  for (let i = 0; i < 6; i++) {
    const a = (TAU * (i + 0.5)) / 6;
    k.ball(...around(86, a, 322), 27, i % 2 ? water : white, i % 2 ? 0.16 : 0);
    k.lathe(around(86, a, 322), 'y', [[27.4, -3], [28, -2], [28, 2], [27.4, 3]], i % 2 ? white : port.color);
    k.tube(around(9, a, 322), around(60, a, 322), 4, steel, { sides: 7 });
    k.pipe([around(86, a, 349), around(70, a, 362), around(34, a, 368), around(10, a, 380)], 1.8, ice, { sides: 5, glow: 0.3 });
  }
  // The packing hall: two belts, crates in the colours of what is in them, and a freighter at either end.
  k.pod(0, 404, 0, 188, 30, 42, white, { round: 0.35 });
  for (const z of sides) k.plate([0, 404, z * 21.5], [86, 0, 0], [0, 8, 0], white, 1.15, decks);
  const crops = [0xd9482f, lime, 0xffb23d, 0x7d4a9a, 0xf0e2a4, leaf];
  for (const s of sides)
    for (let i = 0; i < 12; i++) {
      const row = i % 4,
        tier = Math.floor(i / 4);
      k.pod(s * (26 + row * 19), 425 + tier * 10, 0, 16, 9, 24, crops[Math.floor(scatter(i * 2.3 + s) * 6)], { round: 0.15 });
    }
  for (const s of sides) {
    k.tube([s * 94, 404, 0], [s * 116, 404, 0], 6, amber, { sides: k.seg(12) });
    setDown(k, [s * 137, 404, 0], 0.62, { z: s > 0 ? -0.24 : 0.24 }, () => oldHull(k, 'mule', { use: 'freighter', seed: s + 4, fine: 0.5 }));
  }
  k.capsule([0, 478, 0], 'y', 26, 46, white, { head: 0.7, cells: decks });
  shaft(k, port.color, HEAD_OUT);
  k.pod(0, SUN_SHAFT, 0, 36, 30, 30, dark, { round: 0.5 });
  // Driers and silos on top, and a dome for the bees.
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 31;
    k.capsule([x, 588, 0], 'y', 12.6, 74, i % 2 ? 0xe9dcb2 : port.color, { head: 0.8 });
    for (const d of [-20, 0, 20]) k.collar([x, 588 + d, 0], 'y', 12.6, 1.4, 1, steel);
  }
  k.truss([-60, 556, 0], [60, 556, 0], 8, steel, { bays: 12 });
  k.lathe([0, 640, 0], 'y', [[24, 0, white, 0], [25, 5], [23, 6, leaf, 0.4], [18, 20], [9, 29], [0, 32]], white, { steps: k.seg(28) });
  for (let i = 0; i < 6; i++) k.pipe([around(23.4, (TAU * i) / 6, 646), around(18.4, (TAU * i) / 6, 660), around(0.4, (TAU * i) / 6, 672.4)], 0.8, white, { sides: 3 });
  k.ball(0, 677, 0, 3, warm, 1.8);
}

// Five wide and seven high, as on any sign with lamps in it. A row is a number from 0 to 31.
const letters: Record<string, number[]> = {
  S: [15, 16, 16, 14, 1, 1, 30],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  U: [17, 17, 17, 17, 17, 17, 14],
  E: [31, 16, 16, 30, 16, 16, 31],
  D: [30, 17, 17, 17, 17, 17, 30],
  O: [14, 17, 17, 17, 17, 17, 14],
  L: [16, 16, 16, 16, 16, 16, 31],
  A: [14, 17, 17, 31, 17, 17, 17],
  '!': [4, 4, 4, 4, 4, 0, 4],
};
/** Words in lamps, to be read by whoever comes in along +Y. One or two of the lamps are always dead. */
function sign(k: StationKit, words: string, y: number, z: number, pitch: number, tone: number) {
  const wide = words.length * 6 - 1;
  k.box(0, y + 3, z, (wide + 4) * pitch, 3, 11 * pitch, dark);
  for (const s of sides) {
    k.tube([(-(wide + 4) / 2) * pitch, y, z + s * 5.5 * pitch], [((wide + 4) / 2) * pitch, y, z + s * 5.5 * pitch], 1.3, red, { sides: 5, glow: 1 });
    k.tube([s * ((wide + 4) / 2) * pitch, y, z - 5.5 * pitch], [s * ((wide + 4) / 2) * pitch, y, z + 5.5 * pitch], 1.3, red, { sides: 5, glow: 1 });
  }
  [...words].forEach((letter, n) =>
    letters[letter]?.forEach((row, j) => {
      for (let i = 0; i < 5; i++) {
        if (!((row >> (4 - i)) & 1)) continue;
        const dead = scatter(n * 35 + j * 5 + i) < 0.05;
        k.box((n * 6 + i - (wide - 1) / 2) * pitch, y, z + (3 - j) * pitch, pitch * 0.74, 2.4, pitch * 0.74, dead ? rubber : tone, 0, dead ? 0 : 1.7);
      }
    }),
  );
}
/** A line of little flags. */
function pennants(k: StationKit, a: P, b: P, n: number) {
  const at = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - 26 * t * (1 - t)];
  k.pipe(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.4, white, { sides: 3 });
  for (let i = 0; i < n; i++) {
    const [p, q] = [at((i + 0.2) / n), at((i + 0.8) / n)];
    k.fan([p, q, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 - 8]], [red, sunny, white, green][i % 4], 0.5);
  }
}

/** A lot with old ships on it, nose to the customer, under flags and a sign that can be read from the Moon. */
function forecourt(port: Port, k: StationKit) {
  const s0 = port.slot ?? 0;
  k.truss([0, 296, 0], [0, 606, 0], 20, steel, { bays: 15 });
  k.tube([0, 296, 0], [0, 610, 0], 6, alloy, { sides: k.seg(12), caps: true });
  const lots: HullId[] = ['mule', 'starling', 'pelican', 'mule', 'ox', 'starling', 'pelican', 'mule'];
  const coats = [0xc23b32, 0x3f7d68, 0xd8a53b, 0x7f8a92, 0x8a5a9a, 0xb7643c];
  for (let row = 0; row < 3; row++) {
    const y = 362 + row * 104;
    for (const s of sides) {
      k.truss([s * 10, y + 40, 0], [s * 206, y + 40, 0], 8, steel, { bays: 16 });
      k.ball(s * 210, y + 40, 0, 2.8, s > 0 ? green : red, 2);
      for (let j = 0; j < 3; j++) {
        const n = row * 6 + j + (s > 0 ? 3 : 0) + s0 * 5;
        const x = s * (48 + j * 62);
        const hull = lots[Math.floor(scatter(n * 1.7) * lots.length)];
        const size = { mule: 0.72, pelican: 0.56, starling: 0.6, ox: 0.34, cathedral: 0.18 }[hull];
        const face = (row + j) % 2 ? 1 : -1;
        const look: HullLook = { sound: 38 + 50 * scatter(n * 3.3), seed: n + 1, paint: coats[Math.floor(scatter(n * 2.9) * 6)], fine: 0.5 };
        setDown(k, [x, y, face * 24], size, { z: Math.PI - 0.3 * s }, () => oldHull(k, hull, look), 0.5);
        k.tube([x, y + 38, 0], [x, y + 8, face * 15], 1.8, amber, { sides: 5 });
        // The price, on a board in front of her.
        k.box(x + 20, y - 36, face * 24, 17, 1.4, 9, white);
        for (let d = 0; d < 4; d++) k.box(x + 14 + d * 4, y - 37, face * 24, 2.4, 1.2, 5, [red, amber, amber, red][d], 0, 1.5);
        k.tube([x + 20, y - 35, face * 24], [x + 9, y + 36, face * 5], 0.5, alloy, { sides: 3 });
      }
    }
    for (const face of sides) {
      const mast = (s: number): P => [s * 200, y + 30, face * 54];
      for (const s of sides) k.tube([s * 200, y + 40, 0], mast(s), 1.3, white, { sides: 5 });
      k.tube([0, y + 30, face * 8], [0, y + 30, face * 66], 1.5, white, { sides: 5 });
      for (const s of sides) pennants(k, [0, y + 30, face * 66], mast(s), 12);
    }
  }
  sign(k, 'USED SHIPS', 292, 92, 4.3, sunny);
  for (const s of sides) k.truss([s * 70, 296, 64], [s * 26, 318, 8], 6, steel, { bays: 7 });
  // The cabin, with the light on. There is always somebody in.
  k.pod(0, 312, -46, 66, 28, 30, 0xe6d8b4, { round: 0.25 });
  k.box(0, 311, -29, 76, 36, 3, rust);
  k.box(0, 297.4, -45, 48, 1, 12, warm, 0, 1.5);
  k.box(26, 297, -50, 9, 1.4, 19, rust);
  k.truss([0, 320, -30], [0, 320, -4], 7, steel, { bays: 3 });
  for (let i = 0; i < 9; i++) k.ball(-70 + i * 4, 296, -46 + (i > 5 ? (8 - i) * 4 : 0), 1.5, red, 2);
  for (let i = 0; i < 3; i++) k.ball(-46 - i * 4, 296, -46 - (i + 1) * 4, 1.5, red, 2);
}

/** Hulls in rows, as they were left: sheeted, chained and numbered, with one watchman for all of them. */
function rows(port: Port, k: StationKit) {
  const s0 = port.slot ?? 0;
  k.tube([0, 296, 0], [0, 668, 0], 7, alloy, { sides: k.seg(12), caps: true });
  k.truss([0, 300, 0], [0, 664, 0], 20, steel, { bays: 17 });
  for (let row = 0; row < 4; row++) {
    const y = 352 + row * 88;
    for (const z of [-36, 36]) {
      k.truss([-212, y, z], [212, y, z], 7, steel, { bays: 18 });
      k.tube([0, y, z], [0, y, 0], 3.4, steel, { sides: 5 });
      for (const s of sides) k.ball(s * 216, y, z, 2, s > 0 ? green : red, 1.5);
      for (let j = 0; j < 6; j++) {
        const n = row * 12 + j + (z > 0 ? 6 : 0) + s0 * 61;
        // Here and there one is gone: sold, or the chain was not what it used to be.
        if (scatter(n * 2.1) < 0.24) continue;
        const big = scatter(n * 4.7) > 0.72;
        const hull = big ? 'ox' : hullIds[Math.floor(scatter(n * 3.1) * 3)];
        const size = { mule: 0.74, pelican: 0.58, starling: 0.62, ox: 0.35, cathedral: 0.17 }[hull];
        setDown(k, [-175 + j * 70, y + (scatter(n) - 0.5) * 8, z + Math.sign(z) * 15], size, { y: z > 0 ? 0 : Math.PI, z: (scatter(n * 9) - 0.5) * 0.05 }, () =>
          oldHull(k, hull, { sound: 40, seed: n, sheeted: scatter(n * 5.3) < 0.7, fine: 0.4 }), 0.34);
        k.box(-175 + j * 70 + 15, y - 6, z + Math.sign(z) * 4.6, 7, 4, 0.8, white);
      }
    }
  }
  // The flagship of a line that went broke. She is too long for a row.
  setDown(k, [0, 690, 0], 0.62, { z: -Math.PI / 2, y: 0.5 }, () => oldHull(k, 'cathedral', { sound: 50, seed: 3 + s0, sheeted: s0 % 2 === 0, fine: 0.7 }), 0.55);
  // The watchman: a hut, a lamp, and a searchlight that goes round when he remembers.
  k.pod(0, 306, 30, 30, 22, 24, port.color, { round: 0.4 });
  k.box(0, 294.6, 31, 20, 1, 9, warm, 0, 1.6);
  k.tube([0, 306, 42], [0, 306, 62], 1.6, white, { sides: 5 });
  k.lathe([0, 304, 64], [0, -1, 0], [[2, -5, steel, 0], [6, 2], [5, 2, sunny, 2], [0, 0]], steel);
}

/** One long slip: in at the left an old hull, at the right something somebody can use, and the cutters in between. */
function cutters(port: Port, k: StationKit) {
  const Y = 486,
    H = 74;
  const s0 = port.slot ?? 0;
  k.tube([0, 296, 0], [0, Y - H, 0], 11, alloy, { sides: k.seg(14), caps: true });
  const [hull, use, size]: [HullId, NonNullable<HullLook['use']>, number] =
    s0 % 3 === 0 ? ['ox', 'greenhouse', 0.84] : s0 % 3 === 1 ? ['cathedral', 'habitat', 0.42] : ['ox', 'drydock', 0.84];
  setDown(k, [-176, Y, 0], size, { z: -Math.PI / 2 }, () => oldHull(k, hull, { sound: 36, seed: s0 + 2, fine: 0.8 }));
  setDown(k, [178, Y, 0], size, { z: -Math.PI / 2 }, () => oldHull(k, hull, { use, seed: s0 + 2, fine: 0.8 }));
  // The portals, on rails along all four corners.
  for (let i = 0; i < 9; i++) {
    const x = -232 + i * 58;
    const post = (y: number, z: number): P => [x, Y + y * H, z * H];
    const frame = [post(-1, -0.7), post(-0.7, -1), post(0.7, -1), post(1, -0.7), post(1, 0.7), post(0.7, 1), post(-0.7, 1), post(-1, 0.7)];
    k.rail(frame, [1, 0, 0], 7, 9, i % 2 ? white : port.color, { closed: true });
    for (const [y, z] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) k.box(x, Y + y * (H - 5), z * (H - 5), 4, y ? 2 : 30, z ? 2 : 30, warm, 0, 1.6);
    for (const s of sides) k.ball(x, Y + H + 5, s * H * 0.6, 2.2, i % 2 ? amber : red, 1.9);
  }
  for (const y of sides) for (const z of sides) k.truss([-236, Y + y * H * 0.93, z * H * 0.93], [236, Y + y * H * 0.93, z * H * 0.93], 8, steel, { bays: 36 });
  // In the middle she has no skin: ribs, two decks, and sparks where the torches are.
  for (let i = 0; i < 9; i++) {
    const x = -52 + i * 13;
    const rib = Array.from({ length: 18 }, (_, j): P => {
      const a = (TAU * j) / 18,
        c = Math.cos(a),
        s = Math.sin(a);
      return [x, Y + 21 * Math.sign(c) * Math.abs(c) ** 0.5, 17 * Math.sign(s) * Math.abs(s) ** 0.5];
    });
    k.pipe(rib, 1.5, i < 5 ? rust : alloy, { sides: 4, closed: true });
    if (i > 5) k.patch([rib.slice(2, 9), rib.slice(2, 9).map(([a, b, c]): P => [a + 12, b, c])], white);
    if (i < 3) k.patch([rib.slice(9, 15), rib.slice(9, 15).map(([a, b, c]): P => [a + 12, b, c])], rust);
  }
  for (const y of [-7, 7]) k.box(0, Y + y, 0, 112, 1.6, 27, y > 0 ? steel : dark);
  for (let i = 0; i < 6; i++) {
    const a = (TAU * (i + 0.5)) / 6,
      x = -30 + 12 * i;
    const root: P = [x, Y + (H - 10) * Math.cos(a), (H - 10) * Math.sin(a)],
      elbow: P = [x + 9, Y + 44 * Math.cos(a + 0.35), 44 * Math.sin(a + 0.35)],
      tip: P = [x + 2, Y + 25 * Math.cos(a), 21 * Math.sin(a)];
    k.pod(...root, 11, 11, 11, dark, { round: 0.5 });
    k.tube(root, elbow, 2.8, amber, { sides: 6 });
    k.ball(...elbow, 4, steel);
    k.tube(elbow, tip, 1.9, amber, { sides: 6, r2: 1 });
    k.ball(...tip, 2.6, i % 2 ? 0xfff0c0 : 0xcfeaff, torch(i * 0.37));
    for (let j = 0; j < 7; j++) k.ball(tip[0] + (scatter(i * 9 + j) - 0.5) * 20, tip[1] + (scatter(i * 7 + j * 3) - 0.5) * 16, tip[2] + (scatter(i * 5 + j * 2) - 0.5) * 16, 0.8, sunny, torch(i * 0.37));
  }
  // Downstairs: the furnace that eats what is cut off, and plate by the stack.
  k.pod(0, 352, 0, 128, 44, 70, 0x4a5b6a, { round: 0.3 });
  k.lathe([0, 352, 0], 'y', [[40, 20], [30, 36], [30, 44]], steel, { steps: k.seg(20) });
  for (const z of sides) {
    k.box(0, 352, z * 35.6, 76, 12, 1, 0xff6a24, 0, 1.5);
    for (const s of sides) k.box(s * 52, 352, z * 35.6, 14, 22, 1, warm, 0, 1.1);
  }
  for (const s of sides) {
    k.truss([s * 62, 352, 0], [s * 148, 372, 0], 9, steel, { bays: 9 });
    for (let i = 0; i < 7; i++) {
      const tones = s < 0 ? [rust, 0x7c4f3c, 0xb08a66] : [white, alloy, port.color];
      if (s < 0) setDown(k, [-148 + (i % 3) * 20, 340 + Math.floor(i / 3) * 15, 0], 1, { x: scatter(i) * 2, z: scatter(i + 4) * 3 }, () => k.box(0, 0, 0, 22, 2, 30, tones[i % 3]));
      else k.box(140 + (i % 2) * 2, 334 + i * 5, 0, 46, 3, 54, tones[i % 3]);
    }
    k.ball(s * 176, 362, 0, 2.6, s > 0 ? green : red, 2);
  }
  // A tug brings the next one in by the nose.
  k.pipe([[-246, Y, 0], [-262, Y - 3, 0], [-276, Y, 0]], 0.7, white, { sides: 3 });
  k.pod(-286, Y, 0, 20, 15, 15, port.color, { round: 0.5 });
  k.box(-290, Y, 7.8, 7, 9, 1, warm, 0, 1.5);
  for (const s of sides) k.lathe([-277, Y + s * 9, 0], 'x', [[2, 4, steel, 0], [3, 0], [4.6, 6], [4, 6, ice, 1.2], [1, 1]], steel);
  k.pod(0, Y + H + 18, 0, 70, 16, 36, white, { round: 0.5 });
  for (const z of sides) k.plate([0, Y + H + 18, z * 18.4], [31, 0, 0], [0, 5, 0], white, 1.2, decks);
  k.truss([0, Y + H + 26, 0], [0, Y + H + 62, 0], 5, steel, { bays: 5 });
  k.ball(0, Y + H + 65, 0, 3, red, strobe(0.5));
  for (const s of sides) for (let j = 0; j < 2; j++) k.box(s * (54 + j * 30), Y + H + 20, 0, 27, 1.2, 62, cells[j]);
}

export function attachLagrangeWorks(port: Port, k: StationKit) {
  if (hasModule(port, 'injector')) injector(port, k);
  if (hasModule(port, 'detector')) detector(port, k);
  if (hasModule(port, 'radiators')) radiators(port, k);
  if (hasModule(port, 'packhouse')) packhouse(port, k);
  if (hasModule(port, 'forecourt')) forecourt(port, k);
  if (hasModule(port, 'rows')) rows(port, k);
  if (hasModule(port, 'cutters')) cutters(port, k);
}
