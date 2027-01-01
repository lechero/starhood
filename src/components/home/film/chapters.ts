import { OPENING_PURSE } from '~/lib/uncharted/money';
import { magpie } from '~/lib/uncharted/ship';

/** The first voyage. Each part is a chapter of the film, and begins at an even beat. */
export const chapters = [
  {
    id: 'earth',
    beat: 2,
    side: 'left',
    world: 'Earth',
    port: 'Highport',
    image: '/uncharted/rooms/core-jobs',
    widths: [640, 1280],
    alt: 'The job board at Highport overlooking the docks',
    title: 'Your name is on the papers.',
    story: `You own ${magpie.name}, a ${magpie.class}-class freighter. You’ve got four officers and ${OPENING_PURSE.toLocaleString('en-US')} credits. A survey team needs passage to the Moon. Can you fit their gear alongside a load of machinery?`,
  },
  {
    id: 'moon',
    beat: 4,
    side: 'right',
    world: 'Moon',
    port: 'Shackleton Port',
    image: '/uncharted/stations/moon-day',
    widths: [624, 1248],
    alt: 'Fuel tanks and gantries above the lunar surface',
    title: 'Get paid both ways.',
    story:
      'Unload the machinery, settle the crew’s wages and check the price of metals. A full hold on the way back to Earth might pay for a faster drive.',
  },
  {
    id: 'mars',
    beat: 6,
    side: 'left',
    world: 'Mars',
    port: 'Phobos Yard',
    image: '/uncharted/grounds/phobos-yard-wide',
    widths: [960, 1920],
    alt: 'The red disk of Mars beyond the yard’s glass roof',
    title: 'How much is a day worth?',
    story:
      'A slower burn saves fuel, but your crew eats and draws wages every day. Plot a course to Ceres and decide how long you can afford to spend beyond the patrol line.',
  },
  {
    id: 'ceres',
    beat: 8,
    side: 'right',
    world: 'Ceres',
    port: 'Occator Exchange',
    image: '/uncharted/rooms/frontier-yard',
    widths: [640, 1280],
    alt: 'The outfitter’s cage at Occator Exchange, hung with tools and spare parts',
    title: 'Pack for the dark.',
    story:
      'This is the last port before you’re on your own. Fill the tanks, stock the galley and have the outfitter bolt a drill under your shuttle. Out there you’ll only have what you brought.',
  },
  {
    id: 'belt',
    beat: 10,
    side: 'left',
    world: 'The Belt',
    port: 'The Long Drift',
    image: '/prospect/rock',
    widths: [640, 1280],
    alt: 'A rock on the prospecting desk, with a scout’s light running over it and drones on the ground',
    title: 'Listen for the good one.',
    story:
      'Your sensors sweep the drift, and three rocks answer. One of them shines a little too much for plain stone. Mark it, send a shuttle ahead and go and have a look.',
  },
  {
    id: 'prospect',
    beat: 12,
    side: 'right',
    world: 'The Belt',
    port: 'Patient Anvil',
    image: '/prospect/glass',
    widths: [640, 1280],
    alt: 'The same rock as clear as glass, with three veins of ore inside',
    title: 'Know before you drill.',
    story:
      'Three drones land where the ground looks promising. They strike it, listen for two hours and cost you nothing. Then the rock is as clear as glass, and you can see which sign told the truth.',
  },
  {
    id: 'claim',
    beat: 14,
    side: 'right',
    world: 'The Belt',
    port: 'Occator claims office',
    image: '/uncharted/rooms/frontier-claims',
    widths: [640, 1280],
    alt: 'A holographic survey of asteroids at the claims office',
    title: 'Make your mark on the Belt.',
    story:
      'File your claim, send your shuttle out to drill and find a market for the ore. For once, the cargo coming through the airlock is yours from the start.',
  },
] as const;

/** The stops on the flight bar: the worlds of the voyage, each with its first chapter. */
export const stops = chapters.filter(({ world }, i) => world !== chapters[i - 1]?.world);

/** What the labels on her say, and where they point. */
export const labels = [
  { at: 'bridge', head: `${magpie.metres} metres`, text: `${magpie.cabins} cabins behind the bridge` },
  { at: 'pods', head: `${magpie.pods} pods`, text: 'of anything that pays' },
  { at: 'cradles', head: `${magpie.cradles} cradles`, text: 'for the small craft' },
  { at: 'drives', head: 'Twin drives', text: `and food for ${magpie.provisionsDays} days` },
] as const;

/** What she finds in the Belt. Each is there from one beat to another, and points at a place in the scene. */
export const finds = [
  { chapter: 'belt', at: 'rock0', from: 10.3, to: 10.97, head: 'Patient Anvil', text: 'bright, and turning slowly' },
  { chapter: 'belt', at: 'rock1', from: 10.4, to: 10.72, head: 'Odd Thimble', text: 'plain stone' },
  { chapter: 'belt', at: 'rock2', from: 10.5, to: 10.72, head: 'Late Barrel', text: 'dark, and mostly gravel' },
  { chapter: 'prospect', at: 'sign0', from: 12.64, to: 12.99, head: 'Iron-nickel', text: '24 m down' },
  { chapter: 'prospect', at: 'sign1', from: 12.69, to: 12.99, head: 'Nothing', text: 'but old glass' },
  { chapter: 'prospect', at: 'sign2', from: 12.74, to: 12.99, head: 'Hydrated ore', text: '9 m down' },
] as const;
