// Run with node --import tsx scripts/new-species-scale.ts [thanatos length].
// Tests the size ladder of The New Species. It turns every comparison in the
// book into a rule, works out the shortest and the longest each ship can be,
// tries the bus ride at other speeds and checks that carried ships fit.
// docs/new-species/scale.md holds the result and what we make of it. With a
// length for Thanatos it shows how far the other ships would move.
import { berth } from '../src/lib/fitting/berths';
import { newSpecies, sizeOfHull, type NewSpeciesHull } from '../src/engine/new-species-fleet';

type Ship = NewSpeciesHull extends `tns-${infer Name}` ? Name : never;
/** The first ship is between low and high times as long as the second. */
type Rule = [ship: Ship, low: number, high: number, of: Ship, why: string];
const any = Infinity;
const rules: Rule[] = [
  ['valor', 1.03, 1.5, 'lowelana', 'a little larger (ch 2)'],
  ['armstrong', 1, 1, 'valor', 'our reading: the same hull'],
  ['omni-destroyer', 1.05, any, 'valor', 'Valor is the smaller one (ch 3)'],
  ['corvette', 0.6, 0.97, 'lowelana', 'she outgrew the class (ch 1)'],
  ['scout', 0.4, 0.6, 'corvette', 'about half (ch 14)'],
  ['omni-disruptor', 0.7, 1.1, 'corvette', 'barely a corvette (ch 7)'],
  ['republic-destroyer', 1.15, any, 'lowelana', 'a class above a frigate'],
  ['liberty', 1.4, 1.6, 'republic-destroyer', 'half again (ch 36)'],
  ['liberty', 1.15, any, 'valor', 'a class above a frigate'],
  ['omni-frigate', 0.5, 0.95, 'omni-destroyer', 'a class below a destroyer'],
  ['omni-frigate', 1, any, 'omni-disruptor', 'the disruptor is the smallest (ch 7)'],
  ['omni-transport', 0.5, 1, 'omni-frigate', 'a small ship (ch 16)'],
  ['omni-cruiser', 1.3, any, 'omni-destroyer', 'between destroyer and battleship'],
  ['omni-battleship', 1.3, any, 'omni-cruiser', 'between destroyer and battleship'],
  ['omni-carrier', 1, 1.5, 'omni-battleship', 'a swollen battleship (ch 16)'],
  ['thanatos', 2, any, 'omni-battleship', 'easily twice any battleship (ch 1)'],
  ['thanatos', 2, any, 'ninel', 'easily twice any battleship (ch 1)'],
  ['ninel', 1.7, any, 'republic-destroyer', 'a battleship is two classes above'],
  ['tripoli', 1.9, 2.1, 'thanatos', 'twice as long (ch 12)'],
  ['leviathan', 1.02, 1.5, 'tripoli', 'battleships are not quite as big (ch 12)'],
  ['leviathan', 1.5, any, 'thanatos', 'dwarfs her (ch 12)'],
  ['lacedaemon', 1.01, 1.15, 'tripoli', 'larger, mostly armor (ch 33)'],
  ['gont-cruiser', 1.3, any, 'liberty', 'larger than a destroyer (ch 34)'],
  ['tripoli', 2, any, 'gont-cruiser', 'much larger than a cruiser (ch 34)'],
];

// The bus ride. The longer one lasts ten minutes and leads from the repair bay
// to the bridge. We say it covers 70% of her length and stands still a third
// of the time.
const SHARE = 0.7,
  MOVING = 2 / 3;
const byBus = (kmh: number, detour: number) => (((kmh * 1000) / 60) * 10 * MOVING) / detour / SHARE;

const ladder = (thanatos: [number, number]) => {
  const range = new Map<Ship, [number, number]>([
    ['thanatos', thanatos],
    // Fifty people, a jump drive, reactors and missiles in one hull.
    ['lowelana', [80, 180]],
  ]);
  const get = (ship: Ship) => range.get(ship) ?? [0, any];
  for (let round = 0; round < 40; round++)
    for (const [ship, low, high, of] of rules) {
      const a = get(ship),
        b = get(of);
      range.set(ship, [Math.max(a[0], low * b[0]), Math.min(a[1], high * b[1])]);
      range.set(of, [Math.max(b[0], a[0] / high), Math.min(b[1], a[1] / low)]);
    }
  return range;
};
const size = (ship: Ship) => sizeOfHull(`tns-${ship}`);
const show = (n: number) => n.toLocaleString('en-US', { maximumSignificantDigits: 3 });
const asked = Number(process.argv[2]);

console.log('## Thanatos by bus\n\n| Speed | Straight road | Road 1.3 times as long |\n| --- | --- | --- |');
for (const v of [10, 15, 20, 30]) console.log(`| ${v} km/h | ${show(byBus(v, 1))} m | ${show(byBus(v, 1.3))} m |`);

const range = ladder(asked ? [asked, asked] : [byBus(10, 1.3), byBus(30, 1)]);
console.log(
  '\n## Every ship that the book compares\n\n| Ship | Shortest | Ours | Longest | Sure within |\n| --- | --- | --- | --- | --- |',
);
let wrong = 0;
for (const [ship, [low, high]] of [...range].sort((a, b) => size(a[0]).metres - size(b[0]).metres)) {
  const ours = size(ship).metres;
  const outside = ours < low * 0.999 || ours > high * 1.001;
  if (outside) wrong++;
  console.log(
    `| ${size(ship).name} | ${show(low)} m | ${show(ours)} m${outside ? ' (outside)' : ''} | ${show(high)} m | ${(high / low).toFixed(1)} × |`,
  );
}
if (!asked) {
  for (const [ship, low, high, of, why] of rules) {
    const ratio = size(ship).metres / size(of).metres;
    if (ratio < low * 0.999 || ratio > high * 1.001)
      throw new Error(`${ship} breaks the rule "${why}" of ${of}: ${ratio.toFixed(2)}`);
  }
  if (wrong) throw new Error('A chosen length lies outside its range.');
}

// A hull fills about half of the box round it.
const box = (hull: NewSpeciesHull) => newSpecies[hull].metres * newSpecies[hull].beam * newSpecies[hull].height;
const room = (hull: NewSpeciesHull) =>
  berth(newSpecies[hull].metres) * berth(newSpecies[hull].beam) * berth(newSpecies[hull].height);
const holds: [NewSpeciesHull, [number, NewSpeciesHull][]][] = [
  [
    'tns-thanatos',
    [
      [10, 'tns-valor'],
      [100, 'tns-et-21'],
    ],
  ],
  [
    'tns-leviathan',
    [
      [30, 'tns-liberty'],
      [500, 'tns-et-21'],
    ],
  ],
  ['tns-hss-aurora', [[8, 'tns-liberty']]],
  ['tns-omni-carrier', [[24, 'tns-omni-frigate']]],
];
console.log('\n## Do the carried ships fit?\n\n| Carrier | Carries | Share of the hull |\n| --- | --- | --- |');
for (const [hull, load] of holds) {
  const used = load.reduce((sum, [n, ship]) => sum + n * room(ship), 0) / (box(hull) / 2);
  if (used > 0.25) throw new Error(`${hull} gives ${used} of her hull to docks`);
  console.log(
    `| ${newSpecies[hull].name} | ${load.map(([n, ship]) => `${n} × ${newSpecies[ship].name}`).join(', ')} | ${(used * 100).toFixed(1)}% |`,
  );
}
const prime = newSpecies['tns-prime'].metres;
console.log(`\nRoom for each of Lowelana's 50: ${show(box('tns-lowelana') / 2 / 50)} m³.`);
console.log(`Gap between two of the 637 guns of Prime 29: ${show(Math.sqrt((Math.PI * prime ** 2) / 637) / 1000)} km.`);
