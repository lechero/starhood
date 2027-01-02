import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, Uint32BufferAttribute, Vector3,
} from 'three';
import { TAU } from '~/lib/astro/constants';
import { groundAt, walk, type Plot } from '~/lib/uncharted/base-ground';
import { PAD, type RockForm, type V3 } from '~/lib/uncharted/rock-form';
import type { BaseLook, BayLook } from '~/lib/uncharted/rock-site';
import { Parts, sides, tank, windows, type XYZ } from '../outposts/parts';
import { nameBars } from './name-board';

// What a gallery puts on the ground over it, in metres: the works of every bay,
// each about the middle of its own floor with the front to -Y and Z up. All that
// stands still is baked into two draws, one for what is painted and one for what
// is lit, and baked again only when something opens, stops or grows. The lamps
// blink, glow and spit in their own shader.

const steel = 0x8d9dae, slate = 0x33424f, hull = 0x5d6f80, dark = 0x141d27, yellow = 0xe0a02c, pale = 0xd5dee6, white = 0xe8eef3, warm = 0xffd39a, lamp = 0xfff0cf, amber = 0xffa53a,
  cold = 0x9fe8ff, red = 0xff5140, mint = 0x7df0c2, copper = 0xb8683c, brick = 0xa8583c, leaf = [0x4f9a62, 0x79c081, 0x387a4c];

// ── Lamps with a life of their own ─────────────────────────────────────

/** How a lamp burns. The part behind the point is where in its turn it begins. */
export const beats = { steady: 0, beacon: 1, ember: 2, spark: 3, sun: 4 } as const;
export type Beat = keyof typeof beats;
/** One material for every lamp of a base. `calm` holds them still, `day` is what the sun gives. */
export function liveLamps() {
  const uniforms = { clock: { value: 0 }, calm: { value: 0 }, day: { value: 1 } };
  const material = new MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uClock: uniforms.clock, uCalm: uniforms.calm, uDay: uniforms.day });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float beat; uniform float uClock,uCalm,uDay; varying float vBurn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float kind=floor(beat), turn=fract(beat);
        float flash=step(.84,fract(uClock*.55+turn)), slow=.76+.24*sin(uClock*1.6+turn*6.2832);
        float spit=step(.5,fract(uClock*.13+turn))*step(.45,fract(sin(floor(uClock*19.)*12.9898+turn*78.233)*43758.5453));
        vBurn=kind<.5?1.:kind<1.5?mix(.12+.88*flash,.75,uCalm):kind<2.5?mix(slow,.9,uCalm):kind<3.5?spit*(1.-uCalm):.12+.88*uDay;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBurn;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n// A torch that is off is not there, and no black spot before a window.\nif(vBurn<.01)discard;\ndiffuseColor.rgb*=vBurn;');
  };
  return { material, uniforms };
}

// ── What is baked ──────────────────────────────────────────────────────

const channel = () => ({ xyz: [] as number[], normal: [] as number[], rgb: [] as number[], beat: [] as number[], index: [] as number[] });
/** Takes finished parts, wherever they stand, and makes two meshes of them all. */
export class Yard {
  private paint = channel();
  private light = channel();
  private v = new Vector3();
  /** `level` dims the lamps, and nothing over `below` is drawn: what is still to be built. */
  add(group: Object3D, m: Matrix4, o: { level?: number; beat?: number; below?: number } = {}) {
    const { level = 1, beat = 0, below = Infinity } = o, v = this.v;
    group.updateMatrixWorld(true);
    group.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const lit = part.material instanceof MeshBasicMaterial, out = lit ? this.light : this.paint;
      if (lit && !level) return;
      const g = part.geometry as BufferGeometry, { position: p, normal: n, color: c } = g.attributes, off = out.xyz.length / 3, k = lit ? level : 1;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m);
        out.xyz.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).transformDirection(m);
        out.normal.push(v.x, v.y, v.z);
        out.rgb.push(c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
        if (lit) out.beat.push(beat);
      }
      const index = g.index!;
      for (let i = 0; i < index.count; i += 3) {
        const [a, b, d] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
        if (below < Infinity && (p.getZ(a) + p.getZ(b) + p.getZ(d)) / 3 > below) continue;
        out.index.push(off + a, off + b, off + d);
      }
    });
  }
  build(name: string, skin: MeshStandardMaterial, lamps: MeshBasicMaterial) {
    return [this.paint, this.light].map((c, lit) => {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(c.xyz, 3));
      g.setAttribute('normal', new Float32BufferAttribute(c.normal, 3));
      g.setAttribute('color', new Float32BufferAttribute(c.rgb, 3));
      if (lit) g.setAttribute('beat', new Float32BufferAttribute(c.beat, 1));
      g.setIndex(new Uint32BufferAttribute(c.index, 1));
      const mesh = new Mesh(g, lit ? lamps : skin);
      mesh.name = name + (lit ? ' lamps' : '');
      mesh.castShadow = mesh.receiveShadow = !lit;
      return mesh;
    });
  }
}

// ── The works ──────────────────────────────────────────────────────────

/** One set of works: what stands, its lamps by the way they burn, and what turns. */
interface Kit {
  p: Parts;
  beacon: Parts;
  ember: Parts;
  spark: Parts;
  sun: Parts;
  turns?: { parts: Parts; at: XYZ; axis: 'x' | 'y'; speed: number };
}
const kit = (): Kit => ({ p: new Parts(), beacon: new Parts(), ember: new Parts(), spark: new Parts(), sun: new Parts() });
/** Everything stands on a floor with a skirt that goes into the rock. */
function floor(p: Parts, tone = slate) {
  p.disc(0, 0, -4.6, 12.6, 9.8, 0x2a333c);
  p.disc(0, 0, 0.36, 12.1, 0.3, tone);
  p.ring(0, 0, 0.42, 12.2, 0.16, yellow);
  for (let i = 0; i < 8; i++) p.radial(0, 0, 0.62, 12.1, (TAU * (i + 0.5)) / 8, 0.5, 0.9, 0.34, lamp, true);
}
/** A lamp on a pole. */
function post(p: Parts, x: number, y: number, h: number, z = 0.4) {
  p.beam([x, y, z], [x, y, z + h], 0.14, steel);
  p.box(x, y, z + h + 0.1, 0.9, 0.9, 0.26, slate);
  p.box(x, y, z + h - 0.1, 0.7, 0.7, 0.16, lamp, 0, true);
}
function door(p: Parts, x: number, y: number, w: number, h: number, tone = lamp) {
  p.box(x, y, 0.5 + h / 2, w + 0.8, 0.5, h + 0.5, slate);
  p.box(x, y - 0.28, 0.5 + h / 2, w, 0.1, h, tone, 0, true);
}
const pipe = (p: Parts, path: XYZ[], r: number, tone: number) => path.slice(1).forEach((b, i) => p.beam(path[i], b, r, tone, false, true));
/** A wall of lit panes with a few dark ones: somebody is asleep. */
const panes = [warm, 0xe3a566, 0xffe3bd, 0x3a2a17, 0xf0b87a, warm, 0x4a3a28, 0xd99a5c];

/** Where the mirrors of a sun field stand, and the tower they all look at. */
export const RECEIVER: XYZ = [0, 7.6, 15.6];
export const mirrorSpots: readonly [number, number][] = [5, 8.6, 12.2, 15.8].flatMap((r) => {
  const n = Math.floor((2.3 * r) / 3.9);
  return Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = (i / n - 0.5) * 2.3;
    return [Math.sin(a) * r, RECEIVER[1] - Math.cos(a) * r];
  });
}).filter(([x, y]) => Math.hypot(x, y) < 11);

const shapes: Record<string, (k: Kit) => void> = {
  // A tower with a white-hot head, and a field of mirrors that all look at it.
  sun({ p, sun }) {
    floor(p, 0x3b4650);
    const [x, y, z] = RECEIVER;
    for (const a of [0, 1, 2]) p.beam([x + 1.9 * Math.cos(a * 2.094 + 0.52), y + 1.9 * Math.sin(a * 2.094 + 0.52), 0.4], [x + 0.9 * Math.cos(a * 2.094 + 0.52), y + 0.9 * Math.sin(a * 2.094 + 0.52), z - 1.8], 0.24, pale);
    for (let i = 1; i < 6; i++) p.ring(x, y, 0.4 + i * 2.2, 1.95 - i * 0.17, 0.12, steel);
    p.disc(x, y, z - 1.7, 1.9, 0.5, slate);
    sun.disc(x, y, z, 1.35, 2.7, 0xfff3cf, true);
    for (let i = 0; i < 8; i++) p.radial(x, y, z, 1.5, (TAU * i) / 8, 0.16, 0.16, 2.8, slate);
    p.disc(x, y, z + 1.7, 1.9, 0.6, slate);
    p.beam([x, y, z + 1.9], [x, y, z + 4], 0.1, steel);
    for (const [mx, my] of mirrorSpots) p.beam([mx, my, 0.4], [mx, my, 1.9], 0.16, slate);
    // The machine house the heat goes to.
    p.box(6.8, 8, 1.7, 4.2, 3.4, 2.6, pale);
    p.box(6.8, 6.26, 1.8, 3, 0.1, 0.7, cold, 0, true);
    pipe(p, [[4.7, 8, 1.4], [1.4, 7.8, 1.4]], 0.34, copper);
  },
  // A dome nobody stands too near, and the fins that carry its heat off.
  reactor({ p, beacon, ember }) {
    floor(p, 0x454b50);
    p.disc(0, -1, 1.2, 6.6, 1.6, slate);
    p.disc(0, -1, 3.6, 5.6, 3.6, white);
    p.sphere(0, -1, 5.4, 5.6, 5.6, 4.4, pale);
    for (const z of [2.3, 5.2]) p.ring(0, -1, z, 5.72, 0.2, yellow);
    ember.ring(0, -1, 3.7, 5.7, 0.34, 0x66d8ff, true);
    for (let i = 0; i < 10; i++) p.radial(0, -1, 3.7, 5.75, (TAU * i) / 10, 0.3, 0.5, 2.9, steel);
    p.disc(0, -1, 9.8, 1.5, 0.9, slate);
    beacon.sphere(0, -1, 10.6, 0.5, 0.5, 0.5, red, true);
    door(p, 0, -6.9, 2.4, 2.6, amber);
    // Fins in a fan behind it, hottest at the root.
    for (let i = -3; i <= 3; i++) {
      const a = Math.PI / 2 + i * 0.36, c = Math.cos(a), s = Math.sin(a);
      p.box(c * 9.2, s * 9.2 - 1, 7.6, 4.6, 0.3, 12, 0x3d4a57, a);
      p.box(c * 11.6, s * 11.6 - 1, 7.6, 0.26, 0.6, 12.4, pale, a);
      for (let j = 0; j < 4; j++) ember.box(c * (7.5 + j * 1.1), s * (7.5 + j * 1.1) - 1, 7.6, 0.24, 0.42, 11.2, [0xff7a34, 0xd1481f, 0x93301b, 0x5a2117][j], a, true);
      pipe(p, [[c * 5.4, s * 5.4 - 1, 2], [c * 8, s * 8 - 1, 1.6]], 0.3, copper);
    }
  },
  // Two round houses with a light in nearly every window, and a garden between them.
  habitat({ p, beacon }) {
    floor(p);
    for (const s of sides) {
      const x = s * 5.9, y = 1.4;
      p.disc(x, y, 4, 5.1, 7.4, white);
      for (const z of [0.9, 3.3, 5.8]) p.disc(x, y, z + 1.2, 5.28, 0.4, hull);
      for (const [row, z] of [2.3, 4.75, 6.9].entries()) for (let i = 0; i < 17; i++) p.radial(x, y, z, 5.1, (TAU * i) / 17 + row * 0.1, 0.3, 1.2, 1.15, panes[(i * 5 + row * 3 + (s > 0 ? 2 : 0)) % 8], true);
      p.sphere(x, y, 7.7, 5.1, 5.1, 2.5, steel);
      p.disc(x, y, 9.9, 1.7, 0.9, slate);
      p.ring(x, y, 9.7, 1.9, 0.16, warm, true);
    }
    p.beam([5, 9, 0.4], [5, 9, 15.4], 0.18, steel);
    for (const s of sides) p.beam([5 + s * 1.4, 9, 13 - s], [5 - s * 1.4, 9, 13 - s], 0.08, pale);
    beacon.sphere(5, 9, 15.6, 0.45, 0.45, 0.45, red, true);
    // The glass way from one to the other, and the lock they all go out by.
    p.beam([-2, 1.4, 5], [2, 1.4, 5], 1.5, 0x2b5f74, true, true);
    for (const x of [-1.4, 0, 1.4]) p.beam([x - 0.1, 1.4, 5], [x + 0.1, 1.4, 5], 1.66, pale, false, true);
    p.box(0, -2.4, 1.9, 4.4, 5.4, 3, pale);
    p.box(0, -2.4, 3.6, 4.8, 5.8, 0.4, slate);
    door(p, 0, -5.2, 2.2, 2.3);
    for (const s of sides) {
      post(p, s * 4.4, -8.6, 3.4);
      for (let i = 0; i < 5; i++) p.sphere(s * (2.8 + i * 1.3), -6.6 + 0.5 * (i % 2), 0.9, 0.62, 0.62, 0.6, leaf[i % 3]);
      p.box(s * 5.4, -6.4, 0.62, 7, 1.7, 0.4, slate);
    }
  },
  // Two long houses of glass with beans in them, and lamps over the beans.
  greenhouse({ p }) {
    floor(p);
    for (const s of sides) {
      const x = s * 5.1, r = 4.1;
      p.box(x, 0, 0.9, 2 * r + 0.5, 18.6, 0.9, pale);
      p.box(x, 0, 1.36, 2 * r - 0.3, 17.8, 0.1, 0x2a1d14);
      // Rows of green, higher and brighter in the middle.
      for (let row = -2; row <= 2; row++)
        for (let i = 0; i < 13; i++) {
          const h = 1 + 0.35 * (2 - Math.abs(row)) + 0.3 * Math.abs(Math.sin(i * 2.7 + row * 1.9 + s));
          p.box(x + row * 1.45, -8 + i * 1.34, 1.4 + h / 2, 0.95, 1.05, h, leaf[(i * 2 + row + 8) % 3], i * 0.4 + row, true);
          if ((i * 3 + row * 5 + 40) % 7 === 0) p.box(x + row * 1.45, -8 + i * 1.34, 1.5 + h, 0.4, 0.4, 0.3, 0xffe08a, 0.4, true);
        }
      for (const row of [-1.5, 0, 1.5]) p.box(x + row, 0, r + 0.3 - Math.abs(row) * 0.3, 0.24, 17.2, 0.14, 0xf6d8ff, 0, true);
      for (let i = 0; i <= 7; i++) {
        const y = -9 + (18 * i) / 7;
        let last: XYZ | undefined;
        for (let j = 0; j <= 8; j++) {
          const a = (Math.PI * j) / 8, next: XYZ = [x + Math.cos(a) * r, y, 1.3 + Math.sin(a) * r];
          if (last) p.beam(last, next, 0.13, white);
          last = next;
        }
      }
      for (let j = 1; j < 8; j++) {
        const a = (Math.PI * j) / 8;
        p.beam([x + Math.cos(a) * r, -9, 1.3 + Math.sin(a) * r], [x + Math.cos(a) * r, 9, 1.3 + Math.sin(a) * r], 0.08, pale);
      }
      // Water in, from a tank at the back.
      pipe(p, [[x, 9.2, 1.2], [x, 10.4, 1.2], [0, 10.4, 1.2]], 0.24, 0x4f8fb4);
    }
    p.disc(0, 10, 2.6, 1.6, 4.4, white);
    p.ring(0, 10, 3.6, 1.66, 0.14, cold, true);
    door(p, 0, -6.4, 1.6, 2.3);
    p.box(0, -2.2, 1.8, 2, 8.2, 2.8, pale);
  },
  // The head of a mine: a frame with a wheel on top that never stops, and a belt to the hopper.
  drill(k) {
    const { p, beacon } = k;
    floor(p, 0x4a4238);
    for (const s of sides) {
      p.beam([s * 2.6, -2.4, 0.4], [s * 1.2, -0.6, 15.6], 0.36, yellow);
      p.beam([s * 2.6, 2.6, 0.4], [s * 1.2, 0.6, 15.6], 0.36, yellow);
      p.beam([s * 2, 9.4, 0.4], [s * 1.2, 0.8, 15.2], 0.3, steel);
      for (const z of [3.6, 7.2, 10.8]) {
        const w = 2.6 - (1.4 * z) / 15.4, d = 2.5 - (1.9 * z) / 15.4;
        p.beam([s * w, -d, z], [s * w, d, z], 0.16, steel);
        p.beam([-w, s * d, z], [w, s * d, z], 0.16, steel);
        p.beam([s * w, -d, z], [s * (w - 0.33), d - 0.45, z + 3.6], 0.12, steel);
      }
    }
    p.box(0, 0, 15.6, 4.4, 3, 0.5, slate);
    beacon.sphere(0, 2, 16.5, 0.42, 0.42, 0.42, red, true);
    // The winding house, with a rope to the wheel.
    p.box(0, 9, 2, 6.4, 4, 3.4, pale);
    p.box(0, 9, 3.9, 6.8, 4.4, 0.4, slate);
    p.box(0, 6.94, 2.4, 4.6, 0.1, 1, warm, 0, true);
    p.beam([0.3, 7.4, 3.6], [0.3, 1.6, 17.6], 0.09, dark);
    p.disc(0, 0, 1, 2.4, 1.2, dark);
    p.ring(0, 0, 1.7, 2.3, 0.2, amber, true);
    // The belt, and what comes off it.
    p.beam([-2.4, -2, 2], [-8.4, -5.4, 6.8], 0.3, steel);
    p.beam([-1.8, -3, 2], [-7.8, -6.4, 6.8], 0.3, steel);
    for (let i = 0; i < 7; i++) p.stone(-2.7 - i * 0.86, -2.8 - i * 0.5, 2.5 + i * 0.7, 0.5, 0x6d5f52);
    p.disc(-9, -6, 3.4, 2.1, 5.2, hull);
    p.disc(-9, -6, 6.2, 2.5, 0.6, yellow);
    for (let i = 0; i < 16; i++) p.stone(4.5 + 2.6 * Math.cos(i * 2.4) * Math.sqrt(i / 16), -6.4 + 2.6 * Math.sin(i * 2.4) * Math.sqrt(i / 16), 2 - 1.5 * Math.sqrt(i / 16), 0.9, [0x6d5f52, 0x857566, 0x57493e][i % 3]);
    post(p, 8.6, 1.5, 4.4);
    const wheel = new Parts();
    wheel.beam([-0.22, 0, 0], [0.22, 0, 0], 2.3, slate, false, true);
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6;
      wheel.beam([0, 0, 0], [0, Math.cos(a) * 2.5, Math.sin(a) * 2.5], 0.3, i % 3 ? pale : yellow);
      wheel.beam([-0.3, Math.cos(a) * 2.2, Math.sin(a) * 2.2], [0.3, Math.cos(a) * 2.2, Math.sin(a) * 2.2], 0.42, pale);
    }
    k.turns = { parts: wheel, at: [0, 0, 17.8], axis: 'x', speed: 1.5 };
  },
  // A tall column, and round tanks with frost on them.
  still({ p, beacon, ember }) {
    floor(p);
    p.disc(0, 4.2, 8.4, 1.7, 16, white);
    for (let i = 0; i < 6; i++) p.disc(0, 4.2, 2 + i * 2.5, 1.9, 0.5, i % 2 ? copper : steel);
    p.sphere(0, 4.2, 16.4, 1.7, 1.7, 1.2, steel);
    beacon.sphere(0, 4.2, 17.9, 0.4, 0.4, 0.4, red, true);
    for (let i = 0; i < 6; i++) p.box(0, 2.42, 3.2 + i * 2.5, 0.8, 0.12, 0.5, cold, 0, true);
    for (const [x, y] of [[-6.4, -2.6], [6.4, -2.6], [0, -6.2]]) {
      p.sphere(x, y, 4.8, 3.3, 3.3, 3.3, 0xdcebf2);
      p.ring(x, y, 4.8, 3.34, 0.2, 0x55b7d6);
      for (let i = 0; i < 5; i++) p.beam([x + Math.cos(i * 1.257) * 3, y + Math.sin(i * 1.257) * 3, 4.4], [x + Math.cos(i * 1.257) * 3, y + Math.sin(i * 1.257) * 3, 0.4], 0.2, steel);
      p.disc(x, y, 8.2, 0.7, 0.5, slate);
      ember.ring(x, y, 1, 2.3, 0.14, cold, true);
      pipe(p, [[x, y, 8.3], [x * 0.5, y * 0.5 + 2, 10.4], [0, 3, 10.4]], 0.24, pale);
    }
    p.box(7.4, 5.4, 1.8, 4, 5, 2.8, pale);
    p.box(5.36, 5.4, 2, 0.1, 3.4, 0.9, mint, 0, true);
    pipe(p, [[5.4, 7, 1.2], [1.4, 5, 1.2]], 0.36, copper);
    pipe(p, [[-1.4, 5.2, 1.4], [-6, 6.6, 1.4], [-6.4, -0.4, 1.4]], 0.3, 0x4f8fb4);
  },
  // A furnace that glows from every gap, and a run of metal cooling in its moulds.
  smelter({ p, beacon, ember }) {
    floor(p, 0x40352f);
    const y = 3.4;
    p.disc(0, y, 2.2, 5, 3.6, 0x4b3a33);
    ember.disc(0, y, 4.3, 4.5, 0.7, 0xff8a2e, true);
    p.disc(0, y, 6, 4.7, 2.8, slate);
    ember.disc(0, y, 7.7, 4.1, 0.6, 0xff6a1e, true);
    p.disc(0, y, 9.4, 4.2, 3, 0x4b3a33);
    ember.disc(0, y, 11, 3.2, 0.3, 0xffd27a, true);
    for (let i = 0; i < 9; i++) p.radial(0, y, 5.8, 4.9, (TAU * i) / 9, 0.6, 0.6, 10, i % 3 ? steel : yellow);
    p.ring(0, y, 11, 4.3, 0.34, steel);
    // Melted metal runs out to the front and cools on its way along the row.
    p.box(0, -3.6, 1, 2.2, 5.4, 1.2, slate);
    ember.box(0, -3.5, 1.64, 1.1, 5.6, 0.16, 0xffb648, 0, true);
    p.box(0, -7.6, 0.9, 17, 3.2, 1, slate);
    for (let i = 0; i < 9; i++) ember.box(-7.2 + i * 1.8, -7.6, 1.5, 1.2, 2.4, 0.3, [0x6b2415, 0x9c3517, 0xd9561d, 0xff8f33, 0xffc860, 0xff8f33, 0xd9561d, 0x9c3517, 0x6b2415][i], 0, true);
    // The crane that lifts the ladle.
    for (const s of sides) p.beam([s * 8.4, -1, 0.4], [s * 8.4, -1, 9], 0.4, yellow);
    p.beam([-8.8, -1, 9], [8.8, -1, 9], 0.5, yellow);
    p.box(4.6, -1, 8.6, 1.8, 1.8, 1, slate);
    p.beam([4.6, -1, 8], [4.6, -1, 5.6], 0.09, dark);
    p.disc(4.6, -1, 4.8, 1.3, 1.9, slate);
    ember.disc(4.6, -1, 5.8, 1.05, 0.12, 0xffc860, true);
    beacon.sphere(8.4, -1, 9.9, 0.4, 0.4, 0.4, red, true);
    for (let i = 0; i < 6; i++) p.box(-8.2 + (i % 3) * 1.5, 7.4 + Math.floor(i / 3) * 1.4, 1, 1.3, 1.1, 1.1, [0xb4bec8, 0x9ba7b3, 0xc9d2da][i % 3]);
  },
  // A long drum that turns on its rollers with a fire in its mouth, and tiles stacked before it.
  kiln(k) {
    const { p, ember } = k;
    floor(p, 0x463a33);
    for (const x of [-5.6, 0, 5.6]) {
      p.box(x, 2, 1.4 + (x + 6) * 0.07, 1.6, 5.4, 2.2 + (x + 6) * 0.14, slate);
      for (const s of sides) p.beam([x - 0.7, 2 + s * 1.9, 2.9 + (x + 6) * 0.14], [x + 0.7, 2 + s * 1.9, 2.9 + (x + 6) * 0.14], 0.6, steel, false, true);
    }
    // The fire house at its low end, and the hopper at the high one.
    p.box(-10, 2, 3.4, 3, 6.4, 6, brick);
    p.box(-10, 2, 6.7, 3.6, 7, 0.6, slate);
    ember.box(-10, -1.3, 3.2, 1.8, 0.14, 2.4, 0xff8a2e, 0, true);
    ember.box(-8.42, 2, 4.4, 0.14, 2.8, 2.8, 0xffb648, 0, true);
    p.box(10, 2, 5, 2.6, 5, 9, hull);
    p.disc(10, 2, 10.4, 2.2, 1.8, yellow);
    p.box(10, -0.56, 6.4, 1.4, 0.1, 2.4, warm, 0, true);
    for (let i = 0; i < 15; i++) {
      const col = i % 5, row = Math.floor(i / 5);
      for (let j = 0; j < 3 + ((i * 7) % 3); j++) p.box(-6.4 + col * 3.1, -4.6 - row * 2.3, 0.7 + j * 0.44, 2.2, 1.7, 0.36, [0xefe6d6, 0xd9c7ac, 0xf6f1e8][(i + j) % 3]);
    }
    post(p, 8.8, -6.4, 3.8);
    post(p, -9, -6, 3.8);
    const drum = new Parts();
    drum.beam([-8, 0, 0], [8, 0, 0], 2.1, 0xb98a68, false, true);
    for (const x of [-5.6, 0, 5.6]) drum.beam([x - 0.45, 0, 0], [x + 0.45, 0, 0], 2.34, steel, false, true);
    // A seam along it, or nobody would see it turn.
    for (let i = 0; i < 4; i++) for (const x of [-2.8, 2.8, 7]) drum.beam([x - 1.9, Math.cos(i * 1.571) * 2.12, Math.sin(i * 1.571) * 2.12], [x + 0.6, Math.cos(i * 1.571) * 2.12, Math.sin(i * 1.571) * 2.12], 0.2, i ? dark : yellow);
    k.turns = { parts: drum, at: [0, 2, 5], axis: 'x', speed: 0.9 };
  },
  // A hall with a roof like a saw, a torch at work behind the glass, and what it made before the door.
  workshop({ p, spark, beacon }) {
    floor(p);
    p.box(0, 3, 3.4, 20, 11, 6, pale);
    p.box(0, 3, 0.9, 20.4, 11.4, 1, hull);
    for (let i = 0; i < 4; i++) {
      const x = -7.5 + i * 5;
      p.box(x + 1.5, 3, 7.1, 2, 11, 1.4, steel);
      p.beam([x - 2.3, 3, 6.5], [x + 2.3, 3, 8.3], 0.3, hull);
      p.box(x + 2.38, 3, 7.5, 0.34, 11.2, 1.9, slate);
      p.box(x + 2.58, 3, 7.5, 0.1, 10.2, 1.3, cold, 0, true);
    }
    // The big door stands half open.
    p.box(-4, -2.62, 3, 7.4, 0.3, 4.8, slate);
    p.box(-4, -2.8, 2.8, 6.4, 0.1, 4.4, 0xc98a3e, 0, true);
    for (const [x, h] of [[-6, 2], [-3.6, 3.2], [-1.8, 1.5]]) p.box(x, -2.9, 0.6 + h / 2, 1.3, 0.1, h, dark);
    spark.box(-5, -2.98, 2.9, 1.5, 0.1, 1.5, 0xd6f4ff, 0, true);
    spark.box(5, -2.84, 3.6, 6.6, 0.12, 1.3, 0xbfe9ff, 0, true);
    p.box(5, -2.56, 3.6, 7, 0.2, 1.8, slate);
    for (let i = 0; i < 4; i++) p.box(2.6 + i * 1.6, -2.7, 3.6, 1.3, 0.1, 1.4, i % 3 ? warm : 0x6a5030, 0, true);
    // A jib over the yard, and machines on their way out.
    p.beam([8.8, -4.4, 0.4], [8.8, -4.4, 10.4], 0.36, yellow);
    p.beam([8.8, -4.4, 10.2], [0.6, -7.4, 10.2], 0.3, yellow);
    p.beam([8.8, -4.4, 12], [3.4, -6.4, 10.4], 0.1, steel);
    p.beam([1.6, -7, 10], [1.6, -7, 4.2], 0.08, dark);
    p.box(1.6, -7, 3.2, 2.8, 2, 1.9, copper, 0.3);
    beacon.sphere(8.8, -4.4, 12.2, 0.4, 0.4, 0.4, red, true);
    for (const [x, y, a] of [[-7.6, -6.6, 0.2], [-4, -8.2, -0.3], [5.6, -8, 0.5]]) {
      p.box(x, y, 1.5, 2.6, 2, 1.9, [yellow, steel, mint][Math.round(x + 8) % 3], a);
      p.disc(x, y, 2.7, 0.7, 0.5, slate);
    }
  },
};
/** Works nobody here has a drawing of: a plain house with a door, windows and a mast. */
function plain({ p, beacon }: Kit) {
  floor(p);
  p.box(0, 1, 3.4, 15, 9, 5.8, pale);
  p.box(0, 1, 6.6, 15.6, 9.6, 0.6, slate);
  p.box(0, 1, 1, 15.5, 9.5, 1, hull);
  p.box(0, -3.58, 4, 13.4, 0.2, 1.6, dark);
  for (let i = 0; i < 7; i++) p.box(-5.7 + i * 1.9, -3.72, 4, 1.3, 0.1, 1.1, panes[i], 0, true);
  p.disc(3.6, 2, 7.6, 2.3, 1.6, steel);
  p.ring(3.6, 2, 7.6, 2.4, 0.16, mint, true);
  for (const s of sides) tank(p, s * 9.6, 2.6, 4.4, 1.4, yellow, 0.4);
  p.beam([-4, 3, 6.6], [-4, 3, 13], 0.16, steel);
  beacon.sphere(-4, 3, 13.3, 0.4, 0.4, 0.4, red, true);
  door(p, 0, -4.2, 2.4, 2.5);
  post(p, 6, -8, 3.6);
}
/** Poles and planks round what goes up, a crane, and light to work by. */
function scaffold({ p, spark, beacon }: Kit) {
  const w = 10.4, h = 16;
  for (const x of [-w, 0, w])
    for (const y of [-w * 0.8, w * 0.8]) {
      p.beam([x, y, 0.2], [x, y, h], 0.2, yellow);
      for (const z of [4, 8, 12]) p.box(x, y, z, 0.7, 0.7, 0.3, steel);
    }
  for (const z of [4, 8, 12, 15.6]) {
    for (const s of sides) {
      p.beam([-w, s * w * 0.8, z], [w, s * w * 0.8, z], 0.14, steel);
      p.beam([s * w, -w * 0.8, z], [s * w, w * 0.8, z], 0.14, steel);
      if (z < 15) p.box(0, s * (w * 0.8 + 0.7), z - 0.2, 2 * w, 1.3, 0.16, 0x8a6b44);
    }
  }
  for (const s of sides) for (const t of sides) p.beam([0, s * w * 0.8, 4 + 4 * t], [t * w, s * w * 0.8, 8 + 4 * t], 0.1, steel);
  // Lamps on the corners, turned to the work.
  for (const s of sides)
    for (const t of sides) {
      p.box(s * w, t * w * 0.8, h + 0.6, 1.5, 1.5, 1.2, slate);
      p.box(s * (w - 0.8), t * (w * 0.8 - 0.3), h + 0.5, 0.2, 1.2, 0.9, 0xfff8e2, 0, true);
      p.box(s * (w - 0.3), t * (w * 0.8 - 0.8), h + 0.5, 1.2, 0.2, 0.9, 0xfff8e2, 0, true);
    }
  p.beam([w, w * 0.8, h], [w, w * 0.8, h + 4.6], 0.3, yellow);
  p.beam([w + 2, w * 0.8 + 1.4, h + 4.4], [-2, -w * 0.5, h + 4.4], 0.26, yellow);
  p.beam([0, -w * 0.38, h + 4.2], [0, -w * 0.38, 9], 0.08, dark);
  p.box(0, -w * 0.38, 8.2, 3, 1.8, 1.4, pale, 0.4);
  beacon.sphere(w, w * 0.8, h + 5, 0.44, 0.44, 0.44, red, true);
  for (const [x, y, z] of [[-4, -w * 0.72, 6], [5, -w * 0.7, 3], [1, 0, 9]]) spark.sphere(x, y, z, 0.7, 0.7, 0.7, 0xdff6ff, true);
}
/** A place that is measured out, and waits for its parts. */
function stakes({ p, beacon }: Kit) {
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6, x = Math.cos(a) * 10.5, y = Math.sin(a) * 10.5;
    p.beam([x, y, -1], [x, y, 2.6], 0.14, yellow);
    beacon.box(x, y, 2.8, 0.5, 0.5, 0.4, amber, 0, true);
    p.beam([x, y, 2], [Math.cos(a + TAU / 6) * 10.5, Math.sin(a + TAU / 6) * 10.5, 2], 0.05, pale);
  }
}

/** Finished works, made once for all bases and dropped with the last of them. */
const made = new Map<string, { kit: Kit; parts: [Group, Beat][]; turns?: Group }>();
let users = 0;
function works(id: string) {
  let found = made.get(id);
  if (!found) {
    const k = kit();
    (id === '+scaffold' ? scaffold : id === '+stakes' ? stakes : shapes[id] ?? plain)(k);
    found = {
      kit: k,
      parts: [[k.p.build(id), 'steady'], ...(['beacon', 'ember', 'spark', 'sun'] as const).map((beat): [Group, Beat] => [k[beat].build(id + ' ' + beat), beat])],
      turns: k.turns?.parts.build(id + ' turning'),
    };
    made.set(id, found);
  }
  return found;
}
/** The works of a bay as they stand in the yard, for a picture or a test. */
export const worksOf = (id: string) => works(shapes[id] ? id : '+plain');
/** The kinds of bay that have a drawing of their own here. The slip has its own file. */
export const drawn = Object.keys(shapes);

/** Where something on a plot stands: front to -Y, and out of the ground is up. */
export function standOn(plot: Plot, scale: number, m = new Matrix4()) {
  const y = new Vector3(...plot.front).negate(), z = new Vector3(...plot.up), x = new Vector3().crossVectors(y, z);
  return m.makeBasis(x, y, z).scale(new Vector3(scale, scale, scale)).setPosition(...plot.at);
}

// ── The whole of it ────────────────────────────────────────────────────

export const FERRIES = 5;
/** Where a ferry of a town is, so far round her lane. There are two, one over the other, higher than any works and before the place of the tug. */
export function ferryAt(form: Pick<RockForm, 'half' | 'top'>, i: number, seconds: number, out = new Vector3()) {
  const a = (i / FERRIES) * TAU + seconds * (i % 2 ? 0.075 : 0.09), low = i % 2;
  return out.set(Math.sin(a) * Math.min(low ? 62 : 50, form.half[0] * 0.7), -49 - Math.cos(a) * 12, form.top + (low ? 26 : 35) + 1.5 * Math.sin(2 * a));
}
function ferry() {
  const p = new Parts();
  p.box(0, 0, 0, 5, 2.2, 1.9, white);
  p.box(0.2, 0, 1.1, 3.6, 1.8, 0.5, 0x219aa4);
  p.box(-3, 0, 0, 1.2, 2.6, 2.1, slate);
  for (const s of sides) {
    p.beam([-2.6, s * 1.7, -0.3], [1.6, s * 1.7, -0.3], 0.4, hull);
    p.box(0.3, s * 1.13, 0.2, 3.2, 0.1, 0.7, warm, 0, true);
    p.box(-1.4, s * 2.1, -0.2, 0.4, 0.2, 0.4, s > 0 ? 0x66e69a : red, 0, true);
    p.disc(-3.7, s * 0.7, 0, 0.5, 0.5, 0x9fe8ff, true);
  }
  p.box(2.56, 0, 0.3, 0.12, 1.7, 0.9, cold, 0, true);
  return p.build('Ferry');
}

/**
 * The base on one rock. `set` says what there is and how it stands, and bakes it again when that changed.
 * `turn` is called for every picture.
 */
export function makeBase(form: RockForm, on: readonly Plot[], scale: number) {
  users++;
  const root = new Group(), lamps = liveLamps(), skin = new MeshStandardMaterial({ vertexColors: true, metalness: 0.26, roughness: 0.64 });
  root.name = 'Base';
  // Mirrors are pale and smooth, and throw back a little of the sky.
  const glass = new MeshStandardMaterial({ color: 0xe2f1ff, metalness: 0.12, roughness: 0.24, emissive: 0x16304c });
  const plate = new Parts();
  plate.box(0, 0, 0, 3.1, 2.3, 0.18, white);
  const plateModel = plate.build('Mirror'), plateMesh = plateModel.children[0] as Mesh;
  (plateMesh.material as MeshStandardMaterial).dispose();
  let meshes: Mesh[] = [], movers: { mesh: Mesh; axis: 'x' | 'y'; speed: number; runs: boolean }[] = [], mirrors: InstancedMesh | undefined, mirrorsAt: { at: Vector3; up: Vector3; head: Vector3 }[] = [], key = '';
  let crowd: InstancedMesh[] = [];
  const facing = new Vector3(2, 0, 0), q = new Quaternion(), m = new Matrix4(), one = new Vector3(), v = new Vector3(), w = new Vector3(), Z = new Vector3(0, 0, 1), box = new Object3D();
  const clear = () => {
    for (const mesh of meshes) mesh.removeFromParent(), mesh.geometry.dispose();
    for (const mover of movers) mover.mesh.removeFromParent();
    mirrors?.removeFromParent();
    mirrors?.dispose();
    for (const mesh of crowd) mesh.removeFromParent(), mesh.dispose();
    [meshes, movers, mirrors, mirrorsAt, crowd] = [[], [], undefined, [], []];
  };
  /** A line over the ground from the rig to the works, with a lamp half way. */
  function line(p: Parts, plot: Plot, lit: boolean) {
    const from: V3 = [Math.sin(plot.way) * (PAD - 11), -Math.cos(plot.way) * (PAD - 11), form.top], to = plot.at;
    const gap = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]), n = Math.max(3, Math.round(gap / 5)), path: XYZ[] = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * (1 - (plot.r * 0.9) / gap), g = groundAt(form, [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t]);
      path.push([g[0], g[1], g[2] + 0.5]);
    }
    for (const side of sides) pipe(p, path.map(([x, y, z]): XYZ => [x + side * 0.7 * Math.cos(plot.way), y + side * 0.7 * Math.sin(plot.way), z]), 0.26, side > 0 ? pale : copper);
    for (const [x, y, z] of path) p.box(x, y, z - 0.3, 2, 2, 0.5, slate, plot.way);
    const [x, y, z] = path[Math.ceil(n / 2)], px = x + 2.2 * Math.cos(plot.way), py = y + 2.2 * Math.sin(plot.way);
    p.beam([px, py, z - 1], [px, py, z + 4.4], 0.14, steel);
    p.box(px, py, z + 4.6, 1, 1, 0.3, slate);
    if (lit) p.box(px, py, z + 4.36, 0.8, 0.8, 0.16, lamp, 0, true);
  }
  /** The name of a town, in lights on the slope before it. */
  function sign(name: string) {
    const { bars, wide } = nameBars(name), p = new Parts();
    if (!bars.length) return p;
    const cell = Math.min(1.5, (1.25 * form.half[0]) / wide, 74 / wide) * Math.max(0.7, scale), high = 5 * cell;
    const at = walk(form, 0, on.length > 5 ? 50 : 15), foot = at[2] + 1.6, y = at[1] - 1;
    for (const [x, up, w, h] of bars) p.box(x * cell, y - 0.5, foot + high / 2 + up * cell, w * cell * 0.94, 0.34, h * cell * 0.94, 0xffdf9c, 0, true);
    const half = (wide * cell) / 2 + cell;
    for (const z of [foot - 0.5, foot + high + 0.5]) p.beam([-half, y, z], [half, y, z], 0.2, steel);
    for (let i = 0, n = Math.max(2, Math.round(half / 5)); i <= n; i++) {
      const x = -half + (2 * half * i) / n, g = groundAt(form, [x, y, at[2]]);
      p.beam([x, y + 0.2, foot + high + 0.5], [x, y + 0.2, Math.min(g[2], foot) - 3], 0.22, slate);
      p.beam([x, y + 0.2, foot + high * 0.8], [x, y + 4.4, Math.min(groundAt(form, [x, y + 4.4, at[2]])[2], foot + 2) - 1], 0.14, slate);
    }
    return p;
  }
  function bake(look: BaseLook) {
    clear();
    const yard = new Yard(), none = new Matrix4(), lines = new Parts();
    const fields: Matrix4[] = [];
    look.bays.forEach((bay, i) => {
      const plot = bay.plot === undefined ? undefined : on[bay.plot];
      if (!plot || bay.id === 'slip') return;
      const at = standOn(plot, scale), phase = (i * 0.37) % 1;
      const put = (id: string, o: { level?: number; below?: number } = {}) => {
        for (const [group, beat] of works(id).parts) yard.add(group, at, { ...o, beat: beats[beat] + (beat === 'steady' ? 0 : phase) });
      };
      if (bay.state === 'waits') return put('+stakes');
      if (bay.state === 'cut') {
        put('+scaffold');
        // It goes up inside the poles, and has no light of its own yet.
        return put(shapes[bay.id] ? bay.id : '+plain', { level: 0, below: 1 + 17 * steps(bay.share) });
      }
      const runs = bay.state === 'runs', id = shapes[bay.id] ? bay.id : '+plain', { kit: k, turns } = works(id);
      put(id, { level: runs ? 1 : 0.035 });
      line(lines, plot, runs);
      if (turns && k.turns) {
        const mesh = new Mesh((turns.children[0] as Mesh).geometry, skin), holder = new Group();
        holder.applyMatrix4(at);
        mesh.position.set(...k.turns.at);
        mesh.castShadow = mesh.receiveShadow = true;
        holder.add(mesh);
        root.add(holder);
        movers.push({ mesh, axis: k.turns.axis, speed: k.turns.speed, runs });
      }
      if (bay.id === 'sun') fields.push(at);
    });
    yard.add(lines.build('Lines'), none);
    if (look.town) {
      yard.add(sign(look.name ?? '').build('Name'), none);
      // A mast with a light on both sides of it, for whoever comes in.
      const masts = new Parts(), tips = new Parts();
      for (const s of sides) {
        const [x, y, z] = groundAt(form, [s * (PAD - 2), PAD + 4, form.top]);
        masts.beam([x, y, z - 2], [x, y, z + 25], 0.3, pale);
        for (const h of [6, 12, 18]) masts.beam([x, y, z + h], [x + s * 5, y + 3, z - 1], 0.07, steel);
        for (const h of [25.4, 16, 8]) tips.sphere(x, y, z + h, h > 20 ? 0.8 : 0.5, h > 20 ? 0.8 : 0.5, h > 20 ? 0.8 : 0.5, h > 20 ? 0xffffff : red, true);
      }
      yard.add(masts.build('Masts'), none);
      yard.add(tips.build('Mast lights'), none, { beat: beats.beacon + 0.1 });
      crowd = (ferry().children as Mesh[]).map((part) => {
        const mesh = new InstancedMesh(part.geometry, part.material instanceof MeshBasicMaterial ? part.material : skin, FERRIES);
        mesh.name = 'Ferries';
        mesh.frustumCulled = false;
        root.add(mesh);
        return mesh;
      });
    }
    meshes = yard.build('Works', skin, lamps.material);
    root.add(...meshes);
    if (fields.length) {
      mirrors = new InstancedMesh(plateMesh.geometry, glass, fields.length * mirrorSpots.length);
      mirrors.name = 'Mirrors';
      mirrors.castShadow = mirrors.receiveShadow = true;
      for (const at of fields) {
        const up = new Vector3().setFromMatrixColumn(at, 2).normalize(), head = new Vector3(...RECEIVER).applyMatrix4(at);
        for (const [x, y] of mirrorSpots) mirrorsAt.push({ at: new Vector3(x, y, 2.3).applyMatrix4(at), up, head });
      }
      facing.set(2, 0, 0);
      root.add(mirrors);
    }
  }
  return {
    root,
    /** What can be tapped. */
    get solid(): Mesh[] { return mirrors ? [meshes[0], mirrors] : meshes.slice(0, 1); },
    set(look: BaseLook) {
      const next = keyOf(look);
      if (next === key) return false;
      key = next;
      bake(look);
      return true;
    },
    /** `seconds` stands still for who wants no movement. `sun` is the way to it, and `day` how much of it there is. */
    turn(seconds: number, sun: Vector3, day: number, calm: boolean) {
      lamps.uniforms.clock.value = seconds;
      lamps.uniforms.calm.value = calm ? 1 : 0;
      lamps.uniforms.day.value = day;
      for (const mover of movers) if (mover.runs) mover.mesh.rotation[mover.axis] = seconds * mover.speed;
      if (mirrors && facing.distanceToSquared(sun) > 2e-5) {
        facing.copy(sun);
        mirrorsAt.forEach(({ at, up, head }, i) => {
          // Half way between the sun and the tower. With no sun they lie flat.
          v.copy(head).sub(at).normalize().add(sun).normalize();
          if (sun.dot(up) < 0.02) v.copy(up);
          box.position.copy(at);
          box.up.copy(up);
          q.setFromUnitVectors(Z, v);
          mirrors!.setMatrixAt(i, m.compose(at, q, one.setScalar(scale)));
        });
        mirrors.instanceMatrix.needsUpdate = true;
        mirrors.computeBoundingSphere();
      }
      if (crowd.length) {
        for (let i = 0; i < FERRIES; i++) {
          ferryAt(form, i, seconds, v);
          ferryAt(form, i, seconds + 0.5, w).sub(v);
          q.setFromAxisAngle(Z, Math.atan2(w.y, w.x));
          m.compose(v, q, one.setScalar(0.8));
          for (const mesh of crowd) mesh.setMatrixAt(i, m);
        }
        for (const mesh of crowd) mesh.instanceMatrix.needsUpdate = true;
      }
    },
    lamps, skin,
    dispose() {
      clear();
      root.removeFromParent();
      plateMesh.geometry.dispose();
      for (const thing of [lamps.material, skin, glass]) thing.dispose();
      if (!--users) {
        for (const { parts, turns } of made.values())
          for (const group of [...parts.map(([g]) => g), ...(turns ? [turns] : [])]) group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(), (o.material as MeshStandardMaterial).dispose(); });
        made.clear();
      }
    },
  };
}
export type Base = ReturnType<typeof makeBase>;
/** What goes up, goes up in so many steps. */
const steps = (share: number) => Math.floor(share * 8) / 8;
const keyOf = (look: BaseLook) => look.bays.map((b: BayLook) => [b.id, b.plot, b.state, b.state === 'cut' ? steps(b.share) : ''].join()).join(';') + '|' + (look.town ? look.name : '');
