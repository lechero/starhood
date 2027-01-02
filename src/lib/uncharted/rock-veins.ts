import type { V3 } from './rock-form';
import type { Rock, RockClass } from './rocks';
import { roll, type GoodsId } from './types';

// What a survey sees on the face of a rock, and what really lies under it. The
// scouts mark every place that looks like something: a sign. Under some of them
// runs a vein of ore, under others there is nothing, and now and then a vein
// lies so deep that no sign stands over it. All of it follows from the rock's
// id, so it is the same each time it is read and nothing of it is saved.
//
// Nothing here is for the captain's eyes as it stands. `soundings.ts` says how
// much of it her drones have heard.

export const signKinds = ['water', 'metal', 'heavy', 'layers'] as const;
export type SignKind = (typeof signKinds)[number];
/** What each instrument of the scouts marks, what it may be, and what it was when it was nothing. */
export const signs: Record<SignKind, { name: string; seen: string; maybe: string; nothing: string }> = {
  water: { name: 'Water', seen: 'The neutron counter reads hydrogen in the ground.', maybe: 'Hydrated ore, ice or salts', nothing: 'Frost in the dust, a hand deep' },
  metal: { name: 'Metal', seen: 'The radar comes back bright from here.', maybe: 'Iron-nickel, or something better', nothing: 'One loose boulder of metal' },
  heavy: { name: 'Heavy ground', seen: 'A scout sinks a little every time she passes over.', maybe: 'Platinum group, pallasite or iron-nickel', nothing: 'Packed gravel, and no ore in it' },
  layers: { name: 'Layers', seen: 'The infrared shows bands, the way lava and tar leave them.', maybe: 'Basalt, or tar of either kind', nothing: 'Glass from an old impact' },
};
export const strengths = ['', 'Faint', 'Fair', 'Strong'] as const;
/** What an ore looks like from above: most of the time the first, now and then the second. */
const looksLike: Partial<Record<GoodsId, [SignKind, SignKind]>> = {
  hydrate: ['water', 'water'], ice: ['water', 'water'], 'iron-nickel': ['metal', 'heavy'], basalt: ['layers', 'layers'], pgm: ['heavy', 'metal'],
  ammonia: ['water', 'layers'], tar: ['layers', 'water'], cobalt: ['metal', 'heavy'], pallasite: ['heavy', 'metal'], deuterium: ['water', 'heavy'],
  nitrogen: ['water', 'layers'], tholin: ['layers', 'water'], 'comet-ice': ['water', 'water'],
};
/** What misleads the scouts, by the surface. */
const misleads: Record<RockClass, [SignKind, number][]> = {
  C: [['water', 0.7], ['heavy', 0.15], ['layers', 0.15]],
  S: [['metal', 0.5], ['layers', 0.3], ['heavy', 0.2]],
  M: [['metal', 0.65], ['heavy', 0.35]],
  V: [['layers', 0.65], ['metal', 0.35]],
  D: [['water', 0.6], ['layers', 0.4]],
  A: [['heavy', 0.6], ['metal', 0.4]],
  R: [['layers', 0.6], ['water', 0.4]],
  F: [['water', 0.75], ['layers', 0.25]],
  K: [['water', 0.6], ['layers', 0.4]],
};

export interface Sign {
  kind: SignKind;
  strength: 1 | 2 | 3;
  /** Where on the rock: the direction from its middle. */
  way: V3;
}
export interface Vein {
  ore: GoodsId;
  /** Its part of everything in the rock. */
  share: number;
  /** Metres from the ground to the top of it, and how thick it is. */
  depth: number;
  thick: number;
  /** The sign over it, by its place in the list. A vein that lies too deep has none. */
  sign?: number;
  /** Its course: directions from the middle, and how far out along each as a part of the way to the ground. */
  path: { way: V3; k: number }[];
}
export interface Ground { signs: Sign[]; veins: Vein[] }

const TAU = 2 * Math.PI;
const unit = (v: V3): V3 => {
  const n = Math.hypot(...v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A direction square to another one. */
function aside(way: V3, turn: number): V3 {
  const up: V3 = Math.abs(way[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1];
  const a = unit([way[1] * up[2] - way[2] * up[1], way[2] * up[0] - way[0] * up[2], way[0] * up[1] - way[1] * up[0]]);
  const b: V3 = [way[1] * a[2] - way[2] * a[1], way[2] * a[0] - way[0] * a[2], way[0] * a[1] - way[1] * a[0]];
  return [0, 1, 2].map((i) => a[i] * Math.cos(turn) + b[i] * Math.sin(turn)) as V3;
}
function drawn<T>(list: [T, number][], r: number): T {
  let sum = 0;
  for (const [value, chance] of list) if (r < (sum += chance)) return value;
  return list[list.length - 1][0];
}

/** However large a rock is, nobody looks deeper into it than into one of this size: the rest is out of the reach of any drill. */
const DUG = (metres: number) => Math.min(metres, 1_200 + metres * 0.04);
const known = new Map<string, Ground>();
export function groundOf(rock: Rock): Ground {
  let ground = known.get(rock.id);
  if (!ground) {
    if (known.size > 500) known.clear();
    known.set(rock.id, (ground = lay(rock)));
  }
  return ground;
}
function lay(rock: Rock): Ground {
  const r = (...part: (string | number)[]) => roll(rock.id, 'ground', ...part);
  const ore = rock.site?.ore;
  const count = 4 + Number(rock.metres >= 250) + Number(rock.metres >= 500);
  // The rock worth the trip has two at least, so the first drones of a new captain hear something.
  const shown = !ore ? 0 : 1 + Number(rock.n === 1 || r('second') < 0.55) + Number(rock.metres >= 350 && r('third') < 0.5);
  const deep = !!ore && r('deep') < 0.4;

  // Each sign as far from the others as a few tries can make it. None on the level ground on top, where a rig goes, and none quite underneath.
  const ways: V3[] = [];
  for (let i = 0; i < count; i++) {
    let best: V3 = [0, -1, 0], gap = -Infinity;
    for (let t = 0; t < 14; t++) {
      const z = -0.5 + 1.1 * r('z', i, t), a = TAU * r('a', i, t), flat = Math.sqrt(1 - z * z);
      const way: V3 = [Math.cos(a) * flat, Math.sin(a) * flat, z];
      const far = Math.min(...ways.map((w) => Math.acos(Math.max(-1, Math.min(1, dot(w, way))))), Math.PI);
      if (far > gap) [best, gap] = [way, far];
    }
    ways.push(best);
  }

  const weights = Array.from({ length: shown + Number(deep) }, (_, i) => (i < shown ? 0.7 + 0.6 * r('weight', i) : 0.45 + 0.4 * r('weight', i)));
  const all = weights.reduce((sum, w) => sum + w, 0);
  const marks = ways.map((way, i) => {
    const real = i < shown;
    const kind = real ? looksLike[ore!]![Number(r('kind', i) < 0.25)] : drawn(misleads[rock.cls], r('kind', i));
    const s = r('strength', i);
    // A big vein shows better, though now and then one hides under a faint sign. A false sign is mostly faint, but not always.
    const big = weights[i] / all > 0.45;
    const strength = real ? ((rock.n === 1 && !i) || s < (big ? 0.55 : 0.35) ? 3 : s < (big ? 0.82 : 0.75) ? 2 : 1) : s < 0.45 ? 1 : s < 0.86 ? 2 : 3;
    return { i, way, kind, strength: strength as Sign['strength'] };
  }).sort((a, b) => b.strength - a.strength || r('order', a.i) - r('order', b.i));

  const half = rock.metres / 2;
  const veins = weights.map((weight, i): Vein => {
    const share = weight / all, hidden = i >= shown;
    const depth = Math.max(3, Math.round(DUG(rock.metres) * (hidden ? 0.24 + 0.08 * r('depth', i) : 0.025 + 0.08 * r('depth', i))));
    const start: V3 = hidden ? unit([r('dx') - 0.5, r('dy') - 0.5, 0.6 * r('dz') - 0.3]) : ways[i];
    const along = aside(start, TAU * r('along', i)), across = aside(start, TAU * r('along', i) + Math.PI / 2);
    const top = 1 - depth / half;
    // Highest under its sign. From there it dips both ways, and bends as it goes.
    const path = Array.from({ length: 9 }, (_, n) => {
      const t = (n - (hidden ? 4 : 3)) / 5, bend = 0.3 * Math.sin(3.1 * t + TAU * r('bend', i)) - 0.3 * Math.sin(TAU * r('bend', i));
      const way = unit([0, 1, 2].map((c) => start[c] + 1.5 * t * along[c] + bend * across[c]) as V3);
      return { way, k: Math.max(0.2, top - 0.27 * Math.abs(t) ** 1.25) };
    });
    return { ore: ore!, share, depth, thick: Math.round(rock.metres * (0.024 + 0.038 * share) * 10) / 10, path, ...(hidden ? {} : { sign: marks.findIndex((m) => m.i === i) }) };
  });
  return { signs: marks.map(({ way, kind, strength }) => ({ way, kind, strength })), veins };
}
