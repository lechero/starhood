import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'maxolhx',
  name: 'Maxolhx',
  nickname: 'Rotten kitties',
  tier: 1,
  coalition: 'maxolhx',
  height: 1.85,
  heightTier: 'ours',
  color: 0x9fc4ff,
  emblem: [
    ['M3.4 45.8C6.2 25.5 24.6 9 60.6 10.8C61.5 33.8 48.6 53.2 27.4 53.2C18.2 53.2 12.6 48.6 3.4 45.8Z'],
    ['M13.6 41.2C17.3 28.3 32 19.1 52.3 18.6C51.4 33.8 42.1 46.3 28.3 46.3C21.9 46.3 18.2 43.1 13.6 41.2Z', 'cut'],
    ['M25.1 24.2C31.1 20.9 37.5 19.6 45.4 19.1C46.8 24.6 46.3 32 42.1 37.5C38.5 42.1 33.8 44.9 28.3 46.3C22.8 40.3 20.9 31.1 25.1 24.2Z', 'half'],
    ['M35.2 20C40.3 26.5 40.3 37.5 33.8 44.9C28.3 39.4 27.4 28.3 35.2 20Z'],
  ],
  figure: true,
  article: {
    summary:
      'Sabre-toothed rulers of one half of the galaxy, quite certain that the other half is a clerical error.',
    aliases: ['Rotten kitties', 'Maxolhx Hegemony'],
    facts: [
      { label: 'Body', value: 'Cat-like, on two legs, with fine fur', tier: 'wiki' },
      { label: 'Eyes', value: 'Yellow', tier: 'wiki' },
      { label: 'Teeth', value: 'Upper fangs past the lower lip', tier: 'wiki' },
      { label: 'In the blood', value: 'Machines too small to see', tier: 'wiki' },
      { label: 'Government', value: 'The Hegemony', tier: 'wiki' },
      { label: 'Known for', value: 'Control, or the loss of it', tier: 'wiki' },
      { label: 'Met in person from', value: 'Zero Hour', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'Uncomfortably familiar',
        text: [
          'Under the fur they are built more like us than any other people we know of. The likeness ends at the teeth. Swarms of machines in their blood mend wounds, add strength and can put the owner into a long sleep. They can also kill him with a shock, if he decides that he would rather not be a prisoner.',
        ],
      },
      {
        title: 'Born to rule',
        text: [
          'The Maxolhx believe that the galaxy belongs to them, and that the rest of it will come round. They need to hold the reins. In a fight they are losing, they leave. If they cannot leave, they die by their own hand. In between, they shout.',
          'Clients are there to be used. The Thuranin are tools. The Bosphuraq are tools with useful opinions.',
        ],
      },
      {
        title: 'The pupils who turned',
        text: [
          'The Rindhalu found them young and taught them for a very long time. The Maxolhx learned, saved up, and collected weapons left behind by the Elders. Then they struck. The Rindhalu lost their home world and answered in kind, and the Elders’ own war machines woke up and beat both sides nearly to nothing.',
          'Later they tried again with something smaller. One of the machines destroyed four of their worlds and a fleet. Since then the two great powers fight through their clients, and each says that the other began it.',
        ],
      },
      {
        title: 'How they fight',
        text: [
          'Seldom, and with ships nobody else can match except the Rindhalu. Their signals are locked with quantum keys that cannot be copied. Thousands of them fit in a lunch box.',
        ],
      },
      {
        title: 'And humans',
        book: 10,
        text: [
          'It went badly from the start. Pirates in a patched-up carrier destroyed two of their cruisers, stole the keys, which they call pixies, and built a warship from the pieces of others. When a Maxolhx task force came to Earth at last, it met that ship and a promise: touch this planet, and Elder weapons hidden across the galaxy will wake the Sentinels for all of us. The task force went home.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'Who really fired first in the old war, and why that woke the machines. Also their height. It is ours, chosen because they are so close to us in build.',
        ],
      },
    ],
    named: {
      title: 'Known Maxolhx',
      list: [
        { name: 'Illiath', note: 'Captain of the patrol cruiser Vortan. Keeps being nearly right, which is dangerous.', book: 9 },
        { name: 'Admiral Urkan', note: 'Hears Illiath’s theories. Sometimes believes them.', book: 9 },
        { name: 'Admiral Denoth', note: 'Took the Wormhole Task Force to Earth in the Arvoxita. Brought it back.', book: 10 },
        { name: 'Komatsu', note: 'Commands the battlecruiser Rexakan.', book: 9 },
        { name: 'Mr. Snuggles', note: 'A captive’s human name. Danced to Funkytown, not by choice.', book: 5 },
        { name: 'Elmo, Bert and Ernie', note: 'Three more captives. The naming had not improved.', book: 10 },
      ],
    },
    links: [
      { to: 'species/rindhalu', as: 'enemy of', note: 'Once their teachers.' },
    ],
    sources: [exforceWiki('Maxolhx'), exforceWiki('Sentinels'), exforceWiki('Timeline')],
  },
};
