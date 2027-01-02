import { capitals } from './capital-table';
import type { Flagship } from './carrier/flagship';
import type { RaidStart } from './raid-start';
import { exerciseRaiders, type BattleScenario, type BattleShip } from './vessel-battle';

// Fights to pick from on the Admiral's bridge, each with other ships in it.
// She fights here or at a practice location. Nothing is won or
// lost for the story, she fires nothing out of her own store, and a restart
// makes all damage good.
//
// What a class brings to one. Nobody has published a magazine or a hull
// strength for any of these ships, so every figure here is ours, set by
// playing the scenarios many times with scripts/battle-scenarios.ts. A
// missile takes 18 points off a hull, a torpedo 32 and a slug 9. Aurora has
// 100 points behind her field.
type Fit = Pick<BattleShip, 'hp' | 'rounds' | 'salvo' | 'guns' | 'fighters' | 'crew'>;
export const fits = {
  // The line. She opens fire as far out as our own ships do.
  'jung-battleship': { hp: 260, rounds: [48, 12, 200, 6], salvo: 16, guns: 4, fighters: 2, crew: 'line' },
  'jung-cruiser': { hp: 170, rounds: [32, 8, 120, 2], salvo: 12, guns: 3, fighters: 2, crew: 'line' },
  'jung-destroyer': { hp: 115, rounds: [24, 8, 80, 0], salvo: 12, guns: 2, fighters: 0, crew: 'line' },
  'jung-carrier': { hp: 190, rounds: [24, 0, 60, 0], salvo: 8, guns: 1, fighters: 8 },
  // Three fields of 24 cells on her deck, let go a field at a time.
  'jung-launcher': { hp: 85, rounds: [72, 0, 20, 0], salvo: 24, fighters: 0 },
  // Eight tubes in the bow face.
  'jung-striker': { hp: 95, rounds: [8, 24, 30, 0], salvo: 16, fighters: 0 },
  'jung-frigate': { hp: 85, rounds: [16, 2, 60, 0], salvo: 8, guns: 2, fighters: 0 },
  'jung-picket': { hp: 65, rounds: [8, 0, 20, 8], salvo: 4, fighters: 0 },
  'jung-corvette': { hp: 55, rounds: [8, 0, 30, 0], salvo: 4, fighters: 0 },
  'jung-gunboat': { hp: 40, rounds: [4, 0, 60, 0], salvo: 4, guns: 2, fighters: 0 },
  'jung-troopship': { hp: 140, rounds: [8, 0, 30, 0], salvo: 4, fighters: 2 },
  'jung-tanker': { hp: 110, rounds: [4, 0, 16, 0], salvo: 4, fighters: 0 },
  'jung-station': { hp: 165, rounds: [0, 0, 0, 0], guns: 0, fighters: 0 },
  'jung-engineer': { hp: 95, rounds: [0, 0, 48, 0], guns: 2, fighters: 0 },
  'jung-miner': { hp: 80, rounds: [0, 0, 36, 0], guns: 1, fighters: 0 },
  'jung-tug': { hp: 36, rounds: [0, 0, 0, 0], guns: 0, fighters: 0 },
  scout: { hp: 28, rounds: [0, 0, 0, 0], guns: 0, fighters: 0 },
  karuzara: { hp: 540, rounds: [0, 0, 0, 0], guns: 0, fighters: 0 },
  'ton-emora': { hp: 480, rounds: [72, 16, 300, 8], salvo: 18, guns: 6, fighters: 4, crew: 'line' },
  vigil: { hp: 70, rounds: [12, 4, 24, 0], salvo: 12, fighters: 1 },
  wayfarer: { hp: 80, rounds: [12, 4, 24, 0], salvo: 12, fighters: 2 },
  'ev-01': { hp: 70, rounds: [8, 4, 24, 2], fighters: 0 },
  defender: { hp: 150, rounds: [16, 6, 80, 2], guns: 2, fighters: 0 },
  intrepid: { hp: 170, rounds: [16, 8, 90, 2], guns: 2, fighters: 0 },
  cruiser: { hp: 140, rounds: [12, 6, 60, 0], guns: 2, fighters: 0 },
  battleship: { hp: 200, rounds: [16, 8, 110, 0], guns: 3, fighters: 0 },
  avendahl: { hp: 230, rounds: [20, 8, 120, 4], guns: 3, fighters: 0 },
} as const satisfies Record<string, Fit>;
export type FitHull = keyof typeof fits;

// The ships of a scenario have names of their own. The one Intrepid or Avendahl
// that holds an orbit about Earth may be on the same chart.
const ship = (name: string, hull: FitHull, over: Partial<BattleShip> = {}): BattleShip => ({
  name,
  hull,
  ...fits[hull],
  ...over,
});

// Set by what the simulation shows for a gunner who never moves the ship. Easy
// is won with hardly a mark, Even costs plating or the odd ship, and Hard
// costs a ship nearly every time, or now and then Aurora herself.
export const levels = ['Easy', 'Even', 'Hard'] as const;
/** Kilometres from the centre of the world. Without an approach velocity
 * in km/s the ship starts in a circular orbit. */
export interface PracticeLocation {
  world: 'ceres' | 'moon' | 'mars';
  radius: number;
  approach?: [radial: number, transverse: number];
}
export interface Exercise {
  location?: PracticeLocation;
  /** Who leads in Aurora's place. Only at a practice location, because anywhere else the ship is the voyage's own. */
  carrier?: Flagship;
  id: string;
  name: string;
  /** What makes this one different, in a line. */
  note: string;
  level: (typeof levels)[number];
  /** The way they come in, unless the captain asks for another. */
  start: RaidStart;
  message: string;
  hostiles: readonly BattleShip[];
  /** Who fights beside Aurora and Vigil. */
  allies: readonly BattleShip[];
  /** Picket flights already on station, two fighters each. */
  pickets: number;
  picketModel?: BattleScenario['picketModel'];
  openingTarget?: string;
}

// The two raiders a battle has when nobody asks for another one.
const standard: Exercise = {
  id: 'standard',
  name: 'Rook and Talon',
  note: 'The usual exercise. Two raiders in stolen frigates, with two fighters each, on a pass close by.',
  level: 'Easy',
  start: 'Inbound',
  message: '',
  hostiles: exerciseRaiders,
  allies: [],
  pickets: 0,
};
export const exercises: readonly Exercise[] = [
  standard,
  {
    id: 'ceres-pursuit',
    name: 'Ceres pursuit',
    location: { world: 'ceres', radius: 6000, approach: [-1.4, 0.6] },
    note: 'Aurora is inbound to Ceres. Two frigates are overtaking you on opposite quarters. Turn to engage or cover your stern with fighters.',
    level: 'Hard',
    start: 'Pursuit',
    message: 'Ceres ahead · Two frigates closing astern',
    hostiles: [ship('Barb', 'jung-frigate'), ship('Briar', 'jung-frigate')],
    allies: [],
    pickets: 0,
  },
  {
    id: 'lunar-rescue',
    name: 'Lunar rescue',
    location: { world: 'moon', radius: 2700 },
    note: 'A damaged survey ship is under fire above the Moon. Use your Falcons to intercept the missiles, then go after the bombers.',
    level: 'Easy',
    start: 'Scramble',
    message: 'Cover Kepler · Missiles inbound over the Moon',
    hostiles: [
      ship('Cloudbreak', 'jung-carrier', { fighters: 4, wingModel: 'jung-bomber' }),
      ship('Needle', 'jung-corvette'),
    ],
    allies: [ship('Kepler', 'scout', { health: 0.65, post: [-18_000, 32_000, 6000] })],
    openingTarget: 'Kepler',
    pickets: 2,
    picketModel: 'falcon',
  },
  {
    id: 'mars-crossing',
    name: 'Mars crossing',
    location: { world: 'mars', radius: 5100 },
    note: 'Two strike destroyers and a missile frigate make a fast pass over Mars. Use your cruiser and pickets to intercept before the salvo.',
    level: 'Even',
    start: 'Flyby',
    message: 'Mars flyby · Intercept the missile frigate',
    hostiles: [ship('Crossfire', 'jung-launcher'), ship('Spur', 'jung-striker'), ship('Fang', 'jung-striker')],
    allies: [ship('Ardent', 'cruiser')],
    pickets: 1,
  },
  {
    id: 'scramble',
    name: 'Fighter scramble',
    note: 'Four pickets against four Jung fighters. Break their attack and cover Aurora against the carrier’s missiles.',
    level: 'Even',
    start: 'Scramble',
    message: 'Scramble · Command a picket or launch a squadron',
    hostiles: [ship('Nightfall', 'jung-carrier', { fighters: 4 })],
    allies: [],
    pickets: 2,
  },
  {
    id: 'falcon-screen',
    name: 'Falcon screen',
    note: 'Four Falcons guard Haven, a 60 km asteroid base. Intercept the missiles headed for its docks, then hunt the Jung bombers.',
    level: 'Even',
    start: 'Scramble',
    message: 'Cover Haven · Intercept the opening volley',
    hostiles: [
      ship('Black Kite', 'jung-carrier', { fighters: 6, wingModel: 'jung-bomber' }),
      ship('Rainmaker', 'jung-launcher'),
      ship('Cutlass', 'jung-corvette'),
    ],
    allies: [ship('Haven', 'karuzara', { post: [-72_000, 62_000, 14_000] })],
    openingTarget: 'Haven',
    pickets: 2,
    picketModel: 'falcon',
  },
  {
    id: 'yard-raid',
    name: 'Shipyard raid',
    note: 'Keep your scout alive on the approach. Pick out the missile frigate among the yard crews before closing on the assembly station.',
    level: 'Hard',
    start: 'High orbit',
    message: 'Cover Pathfinder · Silence the missile frigate',
    hostiles: [
      ship('Spindle', 'jung-station'),
      ship('Anvil', 'jung-engineer'),
      ship('Quarry', 'jung-miner'),
      ship('Grapple', 'jung-tug'),
      ship('Red Rain', 'jung-launcher'),
      ship('Needle', 'jung-gunboat'),
    ],
    allies: [ship('Pathfinder', 'scout'), ship('Resolute', 'defender')],
    pickets: 1,
  },
  {
    id: 'lone-frigate',
    name: 'Lone frigate',
    note: 'One Jung escort frigate with rail guns in her prongs. A first fight, two ships against one.',
    level: 'Easy',
    start: 'Inbound',
    message: 'Defend Aurora · Disable the frigate',
    hostiles: [ship('Iron Oath', 'jung-frigate')],
    allies: [],
    pickets: 0,
  },
  {
    id: 'gunboat-pack',
    name: 'Gunboat pack',
    note: 'Five gunboats at 1.6 g with a heavy rail gun on each side. Hard to hit, and gone when their slugs are.',
    level: 'Hard',
    start: 'Low orbit',
    message: 'Defend Aurora · Break up the gunboats',
    hostiles: ['Thorn', 'Barb', 'Spur', 'Nettle', 'Burr'].map((name) => ship(name, 'jung-gunboat')),
    allies: [],
    pickets: 1,
  },
  {
    id: 'missile-ambush',
    name: 'Missile ambush',
    note: 'Two missile frigates high above you. Each lets go 24 at once, more than point defense can stop. Strike first.',
    level: 'Hard',
    start: 'High orbit',
    message: 'Defend Aurora · Silence the missile frigates',
    hostiles: [
      ship('Long Reach', 'jung-launcher'),
      ship('Hard Rain', 'jung-launcher'),
      ship('Watchful', 'jung-picket'),
    ],
    allies: [ship('Tranquility', 'wayfarer')],
    pickets: 0,
  },
  {
    id: 'torpedo-run',
    name: 'Torpedo run',
    note: 'Two torpedo destroyers with eight tubes each run in beside a pair of corvettes. Nothing hits harder.',
    level: 'Hard',
    start: 'Inbound',
    message: 'Defend Aurora · Stop the torpedo run',
    hostiles: [
      ship('Close Quarters', 'jung-striker'),
      ship('Short Fuse', 'jung-striker'),
      ship('Dart', 'jung-corvette'),
      ship('Lance', 'jung-corvette'),
    ],
    allies: [ship('Endurance', 'ev-01')],
    pickets: 0,
  },
  {
    id: 'carrier-strike',
    name: 'Carrier strike',
    note: 'A fleet carrier with eight fighters aboard and two frigates to screen her. Keep your own squadrons ready.',
    level: 'Even',
    start: 'Inbound',
    message: 'Defend Aurora · Disable the carrier',
    hostiles: [
      ship('Broodmother', 'jung-carrier'),
      ship('Iron Oath', 'jung-frigate'),
      ship('Watchful', 'jung-picket'),
    ],
    allies: [],
    pickets: 2,
  },
  {
    id: 'convoy',
    name: 'Convoy',
    note: 'You are the hunter. Two troopships and a tanker with a light escort. They would rather pass than fight.',
    level: 'Even',
    start: 'Flyby',
    message: 'Stop the convoy · Disable the troopships',
    hostiles: [
      ship('Heavy Tread', 'jung-troopship', { crew: 'exercise' }),
      ship('Long March', 'jung-troopship', { crew: 'exercise' }),
      ship('Deep Well', 'jung-tanker', { crew: 'exercise' }),
      ship('Iron Oath', 'jung-frigate'),
    ],
    allies: [ship('Endurance', 'ev-01')],
    pickets: 0,
  },
  {
    id: 'pirate-gang',
    name: 'Pirate gang',
    note: 'Four raiders in stolen frigates. They start behind the world, empty their cells at once and run.',
    level: 'Even',
    start: 'Far side',
    message: 'Defend Aurora · Drive off the raiders',
    hostiles: [
      ship('Hollow Crown', 'wayfarer'),
      ship('Rust Heron', 'vigil'),
      ship('Long Odds', 'vigil'),
      ship('Cold Supper', 'wayfarer'),
    ],
    allies: [],
    pickets: 1,
  },
  {
    id: 'cruiser-duel',
    name: 'Cruiser duel',
    note: 'A Jung cruiser with a destroyer and a frigate, against you and a Takaran cruiser. Heavy ships at even weight.',
    level: 'Even',
    start: 'High orbit',
    message: 'Defend Aurora · Disable the cruiser',
    hostiles: [
      ship('Red Verdict', 'jung-cruiser'),
      ship('Knife Hand', 'jung-destroyer'),
      ship('Iron Oath', 'jung-frigate'),
    ],
    allies: [ship('White Lance', 'cruiser')],
    pickets: 0,
  },
  {
    id: 'battle-line',
    name: 'Battle line',
    note: 'A Jung battleship, a cruiser and two destroyers against three of our battleships. The largest fight of all.',
    level: 'Hard',
    start: 'Inbound',
    message: 'Hold the line · Disable the battleship',
    hostiles: [
      ship('Last Word', 'jung-battleship'),
      ship('Red Verdict', 'jung-cruiser'),
      ship('Knife Hand', 'jung-destroyer'),
      ship('Black Hammer', 'jung-destroyer'),
    ],
    allies: [ship('Shackleton', 'defender'), ship('Amundsen', 'intrepid'), ship('White Shield', 'battleship')],
    pickets: 1,
  },
  {
    id: 'platform',
    name: 'Battle platform',
    note: 'Ton-Emora holds a high orbit. Send your heavy ships in together. Her platform guns reach farther than yours.',
    level: 'Hard',
    start: 'High orbit',
    message: 'Close with Ton-Emora · Coordinate the heavy ships',
    hostiles: [ship('Ton-Emora', 'ton-emora')],
    allies: [ship('White Crown', 'avendahl'), ship('Amundsen', 'intrepid'), ship('White Lance', 'cruiser')],
    pickets: 1,
  },
  {
    id: 'war-game',
    name: 'War game',
    note: 'No Jung today. A Takaran cruiser and an EDF heavy battleship play the enemy and follow a set plan.',
    level: 'Easy',
    start: 'Inbound',
    message: 'War game · Disable the opposing force',
    hostiles: [ship('Red Lance', 'cruiser', { crew: 'exercise' }), ship('Red Wall', 'intrepid', { crew: 'exercise' })],
    allies: [ship('Shackleton', 'defender')],
    pickets: 0,
  },
  {
    id: 'simurgh',
    name: 'Simurgh',
    location: { world: 'mars', radius: 6400 },
    carrier: 'simurgh',
    note: 'You command the carrier Simurgh. Thirty tubes send a squadron out at once. She has rail guns and no missiles, so her fighters have to do the work.',
    level: 'Even',
    start: 'Inbound',
    message: 'Protect the Simurgh · Your fighters reach farther than your guns',
    hostiles: [
      ship('Hungry Ghost', 'jung-carrier'),
      ship('Iron Oath', 'jung-frigate'),
      ship('Lance', 'jung-corvette'),
      ship('Dart', 'jung-corvette'),
    ],
    allies: [ship('White Lance', 'cruiser')],
    pickets: 2,
  },
];

const tag = 'exercise:';
export const exerciseById = (id: string) => exercises.find((exercise) => exercise.id === id);
/** The exercise a battle was joined with, from the tag it keeps in a save. */
export const exerciseOf = (cast: string) => (cast.startsWith(tag) ? exerciseById(cast.slice(tag.length)) : undefined);
export function castOf(exercise: Exercise): BattleScenario | undefined {
  if (exercise === standard) return;
  const { id, hostiles, allies, pickets, picketModel, openingTarget, message } = exercise;
  return { tag: tag + id, hostiles, allies, pickets, picketModel, openingTarget, message };
}
const className = (hull: string) => capitals.find((c) => c.hull === hull)?.name ?? hull;
/** The ships of one side by class, such as "2 Jung corvettes, Jung cruiser". */
export function listShips(ships: readonly BattleShip[]) {
  const counts = new Map<string, number>();
  for (const { hull } of ships) counts.set(hull, (counts.get(hull) ?? 0) + 1);
  return [...counts].map(([hull, n]) => (n > 1 ? n + ' ' + className(hull) + 's' : className(hull))).join(', ');
}
/** Our own by name, to find them on the plot. */
export const nameShips = (ships: readonly BattleShip[]) =>
  ships.map(({ name, hull }) => name + ' (' + className(hull) + ')').join(', ');
