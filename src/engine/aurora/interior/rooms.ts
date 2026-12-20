import type { DeckLoad } from '../sortie';
import { DoubleSide, ShaderMaterial } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { black, gold, HullBuilder, ice, navy, pearl, silver, slate, steel, white } from '../mesh';
import { section, sides } from '../shell';
import { decks, type Deck, type Room } from './layout';

const floor = 0x203745,
  rim = 0xacc7d7,
  inset = 0x0b1723;
export const separation = 22;
export const levelZ = (index: number) => ((decks.length - 1) / 2 - index) * separation;
export function cabinMaterial() {
  return new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    vertexShader: `
      attribute float glow;
      varying vec3 N,base,eye;
      varying float emissive;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        eye=-p.xyz;N=normalMatrix*normal;base=color;emissive=glow;
      }`,
    fragmentShader: `
      varying vec3 N,base,eye;
      varying float emissive;
      void main(){
        vec3 n=normalize(N),v=normalize(eye);
        if(dot(n,v)<0.)n=-n;
        vec3 key=normalize(vec3(-.32,.82,.55));
        float k=max(0.,dot(n,key)),r=pow(1.-abs(dot(n,v)),3.);
        vec3 light=vec3(.23,.32,.49)+vec3(.96,.96,.94)*k;
        float gloss=pow(max(0.,dot(n,normalize(key+v))),46.);
        vec3 rgb=base*(light+emissive)+vec3(.27,.58,.8)*(r*.16+gloss*.35);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// An exploded view of the pressure hull. Each floor has the same planform
// as its slice through the exterior, with vertical separation exaggerated.
export function deckSlice(i: number) {
  const b = new HullBuilder(),
    d = decks[i],
    taper = 1 - 0.026 * (i - 3.5) ** 2;
  const edge = (x: number) => section(x).w * taper;
  const keel = Array.from({ length: 60 }, (_, j) => -118 + 4 * j);
  const surface = (x: number, y: number, z: number): Vec3 => [x, y * edge(x), z];
  for (const s of sides) {
    const band = (u: number, z: number, v: number, t: number, color: number, glow = 0) =>
      b.patch(
        keel.map((x) => [surface(x, u * s, z), surface(x, v * s, t)]),
        color,
        glow,
      );
    band(0, 0, 0.92, 0, floor);
    band(0.92, 0, 1, -1.3, steel);
    band(1, -1.3, 1, -2.35, d.color, 0.88);
    band(1, -2.35, 0.95, -3.3, slate);
    band(0.95, -3.3, 0, -3.3, navy);
    band(0.87, 0.08, 0.91, 0.08, d.color, 0.75);
  }
  // Project the same compartment boundaries onto this section of the shell.
  // Keep the square, unwarped coordinates in the individual deck plans.
  for (const r of d.rooms) {
    const x = r.x * 1.83,
      w = r.w * 1.83;
    const steps = Math.ceil(w / 6);
    const perimeter = (height: number, shrink = 1) => {
      const rows: [Vec3, Vec3][] = [];
      for (let j = 0; j <= steps; j++) {
        const px = x + w * (j / steps - 0.5) * shrink;
        const p = (s: number): Vec3 => surface(px, (r.y + s * r.h * 0.5 * shrink) / 34, height);
        rows.push([p(-1), p(1)]);
      }
      return rows;
    };
    const t = r.fitting === 'bridge' || r.fitting === 'reactor' ? 3.3 : 1.6;
    const base = perimeter(0),
      top = perimeter(t, 0.98);
    b.patch(top, steel);
    b.patch(perimeter(t + 0.03, 0.87), navy);
    for (const i of [0, 1]) {
      b.patch(
        base.map((p, j) => [p[i], top[j][i]]),
        slate,
      );
      const ix = i * steps;
      b.patch([base[ix], top[ix]], slate);
    }
    const y = (edge(x) * r.y) / 34;
    if (r.fitting === 'reactor' || r.fitting === 'bridge') {
      b.lathe(
        x,
        y,
        t + 0.04,
        [
          [5.1, 0],
          [4.3, 0.55],
          [0, 0.55],
        ],
        d.color,
        0.74,
        'z',
      );
    } else {
      const n = Math.max(Math.floor(w / 9), 1);
      for (let j = 0; j < n; j++) {
        const px = x + w * 0.67 * ((j + 0.5) / n - 0.5);
        const py = (edge(px) * r.y) / 34;
        b.box(px, py, t + 0.22, (w * 0.59) / n, (r.h * edge(px)) / 67, 0.39, slate);
        if (r.action) b.box(px, py, t + 0.49, (w * 0.43) / n, 0.68, 0.15, d.color, 1.1);
      }
    }
  }
  return b.geometry();
}

// Furniture uses local proportions so small utility spaces and large halls
// can share fitting types without scaling their bulkheads.
function furnish(b: HullBuilder, r: Room, accent: number, close: boolean) {
  const { w, h, x, y } = r;
  const px = (u: number) => x + u * w,
    py = (v: number) => y + v * h;
  const box = (u: number, v: number, z: number, l: number, d: number, t: number, color: number, glow = 0) =>
    b.box(px(u), py(v), z, w * l, h * d, t, color, glow);
  const unit = Math.min(w, h);
  const round = (u: number, v: number, radius: number, z: number, t: number, color: number, glow = 0) =>
    b.lathe(
      px(u),
      py(v),
      z,
      [
        [radius * unit, 0],
        [radius * unit, t],
        [0, t],
      ],
      color,
      glow,
      'z',
      12,
    );
  const consoleAt = (u: number, v: number) => {
    box(u, v, 0.6, 0.22, 0.21, 1, slate);
    box(u, v, 1.15, 0.22, 0.2, 0.13, black);
    box(u, v, 1.23, 0.17, 0.14, 0.08, accent, 0.65);
    box(u, v + 0.08, 1.6, 0.22, 0.04, 1, navy);
    box(u, v + 0.052, 1.67, 0.17, 0.012, 0.59, ice, 0.65);
    box(u, v - 0.18, 0.55, 0.095, 0.085, 0.84, steel);
    box(u, v - 0.22, 0.9, 0.095, 0.026, 1.4, navy);
  };
  if (close) {
    // Inset floor panels, service access strips, wall sconces and a lit hatch.
    for (let i = 1; i < w / 1.5; i++) b.box(x - w / 2 + i * 1.5, y, 0.19, 0.018, h - 0.7, 0.012, navy);
    for (let i = 1; i < h / 1.5; i++) b.box(x, y - h / 2 + i * 1.5, 0.19, w - 0.7, 0.018, 0.012, navy);
    for (const s of sides) {
      const vx = x + s * (w / 2 - 0.4);
      for (let j = 1; j < h - 1; j += 2) {
        const vy = y - h / 2 + j;
        b.box(vx, vy, 1, 0.22, 0.21, 1.74, navy);
        b.box(vx - 0.115 * s, vy, 1.12, 0.025, 0.13, 0.82, accent, 1.1);
        b.box(vx - 0.16 * s, vy, 0.37, 0.11, 0.26, 0.26, steel);
      }
      const vy = y + s * (h / 2 - 0.42);
      for (let i = 1; i < w - 1; i += 2) {
        const vx = x - w / 2 + i;
        if (Math.abs(vx - x) < 1.9) continue;
        b.box(vx, vy, 0.95, 1.69, 0.16, 1.17, navy);
        b.box(vx, vy - s * 0.085, 0.81, 1.48, 0.03, 0.73, slate);
        b.box(vx, vy - s * 0.09, 1.35, 1.13, 0.025, 0.063, accent, 1);
      }
      const hatch = y - Math.sign(y || 1) * (h / 2 - 0.27);
      b.box(x + s * 1.09, hatch, 1, 0.23, 0.5, 2, navy);
      b.box(x + s * 1.09, hatch, 1.83, 0.24, 0.52, 0.11, gold, 0.78);
      b.box(x + s * 0.87, hatch + (y < 0 ? -1 : 1) * 0.5, 0.21, 0.08, 0.51, 0.04, gold, 0.85);
    }
  }
  switch (r.fitting) {
    case 'bridge':
    case 'console':
      for (const u of [-0.29, 0, 0.29]) consoleAt(u, 0.21);
      for (const u of [-0.29, 0.29]) consoleAt(u, -0.17);
      round(0, -0.14, 0.135, 0.1, 0.18, navy);
      round(0, -0.14, 0.105, 0.3, 0.2, accent, 0.5);
      box(0, 0.39, 1.95, 0.77, 0.018, 1.7, black);
      box(0, 0.375, 2, 0.73, 0.01, 1.27, ice, 0.35);
      break;
    case 'table':
      box(0, 0, 0.5, 0.5, 0.32, 0.9, navy);
      box(0, 0, 1, 0.6, 0.4, 0.16, silver);
      box(0, 0, 1.11, 0.45, 0.28, 0.07, 0x286580);
      for (const side of sides)
        for (const u of [-0.22, 0, 0.22]) {
          box(u, 0.29 * side, 0.5, 0.11, 0.13, 0.8, steel);
          box(u, 0.35 * side, 0.87, 0.11, 0.03, 1.13, navy);
        }
      break;
    case 'med':
    case 'bunk':
      for (const u of [-0.28, 0, 0.28]) {
        box(u, 0.06, 0.52, 0.2, 0.56, 0.85, navy);
        box(u, 0.06, 1, 0.18, 0.54, 0.24, pearl);
        box(u, 0.21, 1.21, 0.15, 0.12, 0.17, white);
        box(u, -0.06, 1.2, 0.18, 0.3, 0.18, r.fitting === 'med' ? 0x398a8b : steel);
        box(u, 0.36, 1.08, 0.22, 0.08, 1.8, slate);
        box(u, 0.31, 1.59, 0.16, 0.012, 0.33, r.fitting === 'med' ? 0x7affa8 : gold, 0.68);
      }
      break;
    case 'plant':
    case 'torpedo':
    case 'mini':
    case 'catapult':
    case 'quad': {
      const count = { plant: 3, torpedo: 3, mini: 8, catapult: 2, quad: 4 }[r.fitting];
      const radius = Math.min(0.088 * unit, (0.3 * h) / count);
      const z = radius + 0.23;
      for (let j = 0; j < count; j++) {
        const v = ((j + 0.5) / count - 0.5) * 0.8;
        const length = r.fitting === 'torpedo' && j === 0 ? -w : w;
        b.lathe(
          x,
          py(v),
          z,
          [
            [0, -length * 0.35],
            [radius * 0.8, -length * 0.35],
            [radius, -length * 0.24],
            [radius, length * 0.27],
            [radius * 0.6, length * 0.35],
            [0, length * 0.35],
          ],
          steel,
          0,
          'x',
          12,
        );
        for (const u of [-0.22, 0.19])
          b.lathe(
            x + u * length,
            py(v),
            z,
            [
              [radius * 1.04, -w * 0.018],
              [radius * 1.04, w * 0.018],
            ],
            r.fitting === 'plant' ? ice : gold,
            0.65,
            'x',
            12,
          );
        box(0, v, z + radius, 0.33, 0.016, 0.06, black);
        if (close) {
          b.lathe(
            x + length * 0.351,
            py(v),
            z,
            [
              [radius * 0.53, 0],
              [0, 0],
            ],
            black,
            0,
            'x',
            12,
          );
          for (const s of sides) {
            box(0.2 * s, v, 0.31, 0.06, 0.6 / count, 0.29, navy);
            box(0.2 * s, v + 0.24 / count, 0.47, 0.03, 0.046 / count, 0.07, accent, 1);
          }
        }
      }
      break;
    }
    case 'reactor':
    case 'dish':
      round(0, 0, 0.39, 0.2, 0.46, navy);
      round(0, 0, 0.33, 0.67, 0.24, silver);
      round(0, 0, 0.29, 0.92, 0.3, slate);
      if (r.fitting === 'reactor') {
        for (let i = 0; i < 4; i++) {
          round(0, 0, 0.257, 1.23 + i * 0.6, 0.35, ice, 1.2);
          round(0, 0, 0.265, 1.6 + i * 0.6, 0.21, steel);
        }
        round(0, 0, 0.21, 3.62, 0.12, navy);
        round(0, 0, 0.16, 3.78, 0.08, accent, 1);
        if (close) {
          for (let j = 0; j < 12; j++) {
            const angle = (j * Math.PI) / 6,
              u = (0.32 * unit * Math.cos(angle)) / w,
              v = (0.32 * unit * Math.sin(angle)) / h;
            round(u, v, 0.018, 0.86, 2.27, navy);
            round(u, v, 0.021, 3.08, 0.14, gold, 0.81);
            round(u, v, 0.024, 3.24, 0.19, steel);
          }
          for (const s of sides) {
            for (const v of [-0.25, 0.25]) {
              round(s * 0.35, v, 0.071, 0.18, 2.31, slate);
              round(s * 0.35, v, 0.074, 2.5, 0.08, accent, 1);
              round(s * 0.35, v, 0.064, 2.59, 0.23, navy);
              round(s * 0.35, v, 0.046, 2.83, 0.12, silver);
              const length = w * 0.35 - unit * 0.21;
              b.lathe(
                px(s * 0.35),
                py(v),
                0.63,
                [
                  [0.23, 0],
                  [0.23, -s * length],
                ],
                gold,
                0.26,
                'x',
              );
            }
            consoleAt(s * 0.35, 0);
          }
        }
      } else {
        b.lathe(
          x,
          y,
          1.25,
          [
            [0, 0],
            [unit * 0.12, 0.3],
            [unit * 0.3, 1.4],
          ],
          silver,
        );
        round(0, 0, 0.025, 1.3, 2.1, accent, 1);
      }
      break;
    case 'tank':
      for (const u of [-0.24, 0.24])
        for (const v of [-0.19, 0.19]) {
          round(u, v, 0.165, 0.14, 1.55, steel);
          round(u, v, 0.16, 1.7, 0.15, accent, 0.44);
          round(u, v, 0.142, 1.87, 0.21, navy);
          round(u, v, 0.067, 2.1, 0.08, slate);
        }
      break;
    case 'airlock':
      round(0, 0, 0.35, 0.15, 0.22, steel);
      round(0, 0, 0.31, 0.4, 0.14, gold, 0.57);
      round(0, 0, 0.28, 0.56, 0.22, navy);
      for (const u of [-0.27, 0.27]) box(u, 0, 0.66, 0.05, 0.64, 1.23, slate);
      box(0, 0, 0.8, 0.025, 0.5, 0.06, silver);
      break;
    case 'apron':
      for (const lane of [-1, 0, 1]) {
        box(0, lane * 0.3, 0.26, 0.89, 0.26, 0.14, navy);
        for (let i = -4; i <= 4; i++) box(0.09 * i, lane * 0.3, 0.35, 0.052, 0.009, 0.04, gold, 0.8);
        for (const s of sides) box(0.32, lane * 0.3 + s * 0.11, 0.36, 0.15, 0.014, 0.06, ice, 1.15);
      }
      break;
    case 'fighter':
      for (const u of [-0.375, -0.125, 0.125, 0.375]) {
        box(u, 0, 0.27, 0.215, 0.73, 0.16, black);
        box(u, 0, 0.36, 0.203, 0.71, 0.04, steel);
        box(u, 0, 0.4, 0.19, 0.685, 0.04, slate);
        for (const side of sides) {
          box(u + 0.1 * side, 0, 0.44, 0.003, 0.6, 0.07, gold, 1);
          box(u, side * 0.33, 0.44, 0.14, 0.012, 0.08, ice, 0.87);
          for (let j = -2; j <= 2; j++) box(u + 0.035 * j, side * 0.4, 0.47, 0.02, 0.031, 0.24, navy);
        }
      }
      break;
    case 'shuttle': {
      box(0, 0, 0.19, 0.95, 0.69, 0.15, navy);
      for (const side of sides) box(0, side * 0.33, 0.3, 0.9, 0.012, 0.09, gold, 0.95);
      if (r.action === 'shuttle') {
        for (let i = 0; i < 3; i++) {
          for (const s of sides) box(0.26 * (i - 1), s * 0.2, 0.36, 0.19, 0.16, 0.31, slate);
          box(0.26 * (i - 1), 0, 0.273, 0.007, 0.6, 0.04, steel);
        }
        break;
      }
      box(0, 0, 0.9, 0.57, 0.18, 1.2, silver);
      box(0.18, 0, 1.53, 0.14, 0.12, 0.24, 0x188ac1, 0.6);
      for (const side of sides) {
        const wing = (a: number, v: number, z: number): Vec3 => [px(a), py(v * side), z];
        b.quad(wing(0.32, 0.02, 1.1), wing(-0.17, 0.29, 0.8), wing(-0.32, 0.29, 0.8), wing(-0.31, 0.02, 1.14), pearl);
        box(-0.22, side * 0.105, 0.9, 0.25, 0.065, 0.69, slate);
        box(-0.35, side * 0.105, 0.9, 0.02, 0.05, 0.48, ice, 1.2);
      }
      break;
    }
    default:
      for (const v of [-0.24, 0.18]) {
        box(0, v, 0.56, 0.8, 0.26, 0.95, slate);
        for (let i = 0; i < 5; i++) {
          const u = (i - 2) * 0.155;
          box(u, v, 1.37, 0.14, 0.22, r.fitting === 'bench' ? 0.7 : 1.75, r.fitting === 'garden' ? 0x397d5c : silver);
          box(u, v, r.fitting === 'bench' ? 1.76 : 2.28, 0.1, 0.13, 0.12, r.fitting === 'garden' ? 0x9bdc53 : navy);
          box(u, v - 0.125, 1.42, 0.09, 0.02, 0.12, accent, 0.9);
        }
      }
  }
}

// The forward pair on each side stays parked when the escort is out.
export function parkingSpots(deck: Deck, load: DeckLoad, only?: Room) {
  return (only ? [only] : deck.rooms)
    .filter((r) => r.fitting === 'fighter')
    .flatMap((r) =>
      [-0.375, -0.125, 0.125, 0.375]
        .filter((_, i) => i >= 2 || (i === 0 ? load.secondEagle : load.leadEagle))
        .map((u) => ({
          x: (only ? 0 : r.x) + u * r.w,
          y: only ? 0 : r.y,
          scale: Math.min(r.w * 0.013, r.h * 0.045),
        })),
    );
}

export function deckPlan(deck: Deck, only?: Room) {
  const b = new HullBuilder(),
    color = deck.color;
  if (!only) {
    // Chamfered pressure shell, centerline and two service galleries.
    const rib = (x: number, w: number): Vec3[] => [
      [x, -w, 0],
      [x, w, 0],
      [x, w, -1.8],
      [x, -w, -1.8],
    ];
    b.loft([rib(-63, 22), rib(-57, 32), rib(57, 32), rib(64, 20)], slate);
    for (const s of sides) {
      b.box(0, 31 * s, 0.4, 114, 1.4, 1.5, navy);
      b.box(0, 31 * s, 1.25, 113, 0.45, 0.2, color, 1);
      for (let i = -54; i <= 54; i += 6) b.box(i, 31 * s, 1.38, 1.85, 1.3, 0.32, silver);
      for (const x of [-59, 59]) for (const y of [-20, -10, 0, 10, 20]) b.box(x, y, 1, 4, 8, 2, navy);
    }
    for (let x = -55; x < 56; x += 4) b.box(x, 0, 0.08, 2, 0.22, 0.1, gold, 0.8);
  }
  for (const r of only ? [only] : deck.rooms) {
    const { x, y, w, h } = r;
    b.box(x, y, 0.03, w - 0.04, h - 0.04, 0.26, inset);
    b.box(x, y, 0.16, w - 0.45, h - 0.45, 0.045, floor);
    for (const s of sides) {
      b.box(x + (w / 2 - 0.16) * s, y, 0.8, 0.32, h - 0.68, 1.6, steel);
      b.box(x + (w / 2 - 0.16) * s, y, 1.64, 0.32, h - 0.68, 0.08, rim);
      const door = s === Math.sign(y || 1) * -1;
      const span = door ? (w - 2) / 2 : w;
      for (const a of door ? [-1, 1] : [0]) {
        const cx = x + (a * (w - span)) / 2,
          cy = y + (h / 2 - 0.17) * s;
        b.box(cx, cy, 0.8, span, 0.34, 1.6, slate);
        b.box(cx, cy, 1.65, span, 0.34, 0.11, rim);
      }
      if (door) b.box(x, y + (h / 2 - 0.21) * s, 0.2, 1.84, 0.4, 0.11, color, 1);
    }
    furnish(b, r, color, !!only);
  }
  const geo = b.geometry();
  if (only) geo.translate(-only.x, -only.y, 0);
  return geo;
}
