import type { GoodsId, Lot, Tier } from './types';

// The pods she carries and the racks they stand in. Every pod is as wide and
// as high as the next, so any of them stacks on any other. They come in three
// lengths: a single fills one place of a rack, a double two and a quad four.
// The game counts places and calls them pods: 50 kg each, whatever the length.
// Pure data, read by the deck plan, the hold list and the model of the hull.

/** Places a pod can be long, the longest first. */
export const podSizes = [4, 2, 1] as const;
export type PodSize = (typeof podSizes)[number];
export const podNames: Record<PodSize, [one: string, more: string]> = {
  4: ['quad', 'quads'],
  2: ['double', 'doubles'],
  1: ['single', 'singles'],
};

/** The longest pod each kind of goods travels in: bulk in quads, stores in doubles, and what is small and dear in singles. */
export const usualPod: Record<GoodsId, PodSize> = {
  machinery: 4,
  ice: 4,
  hydrate: 4,
  basalt: 4,
  food: 2,
  propellant: 2,
  metals: 2,
  'iron-nickel': 2,
  ceramics: 2,
  filters: 2,
  pgm: 1,
  optics: 1,
  electronics: 1,
  cells: 1,
  ammonia: 4,
  tar: 2,
  cobalt: 2,
  pallasite: 1,
  deuterium: 1,
  glass: 2,
  plastics: 2,
  alloy: 2,
  sheet: 2,
  bits: 1,
  medicine: 1,
  sections: 4,
  drones: 2,
  helium3: 1,
  nitrogen: 4,
  tholin: 2,
  'comet-ice': 1,
  ilmenite: 4,
  sulfur: 4,
  methane: 2,
  oxygen: 2,
  'reactor-fuel': 1,
  titanium: 2,
  silicon: 1,
};

/** One place in her racks. Bay 0 is the aftermost. Side 1 is port. An outer seat stands outboard of the first rows. */
export interface Seat {
  side: 1 | -1;
  level: 0 | 1;
  outer: boolean;
  bay: number;
}
/** A length of rack, and the tier of the Hold line that brings it. */
export interface Rack extends Omit<Seat, 'bay'> {
  from: number;
  bays: number;
  tier: Tier;
}
/** Bays along her spine. */
export const BAYS = 10;
const pair = (rack: Omit<Rack, 'side'>): Rack[] => ([1, -1] as const).map((side) => ({ side, ...rack }));
// Amidships stays as narrow as she was built: a station's arm lies there. So the outer seats stand at both ends.
const ends = (level: 0 | 1, tier: Tier) => [0, 7].flatMap((from) => pair({ level, outer: true, from, bays: 3, tier }));
export const racks: readonly Rack[] = [
  ...pair({ level: 0, outer: false, from: 0, bays: BAYS, tier: 0 }),
  ...pair({ level: 1, outer: false, from: 0, bays: 6, tier: 0 }),
  ...pair({ level: 1, outer: false, from: 6, bays: 4, tier: 1 }),
  ...ends(0, 2),
  ...ends(1, 3),
];
/** Places in the racks a tier brings. */
export const places = (tier: number) => racks.filter((rack) => rack.tier === tier).reduce((n, rack) => n + rack.bays, 0);

/** The order seats fill in: below before above, inboard before outboard, aft before forward, port before starboard. */
const order = (a: Seat, b: Seat) =>
  Number(a.outer) - Number(b.outer) || a.level - b.level || a.bay - b.bay || b.side - a.side;
const made = new Map<number, Seat[]>();
/** Every seat she has at a tier of the Hold, in the order they fill. */
export function seats(tier: number): Seat[] {
  let all = made.get(tier);
  if (!all) {
    all = racks
      .filter((rack) => rack.tier <= tier)
      .flatMap(({ side, level, outer, from, bays }) =>
        Array.from({ length: bays }, (_, i): Seat => ({ side, level, outer, bay: from + i })),
      )
      .sort(order);
    made.set(tier, all);
  }
  return all;
}

/** A pod in its place: its seat is the aftermost one it fills. */
export interface Stowed extends Seat {
  size: PodSize;
  goods: GoodsId;
}
const key = ({ side, level, outer, bay }: Seat) => [side, level, outer ? 1 : 0, bay].join('/');
const filled = (pod: Seat & { size: number }) =>
  Array.from({ length: pod.size }, (_, i) => key({ ...pod, bay: pod.bay + i }));
/** The first place long enough for a pod, or nothing. */
function room(size: PodSize, free: Set<string>, tier: number) {
  return seats(tier).find((seat) => filled({ ...seat, size }).every((place) => free.has(place)));
}
const empty = (tier: number) => new Set(seats(tier).map(key));
const fill = (free: Set<string>, pod: Stowed) => {
  for (const place of filled(pod)) free.delete(place);
  return pod;
};

export type Load = Pick<Lot, 'goods' | 'pods'>;
/**
 * Where a load lies when it is stowed from nothing. Each lot goes in the
 * longest pods it travels in, and in shorter ones where the racks have no
 * room that long. So a load that fits by count always fits. The answer is lot
 * by lot.
 */
export function stowage(load: readonly Load[], tier: number): Stowed[][] {
  const free = empty(tier);
  return load.map(({ goods, pods }) => {
    const lot: Stowed[] = [];
    let left = Math.max(0, Math.round(pods));
    while (left) {
      let found: Stowed | undefined;
      for (const size of podSizes) {
        if (size > left || size > usualPod[goods]) continue;
        const seat = room(size, free, tier);
        if (seat) {
          found = { ...seat, size, goods };
          break;
        }
      }
      if (!found) break;
      lot.push(fill(free, found));
      left -= found.size;
    }
    return lot;
  });
}

/**
 * The same load with as little moved as can be: a pod that is still wanted
 * stays where it is. The sizes are always those of a fresh stowage, so what
 * is written about the hold and what stands in the racks agree.
 */
export function restow(now: readonly Stowed[], load: readonly Load[], tier: number): Stowed[] {
  const fresh = stowage(load, tier).flat();
  const free = empty(tier),
    here = now.filter((pod) => filled(pod).every((place) => free.has(place)));
  const wanted: Stowed[] = [],
    kept: Stowed[] = [];
  for (const pod of fresh) {
    const i = here.findIndex((at) => at.goods === pod.goods && at.size === pod.size);
    if (i < 0) wanted.push(pod);
    else kept.push(fill(free, here.splice(i, 1)[0]));
  }
  for (const pod of wanted) {
    const seat = room(pod.size, free, tier);
    // No place that long is left between the others: everything is stowed again.
    if (!seat) return fresh;
    kept.push(fill(free, { ...seat, size: pod.size, goods: pod.goods }));
  }
  return kept;
}

/** One pod lifted in or out. */
export interface Move {
  way: 'in' | 'out';
  pod: Stowed;
}
const same = (a: Stowed, b: Stowed) => key(a) === key(b) && a.size === b.size && a.goods === b.goods;
const above = (lid: Stowed, pod: Stowed) =>
  lid.level > pod.level && lid.side === pod.side && lid.outer === pod.outer &&
  lid.bay < pod.bay + pod.size && pod.bay < lid.bay + lid.size;
/**
 * The lifts from one stowage to another. Pods are lifted from above, so what
 * stands over a place that changes comes off first and goes back last.
 */
export function lifts(from: readonly Stowed[], to: readonly Stowed[]): Move[] {
  const out = from.filter((pod) => !to.some((other) => same(pod, other))),
    into = to.filter((pod) => !from.some((other) => same(pod, other)));
  const lids = from.filter((pod) => !out.includes(pod) && [...out, ...into].some((other) => above(pod, other)));
  return [
    ...[...out, ...lids].sort((a, b) => b.level - a.level || order(a, b)).map((pod): Move => ({ way: 'out', pod })),
    ...[...into, ...lids].sort((a, b) => a.level - b.level || order(a, b)).map((pod): Move => ({ way: 'in', pod })),
  ];
}

/** Pods as people count them: "2 quads and a single". */
export function podWords(pods: readonly { size: PodSize }[]) {
  const words = podSizes.flatMap((size) => {
    const n = pods.filter((pod) => pod.size === size).length;
    return n ? [n === 1 ? 'a ' + podNames[size][0] : n + ' ' + podNames[size][1]] : [];
  });
  return words.length < 2 ? (words[0] ?? '') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1);
}

// A mixed load for a hull nobody has written a manifest for: a ship at the pier, a picture, the encyclopedia.
const mixed: readonly Load[] = [
  { goods: 'machinery', pods: 4 },
  { goods: 'food', pods: 2 },
  { goods: 'propellant', pods: 2 },
  { goods: 'optics', pods: 1 },
  { goods: 'cells', pods: 1 },
  { goods: 'filters', pods: 2 },
  { goods: 'ice', pods: 4 },
  { goods: 'metals', pods: 4 },
  { goods: 'ceramics', pods: 2 },
  { goods: 'pgm', pods: 1 },
  { goods: 'optics', pods: 1 },
];
export function mixedLoad(pods: number): Load[] {
  const load: Load[] = [];
  let left = Math.max(0, Math.round(pods));
  for (let i = 0; left; i++) {
    const { goods, pods: most } = mixed[i % mixed.length];
    load.push({ goods, pods: Math.min(left, most) });
    left -= load[i].pods;
  }
  return load;
}
