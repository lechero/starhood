import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'outsiders',
  name: 'Outsiders',
  tier: 0,
  coalition: 'none',
  color: 0x7d70ff,
  emblem: [
    ['M22.6 37.3Q22.6 37.6 22.5 37.4 22.2 37.2 22.1 36.6 21.9 36 22.2 35 22.6 34.1 23.5 33.2 24.4 32.3 26 31.7 27.5 31.2 29.6 31.5 31.5 31.8 33.4 33.1 35.4 34.4 38.2 38.8A1.5 1.5 0 0 0 40.9 37.8Q37.9 32.1 35.5 30.1 33 28.3 30.2 27.6 27.4 26.9 24.8 27.4 22.2 28 20.3 29.4 18.3 30.9 17.3 32.9 16.2 35 16.2 37.1 16.3 39.2 17.3 40.9 18.3 42.7 21.9 44.5Z', 'half'],
    ['M26.2 41.9Q26.2 41.6 26.4 41.8 26.6 41.9 26.8 42.5 26.9 43.2 26.6 44.1 26.3 45.1 25.3 46 24.4 46.9 22.8 47.4 21.3 47.9 19.3 47.7 17.3 47.3 15.4 46.1 13.5 44.8 10.7 40.3A1.5 1.5 0 0 0 7.9 41.4Q10.9 47.1 13.4 49 15.8 50.9 18.6 51.6 21.4 52.2 24 51.7 26.6 51.2 28.5 49.8 30.5 48.3 31.6 46.2 32.6 44.2 32.6 42.1 32.5 39.9 31.5 38.2 30.5 36.5 26.9 34.7Z', 'half'],
    ['M19.4 39.6A5.1 5.1 0 1 1 29.5 39.6A5.1 5.1 0 1 1 19.4 39.6Z', 'cut'],
    ['M20.6 39.6A3.8 3.8 0 1 1 28.2 39.6A3.8 3.8 0 1 1 20.6 39.6Z'],
    ['M13.5 12.6C24.4 2.5 41.3 5 49.7 14.3C59 24.4 61.5 39.6 51.4 50.5C53.1 40.4 49.7 31.2 42.5 22.7C34.5 15.1 24.4 11.8 13.5 12.6Z'],
  ],
  figure: false,
  article: {
    book: 19,
    summary: 'A people from beyond the Milky Way. That one line is all the fan wiki has.',
    facts: [
      { label: 'Home', value: 'Not in this galaxy', tier: 'wiki' },
      { label: 'Body', value: 'Never described in anything we have read', tier: 'wiki' },
      { label: 'Technology', value: 'Unknown. We put them level with the Elders, who feared something out there', tier: 'measured' },
    ],
    sections: [
      {
        title: 'What we can piece together',
        tier: 'measured',
        text: [
          'The Elders built a shield round the galaxy against a threat from outside it. The publisher’s summary of Ground State speaks of an enemy with a gateway into our galaxy, now destroyed, and of two of them left on this side in ships that outmatch Valkyrie. We take all this to be the same people. The wiki does not say so.',
        ],
      },
      {
        title: 'The last book',
        tier: 'measured',
        book: 20,
        text: [
          'By the summary of Last Ride they are beaten and cut off, and in dying they set loose something that is eating the galaxy. It is not a thing one can shoot.',
        ],
      },
      {
        title: 'What we do not know',
        text: ['Nearly all of it. If you have read the last books, you know more than this page does.'],
      },
    ],
    sources: [exforceWiki('Known_Species_in_ExForce'), exforceWiki('ExForce_19:_Ground_State'), exforceWiki('ExForce_20:_Last_Ride')],
  },
};
