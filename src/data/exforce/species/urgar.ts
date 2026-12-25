import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'urgar',
  name: 'Urgar',
  tier: 4,
  coalition: 'none',
  patron: 'human',
  patronBook: 15,
  color: 0xc98b5a,
  emblem: [
    ['M16.6 55.6A29 29 0 1 1 47.4 55.6L43.4 49.2A21.5 21.5 0 1 0 20.6 49.2Z'],
    ['M12 52.5A6.5 6.5 0 1 1 25 52.5A6.5 6.5 0 1 1 12 52.5Z'],
    ['M39 52.5A6.5 6.5 0 1 1 52 52.5A6.5 6.5 0 1 1 39 52.5Z'],
    ['M32 13C34 21 42 24 42 33C42 40 37 44 32 44C27 44 22 40 22 33C22 28 26 26 27 21C29 23 30 24 30 26C32 22 33 18 32 13Z', 'half'],
    ['M32 27C33 31 37 33 37 37C37 41 35 43 32 43C29 43 27 41 27 37C27 33 31 31 32 27Z'],
  ],
  figure: false,
  article: {
    summary:
      'They had just learned to cast bronze when a wormhole opened a road to their sky. The Wurgalan came down it.',
    facts: [
      { label: 'Body', value: 'Never described', tier: 'wiki' },
      { label: 'Home', value: 'Taken from them', tier: 'wiki' },
      { label: 'When found', value: 'In their bronze age', tier: 'wiki' },
      { label: 'Numbers', value: 'A few million, by one account', tier: 'wiki' },
      { label: 'Numbers later', value: 20000, tier: 'wiki', book: 15 },
      { label: 'First masters', value: 'The Wurgalan', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'A people taken for show',
        text: [
          'The Wurgalan had no need of them. Other peoples of their rank had clients, and it hurt to be without. So they took the Urgar, and then the Urgar’s world, and moved the survivors to a harsh planet where nothing lives outside the habitats.',
          'There they were worked to death. The Maxolhx, who are not known for mercy, stepped in to stop it before the last of them were gone. After that they were used more carefully. A Kristang master, people said, would have been a rescue.',
        ],
      },
      {
        title: 'Twenty thousand',
        book: 15,
        text: [
          'Humans took them in. They had to talk Skippy into it first, and did so by showing him what was in it for him. The Urgar are the first people humanity has ever had in its care.',
          'One page of the wiki calls them our clients. The species chart says they are only under our protection. After what the word client has meant to them, we hope it is the second.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'What they look like, what they called their world and what they made there. The emblem is a bronze neck ring around a fire that has not gone out.',
          'Their numbers are uncertain: a few million on one page of the wiki, far fewer on another. The second may only be later.',
        ],
      },
    ],
    links: [
      { to: 'species/human', as: 'protected by', book: 15 },
    ],
    sources: [exforceWiki('Urgar'), exforceWiki('Wurgalan')],
  },
};
