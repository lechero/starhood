import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, InstancedMesh, Points, Vector3, type Material } from 'three';
import { hasModule, type Port } from '../../lib/flight/ship-stations';
import type { P } from '../station-kit';
import type { CompanyCraft } from './company-craft';
import type { Gaze } from './company-places';
import { lampCloud, writer } from './fresh-buffer';
import { lampMaterial } from './point-traffic';

// The hands of a port. Tugs bring pods from a raft to a ship of ours that
// loads, and see her out when she leaves. Trains of pods go by, more of them
// where more of our lines call, and in our colour. In a yard the torches spit.
// All of it is three draws: the pods, the tugs and the lights.

/** Where the trains go by: along the whole lane, past the side the captain looks at. Nobody else ever comes there. */
export const tracks: Record<Gaze, readonly [y: number, z: number]> = { low: [120, -80], high: [140, -40], lee: [120, -60], under: [-80, 200] };
/** Half the length of a track, the pods of a train, the metres between two of them, and metres a second. */
export const TRACK = 3600, CARS = 9, PITCH = 13.6;
const SPEED = 46, MOST_TRAINS = 4, MOST_SHIPS = 12, RAFT = 12, DAY = 86_400;
/** A hull wider or deeper than this leaves no room in her lane for a tug beside her. */
const ROOM = [165, 96] as const;
const teal = new Color(0x1b8d88), pearl = new Color(0xdfe6e2), others = [0x8f98a3, 0xa9603a, 0x6f7f8f, 0xb99a5a].map((c) => new Color(c));

type Box = [x: number, y: number, z: number, w: number, d: number, h: number, tone: number, glow?: number];
/** Boxes and round things as one shape, with what the finish of the hulls asks for. */
function joined(boxes: Box[], drums: [...Box, 'x' | 'z'][] = []) {
  const xyz: number[] = [], normal: number[] = [], rgb: number[] = [], lit: number[] = [], index: number[] = [], ink = new Color();
  const put = (g: BufferGeometry, [x, y, z, , , , tone, glow = 0]: Box) => {
    const p = g.attributes.position, n = g.attributes.normal, base = xyz.length / 3;
    ink.setHex(tone);
    for (let i = 0; i < p.count; i++) {
      xyz.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      rgb.push(ink.r, ink.g, ink.b);
      lit.push(glow);
    }
    for (const i of g.index!.array) index.push(base + i);
    g.dispose();
  };
  for (const box of boxes) put(new BoxGeometry(box[3], box[4], box[5]), box);
  for (const [x, y, z, w, d, h, tone, glow, way] of drums) {
    const g = new CylinderGeometry(w / 2, d / 2, h, 12);
    put(way === 'x' ? g.rotateZ(-Math.PI / 2) : g.rotateX(Math.PI / 2), [x, y, z, w, d, h, tone, glow]);
  }
  const g = new BufferGeometry();
  for (const [name, list, size] of [['position', xyz, 3], ['normal', normal, 3], ['color', rgb, 3], ['glow', lit, 1]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  g.setIndex(index);
  return g;
}
/** A freight pod, along x. White where it takes the colour of whoever owns it. */
export function podShape() {
  const frame = 0x3a4653, boxes: Box[] = [[0, 0, 0, 11, 4.6, 4.6, 0xffffff]];
  for (const x of [-5.4, -1.8, 1.8, 5.4]) boxes.push([x, 0, 0, 0.7, 5, 5, frame]);
  for (const y of [-2.35, 2.35]) for (const z of [-2.35, 2.35]) boxes.push([0, y, z, 11.4, 0.5, 0.5, frame]);
  boxes.push([5.8, 0, 0, 0.4, 2.6, 0.5, 0xffd79a, 1.4], [-5.8, 0, 1.2, 0.3, 0.6, 0.6, 0xff6a4c, 1.4]);
  return joined(boxes);
}
/** The tug that pushes one: a cab, two arms ahead of it, and a bell at each corner. */
export function tugShape() {
  const coat = 0xf2b33c, steel = 0x8d9dae, dark = 0x1c2732;
  return joined(
    [
      [0, 0, 0, 5.6, 4.2, 3, coat], [0.4, 0, 1.9, 3.2, 3, 1.5, coat], [2.1, 0, 2, 0.3, 2.6, 1, 0x9fe8ff, 0.9], [0.4, 1.55, 2, 2.2, 0.2, 0.9, 0x9fe8ff, 0.7], [0.4, -1.55, 2, 2.2, 0.2, 0.9, 0x9fe8ff, 0.7],
      [-3, 0, 0, 0.8, 5.4, 3.8, dark], [0, 2.3, -0.4, 3.6, 0.6, 1.8, 0x1b8d88], [0, -2.3, -0.4, 3.6, 0.6, 1.8, 0x1b8d88],
      [4.6, 1.9, 0, 4.4, 0.5, 0.7, steel], [4.6, -1.9, 0, 4.4, 0.5, 0.7, steel], [6.7, 1.5, 0, 0.5, 1.2, 1.5, dark], [6.7, -1.5, 0, 0.5, 1.2, 1.5, dark],
      [2.9, 0, -0.7, 0.3, 1.6, 0.6, 0xfff0cf, 1.6],
    ],
    [2.1, -2.1].flatMap((y) => [1.3, -1.3].map((z): [...Box, 'x'] => [-4, y, z, 0.7, 1.5, 1.6, steel, 0, 'x'])),
  );
}

/** Places for torches on the works of a station: a few metres over a plate that stands still, the same every time. */
export function torches(geometry: BufferGeometry, many: number): P[] {
  const p = geometry.getAttribute('position'), turns = geometry.getAttribute('turns'), index = geometry.index!, out: P[] = [], [a, b, c] = [new Vector3(), new Vector3(), new Vector3()], up = new Vector3();
  for (let i = 0; i < 2000 && out.length < many; i++) {
    const k = 3 * Math.floor(((Math.abs(Math.sin(i * 78.233 + 4.1) * 43758.5453) % 1) * index.count) / 3);
    if (turns?.getX(index.getX(k))) continue;
    a.fromBufferAttribute(p, index.getX(k));
    b.fromBufferAttribute(p, index.getX(k + 1));
    c.fromBufferAttribute(p, index.getX(k + 2));
    up.copy(b).sub(a).cross(c.sub(a));
    if (up.length() < 12) continue;
    up.normalize();
    // Out of the plate is away from the shaft, which runs along y.
    a.fromBufferAttribute(p, index.getX(k)).add(b).add(c.fromBufferAttribute(p, index.getX(k + 2))).divideScalar(3);
    if (up.x * a.x + up.z * a.z < 0) up.negate();
    a.addScaledVector(up, 5);
    // Near enough to be seen, and not where the captain's own ship lies.
    if (Math.abs(a.x) > 620 || a.y < 90 || a.y > 900) continue;
    if (out.every((o) => Math.hypot(o[0] - a.x, o[1] - a.y, o[2] - a.z) > 40)) out.push([a.x, a.y, a.z]);
  }
  return out;
}
const yards = ['slips', 'cradle', 'frame', 'cutters', 'gantry'] as const;
/** How many torches burn at a station: many in a yard, and two or three anywhere else. */
export const torchesAt = (port: Port) => (yards.some((part) => hasModule(port, part)) ? 16 : 3);

const smooth = (t: number) => t * t * (3 - 2 * t), part = (x: number) => ((x % 1) + 1) % 1;
/** A torch spits for a while and then it is moved. 0 to 1. */
export const spit = (seconds: number, n: number) => (part(seconds * 0.11 + n * 0.37) < 0.6 && part(Math.sin(Math.floor(seconds * 17) * 12.9898 + n * 78.233) * 43758.5453) > 0.4 ? 1 : 0);

export interface Hands {
  craft: CompanyCraft;
  /** Real seconds, for what goes round, and the second the game says it is. */
  seconds: number;
  clock: number;
  dt: number;
  still: boolean;
  /** How many lines of ours call at this port. Left out: no trains here. */
  calls?: number;
  sparks?: readonly P[];
}
export function portHands(paint: Material) {
  const root = new Group();
  root.name = 'Hands of the port';
  const pods = new InstancedMesh(podShape(), paint, MOST_TRAINS * CARS + MOST_SHIPS * (RAFT + 2)), tugs = new InstancedMesh(tugShape(), paint, MOST_TRAINS + MOST_SHIPS * 2);
  const cloud = lampCloud(MOST_TRAINS * 2 + MOST_SHIPS * 2 + 20), light = lampMaterial(), lamps = new Points(cloud.geometry, light);
  pods.setColorAt(0, teal);
  const podsAt = writer(pods.instanceMatrix), podInk = writer(pods.instanceColor!), tugsAt = writer(tugs.instanceMatrix);
  for (const thing of [pods, tugs, lamps]) {
    thing.frustumCulled = false;
    root.add(thing);
  }
  /** How many pods lie in the raft of each ship: they come and go one at a time. */
  const rafts = new Map<string, number>();
  let p = 0, t = 0, l = 0;
  const pod = (x: number, y: number, z: number, tone: Color, k = 1) => {
    if (p >= pods.instanceMatrix.count) return;
    podsAt.place(p, x, y, z, k);
    podInk.put(p++, tone.r, tone.g, tone.b);
  };
  const tug = (x: number, y: number, z: number, k = 1) => {
    if (t < tugs.instanceMatrix.count) tugsAt.place(t++, x, y, z, k);
  };
  const glow = (x: number, y: number, z: number, r: number, g: number, b: number, wide: number) => cloud.put(l++, x, y, z, r, g, b, wide);

  return {
    root,
    clear: () => rafts.clear(),
    update({ craft, seconds, clock, dt, still, calls, sparks = [] }: Hands) {
      p = t = l = 0;
      for (const id of rafts.keys()) if (!craft.craft.has(id)) rafts.delete(id);
      // ── Beside each ship of ours that stands off ──
      for (const [id, { ship, shape, place, rest, now, out, beat }] of craft.craft) {
        if (place.arm || ship.works || shape.wide > ROOM[0] || shape.deck + shape.keel > ROOM[1]) continue;
        const near = Math.min(1, (1 - out) * 8), mid = rest.x + (shape.aft + shape.fore) / 2, low = shape.keel + 14, wide = shape.wide / 2 + 9;
        const want = out > 0 ? 0 : ship.left === undefined ? 4 : Math.ceil(RAFT * Math.max(0, Math.min(1, (ship.left - clock) / DAY)));
        const had = rafts.get(id), lies = had === undefined || still ? want : had + Math.max(-dt * 6, Math.min(dt * 2.5, want - had));
        rafts.set(id, lies);
        for (let i = 0; i < Math.round(lies); i++) pod(mid + ((i % 6) - 2.5) * PITCH, rest.y + (i < 6 ? 3 : -3), rest.z - low, i % 3 === 1 ? pearl : teal);
        // Two tugs, one to each side: out of the raft, round her, to the hatch and back. Once she moves they go along at her flanks.
        const along = smooth(Math.min(1, out / 0.07)), loads = !still && ship.left !== undefined && lies >= 1;
        for (const side of [1, -1]) {
          const u = loads ? part(seconds / 27 + beat + (side > 0 ? 0 : 0.5)) : 0, full = u > 0.08 && u < 0.5;
          const round = loads ? smooth(u < 0.12 ? 0 : u < 0.46 ? (u - 0.12) / 0.34 : u < 0.56 ? 1 : u < 0.92 ? 1 - (u - 0.56) / 0.36 : 0) : 0.35;
          const angle = ((round + (0.86 - round) * along) * Math.PI) / 2, hatch = (shape.fore - shape.aft) * 0.18 * side * round * (1 - along);
          const x = (mid - 16) * (1 - along) + (now.x + shape.aft + (shape.fore - shape.aft) * (side > 0 ? 0.24 : 0.7)) * along + hatch;
          // Round her corner, and not across it.
          const y = now.y + side * (3 + (wide - 3) * Math.sin(angle) ** 0.55), z = now.z - low * Math.max(0, Math.cos(angle)) ** 0.55;
          tug(x, y, z, near || 1e-4);
          if (full && out === 0) pod(x + 13, y, z, side > 0 ? teal : pearl);
          glow(x - 5.5, y, z, 0.35 * near, 0.6 * near, near, still ? 4 : 6 + Math.sin(seconds * 9 + side));
        }
      }
      // ── The trains ──
      if (calls !== undefined && craft.gaze) {
        const [y, z] = tracks[craft.gaze], ours = Math.min(MOST_TRAINS - 1, calls), all = ours + 1;
        for (let i = 0; i < all; i++) {
          const head = part((seconds * SPEED) / (2 * TRACK) + (i - 1) / all + 0.47) * 2 * TRACK - TRACK;
          for (let k = 0; k <= CARS; k++) {
            const x = head - 13 - (k - 1) * PITCH, k1 = Math.max(0, Math.min(1, (TRACK - Math.abs(k ? x : head)) / 400));
            if (!k1) continue;
            if (k) pod(x, y, z, i ? (k % 3 === 2 ? pearl : teal) : others[(k * 7) % 4], k1);
            // The tug of a train pulls: its arms look back to the first pod.
            else tug(head + 2, y, z, k1);
          }
          glow(head + 6, y, z + 2, 1, 0.86, 0.6, 9);
          glow(head - 8 - CARS * PITCH, y, z, 1, 0.25, 0.18, part(seconds / 1.6) < 0.5 || still ? 7 : 2);
        }
      }
      // ── The yard ──
      sparks.forEach(([x, y, z], i) => {
        const on = still ? 0 : spit(seconds, i);
        if (on) glow(x, y, z, 0.78, 0.92, 1.1, 26 + 16 * part(i * 0.61 + seconds * 11));
        else glow(x, y, z, 1, 0.66, 0.3, 8);
      });
      pods.count = p;
      tugs.count = t;
      podsAt.send(p);
      podInk.send(p);
      tugsAt.send(t);
      cloud.send(l);
      pods.visible = p > 0;
      tugs.visible = t > 0;
      lamps.visible = l > 0;
    },
    dispose() {
      for (const mesh of [pods, tugs]) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      cloud.geometry.dispose();
      light.dispose();
    },
  };
}
export type PortHands = ReturnType<typeof portHands>;
