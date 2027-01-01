import { Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, BoxGeometry, Color, Quaternion, Vector3, type Object3D } from 'three';
import { TAU } from '~/lib/astro/constants';
import type { V3 } from '~/lib/uncharted/rock-form';
import type { RoomId } from '~/lib/uncharted/types';
import { Parts, sides, windows, type XYZ } from '../outposts/parts';

// What people bolt to a rock, in metres: the rig with its tower and drill,
// the way into every room, and the pods that stand ready. Each piece is made
// once and shown, moved or lit by the scene it stands in.

const steel = 0x8d9dae,
  slate = 0x33424f,
  hull = 0x5d6f80,
  dark = 0x141d27,
  yellow = 0xe0a02c,
  pale = 0xd5dee6,
  warm = 0xffd39a,
  lamp = 0xfff0cf,
  amber = 0xffa53a,
  cold = 0x9fe8ff,
  red = 0xff5140,
  mint = 0x7df0c2;

/** The lit parts of a piece, dimmed together. */
export function glowOf(root: Object3D) {
  const lit: MeshBasicMaterial[] = [];
  root.traverse((o) => {
    if (o instanceof Mesh && o.material instanceof MeshBasicMaterial) lit.push(o.material);
  });
  return (value: number) => { for (const m of lit) m.color.setScalar(value); };
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Height of the tower's crown over the ground, and how many pieces it goes up in. */
export const TOWER = 40;
const FOOT = 6.4, HEAD = 2.3, SECTIONS = 4, DECK = 2.6;

export function makeRig() {
  const root = new Group();
  root.name = 'Rig';
  const pieces: { group: Group; z: number; fall: number }[] = [];
  const add = (p: Parts, name: string, fall = 34) => {
    const group = p.build(name);
    root.add(group);
    pieces.push({ group, z: 0, fall });
    return group;
  };
  // Four feet pinned to the rock, and the working floor on them.
  const base = new Parts();
  for (const x of sides)
    for (const y of sides) {
      base.disc(x * FOOT, y * FOOT, 0.3, 2.1, 1.1, slate);
      base.disc(x * FOOT, y * FOOT, 1.3, 0.8, 2.2, steel);
      for (let i = 0; i < 4; i++) base.beam([x * FOOT + Math.cos(i * 1.57) * 1.6, y * FOOT + Math.sin(i * 1.57) * 1.6, -1], [x * FOOT + Math.cos(i * 1.57) * 1.6, y * FOOT + Math.sin(i * 1.57) * 1.6, 1.3], 0.16, yellow);
    }
  for (const s of sides) {
    base.box(s * 4.6, 0, DECK, 5.6, 14.8, 0.5, slate);
    base.box(0, s * 4.6, DECK, 3.8, 5.6, 0.5, slate);
    base.box(s * 7.5, 0, DECK + 1.1, 0.12, 14.8, 0.12, yellow);
    base.box(0, s * 7.5, DECK + 1.1, 14.8, 0.12, 0.12, yellow);
    for (const at of [-7, -3.5, 0, 3.5, 7]) {
      base.box(s * 7.5, at, DECK + 0.6, 0.1, 0.1, 1.1, yellow);
      base.box(at, s * 7.5, DECK + 0.6, 0.1, 0.1, 1.1, yellow);
    }
    base.box(s * 7.52, 0, DECK, 0.1, 14.4, 0.16, lamp, 0, true);
    base.box(0, s * 7.52, DECK, 14.4, 0.1, 0.16, lamp, 0, true);
  }
  base.ring(0, 0, 0.6, 2.4, 0.5, yellow);
  base.ring(0, 0, DECK + 0.3, 1.9, 0.18, amber, true);
  // The driller's cabin, and the ladder up to it.
  base.box(5.4, -4.6, DECK + 1.9, 3, 3.6, 3, pale);
  base.box(5.4, -4.6, DECK + 3.5, 3.3, 3.9, 0.3, slate);
  base.box(5.4, -6.42, DECK + 2.3, 2.4, 0.1, 1.2, cold, 0, true);
  base.box(3.88, -4.6, DECK + 2.3, 0.1, 2.6, 1.2, cold, 0, true);
  for (let i = 0; i < 5; i++) base.box(8.4, -3.4, 0.4 + i * 0.5, 0.9, 1.2, 0.08, steel);
  add(base, 'Rig floor', 26);
  // The tower, in sections.
  const span = (TOWER - 5 - DECK) / SECTIONS;
  const half = (z: number) => lerp(FOOT - 0.8, HEAD, (z - DECK) / (TOWER - 5 - DECK));
  for (let i = 0; i < SECTIONS; i++) {
    const p = new Parts();
    const z = DECK + i * span, top = z + span, mid = z + span / 2;
    const a = half(z), b = half(top), c = half(mid);
    for (const x of sides)
      for (const y of sides) p.beam([x * a, y * a, z], [x * b, y * b, top], 0.34, i % 2 ? pale : yellow);
    for (const s of sides) {
      p.beam([-b, s * b, top], [b, s * b, top], 0.2, steel);
      p.beam([s * b, -b, top], [s * b, b, top], 0.2, steel);
      p.beam([-c, s * c, mid], [c, s * c, mid], 0.14, steel);
      p.beam([s * c, -c, mid], [s * c, c, mid], 0.14, steel);
      for (const t of sides) {
        p.beam([t * a, s * a, z], [-t * c, s * c, mid], 0.12, steel);
        p.beam([t * c, s * c, mid], [-t * b, s * b, top], 0.12, steel);
        p.beam([s * a, t * a, z], [s * c, -t * c, mid], 0.12, steel);
        p.beam([s * c, t * c, mid], [s * b, -t * b, top], 0.12, steel);
        p.box(t * (b + 0.24), s * (b + 0.24), top, 0.42, 0.42, 0.42, i === SECTIONS - 1 ? red : lamp, 0, true);
      }
    }
    add(p, 'Rig tower ' + (i + 1));
  }
  // The crown with its wheel, the lamps that light the ground and the crane.
  const crown = new Parts(), at = TOWER - 5;
  crown.box(0, 0, at + 0.4, 6, 6, 0.8, slate);
  crown.box(0, 0, at + 2, 3.2, 1.6, 2.6, yellow);
  crown.beam([0, -1.6, at + 2.6], [0, 1.6, at + 2.6], 1.5, steel, false, true);
  crown.beam([0, 0, at + 3], [0, 0, TOWER + 4], 0.12, steel);
  crown.sphere(0, 0, TOWER + 4.2, 0.5, 0.5, 0.5, red, true);
  for (const s of sides) {
    crown.beam([s * 2.6, -2.9, at + 0.4], [s * 4.4, -4.6, at + 0.6], 0.16, steel);
    crown.box(s * 4.4, -4.8, at + 0.5, 2, 0.6, 1.2, slate, s * 0.3);
    crown.box(s * 4.44, -5.14, at + 0.4, 1.7, 0.1, 0.9, lamp, s * 0.3, true);
  }
  add(crown, 'Rig crown');
  // Cables hold it down: there is no weight here to do it.
  const stays = new Parts();
  for (const x of sides)
    for (const y of sides) {
      stays.beam([x * 2.4, y * 2.4, at], [x * 18, y * 17, 0.6], 0.09, pale);
      stays.box(x * 18, y * 17, 0.4, 1.7, 1.7, 1.3, yellow, 0.6);
      stays.box(x * 18, y * 17, 1.2, 0.7, 0.7, 0.24, red, 0, true);
    }
  // Power: a pack of cells with its fins, and the line to the floor.
  stays.box(-15, 9, 2, 8, 5, 3.6, pale);
  stays.box(-15, 9, 0.2, 9, 6, 0.6, slate);
  for (let i = -4; i <= 4; i++) stays.box(-15 + i * 0.86, 9, 5, 0.12, 4.4, 2.6, slate);
  stays.box(-15, 6.44, 2.4, 6.6, 0.1, 0.4, mint, 0, true);
  stays.beam([-11, 8, 1], [-6, 4, DECK], 0.24, dark, false, true);
  add(stays, 'Rig stays', 14);
  // The drill: a fluted string, and the drive that rides down the tower on it.
  const string = new Parts();
  string.disc(0, 0, 14, 0.42, 34, steel);
  for (let i = 0; i < 68; i++) string.radial(0, 0, -2.6 + i * 0.5, 0.5, i * 0.62, 0.34, 0.5, 0.4, i % 6 ? pale : yellow);
  const drill = string.build('Drill string');
  const riding = new Parts();
  riding.box(0, 0, 0, 3.2, 3.2, 2.6, yellow);
  riding.box(0, 0, 1.9, 2, 2, 1.4, slate);
  for (const s of sides) {
    riding.box(s * 1.64, 0, 0.2, 0.1, 1.8, 0.7, amber, 0, true);
    riding.box(0, s * 1.64, 0.2, 1.8, 0.1, 0.7, amber, 0, true);
    riding.beam([s * 0.6, 0, 2.4], [s * 0.6, 0, 7], 0.07, dark);
  }
  const drive = riding.build('Top drive');
  root.add(drill, drive);
  const glow = glowOf(root);
  /** Put it up: 0 is nothing, 1 is all of it, and every piece comes down from above in its turn. */
  function raise(share: number) {
    root.visible = share > 0;
    const n = pieces.length;
    pieces.forEach((piece, i) => {
      const t = Math.max(0, Math.min(1, share * (n + 0.4) - i));
      piece.group.visible = t > 0;
      piece.group.position.z = piece.fall * (1 - t) ** 2.2;
    });
    drill.visible = drive.visible = share >= 1;
    glow(share >= 1 ? 1 : 0.5);
    // How high the piece that comes down now hangs.
    const now = pieces[Math.min(n - 1, Math.floor(share * (n + 0.4)))];
    return now.group.position.z + Math.min(TOWER, 6 + share * TOWER);
  }
  /** Run the drill: `turn` is how far it has turned, in radians. */
  function run(turn: number) {
    drill.rotation.z = turn;
    // It works down the tower, and comes up for the next length of string faster than it went.
    const beat = (turn / 60) % 1;
    const down = beat < 0.86 ? beat / 0.86 : 1 - (beat - 0.86) / 0.14;
    drive.position.z = lerp(TOWER - 13, DECK + 5, down * down * (3 - 2 * down));
  }
  run(0);
  return { root, raise, run };
}

// ── The rooms, each about its own door: X across, -Y out of the rock, Z up ──

function collar(p: Parts, r: number, tone: number) {
  // A sleeve long enough to reach the rock however rough it is there.
  p.beam([0, -1.5, 0], [0, 12, 0], r, slate, false, true);
  p.beam([0, -2, 0], [0, 0, 0], r * 0.92, tone, false, true);
}
/** Rock sawn flat round a front, with the marks of the saw and the lamps left on its corners. */
function sawn(p: Parts, w: number, h: number, up = 0) {
  p.box(0, 7, up, w, 16, h, 0x2f3840);
  for (let i = 1; i < 7; i++) p.box(0, -1.02, up - h / 2 + (i * h) / 7, w - 1, 0.1, 0.16, 0x1d252c);
  for (const s of sides) {
    p.box((s * w) / 2, -0.6, up, 0.6, 1.4, h + 0.6, 0x56626e);
    p.box(0, -0.6, up + (s * h) / 2, w + 0.6, 1.4, 0.6, 0x56626e);
    for (const t of sides) {
      p.box(s * (w / 2 - 1.3), -1.3, up + t * (h / 2 - 1.2), 1, 0.7, 0.9, slate);
      p.box(s * (w / 2 - 1.3), -1.7, up + t * (h / 2 - 1.2), 0.8, 0.12, 0.7, lamp, 0, true);
    }
  }
}
const shapes: Record<RoomId, (p: Parts) => void> = {
  // The head of the lift: an airlock with a dome, and a gallery over to the rig.
  shaft(p) {
    p.disc(0, 0, 0.2, 7, 2, slate);
    p.disc(0, 0, 2.6, 5.4, 4, pale);
    windows(p, 0, 0, 3.4, 5.46, 16, cold);
    p.sphere(0, 0, 4.6, 5, 5, 3.4, steel);
    p.disc(0, 0, 7.9, 1.6, 0.8, slate);
    p.sphere(0, 0, 8.5, 0.5, 0.5, 0.5, mint, true);
    p.ring(0, 0, 1.4, 6.6, 0.16, mint, true);
    p.box(0, -5.6, 2.2, 3.6, 1.8, 3.6, slate);
    p.box(0, -6.54, 2.1, 2.2, 0.1, 2.6, lamp, 0, true);
    p.beam([-4, 3, 2.4], [-9, 6.4, 2.4], 1.3, pale, false, true);
    for (const t of [0.3, 0.6]) p.beam([lerp(-4, -9, t), lerp(3, 6.4, t), 2.4], [lerp(-4, -9, t + 0.06), lerp(3, 6.4, t + 0.06), 2.4], 1.36, mint, true, true);
  },
  // A shelf to land on, and the hangar behind it.
  dock(p) {
    sawn(p, 42, 27, 4);
    // The lit hall behind, with what stands in it against the light, and its doors run half back.
    p.box(0, -1.3, 5.2, 23.6, 0.3, 11, 0x4a3218, 0, true);
    p.box(0, -1.5, 1.6, 23.6, 0.3, 3.4, 0x7a5322, 0, true);
    for (const [x, h] of [[-4.6, 3.4], [-1.4, 5.2], [2.6, 2.6], [5, 4.2]]) p.box(x, -1.8, h / 2 - 0.4, 2.6, 0.3, h, dark);
    for (const s of sides) {
      p.box(s * 9.4, -2.2, 5.2, 5.6, 0.7, 11.2, hull);
      for (let i = 0; i < 5; i++) p.box(s * 6.9, -2.6, 0.9 + i * 2.2, 0.7, 0.1, 1.1, i % 2 ? yellow : dark);
    }
    for (let i = -3; i <= 3; i++) p.box(i * 3.2, -2.9, 10.3, 1.7, 0.2, 0.4, amber, 0, true);
    for (const s of sides) {
      p.box(s * 13.4, -2, 5, 3, 5, 16, steel);
      p.box(s * 13.4, -4.6, 5, 0.6, 0.2, 13, amber, 0, true);
    }
    p.box(0, -2.4, 13.6, 30, 5, 2, steel);
    p.box(0, -15, -1.6, 32, 26, 1.8, steel);
    p.box(0, -15, -0.66, 30, 24, 0.12, slate);
    p.ring(0, -16, -0.56, 8, 0.24, yellow);
    p.ring(0, -16, -0.54, 8.5, 0.12, lamp, true);
    for (let i = 0; i < 9; i++) p.box(-14 + i * 3.5, -27.6, -0.5, 1, 0.5, 0.4, i % 2 ? red : lamp, 0, true);
    for (const s of sides) {
      for (let i = 0; i < 6; i++) p.box(s * 15.6, -25 + i * 4, -0.5, 0.5, 1, 0.4, lamp, 0, true);
      p.beam([s * 12, -24, -2.4], [s * 9, -1, -13], 0.6, slate);
      p.beam([s * 12, -13, -2.4], [s * 10, -1, -9], 0.5, slate);
    }
  },
  // Two decks of windows in a face that was sawn flat, and a glass house where they grow things.
  quarters(p) {
    sawn(p, 46, 22);
    p.box(0, -0.9, 0, 34.6, 0.6, 11.8, dark);
    for (const z of [-6.2, 0, 6.2]) p.box(0, -1.8, z, 36, 2.4, 0.7, steel);
    for (const s of sides) p.box(s * 17.6, -1.8, 0, 1, 2.4, 12.6, steel);
    const tones = [warm, 0xe3a566, 0xffe3bd, 0x3a2a17, 0xf0b87a, warm, 0x4a3a28, 0xd99a5c];
    for (const z of [-3, 3.1])
      for (let i = -5; i <= 5; i++) {
        // Somebody is asleep behind the dark ones.
        p.box(i * 3.05, -1.3, z, 2, 0.2, 2.5, tones[(i * 5 + (z > 0 ? 3 : 0) + 40) % 8], 0, true);
        p.box(i * 3.05 + 1.5, -1.7, z, 0.34, 0.9, 5.4, steel);
      }
    p.box(0, -3.4, -6.9, 30, 4.6, 0.4, slate);
    for (const s of sides) p.box(s * 15, -3.4, -6.2, 0.2, 4.6, 1.4, yellow);
    p.box(0, -5.6, -6, 30, 0.12, 0.12, yellow);
    p.disc(8, 2, 7.4, 6.2, 1.6, steel);
    p.sphere(8, 2, 8, 5.7, 5.7, 4.1, 0x1d4a36, true);
    for (let i = 0; i < 60; i++) {
      const a = i * 2.4, r = 5.4 * Math.sqrt((i + 0.5) / 60), h = 4.15 * Math.sqrt(Math.max(0, 1 - (r / 5.75) ** 2));
      p.box(8 + Math.cos(a) * r, 2 + Math.sin(a) * r, 8 + h, 0.6, 0.6, 0.4, i % 9 ? [0x4f9a62, 0x79c081, 0x387a4c][i % 3] : 0xf3ccff, a, true);
    }
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      let last: XYZ | undefined;
      for (let k = 0; k <= 5; k++) {
        const e = (k / 5) * 1.5, next: XYZ = [8 + Math.cos(a) * Math.cos(e) * 6, 2 + Math.sin(a) * Math.cos(e) * 6, 8 + Math.sin(e) * 4.6];
        if (last) p.beam(last, next, 0.16, pale);
        last = next;
      }
    }
  },
  // A door nobody opens by asking.
  vault(p) {
    sawn(p, 27, 26);
    collar(p, 10.4, steel);
    p.beam([0, -2.6, 0], [0, -1.8, 0], 8.3, dark, false, true);
    p.beam([0, -3.6, 0], [0, -2.4, 0], 7.4, 0x6b7885, false, true);
    p.beam([0, -4.2, 0], [0, -3.4, 0], 2.6, yellow, false, true);
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12, c = Math.cos(a), s = Math.sin(a);
      p.beam([c * 5.6, -3.9, s * 5.6], [c * 8.6, -3.1, s * 8.6], 0.55, i % 3 ? steel : yellow);
      p.beam([c * 9.4, -2.5, s * 9.4], [c * 9.4, -2.1, s * 9.4], 0.5, amber, true, true);
      if (i % 2) p.beam([c * 2.4, -3.8, s * 2.4], [c * 5.8, -3.8, s * 5.8], 0.3, slate);
    }
    p.box(0, -9, -9.6, 14, 14, 1.4, slate);
    for (const s of sides) p.box(s * 6.8, -9, -8.8, 0.3, 13, 0.3, amber, 0, true);
  },
  // Eyes on the lane: a glass room on a stalk of rock, and the dish over it.
  watch(p) {
    sawn(p, 15, 24, -2);
    p.disc(0, -9, -3, 3.4, 14, slate);
    for (const z of [-7, -1]) p.disc(0, -9, z, 3.8, 0.5, steel);
    for (const s of sides) {
      p.beam([s * 5.4, -1, -11], [s * 2.6, -9, 1.4], 0.5, steel);
      p.beam([s * 5.4, -1, 3.4], [s * 4, -6, 3.4], 0.6, steel);
      p.box(s * 2.2, -4.4, 2.6, 0.2, 7, 2.4, cold, 0, true);
    }
    p.box(0, -4.4, 2.6, 4.2, 8, 3.2, pale);
    p.disc(0, -9, 4.2, 8, 1.3, steel);
    p.disc(0, -9, 6.6, 6.3, 4.2, 0x1f6f8d, true);
    for (let i = 0; i < 14; i++) p.radial(0, -9, 6.6, 6.4, (TAU * i) / 14, 0.5, 0.5, 4.4, steel);
    p.disc(0, -9, 9.2, 7.6, 1.2, pale);
    p.disc(0, -9, 10.2, 4.8, 1.2, slate);
    p.ring(0, -9, 5, 7.9, 0.16, cold, true);
    p.beam([5.4, -7, 9], [5.4, -7, 23], 0.22, steel);
    p.sphere(5.4, -7, 23.3, 0.5, 0.5, 0.5, red, true);
  },
};

export interface RoomModel {
  root: Group;
  /** What turns: the dish of the watch room. */
  spin?: Group;
  glow(value: number): void;
}
/** The way into a room, standing at its door. */
export function makeRoom(id: RoomId, at: V3, out: V3, scale: number): RoomModel {
  const p = new Parts();
  shapes[id](p);
  const root = p.build('Room ' + id);
  let spin: Group | undefined;
  if (id === 'watch') {
    const dish = new Parts();
    dish.disc(0, 0, 0, 1.4, 1.4, steel);
    dish.beam([0, 0, 0], [0, 0, 3.4], 0.6, slate);
    for (let k = 0; k < 5; k++) dish.beam([0, -0.5 - k * 0.42, 4.4], [0, -0.92 - k * 0.42, 4.4], 1.6 + k * 1.05, k % 2 ? pale : 0xeef3f7, false, true);
    dish.beam([0, -2.6, 4.4], [0, -6.6, 4.4], 0.14, steel);
    dish.beam([0, -6.4, 4.4], [0, -7, 4.4], 0.5, amber, true, true);
    spin = dish.build('Watch dish');
    spin.position.set(0, -9, 10.8);
    root.add(spin);
  }
  stand(root, at, out);
  root.scale.setScalar(scale);
  return { root, spin, glow: glowOf(root) };
}
/** Set a thing in a door, upright and looking out of the rock. What stands on the ground on top just stands. */
export function stand(root: Object3D, at: V3, out: V3) {
  root.position.set(...at);
  root.rotation.set(0, 0, out[2] > 0.9 ? 0 : Math.atan2(out[0], -out[1]));
}

/** The hole a room begins as, with the frame of the cutter round it. It grows as the drill gets on. */
export function makeCut() {
  const p = new Parts();
  p.beam([0, -0.8, 0], [0, 6, 0], 7, 0x05080b, false, true);
  const hole = p.build('Cut');
  const q = new Parts();
  for (const s of sides) {
    q.beam([s * 9, -1, -9], [s * 9, -5, 9], 0.5, yellow);
    q.beam([s * 9, 4, -9], [s * 9, -5, 9], 0.3, steel);
    q.box(s * 9, -5, 9.4, 1.6, 1.6, 1.2, slate);
    q.box(s * 8.8, -5.9, 9.2, 1.2, 0.1, 0.8, lamp, 0, true);
  }
  q.beam([-9, -5, 9], [9, -5, 9], 0.5, yellow);
  q.beam([-9, -5, 0], [9, -5, 0], 0.4, steel);
  const frame = q.build('Cutter frame');
  const h = new Parts();
  h.beam([0, -7, 0], [0, -1, 0], 1.5, yellow, false, true);
  h.beam([0, -8.6, 0], [0, -7, 0], 2.1, slate, false, true);
  for (let i = 0; i < 6; i++) h.beam([Math.cos(i * 1.047) * 1.7, -1.6, Math.sin(i * 1.047) * 1.7], [Math.cos(i * 1.047) * 0.8, 0.6, Math.sin(i * 1.047) * 0.8], 0.35, pale);
  h.beam([0, 0.3, 0], [0, 0.9, 0], 1.2, 0xffe2a8, true, true);
  const head = h.build('Cutter head');
  const root = new Group();
  root.add(hole, frame, head);
  return {
    root,
    /** `share` is how far it is through, `turn` how far the head has turned. */
    set(share: number, turn: number) {
      hole.scale.set(0.3 + 0.95 * share, 1, 0.3 + 0.95 * share);
      const wide = (0.2 + 0.9 * share) * 6;
      head.position.set(Math.cos(turn * 0.11) * wide, 0, Math.sin(turn * 0.11) * wide);
      head.rotation.y = turn;
    },
  };
}

/** Pods in store beside the rig: three by three on the ground, four high. */
export const PODS = 36;
const podBox = () => new BoxGeometry(4.1, 2.3, 2.2);

/** Pods a tug has places for: two layers of eight on her back. */
export const TUG_PODS = 16;
/** A tug on the ore run: a cab, four engines and a frame for pods between them. She has no nose and needs none. */
export function makeTug(tone: number) {
  const p = new Parts();
  // The frame: two rails, cross-beams and the bed the pods lie on.
  for (const s of sides) {
    p.beam([-10, s * 2.9, 3.2], [9, s * 2.9, 3.2], 0.5, yellow);
    p.beam([-10, s * 1.2, 2.1], [9, s * 1.2, 2.1], 0.34, steel);
    for (let i = 0; i < 5; i++) p.beam([-9 + i * 4.5, s * 2.9, 3.2], [-6.8 + i * 4.5, s * 1.2, 2.1], 0.2, steel);
    // Legs, wide enough to stand on rubble.
    for (const x of [-7.6, 6.4]) {
      p.beam([x, s * 2.9, 3], [x + (x > 0 ? 1.4 : -1.4), s * 5.2, 0.5], 0.34, pale);
      p.beam([x + (x > 0 ? 2.6 : -2.6), s * 2.9, 3], [x + (x > 0 ? 1.4 : -1.4), s * 5.2, 0.5], 0.22, steel);
      p.disc(x + (x > 0 ? 1.4 : -1.4), s * 5.2, 0.3, 1, 0.4, slate);
      // A block of small jets at each corner.
      p.box(x, s * 3.7, 3.4, 1.3, 1, 1.3, slate);
    }
    p.box(-10.4, s * 3.5, 3.3, 0.5, 0.4, 0.5, s > 0 ? mint : red, 0, true);
  }
  for (let i = 0; i < 5; i++) p.box(-8.6 + i * 4.3, 0, 2.9, 0.5, 6, 0.3, slate);
  // Tanks slung under the bed.
  for (const x of [-4.2, 2.2]) p.beam([x - 2.4, 0, 1.5], [x + 2.4, 0, 1.5], 1, pale, false, true);
  // The cab, a good deal of glass and two lamps.
  p.box(11.4, 0, 4.5, 4, 5.2, 3.8, yellow);
  p.box(11.2, 0, 6.6, 3.4, 4.4, 0.5, slate);
  p.box(13.46, 0, 5, 0.12, 4.3, 1.9, cold, 0, true);
  for (const s of sides) {
    p.box(11.8, s * 2.64, 5.1, 2.3, 0.12, 1.5, cold, 0, true);
    p.box(13.5, s * 1.9, 3.1, 0.3, 0.9, 0.6, lamp, 0, true);
  }
  p.box(11.4, 0, 2.5, 3.2, 3.6, 0.5, slate);
  p.beam([10.4, 1.6, 6.8], [10.4, 1.6, 9.4], 0.12, steel);
  p.sphere(10.4, 1.6, 9.5, 0.3, 0.3, 0.3, red, true);
  // Engines.
  p.box(-11.2, 0, 3.6, 2, 6.4, 4.2, slate);
  for (const y of sides)
    for (const z of [2.4, 4.9]) {
      p.beam([-12.2, y * 1.8, z], [-13.1, y * 1.8, z], 1, steel, false, true);
      p.beam([-13.1, y * 1.8, z], [-14.2, y * 1.8, z], 1.5, dark, false, true);
    }
  const body = p.build('Tug');
  const f = new Parts(), j = new Parts();
  for (const y of sides) {
    for (const z of [2.4, 4.9]) f.beam([-14.1, y * 1.8, z], [-15.1, y * 1.8, z], 1.1, 0xbfeaff, true, true);
    for (const x of [-7.6, 6.4]) j.beam([x, y * 3.7, 2.6], [x, y * 3.7, -0.6], 0.3, 0xbfeaff, true, true);
  }
  const fire = f.build('Tug fire'), jets = j.build('Tug jets');
  const pods = new InstancedMesh(podBox(), new MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 }), TUG_PODS);
  pods.name = 'Pods on the tug';
  pods.castShadow = pods.receiveShadow = true;
  const m = new Matrix4(), color = new Color();
  for (let i = 0; i < TUG_PODS; i++) {
    const layer = Math.floor(i / 8), col = Math.floor((i % 8) / 2);
    pods.setMatrixAt(i, m.makeTranslation(-7 + col * 4.35, (i % 2 ? 1 : -1) * 1.45, 4.3 + layer * 2.35));
    pods.setColorAt(i, color.setHex(i % 5 === 2 ? pale : tone).multiplyScalar(0.82 + 0.05 * ((i * 7) % 5)));
  }
  pods.count = 0;
  const root = new Group();
  root.name = 'Ore tug';
  root.add(body, fire, jets, pods);
  return {
    root,
    /** Pods on her back, and what burns: the engines behind her to get away, or the small jets under her near the ground. */
    set(load: number, burn: boolean, lift: boolean) {
      pods.count = Math.max(0, Math.min(TUG_PODS, Math.floor(load)));
      fire.visible = burn;
      jets.visible = lift;
    },
  };
}

export function makePods(tone: number) {
  const mesh = new InstancedMesh(podBox(), new MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 }), PODS);
  mesh.name = 'Pods in store';
  mesh.castShadow = mesh.receiveShadow = true;
  const m = new Matrix4(), q = new Quaternion(), one = new Vector3(1, 1, 1), at = new Vector3(), color = new Color();
  for (let i = 0; i < PODS; i++) {
    const layer = Math.floor(i / 9), row = Math.floor((i % 9) / 3), col = i % 3;
    mesh.setMatrixAt(i, m.compose(at.set(-20.5 + col * 4.4, -15.5 + row * 2.6, 1.3 + layer * 2.35), q, one));
    mesh.setColorAt(i, color.setHex(i % 4 === 1 ? pale : tone).multiplyScalar(0.8 + 0.2 * ((i * 7) % 5) / 4));
  }
  mesh.count = 0;
  return mesh;
}
