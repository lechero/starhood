import { Group, Mesh, type Material } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { ease } from '../jung/kit';
import { black, blue, gold, HullBuilder, ice, navy, pearl, red, silver, slate, steel, white } from './mesh';
import { sides } from './shell';
import { block, body, coarse, spin, wing, type P2, type Rib } from './surfaces';

const rescue = 0xff6728,
  glass = 0x128cbc,
  deep = 0x063650,
  warm = 0xffcc79;

const bend = (v: number, power: number) => (Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** (2 / power));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const along = (line: number[][], x: number) => ease(line, x)[1];
// The same knots with a station at each of the given places, so that paint
// and fittings can begin and end exactly there.
const refine = (knots: number[][], xs: number[]) =>
  [...knots, ...xs.filter((x) => knots.every((k) => Math.abs(k[0] - x) > 1e-6)).map((x) => ease(knots, x))].sort(
    (a, b) => a[0] - b[0],
  );

// The pressure cabin from the rear hatch to the nose: station, half beam,
// roof, keel, the powers of the crown and the belly, and the height of the
// widest line. The cockpit roof stands above the cabin and the nose droops
// away under the windscreen.
const cabin = [
  [-5.45, 1.03, 0.97, -0.85, 3.8, 3.8, 0.46],
  [-5.2, 1.17, 1.1, -0.94, 3.8, 3.8, 0.46],
  [-4.85, 1.36, 1.27, -1.05, 3.9, 3.9, 0.45],
  [-4.36, 1.5, 1.4, -1.13, 4, 4, 0.45],
  [1.75, 1.5, 1.4, -1.13, 4, 4, 0.45],
  [2.3, 1.47, 1.6, -1.11, 3.2, 3.9, 0.42],
  [3.08, 1.39, 1.5, -1.04, 3, 3.6, 0.42],
  [4, 1.2, 1.05, -0.89, 2.8, 3.2, 0.42],
  [4.9, 0.98, 0.6, -0.7, 2.6, 2.8, 0.44],
  [5.3, 0.82, 0.4, -0.6, 2.4, 2.5, 0.47],
  [5.6, 0.66, 0.24, -0.5, 2.2, 2.2, 0.5],
  [5.8, 0.49, 0.11, -0.41, 2.2, 2.2, 0.5],
  [5.92, 0.33, 0.01, -0.33, 2.2, 2.2, 0.5],
  [5.985, 0.16, -0.075, -0.245, 2.2, 2.2, 0.5],
  [6.004, 0.07, -0.124, -0.196, 2.2, 2.2, 0.5],
  [6.01, 0.004, -0.158, -0.162, 2.2, 2.2, 0.5],
];
const [, , roofLine, keelLine, , , waist] = cabin[3],
  widest = keelLine + (roofLine - keelLine) * waist;
// A height on the cabin side, as a share of the rise from the widest line to the roof.
const share = (z: number) => (z - widest) / (roofLine - widest);

// The paint lines that run the length of the hull. Each ring of the skin has
// a point on every one of them, so the livery has clean edges. On the side
// they are shares of the height above or below the widest line, and on the
// roof shares of the half beam. Aft of the cockpit they are level. Forward of
// it the same lines carry the glazing: the foot of the window ribbon becomes
// the foot of the black surround, the foot of the windows the sill of the
// glass, the cargo rail the corner post, and the roof stripe draws in to the
// centre post of the windscreen.
const beltLine = [
  [-5.45, 0.45],
  [-4.36, 0.4],
  [1.75, 0.4],
  [3.08, 0.42],
  [4.9, 0.3],
  [5.3, 0.25],
  [6.01, 0.2],
];
const bandLine = [
  [1.75, share(0.22)],
  [3.08, 0.145],
  [4, 0.253],
  [4.9, 0.396],
  [5.3, 0.6],
  [5.6, 0.5],
];
const glassLine = [
  [1.75, share(0.34)],
  [2.3, 0.27],
  [3.08, 0.28],
  [4, 0.42],
  [4.9, 0.64],
  [5.3, 0.8],
  [5.6, 0.72],
];
const stripeLine = [
  [1.75, 0.62 / 1.5],
  [2.2, 0.35],
  [2.65, 0.21],
  [3.08, 0.033],
  [4.9, 0.04],
  [6.01, 0.06],
];
const railLine = [
  [1.75, 0.62],
  [3.08, 0.56],
];
const railInnerLine = [
  [1.75, 0.54],
  [3.08, 0.5],
];
// Six cabin windows a side. The belly vents stand under the first five.
const pitch = 0.672,
  pane = 0.456,
  firstWindow = -4.058;
const windowAt = (x: number) => {
  const n = (x - firstWindow) / pitch;
  return n > 0 && n < 6 && n % 1 < pane / pitch ? Math.floor(n) : -1;
};

// Petrel utility launch. A high cockpit over a drooped nose, a soft-cornered
// pressure cabin on an armored belly, twin canted fins, and a pair of drive
// pods that swivel on stub pylons clear of the cargo ramp.
export function petrelGeometry(detail = 1) {
  return coarse(detail, () => hull(detail));
}
function hull(detail: number) {
  const b = new HullBuilder();
  // Points of a ring, from the keel up the port side to the crown.
  const cells = (n: number) => Math.max(1, Math.round(n * detail));
  const bilge = cells(6),
    shoulder = cells(4),
    panes = cells(2);
  const belt = bilge,
    sill = belt + 1,
    sillTop = belt + 2,
    band = belt + 3,
    glazing = belt + 4,
    head = belt + 5,
    bandTop = belt + 6,
    rail = bandTop + shoulder,
    railInner = rail + 1,
    stripe = railInner + panes,
    crown = stripe + 1;
  // The section of the toolkit's oval, with its points on the paint lines.
  const outline = (k: number[]): P2[] => {
    const [x, half, top, bottom, crownPower, bellyPower, w] = k,
      mid = bottom + (top - bottom) * w;
    const level = (z: number) =>
      z < mid
        ? -Math.asin(((mid - z) / (mid - bottom)) ** (bellyPower / 2))
        : Math.asin(((z - mid) / (top - mid)) ** (crownPower / 2));
    const above = (f: number) => level(mid + f * (top - mid)),
      across = (g: number) => Math.acos(g ** (crownPower / 2));
    const beltZ = mid - along(beltLine, x) * (mid - bottom),
      bandZ = mid + along(bandLine, x) * (top - mid);
    const a: number[] = [];
    a[0] = -Math.PI / 2;
    a[belt] = level(beltZ);
    a[sill] = level(mix(beltZ, bandZ, 0.134));
    a[sillTop] = level(mix(beltZ, bandZ, 0.373));
    a[band] = level(bandZ);
    a[glazing] = above(along(glassLine, x));
    a[rail] = across(along(railLine, x));
    a[railInner] = across(along(railInnerLine, x));
    a[stripe] = across(along(stripeLine, x));
    a[crown] = Math.PI / 2;
    for (let j = 1; j < bilge; j++) a[j] = mix(a[0], a[belt], j / bilge);
    // Aft, the window head and the top of the ribbon are level lines under an
    // evenly cut shoulder. Round the cockpit the same points are spread evenly
    // from the sill of the glass to the corner post.
    const nose = smooth((x - 1.75) / 0.55),
      top0 = above(share(0.76));
    for (let i = head; i < rail; i++) {
      const aft = i === head ? above(share(0.66)) : i === bandTop ? top0 : mix(top0, a[rail], (i - bandTop) / shoulder);
      a[i] = mix(aft, mix(a[glazing], a[rail], (i - glazing) / (rail - glazing)), nose);
    }
    for (let j = 1; j < panes; j++)
      a[railInner + j] = across(mix(along(railInnerLine, x), along(stripeLine, x), j / panes));
    const port = a.map((t): P2 => {
      const s = Math.sin(t),
        power = s < 0 ? bellyPower : crownPower;
      return [half * bend(Math.cos(t), power), mid + (s < 0 ? mid - bottom : top - mid) * bend(s, power)];
    });
    return [
      ...port,
      ...port
        .slice(1, -1)
        .reverse()
        .map(([y, z]): P2 => [-y, z]),
    ];
  };
  const windows = Array.from({ length: 6 }, (_, n) => firstWindow + n * pitch);
  const frames = refine(cabin, [
    -5.3,
    -4.14,
    ...windows.flatMap((x) => [x, x + pane]),
    0.22,
    0.29,
    0.56,
    1,
    1.27,
    1.34,
    1.47,
    2,
    2.65,
    2.95,
    3.2,
    3.45,
    3.62,
    4.45,
  ]);
  const hoopAft = windows[0] + pane,
    hoopFore = windows[2];
  // The livery: the paint and the glow of the cell at x, between ring points
  // h and h + 1 of either side.
  const tone = (x: number, i: number): [number, number] => {
    const h = i < crown ? i : 2 * crown - 1 - i;
    if (h < belt) return [h === belt - 1 && windowAt(x) >= 0 && windowAt(x) < 5 ? slate : navy, 0];
    if (x > 1.75 && x < 5.3 && h >= band) {
      // Glazing in its black surround, with the roof stripe run out to a point.
      if (h >= stripe) return [x < 3.08 ? white : black, 0];
      if (x > 3.08 && x < 4.9) {
        if (h >= railInner) return x > 3.45 && x < 3.62 ? [ice, 0.48] : [glass, 0.24];
        if (h >= glazing && h < rail && x > 3.2) return [deep, 0.24];
      }
      if (x > 2.3 && x < 2.95 && h >= glazing && h < glazing + Math.ceil((shoulder + 2) / 2)) return [glass, 0.24];
      return [black, 0];
    }
    if (x > 0.22 && x < 1.34 && h >= sill && h < bandTop) {
      // Entry door: a silver leaf in a slate frame over its threshold.
      if (x < 0.29 || x > 1.27 || h === sill) return [slate, 0];
      return h === glazing && x > 0.56 && x < 1 ? [ice, 0.65] : [silver, 0];
    }
    if (x > -4.14 && x < 0.22 && h >= band && h < bandTop) {
      const n = windowAt(x);
      return h === glazing && n >= 0 ? [n % 3 ? ice : warm, 1] : [navy, 0];
    }
    if (h === sill && x > -4.36 && x < 1.75) return [rescue, 0];
    if (h >= sill && ((x > -4.36 && x < -4.14) || (x > hoopAft && x < hoopFore))) return [rescue, 0];
    if (h >= sill && h < stripe && x > 1.47 && x < 1.75) return [rescue, 0];
    if (h >= stripe && x > hoopFore && x < 1.75) return [white, 0];
    if (h === rail && x > hoopFore && x < 1.47) return [slate, 0];
    return [x < -5.3 ? slate : pearl, 0];
  };
  const skin = body(b, frames, (x, _, i) => tone(x, i)[0], {
    shape: outline,
    step: 0.5,
    glow: (x, _, i) => tone(x, i)[1],
    capFore: pearl,
  });
  // Where the skin lies, for setting fittings on it.
  const at = (x: number) => {
    const [, half, top, bottom, crownPower, bellyPower, w] = ease(frames, x);
    return { half, top, bottom, crownPower, bellyPower, mid: bottom + (top - bottom) * w };
  };
  const roof = (x: number, y: number) => {
    const k = at(x);
    return k.mid + (k.top - k.mid) * (1 - (Math.abs(y) / k.half) ** k.crownPower) ** (1 / k.crownPower);
  };
  const under = (x: number, y: number) => {
    const k = at(x);
    return k.mid - (k.mid - k.bottom) * (1 - (Math.abs(y) / k.half) ** k.bellyPower) ** (1 / k.bellyPower);
  };
  const flank = (x: number, z: number) => {
    const k = at(x),
      [depth, power] = z < k.mid ? [k.mid - k.bottom, k.bellyPower] : [k.top - k.mid, k.crownPower];
    return k.half * (1 - (Math.abs(z - k.mid) / depth) ** power) ** (1 / power);
  };

  // Rear hatch: a rounded lip, a recess, and the ramp with its slats under a light bar.
  const rim = skin.rings[0],
    heights = rim.map((p) => p[2]),
    centre = (Math.min(...heights) + Math.max(...heights)) / 2;
  const inset = (scale: number, x: number) =>
    rim.map(([, y, z]): Vec3 => [x, y * scale, centre + (z - centre) * scale]);
  b.shell(
    [rim, inset(0.965, -5.485), inset(0.92, -5.49), inset(0.885, -5.47), inset(0.87, -5.44), inset(0.86, -5.33)],
    (j) => (j < 4 ? slate : black),
  );
  b.shell([inset(0.86, -5.33), inset(0, -5.33)], black);
  block(b, -5.345, 0, -0.08, 0.05, 1.5, 1.16, steel, { n: 16, round: 6 });
  for (let j = 0; j < 5; j++) block(b, -5.385, 0, 0.3 - j * 0.19, 0.04, 1.36, 0.05, navy, { n: 6 });
  block(b, -5.37, 0, 0.68, 0.06, 1.1, 0.07, ice, { n: 6, glow: 1.8 });

  // Docking collar: a flange, the rescue ring, a seal and the hatch dome.
  spin(
    b,
    [-1.61, 0, 1.3],
    [
      [0.7, 0],
      [0.7, 0.14],
      [0.68, 0.17],
      [0.6, 0.17],
      [0.6, 0.17],
      [0.6, 0.22],
      [0.58, 0.245],
      [0.5, 0.245],
      [0.5, 0.245],
      [0.5, 0.29],
      [0.48, 0.315],
      [0.41, 0.315],
      [0.41, 0.315],
      [0.41, 0.35],
      [0.38, 0.38],
      [0.22, 0.4],
      [0, 0.405],
    ],
    (k) => (k < 4 ? slate : k < 8 ? rescue : k < 12 ? navy : steel),
    { axis: 'z', n: 20 },
  );
  // Blade antenna, and intake slots let into the roof stripe.
  wing(
    b,
    [
      { le: [-2.3, 0, 1.36], te: [-2.64, 0, 1.36], t: 0.05 },
      { le: [-2.47, 0, 1.63], te: [-2.64, 0, 1.63], t: 0.03 },
    ],
    slate,
    { m: 4, tip: 0.03 },
  );
  const ridge = outline(ease(frames, 0));
  for (const s of sides)
    for (let i = 0; i < 6; i++) {
      const x = -0.61 + 0.221 * i;
      const mark = (u: number, y: number): Vec3 => [
        x + u,
        s * y,
        mix(ridge[crown][1], ridge[stripe][1], y / ridge[stripe][0]) + 0.012,
      ];
      b.quad(mark(-0.055, 0.25), mark(0.055, 0.25), mark(0.055, 0.51), mark(-0.055, 0.51), navy);
    }
  // Skid strakes along the armored belly, and a ventral beacon.
  for (const s of sides) block(b, -1.3, s * 0.42, under(-1.3, 0.42) - 0.01, 5.6, 0.12, 0.07, slate, { n: 8 });
  spin(
    b,
    [0.5, 0, under(0.5, 0) + 0.02],
    [
      [0.09, 0],
      [0.08, -0.045],
      [0.045, -0.07],
      [0, -0.08],
    ],
    red,
    { axis: 'z', n: 8, glow: 1.5 },
  );

  for (const s of sides) {
    // Canted fin from the rear shoulder, with a rescue cap and a running light.
    // Its plane is toed in to follow the tail as the tail draws in.
    const lean = (x: number, z: number) => s * (1.39 + 0.5623 * (z - 1) + 0.0947 * (x + 3.25));
    const fin = [
      [-2.35, -5, 0.3, 0.2],
      [-3.25, -5.47, 1, 0.16],
      [-4.03, -5.75, 1.6, 0.13],
      [-4.745, -5.9, 2.15, 0.1],
      [-5.07, -6.02, 2.4, 0.08],
    ].map(([le, te, z, t]): Rib => ({ le: [le, lean(le, z), z], te: [te, lean(te, z), z], t }));
    const reach = 0.07,
      runs = fin
        .slice(1)
        .map((r, n) => Math.hypot(...r.le.map((v, k) => (v + r.te[k] - fin[n].le[k] - fin[n].te[k]) / 2))),
      height = runs.reduce((sum, v) => sum + v, reach),
      cap = (height - reach - runs.at(-1)!) / height;
    wing(b, fin, (span, chord) => (span > cap ? rescue : chord < 0.08 ? navy : slate), { m: 7, cut: 0.45, tip: reach });
    body(
      b,
      [
        [-5.72, 0.045, 2.468, 2.4],
        [-5.32, 0.055, 2.474, 2.39],
      ],
      s > 0 ? red : ice,
      { y: lean(-5.52, 2.4), n: 8, aft: 0.07, fore: 0.07, glow: 1.65 },
    );

    // Stub pylon for the drive pod: a fairing on the flank and the boss the pod turns on.
    body(
      b,
      [
        [-2.45, 0.08, 0.06, -0.08],
        [-1.9, 0.32, 0.18, -0.3],
        [-0.86, 0.36, 0.2, -0.34],
        [0.05, 0.32, 0.18, -0.3],
        [0.6, 0.08, 0.06, -0.08],
      ],
      (_, up) => (up < 0.3 ? slate : steel),
      { y: s * 1.2, n: 14, crown: 3.2, step: 0.45, aft: 0.08, fore: 0.08 },
    );
    spin(
      b,
      [-0.86, s * 1.25, 0.03],
      [
        [0.3, 0],
        [0.3, s * 0.3],
        [0.27, s * 0.325],
        [0.27, s * 0.325],
        [0, s * 0.325],
      ],
      (k) => (k === 1 ? gold : slate),
      { axis: 'y', n: 20 },
    );

    // Braking ports on the forward cheek: the retro jet fires from the blunt
    // fore end and the side jets from the slots.
    const ports = [2.01, 2.13, 2.24, 2.36, 2.47, 2.59];
    body(
      b,
      refine(
        [
          [1.8, 0.04, 0.06, -0.1],
          [2.01, 0.105, 0.2, -0.24],
          [2.59, 0.105, 0.2, -0.24],
          [2.72, 0.09, 0.16, -0.2],
        ],
        ports,
      ),
      (x, up) =>
        up > 0.3 && up < 0.7 && ports.some((p, n) => n % 2 === 0 && x > p && x < ports[n + 1]) ? black : slate,
      { y: s * 1.44, n: 12, crown: 3.4, step: 0.3, aft: 0.05, capFore: black },
    );

    // Belly vent louvres on the slate panels of the lower flank.
    for (let n = 0; n < 5; n++)
      for (const t of [0.27, 0.5, 0.73]) {
        const lo = ridge[belt - 1],
          hi = ridge[belt];
        const slat = (x: number, u: number): Vec3 => [x, s * (mix(lo[0], hi[0], u) + 0.012), mix(lo[1], hi[1], u)];
        const x0 = windows[n] + 0.06,
          x1 = windows[n] + pane - 0.06;
        b.quad(slat(x0, t - 0.08), slat(x1, t - 0.08), slat(x1, t + 0.08), slat(x0, t + 0.08), black);
      }

    // Cargo tie-downs with their lamps along the roof rail, and the lift jet between them.
    for (let j = 0; j < 4; j++) {
      const x = -3.26 + 1.54 * j,
        z = roof(x, 0.87);
      block(b, x, s * 0.87, z + 0.025, 0.36, 0.28, 0.11, steel, { n: 8 });
      block(b, x, s * 0.87, z + 0.095, 0.2, 0.1, 0.05, gold, { n: 6, glow: 0.55 });
    }
    spin(
      b,
      [-1, s * 0.87, roof(-1, 0.87) - 0.02],
      [
        [0.1, 0],
        [0.1, 0.05],
        [0.085, 0.062],
        [0.07, 0.062],
        [0.07, 0.062],
        [0.06, 0.02],
      ],
      (k) => (k < 4 ? steel : black),
      { axis: 'z', n: 10 },
    );

    // Entry door furniture: a step, a lintel lamp, a handle and gold
    // handrails topped by lamps.
    block(b, 0.78, s * (flank(0.78, -0.4) + 0.05), -0.4, 1, 0.14, 0.05, steel, { n: 8 });
    block(b, 0.78, s * (flank(0.78, 0.84) + 0.005), 0.84, 0.5, 0.06, 0.05, ice, { n: 6, glow: 1.2 });
    block(b, 1.12, s * (flank(1.12, 0.02) + 0.01), 0.02, 0.13, 0.05, 0.07, navy, { n: 6 });
    for (const x of [0.14, 1.42]) {
      spin(
        b,
        [x, s * 1.57, -0.52],
        [
          [0, 0],
          [0.028, 0.012],
          [0.028, 1.25],
        ],
        gold,
        { axis: 'z', n: 8 },
      );
      for (const z of [-0.4, 0.62]) b.box(x, s * 1.53, z, 0.05, 0.1, 0.04, gold);
      spin(
        b,
        [x, s * 1.57, 0.73],
        [
          [0.05, 0],
          [0.05, 0.04],
          [0.03, 0.07],
          [0, 0.08],
        ],
        ice,
        { axis: 'z', n: 8, glow: 1.5 },
      );
    }

    // Ramp hinges, landing lamps on the nose and marker lamps on its tip.
    block(b, -5.4, s * 0.48, -0.69, 0.1, 0.24, 0.07, gold, { n: 6 });
    body(
      b,
      [
        [5.4, 0.075, roof(5.4, 0.48) + 0.04, roof(5.4, 0.48) - 0.06],
        [5.7, 0.06, roof(5.7, 0.48) + 0.035, roof(5.7, 0.48) - 0.06],
      ],
      ice,
      { y: s * 0.48, n: 8, aft: 0.06, fore: 0.06, glow: 1.34 },
    );
    spin(
      b,
      [5.93, s * 0.24, -0.16],
      [
        [0.07, 0],
        [0.07, 0.03],
        [0.05, 0.05],
        [0, 0.06],
      ],
      white,
      { n: 8, glow: 1.4 },
    );

    // Sockets in the belly that the landing legs draw up into.
    for (const x of [-3.34, 2.45])
      spin(
        b,
        [x, s * 0.882, under(x, 0.882) + 0.03],
        [
          [0.27, 0],
          [0.27, -0.07],
          [0.23, -0.1],
          [0.23, -0.1],
          [0.2, -0.05],
        ],
        (k) => (k < 3 ? slate : black),
        { axis: 'z', n: 12 },
      );
  }
  return b.geometry();
}

// One drive pod, about its pivot, nose towards +X. Both sides carry a trunnion
// collar, so the same pod serves to port and to starboard.
function podGeometry() {
  const b = new HullBuilder();
  // Barrel from the exhaust to the nose: a coolant ring, rescue rings either
  // side of the raised silver band, and a pearl nose.
  spin(
    b,
    [0, 0, 0],
    [
      [0.5, -1.52],
      [0.552, -1.3],
      [0.572, -1.18],
      [0.61, -0.9],
      [0.625, -0.66],
      [0.625, -0.66],
      [0.655, -0.6],
      [0.655, 0.58],
      [0.625, 0.64],
      [0.625, 0.64],
      [0.615, 0.86],
      [0.59, 1.02],
      [0.53, 1.22],
      [0.43, 1.38],
      [0.3, 1.5],
      [0.15, 1.573],
      [0, 1.598],
    ],
    (k) => (k === 1 ? ice : k === 3 || k === 9 ? rescue : k > 3 && k < 9 ? silver : k > 10 ? pearl : navy),
    { n: 24, glow: (k) => (k === 1 ? 1.7 : 0) },
  );
  // Exhaust collar, then the plasma: a blue throat round a pale core.
  spin(
    b,
    [0, 0, 0],
    [
      [0.565, -1.36],
      [0.55, -1.5],
      [0.51, -1.64],
      [0.475, -1.695],
      [0.475, -1.695],
      [0.43, -1.68],
      [0.41, -1.5],
    ],
    (k, i) => (k > 3 || i % 4 === 0 ? slate : steel),
    { n: 24 },
  );
  spin(
    b,
    [0, 0, 0],
    [
      [0.42, -1.52],
      [0.4, -1.68],
      [0.32, -1.7],
    ],
    blue,
    { n: 24, glow: 1 },
  );
  spin(
    b,
    [0, 0, 0],
    [
      [0.32, -1.7],
      [0.18, -1.708],
      [0, -1.71],
    ],
    ice,
    { n: 24, glow: 1.6 },
  );
  for (const s of sides) {
    // Trunnion: a saddle on the barrel and the pivot collar, capped by a lamp.
    block(b, 0, s * 0.595, 0, 0.9, 0.12, 0.46, slate, { n: 10 });
    spin(
      b,
      [0, s * 0.5, 0],
      [
        [0.2, 0],
        [0.2, s * 0.165],
        [0.18, s * 0.19],
        [0.18, s * 0.19],
        [0.1, s * 0.19],
        [0.1, s * 0.19],
        [0.08, s * 0.215],
        [0, s * 0.215],
      ],
      (k) => (k < 2 ? steel : k < 4 ? gold : ice),
      { axis: 'y', n: 16, glow: (k) => (k < 4 ? 0 : 1.2) },
    );
  }
  for (let i = 0; i < 4; i++) block(b, -0.33 + i * 0.22, 0, 0.652, 0.12, 0.3, 0.03, black, { n: 6 });
  return b.geometry();
}

// Four oleo legs on rounded shoes. The feet stand at z = -1.868.
function gearGeometry() {
  const b = new HullBuilder();
  for (const s of sides)
    for (const x of [-3.34, 2.45]) {
      const y = s * 0.882;
      spin(
        b,
        [x, y, -1.74],
        [
          [0.085, 0],
          [0.085, 0.44],
          [0.125, 0.47],
          [0.125, 0.53],
          [0.18, 0.56],
          [0.18, 0.98],
        ],
        (k) => (k === 2 ? gold : silver),
        { axis: 'z', n: 10 },
      );
      b.box(x - 0.13, y, -1.42, 0.05, 0.05, 0.3, steel);
      block(b, x, y, -1.783, 0.92, 0.39, 0.17, black, { n: 12, round: 5, bevel: 0.05 });
      block(b, x, y, -1.68, 0.7, 0.32, 0.09, steel, { n: 8 });
    }
  return b.geometry();
}

export function makePetrel(material: Material) {
  const root = new Group();
  const hull = new Mesh(petrelGeometry(), material);
  const gear = new Mesh(gearGeometry(), material);
  const drive = podGeometry();
  const pods = sides.map((s) => {
    const pod = new Mesh(drive, material);
    pod.position.set(-0.86, s * 2.236, 0.03);
    root.add(pod);
    return pod;
  });
  root.add(hull, gear);
  function rig(extension: number, tilt: number) {
    gear.position.z = (1 - extension) * 0.895;
    gear.visible = extension > 0.012;
    for (const pod of pods) pod.rotation.y = -Math.PI * 0.5 * tilt;
  }
  return { root, pods, rig };
}
