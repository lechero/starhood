import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'elder',
  name: 'Elders',
  tier: 0,
  coalition: 'none',
  height: 2.4,
  heightTier: 'wiki',
  color: 0xe4d3ff,
  emblem: [
    ['M2.5 32A29.5 13.3 0 1 1 61.5 32A29.5 13.3 0 1 1 2.5 32ZM11.1 32A20.9 6.7 0 1 1 52.9 32A20.9 6.7 0 1 1 11.1 32Z', 'half'],
    ['M32-2.3C46.3 18.7 46.3 45.3 32 66.3C17.7 45.3 17.7 18.7 32-2.3Z', 'cut'],
    ['M32 2.5C42.9 19.6 42.9 44.4 32 61.5C21.1 44.4 21.1 19.6 32 2.5Z'],
  ],
  figure: true,
  article: {
    summary:
      'The first people to travel between the stars, and for millions of years the only one. They left the galaxy long ago. They did not switch off the machines.',
    aliases: ['The Elders', 'Ancients'],
    facts: [
      { label: 'Lived', value: 'Roughly 130 to 80 million years ago', tier: 'wiki' },
      { label: 'Height', value: 2.4, unit: 'm', tier: 'wiki', book: 7 },
      { label: 'Body', value: 'Powerful, clawed, with a spiked bony crest', tier: 'wiki', book: 7 },
      { label: 'Left behind', value: 'Wormholes, power taps, minds in cans', tier: 'wiki' },
      { label: 'Known for', value: 'Not being here', tier: 'wiki' },
      { label: 'Heard of from', value: 'Columbus Day', tier: 'wiki' },
      { label: 'Status', value: 'Gone, to somewhere without bodies', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'Alone',
        text: [
          'They reached the stars and found nobody. They had the whole galaxy to themselves, all the time in the world, and they became very good at things.',
          'Skippy, who was made by them, warns against thinking of them as gods. They began as ignorant as anybody, he says, and learned. He remembers them as gentle and wise. He would like that to be the whole story.',
        ],
      },
      {
        title: 'What they left',
        text: [
          'The wormholes are the great thing. Every star nation still travels by them, and none could build one. The rest is scraps: a power tap here, a dead communicator there, a shiny can on a warehouse shelf. Even the Rindhalu cannot learn from these, so most of it ends in museums.',
          'Then there are the Sentinels. The two great powers once used Elder weapons on each other, and the Sentinels nearly finished them both. That memory keeps the galaxy’s wars small.',
        ],
      },
      {
        title: 'The body on the moon',
        book: 7,
        text: [
          'For a long time nobody knew what they looked like. Then the Pirates found a wrecked Elder dropship on a nameless moon with one of them inside. Two and a half metres, near enough. Heavy muscle. A bony crest with spikes that sweep back, long claws, and a muzzle like a dog’s with far too many teeth. Something about it suggested what the Kristang see in the mirror on a good day.',
          'They could change their bodies to suit a place or a mood, so one corpse is not proof of what the rest were like.',
        ],
      },
      {
        title: 'Why they left, and what they feared',
        book: 12,
        text: [
          'They gave up their bodies for a higher state. Before they went they grew afraid of something beyond the galaxy that might reach them even there. So they put a shield round the Milky Way and turned the wormholes into its power lines.',
          'That left the question of us. Any later people might meddle with the shield. One party, Security, wanted every rising civilisation wiped out before it could. The other, Balance, was horrified, and wanted to leave somebody behind to explain. They fought a civil war over it. Security won.',
          'So the machines were given their orders. For tens of millions of years nobody else in this galaxy was allowed to grow up. The Elders were gentle and wise, and they arranged this.',
        ],
      },
      {
        title: 'What we do not know',
        text: ['What they called themselves, and what it is like where they are now. Nobody has had an answer.'],
      },
    ],
    links: [
      { to: 'species/outsiders', as: 'enemy of', book: 19, note: 'We think this is what they were hiding from.' },
    ],
    sources: [exforceWiki('Elders'), exforceWiki('Sentinels'), exforceWiki('The_AI_War'), exforceWiki('Timeline')],
  },
};
