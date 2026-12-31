import { OPENING_PURSE } from '~/lib/uncharted/money';
import { magpie } from '~/lib/uncharted/ship';

/** What the rock says until somebody gives it a name, and how many letters go on it. */
export const UNNAMED = 'YOUR CORP';
export const LONGEST = 18;

/** The four ports of the first voyage. Each is a chapter of the film, and begins at an even beat. */
export const chapters = [
  {
    id: 'earth',
    beat: 2,
    world: 'Earth',
    port: 'Highport',
    image: 'rooms/core-jobs',
    widths: [640, 1280],
    alt: 'The job board at Highport overlooking the docks',
    title: 'Your name is on the papers.',
    story: `You own ${magpie.name}, a ${magpie.class}-class freighter. You’ve got four officers and ${OPENING_PURSE.toLocaleString('en-US')} credits. A survey team needs passage to the Moon. Can you fit their gear alongside a load of machinery?`,
  },
  {
    id: 'moon',
    beat: 4,
    world: 'Moon',
    port: 'Shackleton Port',
    image: 'stations/moon-day',
    widths: [624, 1248],
    alt: 'Fuel tanks and gantries above the lunar surface',
    title: 'Get paid both ways.',
    story:
      'Unload the machinery, settle the crew’s wages and check the price of metals. A full hold on the way back to Earth might pay for a faster drive.',
  },
  {
    id: 'mars',
    beat: 6,
    world: 'Mars',
    port: 'Phobos Yard',
    image: 'grounds/phobos-yard-wide',
    widths: [960, 1920],
    alt: 'The red disk of Mars beyond the yard’s glass roof',
    title: 'How much is a day worth?',
    story:
      'A slower burn saves fuel, but your crew eats and draws wages every day. Plot a course to Ceres and decide how long you can afford to spend beyond the patrol line.',
  },
  {
    id: 'ceres',
    beat: 8,
    world: 'Ceres',
    port: 'Occator Exchange',
    image: 'rooms/frontier-claims',
    widths: [640, 1280],
    alt: 'A holographic survey of asteroids at the claims office',
    title: 'Put your corp on a rock.',
    story:
      'Buy a claim, send your shuttle out to drill and find a market for the ore. For once, the cargo coming through the airlock is yours from the start.',
  },
] as const;

/** What the labels on her say, and where they point. */
export const labels = [
  { at: 'bridge', head: `${magpie.metres} metres`, text: `${magpie.cabins} cabins behind the bridge` },
  { at: 'pods', head: `${magpie.pods} pods`, text: 'of anything that pays' },
  { at: 'cradles', head: `${magpie.cradles} cradles`, text: 'for the small craft' },
  { at: 'drives', head: 'Twin drives', text: `and food for ${magpie.provisionsDays} days` },
] as const;
