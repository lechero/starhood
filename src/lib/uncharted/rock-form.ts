import type { Rock, RockClass } from './rocks';
import { roll, type RoomId } from './types';

// The body of a rock in metres: the same lump every time it is drawn, as wide
// as the survey says, with level ground on top for a rig. Its middle is the
// origin, Z is up and the side the rooms open on faces -Y.

export type V3 = [number, number, number];
const TAU = 2 * Math.PI;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: V3): V3 => {
  const n = Math.hypot(...v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};
const smooth = (from: number, to: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** How each class breaks: how lumpy, how many flat faces, how many craters, and how strongly it is layered. */
const habits: Record<RockClass, { lumps: number; faces: number; craters: number; layers: number; depth: number; height: number }> = {
  C: { lumps: 0.11, faces: 4, craters: 22, layers: 0, depth: 0.84, height: 0.72 },
  S: { lumps: 0.12, faces: 8, craters: 15, layers: 0, depth: 0.74, height: 0.62 },
  M: { lumps: 0.07, faces: 13, craters: 9, layers: 0, depth: 0.7, height: 0.66 },
  V: { lumps: 0.08, faces: 7, craters: 13, layers: 0.022, depth: 0.78, height: 0.6 },
  D: { lumps: 0.13, faces: 3, craters: 26, layers: 0, depth: 0.88, height: 0.76 },
  A: { lumps: 0.06, faces: 12, craters: 11, layers: 0.012, depth: 0.72, height: 0.68 },
  R: { lumps: 0.06, faces: 3, craters: 17, layers: 0, depth: 0.86, height: 0.78 },
  F: { lumps: 0.09, faces: 10, craters: 12, layers: 0.008, depth: 0.76, height: 0.7 },
  K: { lumps: 0.13, faces: 6, craters: 20, layers: 0.01, depth: 0.8, height: 0.72 },
};
/** How large the rooms of a rock are made: a small one has no face for a full-sized dock. */
export const roomScale = (metres: number) => Math.max(0.55, Math.min(1, metres / 230));
/** Level ground round the rig, in metres from the middle of it. */
export const PAD = 25;
/** Where the rooms open, as shares of the half width and half height of the face: as they lie in the cut on the Belt board. */
const doors: Record<RoomId, [x: number, z: number]> = {
  shaft: [0, 0.93], dock: [-0.44, 0.42], watch: [0.44, 0.44], quarters: [-0.42, -0.06], vault: [0.4, -0.08],
};

/** From this size on a rock is a landscape. Its face is kilometres off, so the rig stands on the rim of a pit and the rooms open in its wall. */
export const VAST = 950;
/** That pit, in metres: how far from the rig its rim is, how deep it is, and how thick its wall. A rock of a kilometre has no room for a wide one. */
const PIT = { rim: PAD + 66, deep: 94, wall: 29 };
const pitR = (metres: number) => Math.max(120, Math.min(240, 0.1 * metres));
/** The rooms in its wall: how far to the side, and how far under the rim. */
const inWall: Partial<Record<RoomId, [x: number, down: number]>> = { dock: [-52, 24], watch: [52, 23], quarters: [-50, 66], vault: [50, 67] };

export interface RockForm {
  /** Half its size, across, deep and high. */
  half: V3;
  /** How high the level ground is. */
  top: number;
  /** The surface in a direction. */
  at(x: number, y: number, z: number): V3;
  /** Where a room opens and which way it looks. */
  door(room: RoomId): { at: V3; out: V3 };
  /** Loose stones that lie on it: where, and how large. */
  stones: { at: V3; r: number }[];
}

/** Two lumps that met and stuck: how far the small one stands out from the middle of the large one, its size, and how deep the neck between them is. */
const PAIR = { out: 1.38, size: 0.68, neck: 0.1 };
export function rockForm(rock: Pick<Rock, 'id' | 'cls' | 'metres' | 'solid' | 'pair'>): RockForm {
  const own = habits[rock.cls];
  const r = (...part: (string | number)[]) => roll(rock.id, 'form', ...part);
  const pick = (name: string, i: number): V3 => {
    const z = 2 * r(name, 'z', i) - 1,
      a = TAU * r(name, 'a', i),
      flat = Math.sqrt(1 - z * z);
    return [Math.cos(a) * flat, Math.sin(a) * flat, z];
  };
  const waves = Array.from({ length: 9 }, (_, i) => {
    const pitch = i < 3 ? 1.4 + r('pitch', i) : i < 6 ? 3 + 2 * r('pitch', i) : 7 + 5 * r('pitch', i);
    return { way: pick('wave', i).map((v) => v * pitch) as V3, at: TAU * r('phase', i), high: ((own.lumps * (rock.solid ? 1 : 1.35)) / (i < 3 ? 1 : i < 6 ? 2.6 : 7)) * (0.6 + 0.8 * r('high', i)) };
  });
  // Flat faces where it broke. None cuts through the ground the rig needs.
  const faces = Array.from({ length: own.faces }, (_, i) => ({ way: pick('face', i), off: 0.8 + 0.18 * r('off', i) })).filter((f) => f.way[2] < 0.72);
  const pits = Array.from({ length: own.craters }, (_, i) => ({ at: pick('pit', i), size: i < 3 ? 0.3 + 0.2 * r('pit', i) : 0.07 + 0.15 * r('pit', i) ** 2 }));
  const lean = TAU * r('lean');
  // The small one of a pair sits on the side the camera does not come from, a little low, so the rig keeps the large one to itself.
  const mate = rock.pair && unit([r('mate') < 0.5 ? -1 : 1, 0.3 * r('mate', 'y'), -0.22 * r('mate', 'z')]);
  const turned = Math.asin(PAIR.size / PAIR.out);
  const bare = (d: V3) => {
    let k = 1;
    if (mate) {
      const c = Math.max(-1, Math.min(1, dot(d, mate))), off = Math.acos(c);
      // Where the way out of the middle leaves the small ball again. Past its edge the ground falls back to the large one, and there is the neck.
      const inside = PAIR.size ** 2 - PAIR.out ** 2 * (1 - c * c);
      if (c > 0 && inside > 0) k = Math.max(k, k + (PAIR.out * c + Math.sqrt(inside) - k) * (1 - smooth(turned * 0.86, turned, off)));
      k -= PAIR.neck * Math.exp(-(((off - turned * 1.04) / 0.1) ** 2));
    }
    for (const w of waves) k += w.high * Math.sin(dot(d, w.way) + w.at);
    for (const f of faces) {
      // The corner where a face begins is worn round.
      const reach = dot(d, f.way);
      if (reach > 0.2) {
        const cut = f.off / reach;
        const worn = Math.max(0, 1 - Math.abs(k - cut) / 0.07);
        k = Math.min(k, cut) - 0.0175 * worn * worn;
      }
    }
    for (const p of pits) {
      const far = Math.acos(Math.max(-1, Math.min(1, dot(d, p.at)))) / p.size;
      if (far < 1.6) k += p.size * (far < 1 ? 0.26 * (far * far - 1) : 0) + p.size * 0.07 * Math.exp(-22 * (far - 1.05) ** 2);
    }
    if (own.layers) k += own.layers * Math.sin(17 * (d[2] + 0.35 * d[0] * Math.cos(lean) + 0.35 * d[1] * Math.sin(lean)));
    return Math.max(0.35, k);
  };
  // As wide as the survey says it is, whatever the lumps did.
  let wide = 0;
  const looks = rock.pair ? 4_000 : 600;
  for (let i = 0; i < looks; i++) {
    const z = 1 - (2 * i + 1) / looks,
      a = i * 2.399963;
    const d: V3 = [Math.cos(a) * Math.sqrt(1 - z * z), Math.sin(a) * Math.sqrt(1 - z * z), z];
    wide = Math.max(wide, Math.abs(d[0]) * bare(d));
  }
  const half: V3 = [rock.metres / 2, (rock.metres / 2) * own.depth, (rock.metres / 2) * own.height];
  const raw = (d: V3): V3 => {
    const k = bare(d) / wide;
    return [d[0] * k * half[0], d[1] * k * half[1], d[2] * k * half[2]];
  };
  // The ground for the rig is made on the highest of what lies there, so nothing round it hides its feet.
  let top = raw([0, 0, 1])[2];
  for (let i = 0; i < 400; i++) {
    const far = (PAD + 14) * Math.sqrt((i + 0.5) / 400), a = i * 2.399963;
    const p = raw(unit([(far * Math.cos(a)) / half[0], (far * Math.sin(a)) / half[1], top / half[2]]));
    top = Math.max(top, p[2]);
  }
  // Everything within the pad is brought to one level, and the ground beyond meets it on a slope.
  const levelled = (p: V3) => (p[2] <= 0 ? 0 : 1 - smooth(PAD, PAD + Math.max(20, 0.14 * rock.metres), Math.hypot(p[0], p[1])));
  const vast = rock.metres >= VAST, pit = pitR(rock.metres), near = vast ? country(r, rock.metres) : undefined;
  const padded = (d: V3): V3 => {
    const p = raw(d), z = p[2] + (top - p[2]) * levelled(p);
    return [p[0], p[1], near && p[2] > 0 ? z + near(p[0], p[1]) * smooth(0, 0.3 * half[2], p[2]) : z];
  };
  // The face round each door is flat and upright, as wide as what will stand in it.
  const front = 25 * roomScale(rock.metres);
  const fronts = roomDoors.map((room) => {
    const wall = vast && inWall[room];
    if (wall) {
      // On the wall of the pit, looking across it.
      const [x, down] = wall, mid = -(PIT.rim + pit), deep = pit - PIT.wall * sunk(down / PIT.deep);
      const y = mid + Math.sqrt(deep * deep - x * x);
      return { room, at: [x, y, top - down] as V3, out: unit([-x * 0.5, mid - y, 0]) };
    }
    const [across, up] = doors[room];
    const p = padded([across, -Math.sqrt(1 - across * across - up * up), up]);
    // It looks out from the middle of the rock, and a little more towards us.
    const way = unit([p[0] / half[0] ** 2, p[1] / half[1] ** 2 - 0.4 / half[1], 0]);
    return { room, at: p, out: way };
  });
  const at = (x: number, y: number, z: number): V3 => {
    let p = padded(unit([x, y, z]));
    const free = 1 - levelled(p);
    if (p[1] > 0 || !free) return p;
    for (const f of fronts) {
      const q = sub(p, f.at), high = dot(q, f.out);
      const aside = Math.hypot(q[0] - high * f.out[0], q[1] - high * f.out[1], q[2]);
      const flat = free * (1 - smooth(front, front * 1.8, aside));
      if (flat > 0) p = [p[0] - high * flat * f.out[0], p[1] - high * flat * f.out[1], p[2]];
    }
    return p;
  };
  const door = (room: RoomId) => {
    if (room === 'shaft') return { at: [PAD * 0.62, -PAD * 0.4, top] as V3, out: [0, 0, 1] as V3 };
    const { at, out } = fronts.find((f) => f.room === room)!;
    return { at, out };
  };
  const stones: RockForm['stones'] = [];
  const loose = rock.solid ? 70 : 170;
  for (let i = 0; i < loose + (vast ? 90 : 0); i++) {
    if (i >= loose) {
      // Round the works of a large one, of a size somebody could lean on.
      const a = TAU * r('by', i), far = PAD + 12 + 520 * r('by', 'far', i) ** 1.7;
      const p = at((far * Math.cos(a)) / half[0], (far * Math.sin(a)) / half[1], top / half[2]), size = 0.5 + 5 * r('by', 'size', i) ** 3;
      if (!roomDoors.some((room) => Math.hypot(...sub(p, door(room).at)) < 34 + size)) stones.push({ at: p, r: size });
      continue;
    }
    const p = at(...pick('stone', i));
    // A few larger than a Wren, most of them not. None where people work.
    const size = (0.6 + 5 * r('stone', i) ** 4 * (rock.solid ? 1 : 2.4)) * (0.7 + rock.metres / 700);
    if (p[2] > 0 && Math.hypot(p[0], p[1]) < PAD + 6 + size) continue;
    if (roomDoors.some((room) => Math.hypot(...sub(p, door(room).at)) < 30 + size)) continue;
    stones.push({ at: p, r: size });
  }
  return { half, top, at, door, stones };
}
/** How far into the wall of the pit one is at a depth, as a share of both: `smooth` the other way round. */
function sunk(share: number) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (smooth(0, 1, mid) < share) lo = mid;
    else hi = mid;
  }
  return lo;
}
/** The country round the rig of a large rock, as what has to be added to the height of the ground: the pit before it, knolls, and small craters. */
function country(r: (...part: (string | number)[]) => number, metres: number) {
  const pit = pitR(metres), until = Math.max(0.2 * metres, 2.3 * (PIT.rim + 2 * pit)), wide = Math.min(1_100, 0.24 * metres);
  const a = TAU * r('near', 'a'), b = TAU * r('near', 'b');
  const small = Array.from({ length: 22 }, (_, i) => {
    const way = TAU * r('near', 'way', i), far = 150 + wide * r('near', 'far', i) ** 1.4;
    return { x: far * Math.cos(way), y: far * Math.sin(way), r: 16 + 0.13 * far * (0.4 + r('near', 'size', i)) };
  });
  return (x: number, y: number) => {
    const flat = Math.hypot(x, y);
    if (flat > until) return 0;
    const fade = 1 - smooth(until * 0.5, until, flat), open = smooth(PAD + 2, PAD + 80, flat);
    let h = open * (4.5 * Math.sin(x * 0.021 + a) * Math.cos(y * 0.017 + b) + 1.7 * Math.sin(x * 0.063 + b) * Math.cos(y * 0.055 + a) + 9 * open * Math.sin(x * 0.0061 + b) * Math.sin(y * 0.0073 + a));
    for (const s of small) {
      const q = Math.hypot(x - s.x, y - s.y) / s.r;
      if (q < 1.7) h += s.r * ((q < 1 ? 0.3 * (q * q - 1) : 0) + 0.07 * Math.exp(-20 * (q - 1.05) ** 2));
    }
    const q = Math.hypot(x, y + PIT.rim + pit) / pit;
    // Inside the pit there is only the pit, with a low hill in its middle.
    if (q < 1.25) h = h * smooth(1, 1.25, q) - PIT.deep * smooth(0, 1, ((1 - q) * pit) / PIT.wall) + 15 * (1 - smooth(0, 0.3, q));
    return h * fade;
  };
}
const roomDoors: RoomId[] = ['dock', 'watch', 'quarters', 'vault'];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** How far out the ground is on the way from the middle to a place. `at` takes its directions on the ball the rock was stretched from, so they are not quite the same. Close to the level ground for the rig and to the doors it is off by a little. */
export const groundUnder = (form: Pick<RockForm, 'half' | 'at'>, x: number, y: number, z: number) => Math.hypot(...form.at(x / form.half[0], y / form.half[1], z / form.half[2]));
