import type { Measure } from './layout';

// The Simurgh: a carrier for every small craft of our side. She is Starhood's
// own design. No book and no drawing shows her, and the author wrote that a
// massive carrier is a poor investment for the Alliance for now. docs/craft/carrier.md
// says what the author wrote, the sum behind her size and what each room is for.
//
// Plain data, in meters. +X is the bow, +Y port and +Z up. The middle of the
// ship is at x = 0. No 3D code is loaded from here.

/** The largest craft she is built round. Every door, lift and lane follows from it. */
export const limit = { length: 120, span: 64, height: 30 };

/** Where each part of her lies along the keel, from the bow aft. Her length is their sum. */
const run = [
  ['lip', 16],
  ['throat', 120],
  ['lift', 134],
  ['gallery', 480],
  ['hangar', 780],
  ['shop', 130],
  ['plant', 260],
] as const;
export type Part = (typeof run)[number][0];
export const metres = run.reduce((sum, [, length]) => sum + length, 0);
export const bow = metres / 2;
export const parts = (() => {
  let at = bow;
  return Object.fromEntries(run.map(([name, length]) => [name, { fore: at, aft: (at -= length), length }])) as Record<
    Part,
    { fore: number; aft: number; length: number }
  >;
})();

/** Levels: the floor of the gallery, its roof, and the recovery deck over it. */
export const floor = -34;
export const roof = 12;
export const deck = 20;

/** The mouth in the bow and the catapult run behind it. */
export const throat = { width: 84, height: 42 };
/** The open lane on her back, from her stern right through to her bow. */
export const lane = { width: 104 };
/** The lift at the head of the gallery, from the recovery deck down to its floor. */
export const lift = { x: (parts.lift.fore + parts.lift.aft) / 2, length: 126, width: 74 };
/** The gallery, clear between its walls. */
export const hall = { width: 216, height: roof - floor };

/** Thirty tubes, fifteen a side. Each is a step further out, further back and higher than the last. */
export const tubes = {
  side: 15,
  width: 17.8,
  height: 9.2,
  /** The catapult run, the lock behind it, and the stalls that stand in line behind that. */
  run: 90,
  lock: 28,
  stall: 27,
  stalls: 4,
  pitch: 20,
};
/** The middle of a tube's muzzle, counted from the keel out. Part steps are good, for the plating between. */
export function muzzle(k: number): [x: number, y: number, z: number] {
  const out = k / (tubes.side - 1);
  return [330 - 34 * k - 46 * out * out, 116 + tubes.pitch * k, -7 + 2.3 * k + 17 * out * out];
}

/** How much room must be left on each side, and over a craft. */
export const gaps = { tube: 0.8, lift: 5, mouth: 9, lane: 18 };
const passes = (m: Measure, width: number, height: number, gap: number, length = Infinity) =>
  m.span + 2 * gap <= width + 1e-6 &&
  m.height + gap <= height + 1e-6 &&
  m.length + (length < Infinity ? gap : 0) <= length;
/** Whether a craft fits one of the thirty tubes. The rest leave by the mouth. */
export const fitsTube = (m: Measure) => passes(m, tubes.width, tubes.height, gaps.tube, tubes.stall);
export const fitsLift = (m: Measure) => m.length <= lift.length - 6 && m.span + 2 * gaps.lift <= lift.width;
export const fitsMouth = (m: Measure) => passes(m, throat.width, throat.height, gaps.mouth);
export const fitsLane = (m: Measure) => m.span + 2 * gaps.lane <= lane.width + 4;

/** Four twin guns that bear ahead and abeam: two on her shoulders and two under the keel. A modest battery. */
export const battery: [x: number, y: number, z: number][] = [
  [520, 84, 19.4],
  [520, -84, 19.4],
  [440, 70, -73.4],
  [440, -70, -73.4],
];
export const batteryReach = 30;
export const batterySpacing = 4.6;
/** Point defense: where each mount stands, and the way it looks. */
export const guards: { at: [number, number, number]; up: [number, number, number] }[] = [-1, 1].flatMap((side) => [
  { at: [890, side * 65, -14], up: [0, side, 0] as [number, number, number] },
  { at: [610, side * 121, -12], up: [0, side, 0] as [number, number, number] },
  { at: [-250, side * 214, 52.4], up: [0, 0, 1] as [number, number, number] },
  { at: [-620, side * 214, 48], up: [0, 0, 1] as [number, number, number] },
  { at: [60, side * 52, -91], up: [0, 0, -1] as [number, number, number] },
  { at: [-560, side * 52, -86.4], up: [0, 0, -1] as [number, number, number] },
]);
/** Her main drives: how far off the keel, how high and how wide. */
export const drives: [y: number, z: number, radius: number][] = [
  [152, 6, 25],
  [212, 11, 22],
  [266, 17, 18],
];
/** The lips of the drives, along the keel. */
export const lips = -912;

/** Half of her plan view for the battle chart, bow at 50, in hundredths of her length. */
export const outline = (() => {
  const points = [50, 0, 49, 3.2, 43, 4.4, 36, 6, 18, 6.3];
  for (let k = 0; k < tubes.side; k += 2) {
    const [x, y] = muzzle(k),
      at = (x / metres) * 100,
      half = ((y + tubes.pitch / 2) / metres) * 100;
    points.push(at, half - 2, at, half);
  }
  return [...points, -36, 21, -43, 19, -45, 15, -47, 15, -47, 6, -49, 5.4, -50, 0].map((v) => Number(v.toFixed(2)));
})();

// ── The sum ─────────────────────────────────────────────────────────────

/** What she carries of a craft: by size, so a new craft needs no row here. */
export type Band = 'small' | 'medium' | 'large';
export const bandOf = (m: Measure): Band => (fitsTube(m) ? 'small' : m.length <= 60 ? 'medium' : 'large');
export const carried: Record<Band, number> = { small: 24, medium: 6, large: 2 };
const seats: Record<Band, number> = { small: 1, medium: 2, large: 6 };
const hands: Record<Band, number> = { small: 5, medium: 12, large: 30 };
const roundsOf: Record<Band, number> = { small: 4, medium: 8, large: 24 };
/** Full loads and full tanks aboard for each craft. */
export const sorties = 10;

/**
 * What the load asks of her, from the true size of every craft. One more of
 * each stands in the gallery.
 */
export function sizing(craft: readonly Measure[]) {
  const wing = craft.map((m) => ({ m, band: bandOf(m), n: carried[bandOf(m)] }));
  const sum = (pick: (row: (typeof wing)[number]) => number) => wing.reduce((total, row) => total + pick(row), 0);
  const small = sum(({ band, n }) => (band === 'small' ? n : 0));
  // In the heavy hangar a craft stands nose out along a wall, and the long ones lie along it.
  const deep = (hall.width - limit.span - 12) / 2;
  const walls = sum(({ m, band, n }) => (band === 'small' ? 0 : n * (m.length <= deep ? m.span + 4 : m.length + 6)));
  const crew = {
    air: Math.ceil(1.5 * sum(({ band, n }) => n * seats[band])),
    deck: sum(({ band, n }) => n * hands[band]),
    ship: 600,
  };
  const all = crew.air + crew.deck + crew.ship;
  return {
    wing: sum(({ n }) => n),
    small,
    // Craft in line behind each tube, and how long a tube, its lock and its line are.
    line: Math.ceil(small / (2 * tubes.side)),
    quill: tubes.run + tubes.lock + tubes.stall * Math.ceil(small / (2 * tubes.side)),
    hangar: walls / 2,
    rounds: sorties * sum(({ band, n }) => n * roundsOf[band]),
    // A round takes 35 m³ with the room to move it, and a full tank a twelfth of a craft's box.
    magazine: sorties * 35 * sum(({ band, n }) => n * roundsOf[band]),
    fuel: (sorties / 12) * sum(({ m, n }) => n * m.length * m.span * m.height),
    crew,
    /** At 40 m² a head, with the mess, the corridors and the sick bay. */
    berths: 40 * all,
  };
}
/** What the hull gives for the same things. */
export const room = {
  hangar: parts.hangar.length,
  quill: tubes.run + tubes.lock + tubes.stall * tubes.stalls,
  /** The armored keel under the heavy hangar: 1,100 by 150 m, 24 m deep, three fifths of it free. */
  keel: 1100 * 150 * 24 * 0.6,
  /** Five decks in each shoulder beside the lane, 820 by 60 m. */
  berths: 2 * 5 * 820 * 60,
};
