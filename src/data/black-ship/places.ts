import { battlePage, sidePage, type TopicText } from './text';

// The places of Book one that are not a station of their own. Each picture is
// a small chart of the system, drawn from `sky`. No source gives a distance,
// so the chart shows what is near what and nothing more.

export type Body = { label: string; x: number; y: number; r: number; color: string; ring?: boolean };
export type Mark = { label: string; x: number; y: number; to?: string };
export type Place = TopicText & { sky: { bodies: readonly Body[]; marks: readonly Mark[] } };

export const places: readonly Place[] = [
  {
    id: 'gint-trax',
    name: 'Gint Trax',
    type: 'Star system',
    summary:
      'A border system with a jump point, a town of wrecks and a secret in a rock. Most of Book one happens here.',
    color: '#ff9f7a',
    sky: {
      bodies: [
        { label: 'The star', x: 60, y: 260, r: 46, color: '#ffcf8a' },
        { label: 'A planet', x: 520, y: 300, r: 58, color: '#7d9bb8' },
        { label: 'Its moon', x: 650, y: 210, r: 17, color: '#a8adb5' },
      ],
      marks: [
        { label: 'Wood Shaft', x: 706, y: 176, to: 'tbs-wood-shaft' },
        { label: 'Hidden station', x: 320, y: 110, to: 'tbs-asteroid-station' },
        { label: 'Jump point', x: 930, y: 300 },
      ],
    },
    sections: [
      {
        title: 'What happens here',
        text: [
          'The prince’s fleet comes through on the way to friendly space and finds twelve ships in its path. After that come the ambush, a bargain with a station master, a raid on a rock, and the defense of Wood Shaft.',
        ],
      },
      {
        title: 'Why here',
        text: [
          'Two territories share one jump point, that of House Cayston and that of House Finnegan. Whoever travels between them has to pass. A military post watched the point a thousand years ago, and Wood Shaft grew out of that post. Another jump point exists. It is unstable, and its keepers say that no ship has been lost there for ten years.',
        ],
      },
    ],
    facts: [
      {
        label: 'Territory',
        value: 'Between House Cayston and House Finnegan',
        tier: 'stated',
        at: 'ch 11, 3:25:07',
      },
      {
        label: 'Wood Shaft to the hidden station',
        value: '1.5 hours without a jump',
        tier: 'worked',
        at: 'ch 15, 5:34:18',
      },
      { label: 'News from outside', value: 'None. House Cayston jams it', tier: 'stated', at: 'ch 10, 3:07:27' },
    ],
    links: [
      { to: battlePage('gint-trax'), as: 'see also' },
      { to: battlePage('wood-shaft'), as: 'see also' },
    ],
    aliases: ['system jump point border Cayston Finnegan'],
  },
  {
    id: 'volantis',
    name: 'Volantis',
    type: 'Colony world',
    summary: 'Wyatt’s home: blue oceans, wide land, a forest at the edge of a city, and very bad-tempered birds.',
    color: '#6fc3e0',
    sky: {
      bodies: [{ label: 'Volantis', x: 420, y: 290, r: 150, color: '#4f9fc4', ring: true }],
      marks: [
        { label: 'Orbital dock', x: 640, y: 150, to: 'tbs-volantis-dock' },
        { label: 'To Valac: over five days', x: 860, y: 300 },
      ],
    },
    sections: [
      {
        title: 'The world',
        text: [
          'From above one sees oceans, broad continents and a thin line of blue and violet air. House Gimor rules it through a baron. The house is known for waiting until it is clear who will win. People here grow food and keep animals, and rangers hunt the clix’al, a running bird of three meters that ruins crops. A chasing game for children is named after it.',
        ],
      },
      {
        title: 'Valac',
        text: [
          'In the next system a moon called Valac has air and little gravity, which makes it a fine place for games. When Wyatt was about eight, the schools of Volantis sent their pupils there on freighters. Raiders were waiting. More than six thousand people did not come back, and 1,026 did. Wyatt was one of them.',
        ],
      },
    ],
    facts: [
      { label: 'Ruled by', value: 'House Gimor', tier: 'stated', at: 'ch 20, 8:21:06' },
      { label: 'To Valac', value: 'Over 5 days by freighter', tier: 'stated', at: 'ch 20, 8:35:28' },
      { label: 'Came back from Valac', value: 1026, unit: 'people', tier: 'stated', at: 'ch 20, 8:56:16' },
    ],
    links: [
      { to: 'tbs-freighter', as: 'see also' },
      { to: 'guide/tbs-animals', as: 'see also' },
      { to: sidePage('tbs-principality'), as: 'see also' },
    ],
    aliases: ['home Wyatt planet Valac moon Gimor school games'],
  },
  {
    id: 'camrim',
    name: 'Camrim',
    type: 'Capital world',
    summary: 'The seat of Duke Draymor, with sun, gardens and a mansion that his own son may not leave.',
    color: '#d7b26a',
    sky: {
      bodies: [
        { label: 'Its sun', x: 120, y: 130, r: 60, color: '#ffe0a0' },
        { label: 'Camrim', x: 520, y: 320, r: 96, color: '#b99a5d' },
      ],
      marks: [{ label: 'The Duke’s mansion', x: 700, y: 250 }],
    },
    sections: [
      {
        title: 'What happens here',
        text: [
          'We see it once, late in the book: sun, gardens and a mansion. The Duke quarrels with his son Gabriel about whether the end is worth the means. Then he receives a marquis, hears bad news about a ship, and gives new orders.',
        ],
      },
    ],
    facts: [
      { label: 'Ruled by', value: 'Duke Cornelius Draymor', tier: 'stated', at: 'ch 19, 8:00:16' },
      { label: 'Spelling', value: 'Camrim on the wiki. The narrator’s captions write it in three ways', tier: 'wiki' },
    ],
    links: [{ to: sidePage('tbs-draymor'), as: 'see also' }],
    aliases: ['Duke seat world Gabriel Veronica'],
  },
  {
    id: 'lingering',
    name: 'The Lingering Systems',
    type: 'Region',
    summary:
      'Seven poor star systems where nothing happens. The first page of the book is set here for that reason.',
    color: '#c7a58c',
    sky: {
      bodies: [
        { label: 'Red dwarf', x: 160, y: 270, r: 40, color: '#e0674f' },
        { label: '', x: 330, y: 90, r: 9, color: '#e9c37e' },
        { label: '', x: 470, y: 420, r: 8, color: '#e0674f' },
        { label: '', x: 600, y: 160, r: 11, color: '#f4e3b8' },
        { label: '', x: 730, y: 350, r: 8, color: '#e0674f' },
        { label: '', x: 850, y: 110, r: 9, color: '#b9cbe8' },
        { label: '', x: 920, y: 440, r: 10, color: '#e9c37e' },
      ],
      marks: [
        { label: 'Outpost Kaelen', x: 270, y: 330, to: 'tbs-outpost-kaelen' },
        { label: 'Compost rock', x: 90, y: 400 },
      ],
    },
    sections: [
      {
        title: 'What there is',
        text: [
          'A few worlds, some stations and a great deal of compost, which richer farm worlds nearby buy. House Cayston controls the region. A post here is a punishment, or a safe place for a noble who should not be trusted with anything important. Pirates stay away, because there is nothing to take.',
          'Every commoner who flies here knows where Wood Shaft is.',
        ],
      },
    ],
    facts: [
      { label: 'Star systems', value: 7, tier: 'stated', at: 'ch 3, 32:01' },
      { label: 'Controlled by', value: 'House Cayston', tier: 'stated', at: 'ch 3, 32:01' },
      { label: 'Main product', value: 'Compost', tier: 'stated', at: 'ch 3, 32:01' },
    ],
    links: [
      { to: battlePage('royal-favor'), as: 'see also' },
      { to: sidePage('tbs-cayston'), as: 'see also' },
      { to: 'tbs-compost-hauler', as: 'see also' },
    ],
    aliases: ['red dwarf poor region compost'],
  },
];
