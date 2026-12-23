import { DoubleSide, ShaderMaterial } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { black, gold, HullBuilder, ice, navy, pearl, silver, slate, steel, white } from '../mesh';
import { cellOffset } from '../launchers';
import { plantLights, powerUniforms } from '../power-lights';
import { halfBeam, sides } from '../shell';
import { apron, bay, lift } from '../airframes';
import { decks, isHighBay, engineSpaces, island, well, type Deck, type Room } from './layout';

const floor = 0x152637,
  rim = 0xacc7d7,
  inset = 0x0b1723;
// Instanced meshes share it: the parked wing is one airframe drawn on every
// stand. A ceiling hides whatever a fitting carries above that height, so
// deck fixtures built for the whole hull can be shown under a cut.
export function cabinMaterial(plant = false, ceiling?: number) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { ...(plant ? powerUniforms() : {}), ceiling: { value: ceiling ?? 1e4 } },
    vertexColors: true,
    vertexShader: `
      ${plant ? plantLights : ''}
      attribute float glow;
      varying vec3 N,base,eye;
      varying float emissive,height;
      void main(){
        vec4 q=vec4(position,1.);
        vec3 m=normal;
        #ifdef USE_INSTANCING
        q=instanceMatrix*q;m=mat3(instanceMatrix)*m;
        #endif
        vec4 p=modelViewMatrix*q;
        gl_Position=projectionMatrix*p;
        eye=-p.xyz;N=normalMatrix*m;base=color;emissive=glow;height=q.z;
        ${plant ? 'showPower(position,base,emissive);' : ''}
      }`,
    fragmentShader: `
      uniform float ceiling;
      varying vec3 N,base,eye;
      varying float emissive,height;
      void main(){
        if(height>ceiling)discard;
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

// A deck forward is the short island around the citadel, run aft over the
// hangar as far as the missile cells. The recovery lifts pass either side.
export const crownDeck = { aft: 63, fore: 88.5, half: bay.inner - 0.2 };
const stairs = { x: well.fore + 3, y: 14.8 };
const within = (x: number, zone: { aft: number; fore: number }) => x >= zone.aft && x < zone.fore;

// Horizontal waterlines from the same transverse profile as the exterior.
// Leave the reactor well, the apron notch and the lift shafts open.
export function deckSlice(i: number) {
  const b = new HullBuilder(),
    d = decks[i],
    z = d.z;
  const edge = (x: number) => halfBeam(x, z);
  for (let x = -118; x < 118; x++) {
    const a = edge(x),
      c = edge(x + 1);
    if (!a && !c) continue;
    for (const s of sides) {
      const strip = (lo: number, hi: number, t: number, paint: number, glow = 0) => {
        if (Math.min(a, c) < lo) return;
        b.quad(
          [x, s * lo, t],
          [x, s * Math.min(a, hi), t],
          [x + 1, s * Math.min(c, hi), t],
          [x + 1, s * lo, t],
          paint,
          glow,
        );
      };
      const plant = i < 7 && within(x, well);
      // Forward of the waist the crown deck is only its island.
      const crown = i === 0 && x > 0;
      const notch = i === 1 && within(x, apron);
      const gap = plant ? well.half : notch ? apron.half : 0;
      if (crown) {
        if (!within(x, crownDeck)) continue;
        const shaft = x >= lift.x - lift.half && x < lift.x + lift.half;
        const reach = shaft ? lift.y - lift.half - 0.1 : crownDeck.half;
        strip(0, reach, 0, floor);
        strip(reach - 0.3, reach, 0.1, d.color, 1.05);
        strip(0.55, 0.65, 0.065, gold, 0.7);
        continue;
      }
      strip(gap, 100, 0, floor);
      if (!gap) strip(0.55, 0.65, 0.065, gold, 0.7);
      if (plant || notch) {
        strip(gap, gap + 0.35, 0.1, d.color, 1.05);
        b.quad([x, s * gap, 0], [x + 1, s * gap, 0], [x + 1, s * gap, -0.85], [x, s * gap, -0.85], steel);
      }
      const border = (u: number, h: number, v: number, t: number, tone: number, light = 0) => {
        const p = (j: number, w: number, r: number, q: number): Vec3 => [j, s * Math.max(0, w - r), q];
        b.quad(p(x, a, u, h), p(x + 1, c, u, h), p(x + 1, c, v, t), p(x, a, v, t), tone, light);
      };
      border(0.22, 0.38, 0.22, -0.92, steel);
      border(0.22, 0.38, 0.69, 0.38, x % 6 ? rim : slate);
      border(0.72, 0.1, 0.97, 0.1, d.color, 1.02);
      // A perimeter access walk links the outer ranks of rooms. Frame
      // numbers, inset lockers and a separate return duct follow the skin.
      if (Math.min(a, c) > Math.max(gap + 3.6, 4)) {
        border(1, 0.08, 3.55, 0.08, x % 6 === 0 ? navy : 0x233349);
        border(1.13, 0.14, 1.66, 0.14, x % 4 ? slate : silver);
        border(2.98, 0.14, 3.16, 0.14, x % 6 ? steel : gold, 0.7);
        if (x % 6 === 0) b.box(x, s * (a - 1.1), 0.29, 0.5, 1.4, 0.74, navy);
      }
    }
  }
  if (i === 0) {
    // The drawn A deck: a raised sill around the island proper.
    const length = island.fore - island.aft,
      mid = (island.fore + island.aft) / 2;
    for (const s of sides) b.box(mid, s * island.half, 0.09, length, 0.12, 0.18, d.color, 0.9);
    for (const x of [island.aft, island.fore]) b.box(x, 0, 0.09, 0.12, 2 * island.half, 0.18, d.color, 0.9);
  }
  serviceRuns(b, d, i);
  // Show a transverse cut through the same four containment jackets.
  if (i < 7) {
    b.box((well.aft + well.fore) / 2, 0, -1.47, well.fore - well.aft - 0.3, 2 * well.half - 0.3, 1, black);
    for (const {
      room: { x, y, fitting },
    } of engineSpaces) {
      if (fitting !== 'reactor') continue;
      b.lathe(
        x,
        y,
        -1.4,
        [
          [6.68, 0],
          [6.68, 1.9],
          [5.91, 2.1],
          [5.91, 0.37],
          [0, 0.37],
        ],
        steel,
        0,
        'z',
        28,
      );
      for (const [a, c, l] of [
        [5.86, ice, 1.08],
        [5.24, navy, 0],
        [4.51, 0x227bb0, 0.5],
        [3.61, ice, 1.26],
        [3.2, slate, 0],
        [1.77, 0x3ca6ff, 1.23],
      ]) {
        b.lathe(
          x,
          y,
          0.23,
          [
            [a, 0],
            [a, 0.29],
            [a - 0.54, 0.29],
          ],
          c,
          l,
          'z',
          28,
        );
      }
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        b.box(x + 6.32 * Math.cos(a), y + 6.32 * Math.sin(a), 0.78, 0.74, 0.74, 0.57, j % 3 === 0 ? gold : slate, 0.34);
      }
    }
  }
  for (let x = -110; x < 114; x += 8) {
    const w = edge(x);
    if (w < 6 || (i === 0 && x > 0)) continue;
    for (const s of sides) {
      // Frames stop at the reactor well and at the outer wall of a bay.
      const bottom = i < 7 && within(x, well) ? well.half : i === 1 && within(x, bay) ? bay.outer + 0.3 : 1;
      if (w > bottom + 1.6) {
        b.box(x, (s * (w + bottom - 1.6)) / 2, 0.023, 0.13, w - bottom - 1.6, 0.032, black);
        b.box(x, s * (w - 2.37), 0.19, 0.67, 1.73, 0.45, steel);
        b.box(x, s * (w - 2.4), 0.45, 0.31, 1.3, 0.14, gold, 0.38);
      }
    }
  }
  return b.geometry();
}
// Paired companionways line up through all eight pressure decks at the
// forward end of the plant. Keep the service lanes out of the flight
// level, the containment well and all other occupied footprints.
function serviceRuns(b: HullBuilder, d: Deck, index: number) {
  for (const s of sides) {
    const y = s * stairs.y;
    b.lathe(
      stairs.x,
      y,
      0,
      [
        [1.88, 0],
        [1.88, 1.32],
        [1.57, 1.52],
        [1.29, 1.52],
        [1.29, 0.32],
        [0, 0.32],
      ],
      steel,
      0,
      'z',
      8,
    );
    b.lathe(
      stairs.x,
      y,
      1.53,
      [
        [1.52, 0],
        [1.32, 0],
      ],
      gold,
      1.12,
      'z',
      8,
    );
    b.box(stairs.x, y, 0.36, 1.56, 1.56, 0.08, d.color, 0.82);
  }
  for (let x = -112; x <= 108; x += 4) {
    const limit = Math.min(halfBeam(x - 2, d.z), halfBeam(x + 2, d.z)) - 3;
    for (const side of sides) {
      for (let v = 2; v < limit - 2; v += 4) {
        const y = side * v;
        if (index < 7 && x >= well.aft - 2 && x <= well.fore + 2 && v < well.half + 2) continue;
        // Nothing but the island on the crown deck forward, and no lanes
        // across the apron, the locks, the hangar or the bays below it.
        if (index === 0 && x > 0) continue;
        if (index === 1 && x >= apron.aft - 2 && x <= bay.fore + 2 && v < bay.outer + 2) continue;
        if (Math.abs(x - stairs.x) < 4 && Math.abs(v - stairs.y) < 4) continue;
        if (d.rooms.some((r) => Math.abs(x - r.x) < r.w / 2 + 1.93 && Math.abs(y - r.y) < r.h / 2 + 1.93)) continue;
        // Outboard machinery in the wide shoulders. Retain a clear lane
        // towards each hatch on the inboard side.
        if (v > limit - 8 && v > 9) {
          b.box(x, y, 0.38, 3.93, 3.5, 0.7, navy);
          b.box(x, y, 0.77, 3.69, 2.95, 0.23, slate);
          for (const j of [-1, 0, 1]) b.box(x + j, y, 1, 0.65, 2.48, 0.24, steel);
          b.box(x, y - side * 1.57, 0.79, 3.22, 0.19, 0.15, x % 12 === 0 ? gold : d.color, 0.72);
        } else {
          b.box(x, y, 0.04, 3.92, 3.9, 0.08, 0x243b51);
          b.box(x, y - side * 1.73, 0.1, 3.81, 0.16, 0.03, steel);
          if (x % 12 === 0) b.box(x, y, 0.13, 1.48, 0.33, 0.06, d.color, 0.9);
        }
      }
    }
  }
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
    box(u, v, 1.23, 0.17, 0.14, 0.08, close ? navy : accent, close ? 0 : 0.65);
    box(u, v + 0.08, 1.6, 0.22, 0.04, 1, navy);
    box(u, v + 0.052, 1.67, 0.17, 0.012, 0.59, close ? black : ice, close ? 0 : 0.65);
    if (close) {
      for (const side of sides) {
        box(u + 0.041 * side, v + 0.007, 1.278, 0.071, 0.061, 0.014, 0x166092, 0.75);
        box(u + 0.054 * side, v - 0.179, 0.91, 0.015, 0.083, 0.15, slate);
        box(u + 0.054 * side, v - 0.193, 1.04, 0.015, 0.035, 0.11, accent, 0.82);
      }
      for (let j = 0; j < 7; j++) {
        const x = u - 0.066 + j * 0.022;
        box(x, v - 0.051, 1.29, 0.016, 0.018, 0.036, j === 5 ? gold : ice, 0.9);
        const bar = 0.11 + 0.29 * Math.abs(Math.sin(j * 1.1 + u * 5));
        box(x, v + 0.044, 1.45 + bar / 2, 0.016, 0.006, bar, j === 4 ? gold : ice, 1.03);
      }
      box(u, v - 0.221, 1.43, 0.076, 0.031, 0.25, slate);
      box(u, v - 0.236, 1.45, 0.052, 0.006, 0.064, accent, 1);
    }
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
  if (!close && r.fitting === 'plant' && r.name.startsWith('Drive ')) {
    // Section through a drive at the thrust axis, from the exhaust
    // throat aft to the propellant coupling forward.
    box(0, 0, 0.39, 0.94, 0.79, 0.51, black);
    box(0, 0, 0.71, 0.88, 0.18, 0.17, ice, 1.29);
    for (const s of sides) {
      box(-0.39, s * 0.33, 0.78, 0.13, 0.14, 0.72, silver);
      box(0.42, s * 0.2, 0.87, 0.09, 0.19, 0.81, gold);
      for (let j = 0; j < 9; j++) {
        const u = -0.29 + j * 0.076;
        box(u, s * 0.24, 0.86, 0.05, 0.22, 0.71, j % 3 ? slate : steel);
        box(u + 0.028, s * 0.24, 1.19, 0.014, 0.21, 0.16, ice, 1.06);
      }
    }
    return;
  }
  switch (r.fitting) {
    case 'bridge':
    case 'console':
      for (const u of [-0.29, 0, 0.29]) consoleAt(u, 0.21);
      for (const u of [-0.29, 0.29]) consoleAt(u, -0.17);
      round(0, -0.14, 0.135, 0.1, 0.18, navy);
      round(0, -0.14, 0.105, 0.3, 0.2, accent, 0.5);
      box(0, 0.39, 1.95, 0.77, 0.018, 1.7, black);
      box(0, 0.375, 2, 0.73, 0.01, 1.27, close ? navy : ice, close ? 0 : 0.35);
      if (close) {
        for (let i = 0; i < 5; i++) {
          const u = -0.284 + i * 0.142;
          box(u, 0.368, 2, 0.132, 0.003, 1.12, black);
          box(u, 0.365, 2.44, 0.108, 0.003, 0.065, i === 2 ? gold : accent, 1);
          for (let j = 0; j < 5; j++)
            box(
              u,
              0.365,
              2.25 - j * 0.15,
              0.039 + 0.06 * Math.abs(Math.cos(i + j)),
              0.004,
              0.046,
              j % 2 ? steel : ice,
              0.84,
            );
        }
        // Raised holographic plot on the command table.
        for (let j = 0; j < 7; j++)
          round(0, -0.14, 0.056 * Math.sqrt(1 - ((j - 3) / 3.6) ** 2), 0.61 + j * 0.16, 0.059, accent, 1.25);
        for (let j = 0; j < 16; j++) {
          const a = (j * Math.PI) / 8;
          round(
            (0.11 * unit * Math.cos(a)) / w,
            -0.14 + (0.11 * unit * Math.sin(a)) / h,
            0.007,
            0.5,
            0.1,
            j % 4 ? ice : gold,
            1.32,
          );
        }
      }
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
    case 'missile':
      // Vertical cold-launch cells on the same centres as the exterior doors.
      for (const column of sides) {
        for (const row of sides) {
          const u = (column * cellOffset.x) / w, v = (row * cellOffset.y) / h;
          round(u, v, 0.202, 0.2, 0.87, navy);
          round(u, v, 0.19, 1.08, 0.14, gold, 0.6);
          round(u, v, 0.165, 1.23, 0.06, black);
          round(u, v, 0.117, 1.3, 0.12, steel);
          round(u, v, 0.086, 1.43, 0.08, ice, 0.75);
          if (close) {
            for (const s of sides) {
              box(u + s * 0.135, v, 0.68, 0.026, 0.09, 0.84, steel);
              box(u + s * 0.15, v, 0.79, 0.01, 0.046, 0.44, ice, 0.94);
              box(u, v + s * 0.15, 1.315, 0.085, 0.019, 0.032, gold, 0.9);
            }
          }
        }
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
      // Two rows of twelve stands either side of the taxi lane.
      box(0, 0, 0.2, 0.96, 0.05, 0.06, gold, 0.8);
      for (const row of sides)
        for (let i = 0; i < 12; i++) {
          const u = (i - 5.5) * 0.08,
            v = row * 0.27;
          box(u, v, 0.27, 0.078, 0.3, 0.16, black);
          box(u, v, 0.36, 0.072, 0.28, 0.04, steel);
          box(u, v, 0.4, 0.066, 0.26, 0.04, slate);
          for (const side of sides) box(u + 0.036 * side, v, 0.44, 0.003, 0.24, 0.07, gold, 1);
          box(u, v - row * 0.125, 0.44, 0.05, 0.012, 0.08, ice, 0.87);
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

export function deckPlan(deck: Deck, only?: Room) {
  const b = new HullBuilder(),
    color = deck.color;
  for (const r of only ? [only] : deck.rooms) {
    if (
      !only &&
      (isHighBay(r) ||
        r.fitting === 'fighter' ||
        r.fitting === 'catapult' ||
        (r.fitting === 'reactor' && r.name.startsWith('Reactor ')))
    )
      continue;
    const { x, y, w, h } = r;
    if (!only && r.fitting === 'bridge') {
      // The bridge model stands inside its armored citadel at true size,
      // so the plan draws only the low sill of the citadel around it.
      b.box(x, y, 0.03, w + 0.3, h + 0.3, 0.26, inset);
      b.box(x, y, 0.16, w + 0.1, h + 0.1, 0.045, floor);
      for (const s of sides) {
        b.box(x, y + s * (h / 2 + 0.09), 0.34, w + 0.3, 0.1, 0.36, steel);
        b.box(x + s * (w / 2 + 0.09), y, 0.34, 0.1, h + 0.1, 0.36, steel);
        b.box(x, y + s * (h / 2 + 0.09), 0.54, w + 0.3, 0.1, 0.05, color, 1);
        b.box(x + s * (w / 2 + 0.09), y, 0.54, 0.1, h + 0.1, 0.05, color, 1);
      }
      continue;
    }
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
    const light =
      r.fitting === 'med' || r.fitting === 'garden'
        ? 0x71edbf
        : r.fitting === 'quad' || r.fitting === 'torpedo' || r.fitting === 'missile'
          ? 0xff8a58
          : r.fitting === 'rack' || r.fitting === 'bench'
            ? gold
            : r.fitting === 'bunk'
              ? 0xb1b5ff
              : color;
    if (only || r.fitting !== 'bridge') furnish(b, r, light, !!only);
    if (!only && r.fitting !== 'bridge') {
      const sign = y <= 0 ? -1 : 1;
      b.box(x, y + sign * (h / 2 - 0.16), 1.81, w * 0.72, 0.24, 0.17, light, 0.87);
    }
  }
  const geo = b.geometry();
  if (only) geo.translate(-only.x, -only.y, 0);
  return geo;
}
