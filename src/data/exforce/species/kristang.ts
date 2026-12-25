import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'kristang',
  name: 'Kristang',
  nickname: 'Lizards',
  tier: 3,
  coalition: 'maxolhx',
  patron: 'thuranin',
  height: 2.2,
  heightTier: 'measured',
  color: 0xff5a3c,
  emblem: [
    ['M60.5 32C57.6 27.1 52.7 25.1 46.8 24.1C42.8 19.2 37.9 17.3 33 17.3L24.1 3.5L23.2 19.2L7.4 10.4L15.3 26.1L2.5 27.1L13.3 35.9L5.5 45.8L19.2 44.8L20.2 60.5L44.8 60.5C44.8 54.6 41.8 50.7 37.9 47.7L54.6 48.7L51.7 42.8L35.9 40.9L33 36.9L40.9 36.9L42.8 41.8L45.8 36.4L48.7 41.8L51.7 35.9L54.6 40.9L57.1 35.4Z'],
    ['M34 24.1L45.8 29.5L35 31.5Z', 'cut'],
  ],
  figure: true,
  article: {
    summary:
      'Tall warrior lizards who drove the invaders away from Earth and stayed to be thanked. Their warships are named like poems, and their promises last about as long as it takes to read one.',
    aliases: ['Lizards', 'Warrior caste'],
    facts: [
      { label: 'Home', value: 'A homeworld cut off for ages, until a wormhole moved', tier: 'wiki' },
      { label: 'Body', value: 'Lizard-like, on two legs', tier: 'wiki' },
      { label: 'Adult height', value: 'Seldom under 2.1 m (7 ft)', tier: 'wiki' },
      { label: 'Hands', value: 'Three fingers and a thumb', tier: 'wiki' },
      { label: 'Men to women', value: 'About 1 to 10, by design', tier: 'wiki' },
      { label: 'Government', value: 'Clans, ruled by the warrior caste', tier: 'wiki' },
      { label: 'Known for', value: 'Powered armour, honour, breaking their word', tier: 'wiki' },
      { label: 'First book', value: 'Columbus Day', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'Two bodies',
        text: [
          'The men are huge: broad, fast and over two metres tall. The women are small and frail. Nature did not do this. The warrior caste rewrote the genes of its own people. It gave sons strength, and took size, strength and sharpness of mind from daughters. It also changed the odds of birth, so that there are about ten women for each man.',
          'Long ago the clans were led by women. The Kristang who remember that, and kept their old genes, are called the Verd-kris.',
        ],
      },
      {
        title: 'Clans first',
        text: [
          'Ask who rules the Kristang and you will be told the name of a clan. A clan spends as much effort on its neighbours as on the enemy. Black Trees, Fire Dragon and Spike Tail are the great ones. Anyone who is not a warrior belongs to the civilian caste, which does the work and has no say.',
        ],
      },
      {
        title: 'How they fight',
        text: [
          'Up close if they can. Their armour grips walls, seals its own holes and carries whatever weapon is bolted to it. Their rifles take no orders from a network, because a network can be hacked. Their destroyers carry the guns of a Ruhar light cruiser, but their jump drives only manage short hops. To reach another star they must pay the Thuranin for a ride.',
          'A commander who loses is expected to die for it. So commanders take few risks, and nobody lives to learn from a mistake.',
        ],
      },
      {
        title: 'Rescuers of Earth',
        book: 1,
        text: [
          'They beat the Ruhar over Earth and were cheered for it. Then they took what they wanted from the planet and shipped a human army to a war of their own. One frigate and one troopship were enough to hold the whole world down. On Paradise, soldiers who would not shoot civilians were locked up. That is where the friendship ended.',
        ],
      },
      {
        title: 'Who put them in charge',
        book: 6,
        text: [
          'The Thuranin did. When they found the Kristang, warriors had been kept at arm’s length since a nuclear war long before. The new masters wanted soldiers and gave the caste the keys. They have steered Kristang science into dead ends ever since, and hidden a machine plague in Kristang ships to be safe.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'How tall they were before the changes. The fan wiki admits that nobody can say how much of the size is breeding and how much is laboratory.',
        ],
      },
    ],
    named: {
      title: 'Known Kristang',
      list: [
        { name: 'Jet-au-Bes Kekrando', note: 'An admiral who has survived losing, which is rare, and learned from it, which is rarer.', book: 3 },
        { name: 'Jallaven', note: 'Captain of the Battle of Lithoria Gundo for the Achakai.', book: 9.5 },
      ],
    },
    links: [
      { to: 'species/ruhar', as: 'enemy of', note: 'The war both sides inherited from their patrons.' },
    ],
    sources: [exforceWiki('Kristang'), exforceWiki('Timeline')],
  },
};
