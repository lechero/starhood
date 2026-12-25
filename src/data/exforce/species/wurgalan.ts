import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'wurgalan',
  name: 'Wurgalan',
  nickname: 'Octopussies',
  tier: 3,
  coalition: 'maxolhx',
  patron: 'bosphuraq',
  height: 1.6,
  heightTier: 'ours',
  color: 0xb57bff,
  emblem: [
    ['M27.5 38Q27.9 41 28.4 42.6 28.8 44.2 29.6 45.8 30.4 47.4 31.6 48.9 32.8 50.4 34.5 51.6 36.2 52.8 38.4 53.5 40.6 54.3 43.2 54.4 45.8 54.6 48.7 54 51.6 53.4 57.8 50.3A1.8 1.8 0 0 0 55.9 47.2Q50.4 49.4 48.1 49.6 45.7 49.8 43.9 49.4 42 49.1 40.7 48.4 39.3 47.6 38.5 46.8 37.7 45.9 37.2 45 36.7 44.1 36.5 43.1 36.3 42.2 36.3 41.2 36.3 40.2 36.5 38Z', 'half'],
    ['M23.7 31.9Q21.8 33.9 20.9 35.2 20.1 36.4 19.4 37.9 18.7 39.5 18.4 41.2 18.1 43 18.3 44.9 18.4 46.8 19.2 48.8 19.9 50.8 21.3 52.7 22.8 54.7 24.9 56.4 27.1 58.1 32.9 60.7A1.8 1.8 0 0 0 34.1 57.3Q29.4 54.7 27.9 53.1 26.4 51.6 25.6 50.1 24.8 48.6 24.6 47.2 24.4 45.9 24.5 44.9 24.6 43.8 25 43 25.4 42.2 25.9 41.6 26.4 41 27.1 40.4 27.7 39.9 29.3 38.9Z'],
    ['M26.2 25.1Q23.4 24.9 21.8 25 20.3 25 18.7 25.5 17.1 25.9 15.5 26.7 14 27.6 12.6 28.9 11.2 30.2 10.1 32.1 9 33.9 8.4 36.2 7.7 38.5 7.7 41.3 7.7 44 9.4 50.2A1.8 1.8 0 0 0 12.8 49Q11.9 43.7 12.2 41.6 12.4 39.5 13.1 37.9 13.8 36.4 14.7 35.3 15.6 34.3 16.5 33.8 17.4 33.2 18.2 33 19.1 32.8 19.9 32.8 20.7 32.8 21.6 33 22.4 33.2 24.2 33.8Z'],
    ['M33 22.7Q31.4 20.4 30.4 19.3 29.4 18.1 28 17.2 26.7 16.2 25.1 15.5 23.4 14.8 21.5 14.5 19.6 14.2 17.5 14.5 15.4 14.8 13.2 15.8 11 16.7 8.8 18.4 6.7 20.1 2.9 25.3A1.8 1.8 0 0 0 5.9 27.2Q9.5 23.2 11.3 22.1 13.2 21 14.8 20.6 16.5 20.1 17.8 20.2 19.2 20.2 20.2 20.6 21.2 21 21.8 21.5 22.5 22 23 22.7 23.5 23.3 23.9 24.1 24.3 24.8 24.9 26.7Z'],
    ['M39.1 26.6Q39.9 24 40.2 22.4 40.4 20.9 40.4 19.3 40.3 17.6 39.8 15.9 39.3 14.2 38.4 12.5 37.4 10.9 35.8 9.4 34.3 7.9 32.2 6.8 30.1 5.7 27.4 5 24.7 4.4 18.3 4.7A1.8 1.8 0 0 0 18.7 8.2Q24.1 8.6 26.1 9.3 28.1 10 29.5 11.1 30.8 12.1 31.6 13.2 32.4 14.2 32.7 15.3 33.1 16.3 33.1 17.1 33.1 18 32.9 18.8 32.7 19.6 32.4 20.4 32 21.1 31 22.8Z'],
    ['M39.8 33.8Q42.4 32.8 43.8 32 45.1 31.3 46.4 30.2 47.6 29.1 48.7 27.7 49.7 26.3 50.4 24.5 51.1 22.6 51.3 20.5 51.5 18.4 51 16 50.6 13.7 49.4 11.2 48.2 8.7 44.1 3.9A1.8 1.8 0 0 0 41.5 6.4Q44.6 10.8 45.3 12.8 45.9 14.9 46 16.6 46.1 18.3 45.7 19.6 45.4 20.9 44.8 21.8 44.2 22.7 43.5 23.2 42.8 23.8 42.1 24.1 41.4 24.5 40.5 24.6 39.7 24.8 37.8 25.1Z'],
    ['M34.7 38.9Q37.1 40.3 38.5 40.9 39.9 41.4 41.6 41.8 43.2 42.1 45 42 46.8 41.9 48.6 41.3 50.4 40.7 52.2 39.5 54 38.4 55.6 36.6 57.1 34.7 58.3 32.3 59.5 29.8 60.7 23.5A1.8 1.8 0 0 0 57.1 23.1Q55.6 28.2 54.5 30 53.3 31.9 52 33 50.7 34.1 49.5 34.6 48.2 35.1 47.2 35.2 46.1 35.3 45.3 35.2 44.4 35 43.7 34.6 43 34.2 42.3 33.7 41.6 33.2 40.3 31.8Z'],
    ['M20 31A12 12 0 1 1 44 31A12 12 0 1 1 20 31Z'],
    ['M25 31A7 7 0 1 1 39 31A7 7 0 1 1 25 31Z', 'cut'],
    ['M28.6 31A3.4 3.4 0 1 1 35.4 31A3.4 3.4 0 1 1 28.6 31Z'],
  ],
  figure: true,
  article: {
    summary:
      'Land-going cousins of nothing on Earth, with seven limbs that serve as arms and legs and an eighth on the forehead. They bow very low to those above them. Ask the Urgar what they are like to those below.',
    aliases: ['Squids', 'Octopussies'],
    facts: [
      { label: 'Body', value: 'Octopus-like, with a trunk and seven arm-legs', tier: 'wiki' },
      { label: 'Also', value: 'A gripping tentacle on the forehead', tier: 'wiki' },
      { label: 'Blood', value: 'Purple and thick', tier: 'wiki' },
      { label: 'Government', value: 'Authoritarian, and proud of it', tier: 'wiki' },
      { label: 'Technology', value: 'A little behind the Kristang', tier: 'wiki' },
      { label: 'Known for', value: 'Dislike of everyone else', tier: 'wiki' },
      { label: 'In the story from', value: 'Zero Hour, perhaps earlier', tier: 'measured' },
    ],
    sections: [
      {
        title: 'How to run on seven legs',
        text: [
          'Throw the front two out together, plant them, and whip them back beneath you. Use the ones at the sides in pairs. Hold the last one straight out behind like a tail, so that you do not fall over at speed. If you are carrying a rifle, start again with fewer.',
          'It keeps a brain busy. People who fear that a Wurgalan could aim five guns at once can relax. It can follow one target at a time, the same as you, and centuries of tinkering with its genes have not changed that.',
        ],
      },
      {
        title: 'A people who bow',
        text: [
          'The Bosphuraq took them in fairly recently, and everything in their lives is a matter of rank. An envoy who meets the Thuranin tucks in his limbs until he is the shorter one. The Thuranin are touchy about being small, and it is wise to help them forget it.',
          'Strangers are despised, even by the standards of their coalition. That is a high bar.',
        ],
      },
      {
        title: 'How they fight',
        text: [
          'For others. The Bosphuraq send them against the Ruhar and the Torgalau. They hold many worlds with garrisons, stations and flights of dropships, and hold them unevenly: a sharp blow at the sky above, and the rest comes loose. A commander who loses is expected to kill herself. At least one officer has worked out that this keeps their masters safe from clever clients. He did not say so aloud.',
        ],
      },
      {
        title: 'The Urgar',
        text: [
          'Every people of standing has a client, so the Wurgalan wanted one. They took the Urgar, who had just learned to cast bronze. Then they took their home world, and worked them almost to extinction.',
        ],
      },
      {
        title: 'Squidworld',
        book: 9.5,
        text: [
          'One of their planets, Stiglord, was wanted by the Achakai, a band of Kristang outcasts who needed a world to be counted as a clan. The Alien Legion went along to help. Humans called the place Squidworld. It has new owners.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'Their height in figures. A Thuranin comes up to three quarters of it. The rest is our guess.',
        ],
      },
    ],
    named: {
      title: 'Known Wurgalan',
      list: [
        { name: 'Oostlet Nobanu', also: ['Ooslet Nobanu'], note: 'The envoy with the dangerous thoughts and the good sense to keep them to himself.', book: 10 },
      ],
    },
    links: [
      { to: 'species/torgalau', as: 'enemy of', note: 'A war fought for their patrons.' },
      { to: 'species/ruhar', as: 'enemy of', note: 'Sent by the Bosphuraq.' },
      { to: 'species/urgar', as: 'see also', note: 'Taken as clients, and almost wiped out.' },
      { to: 'org/achakai', as: 'enemy of', book: 9.5 },
      { to: 'org/alien-legion', as: 'enemy of', book: 9.5 },
    ],
    sources: [exforceWiki('Wurgalan'), exforceWiki('Urgar'), exforceWiki('Timeline')],
  },
};
