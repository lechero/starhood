import { burnerOf, engineIn, type Engine, type Needs } from './engines';
import { equipmentMass } from './equipment';
import { magpie } from './ship';
import type { Plume } from './thermal';
import type { Game, LineId, Tier, TownId } from './types';
import { towns } from './towns';

// Sixteen lines in four departments, three tiers each, and a fourth on a few
// of them that is one of a kind. A line grows at a yard and nowhere else, so
// nothing can be bought twice. Parts on mounts (guns, shield, plating,
// sensors) are not here: they are fitted on the bench. Nor is the engine,
// which is a choice and no step: `engines.ts`.

export type Dept = 'Helm' | 'Tactical' | 'Operations' | 'Engineering';
export interface Line {
  id: LineId;
  dept: Dept;
  name: string;
  unit: string;
  /** The unit for a count of one, where it differs. */
  one?: string;
  /** Her number at the start, then at each tier. */
  steps: [number, number, number, number];
  /** Kilograms each tier adds to her dry mass. */
  mass: [number, number, number];
  price: [number, number, number];
  /** What the yard master says of it. */
  word: string;
  /** What changes on the hull, tier by tier. */
  seen: [string, string, string];
  /** The fourth tier, where there is one. Money alone does not buy it. */
  late?: Late;
}
export interface Late {
  name: string;
  step: number;
  mass: number;
  price: number;
  hours: number;
  needs: Needs;
  word: string;
  seen: string;
}

export const hoursOnSlip: [number, number, number] = [6, 24, 72];

export const lines: Record<LineId, Line> = {
  drive: {
    id: 'drive', dept: 'Helm', name: 'Drive', unit: 'g', steps: [1.5, 2, 2.5, 3], mass: [150, 300, 500],
    price: [1_900, 5_800, 19_000],
    word: 'Longer bells raise the drive rating. She runs cooler on fast crossings.',
    seen: ['longer drive bells', 'a second radiator pair', 'bells as long as her cabin'],
  },
  tanks: {
    id: 'tanks', dept: 'Helm', name: 'Tanks', unit: 't', steps: [12, 15, 18, 22], mass: [300, 600, 900],
    price: [1_500, 4_600, 15_000],
    word: 'Saddle tanks on the spine. More reach, and more to pay for at every harbour office.',
    seen: ['one pair of saddle tanks', 'two pairs of saddle tanks', 'tanks the length of the spine'],
    late: {
      name: 'Slip-built tanks', step: 30, mass: 1_300, price: 42_000, hours: 120, needs: { slip: true },
      word: 'No yard rolls a tank this long. Ours does, on our own slip, and the yard only hangs it.',
      seen: 'a pair of long tanks under the spine',
    },
  },
  provisions: {
    id: 'provisions', dept: 'Helm', name: 'Provisions', unit: 'days', steps: [120, 160, 200, 260], mass: [100, 200, 350],
    price: [1_300, 4_200, 14_000],
    word: 'A bigger store, then a garden. The deep belt has no port, so she carries the way back: this is what lets her.',
    seen: ['a store module behind the cabin', 'a second store module', 'a garden blister'],
    late: {
      name: 'The long garden', step: 540, mass: 1_500, price: 46_000, hours: 120, needs: { goods: { glass: 12, ice: 8 } },
      word: 'Two glass houses, and beans as far as you can see. She carries the way to Uranus, if nobody tires of beans.',
      seen: 'a glass house down each side of her stores',
    },
  },
  frame: {
    id: 'frame', dept: 'Tactical', name: 'Frame', unit: 'hull points', steps: [60, 80, 100, 130], mass: [400, 800, 1_400],
    price: [1_700, 5_200, 17_000],
    word: 'Ribs and doubled plates. She takes a hit she could not take before, and stops a little slower.',
    seen: ['ribs along the spine', 'doubled plates on the cabin', 'a belt of plate round the stern'],
    late: {
      name: 'Belt-metal prow', step: 180, mass: 1_900, price: 45_000, hours: 120, needs: { goods: { metals: 16, ceramics: 4 } },
      word: 'Bring the metal yourself. I have seen what the yards are sold, and you have a smelter.',
      seen: 'a prow of dark belt metal',
    },
  },
  mounts: {
    id: 'mounts', dept: 'Tactical', name: 'Gun mounts', unit: 'mounts', one: 'mount', steps: [2, 3, 4, 5], mass: [120, 300, 480],
    price: [1_600, 5_500, 16_000],
    word: 'More room for guns. At tier 2 the yard can fit missile cells under Systems.',
    seen: ['a third ring on the cabin', 'a medium ring on the keel', 'a second medium ring'],
  },
  reactor: {
    id: 'reactor', dept: 'Tactical', name: 'Reactor', unit: '% power', steps: [100, 125, 150, 200], mass: [150, 350, 600],
    price: [2_000, 6_000, 20_000],
    word: 'A wider housing and more radiator. A shield and plating together need this first.',
    seen: ['a wider reactor housing', 'a third radiator', 'a reactor housing with its own radiators'],
  },
  hold: {
    id: 'hold', dept: 'Operations', name: 'Hold', unit: 'pods', steps: [32, 40, 52, 64], mass: [250, 500, 900],
    price: [1_950, 4_500, 15_000],
    word: 'More racks for the arm to fill. More to carry, more to lose, and she is heavier empty.',
    seen: ['racks two high to the cabin', 'racks two deep at both ends', 'racks two deep and two high'],
  },
  cabins: {
    id: 'cabins', dept: 'Operations', name: 'Cabins', unit: 'cabins', steps: [4, 6, 8, 12], mass: [200, 400, 800],
    price: [1_200, 4_000, 13_000],
    word: 'A cabin ring behind the bridge. Fares pay well and eat your provisions.',
    seen: ['two more cabin windows', 'a cabin ring behind the bridge', 'a second cabin ring'],
    late: {
      name: 'The saloon', step: 16, mass: 900, price: 48_000, hours: 120, needs: { rank: 2 },
      word: 'Four suites and a room with a view. People who can pay for it want to know whose house it is.',
      seen: 'a glazed saloon on the roof behind the bridge',
    },
  },
  cradles: {
    id: 'cradles', dept: 'Operations', name: 'Cradles', unit: 'cradles', steps: [2, 3, 4, 4], mass: [200, 400, 700],
    price: [1_800, 5_400, 18_000],
    word: 'One more frame under the stern. At the third tier one of them is long enough for a 45 m craft.',
    seen: ['a third cradle', 'a fourth cradle', 'one long cradle'],
  },
  lines: {
    id: 'lines', dept: 'Engineering', name: 'Fabricator lines', unit: 'lines', one: 'line', steps: [1, 2, 3, 4], mass: [180, 360, 540],
    price: [1_800, 5_600, 18_000],
    word: 'A second line builds a harvester. More lines build more at once.',
    seen: ['a workshop blister', 'a longer workshop blister', 'a workshop on both sides'],
  },
  tooling: {
    id: 'tooling', dept: 'Engineering', name: 'Tooling', unit: 'tooling', one: 'tooling', steps: [0, 1, 2, 3], mass: [60, 120, 180],
    price: [1_300, 4_800, 16_000],
    word: 'Better tools work faster. At the second level the bench makes medium parts.',
    seen: ['nothing outside: see the deck plan', 'nothing outside: see the deck plan', 'nothing outside: see the deck plan'],
  },
  bunker: {
    id: 'bunker', dept: 'Engineering', name: 'Bunker', unit: 'kg', steps: [600, 1_000, 1_500, 2_000], mass: [50, 100, 150],
    price: [1_200, 3_900, 12_000],
    word: 'Bins beside the bench. More material aboard means longer between exchanges.',
    seen: ['bins beside the bench', 'a second row of bins', 'bins on both sides'],
  },
  computer: {
    id: 'computer', dept: 'Helm', name: 'Course computer', unit: '% more from a tonne', steps: [0, 2, 4, 7], mass: [40, 80, 120],
    price: [1_900, 6_000, 18_000],
    word: 'It counts while the pilot looks out of the window. Less fuel on every course, and a quicker way out of trouble.',
    seen: ['a star tracker on the brow', 'a second tracker', 'a tracking dish behind the bridge'],
  },
  cooling: {
    id: 'cooling', dept: 'Tactical', name: 'Cooling', unit: '% cooling', steps: [100, 140, 200, 300], mass: [120, 240, 400],
    price: [1_700, 5_400, 17_000],
    word: 'Her engines are dark again sooner after a burn. So is she, and that is the idea.',
    seen: ['coolers along the radiator roots', 'a header along each radiator tip', 'pipes over both faces of the radiators'],
    late: {
      name: 'Rain wings', step: 450, mass: 700, price: 44_000, hours: 120, needs: { goods: { alloy: 14 } },
      word: 'She throws her hot oil out as rain and catches it again, a good deal colder. The bells thank you: they wear 40% slower.',
      seen: 'a rail beyond each radiator, and hot rain between them',
    },
  },
  sickbay: {
    id: 'sickbay', dept: 'Operations', name: 'Sick bay', unit: 'beds', one: 'bed', steps: [0, 1, 2, 4], mass: [150, 250, 400],
    price: [1_600, 5_000, 16_000],
    word: 'Passengers pay more for a ship with a bed they hope not to need. And a crew on short rations keeps its hands steady.',
    seen: ['a white module on her port cheek', 'a longer one', 'a second one to starboard'],
    late: {
      name: 'The storm shelter', step: 6, mass: 2_200, price: 42_000, hours: 120, needs: { goods: { plastics: 12, ice: 6 } },
      word: 'A round room with walls of water and plastic. Nothing stops what comes off Jupiter better, and you can drink half of it.',
      seen: 'a round room under her keel with water in its walls',
    },
  },
  arm: {
    id: 'arm', dept: 'Engineering', name: 'Cargo arm', unit: '% pace', steps: [100, 140, 200, 300], mass: [90, 180, 300],
    price: [1_500, 4_900, 15_000],
    word: 'The berth fee is the same for a fast arm and a slow one. Your days are not.',
    seen: ['lamps along the arm’s rail', 'a parts crane on the after deck', 'a second crane'],
  },
};
export const depts: Dept[] = ['Helm', 'Tactical', 'Operations', 'Engineering'];

export const tierOf = (game: Pick<Game, 'upgrades'>, line: LineId): Tier => game.upgrades[line] ?? 0;
/** The number of a line at a tier, the fourth among them. */
export const stepAt = (line: Line, tier: number) => (tier > 3 ? line.late?.step ?? line.steps[3] : line.steps[tier]);
const massAt = (line: Line, tier: number) => (tier > 3 ? line.late?.mass ?? 0 : line.mass[tier - 1]);
/** How far a line goes. */
export const topOf = (line: Line): Tier => (line.late ? 4 : 3);
export const valueOf = (game: Pick<Game, 'upgrades'>, line: LineId) => stepAt(lines[line], tierOf(game, line));

/** Her numbers as she is now, with every tier fitted. */
export interface Sheet {
  dryKg: number;
  tankKg: number;
  pods: number;
  cabins: number;
  bunks: number;
  drives: number[];
  provisionsDays: number;
  cradles: number;
  hullPoints: number;
  mounts: number;
  power: number;
  lines: number;
  tooling: number;
  bunkerKg: number;
  /** What stands on her drive mounts. */
  engine: Engine;
  /** What a raider may see of it: see `thermal.ts`. */
  plume: Plume;
}
/** The highest rating a helm here can ask for, and the lowest a yard leaves her with. */
const RATED = { least: 1, most: 3 };
export function sheet(game: Pick<Game, 'upgrades' | 'equipment'> & Partial<Pick<Game, 'engines' | 'hold'>>): Sheet {
  const engine = engineIn(game);
  const top = Math.max(RATED.least, Math.min(RATED.most, valueOf(game, 'drive') + engine.g));
  const drives: number[] = [];
  for (let g = 1; g <= top + 1e-9; g += 0.5) drives.push(g);
  let dryKg: number = magpie.dryKg + engine.mass + equipmentMass(game);
  for (const line of Object.values(lines)) for (let t = 1; t <= tierOf(game, line.id); t++) dryKg += massAt(line, t);
  return {
    dryKg,
    tankKg: valueOf(game, 'tanks') * 1000,
    pods: valueOf(game, 'hold'),
    cabins: valueOf(game, 'cabins'),
    bunks: magpie.bunks,
    drives,
    provisionsDays: valueOf(game, 'provisions'),
    cradles: valueOf(game, 'cradles'),
    hullPoints: valueOf(game, 'frame'),
    mounts: valueOf(game, 'mounts'),
    power: valueOf(game, 'reactor'),
    lines: valueOf(game, 'lines'),
    tooling: valueOf(game, 'tooling'),
    bunkerKg: valueOf(game, 'bunker'),
    engine,
    plume: { rating: top, heat: burnerOf(game).heat, cooling: valueOf(game, 'cooling') / 100 },
  };
}

/** What a yard of this port will fit of a line next, or why it will not. */
export const offerOf = (game: Pick<Game, 'upgrades'>, town: TownId, id: LineId) => offerAt(game, towns[town], id);
/** The same of any slip: how far its yard goes, and its name. */
export function offerAt(game: Pick<Game, 'upgrades'>, { yard, name }: { yard: number; name: string }, id: LineId) {
  const line = lines[id];
  const tier = tierOf(game, id);
  if (tier >= topOf(line)) return { line, tier, hold: 'Fitted as far as it goes.' };
  const next = (tier + 1) as 1 | 2 | 3 | 4;
  const late = next === 4 ? line.late : undefined;
  const small = line.dept === 'Operations' || line.dept === 'Engineering';
  const hold =
    yard < Math.min(3, next) || (yard === 1 && !small)
      ? yard === 1
        ? next === 1
          ? 'The outfitter fits Operations and Engineering only. That is a job for a yard.'
          : 'That is a job for a yard, not an outfitter.'
        : yard === 0
          ? 'A dock mends a hull and fits a drill pack. That is a job for a yard.'
          : 'That is a job for Highport or Phobos Yard.'
      : undefined;
  return {
    line,
    tier,
    next,
    /** One of a kind: what it is called, and what it asks beside money. */
    late,
    price: late?.price ?? line.price[next - 1],
    hours: late?.hours ?? hoursOnSlip[next - 1],
    from: stepAt(line, tier),
    to: stepAt(line, next),
    addsKg: massAt(line, next),
    hold,
    at: name,
  };
}

/** A figure of a line with its unit: 1 line, 2 lines, tooling 0. */
export function figure(line: Line, value: number) {
  if (line.id === 'tooling') return 'level ' + value;
  return value + ' ' + (value === 1 && line.one ? line.one : line.unit);
}
