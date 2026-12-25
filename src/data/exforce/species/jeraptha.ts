import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'jeraptha',
  name: 'Jeraptha',
  nickname: 'Beetles',
  tier: 2,
  coalition: 'rindhalu',
  patron: 'rindhalu',
  height: 1.75,
  heightTier: 'measured',
  color: 0x58f0a0,
  emblem: [
    ['M27.8 11.3Q24.3 10.2 22.6 9.7 20.9 9.2 19.3 8.8 17.6 8.4 16.2 8 14.7 7.7 13.3 7.5 11.9 7.4 10.8 7.4 9.5 7.4 8.3 7.8 7.2 8.1 6.3 8.9 5.5 9.8 4.7 12A1.9 1.9 0 0 0 8.3 12.6Q8.6 11.8 8.8 11.6 9 11.5 9.5 11.4 10 11.4 10.8 11.4 11.6 11.4 12.8 11.5 13.9 11.7 15.3 12 16.7 12.3 18.2 12.8 19.7 13.2 21.4 13.7 23.1 14.3 26.4 15.4Z'],
    ['M37.6 15.4Q40.9 14.3 42.6 13.7 44.3 13.2 45.8 12.8 47.3 12.3 48.7 12 50.1 11.7 51.2 11.5 52.4 11.4 53.2 11.4 54 11.4 54.5 11.4 55 11.5 55.2 11.6 55.4 11.8 55.7 12.6A1.9 1.9 0 0 0 59.3 12Q58.6 9.8 57.7 8.9 56.8 8.1 55.7 7.8 54.5 7.4 53.2 7.4 52.1 7.4 50.7 7.5 49.3 7.7 47.8 8 46.4 8.4 44.7 8.8 43.1 9.2 41.4 9.7 39.7 10.2 36.2 11.3Z'],
    ['M17.3 22.2C17.3 13.3 24.1 9.4 32 9.4C39.9 9.4 46.8 13.3 46.8 22.2Z'],
    ['M30 26.1V61.5C18.2 60.5 9.4 51.7 10.4 39.9C10.4 33 13.3 28.1 16.3 26.1Z'],
    ['M34 26.1V61.5C45.8 60.5 54.6 51.7 53.6 39.9C53.6 33 50.7 28.1 47.7 26.1Z'],
    ['M17.4 34A3.2 3.2 0 1 1 23.9 34A3.2 3.2 0 1 1 17.4 34Z', 'cut'],
    ['M17.4 43.8A3.2 3.2 0 1 1 23.9 43.8A3.2 3.2 0 1 1 17.4 43.8Z', 'cut'],
    ['M20.9 53.1A3.2 3.2 0 1 1 27.4 53.1A3.2 3.2 0 1 1 20.9 53.1Z', 'cut'],
    ['M40.1 34A3.2 3.2 0 1 1 46.6 34A3.2 3.2 0 1 1 40.1 34Z', 'cut'],
    ['M40.1 43.8A3.2 3.2 0 1 1 46.6 43.8A3.2 3.2 0 1 1 40.1 43.8Z', 'cut'],
    ['M36.6 53.1A3.2 3.2 0 1 1 43.1 53.1A3.2 3.2 0 1 1 36.6 53.1Z', 'cut'],
  ],
  figure: true,
  article: {
    summary:
      'Beetles who will bet on anything: a battle, a treaty, whether you will finish this page. Three to one says you do.',
    aliases: ['Beetles'],
    facts: [
      { label: 'Body', value: 'Beetle-like, about the size of a human', tier: 'wiki' },
      { label: 'Limbs', value: 'Two arms, four legs, two antennas', tier: 'wiki' },
      { label: 'Shell', value: 'Leathery, not hard', tier: 'wiki' },
      { label: 'Government', value: 'One that also runs every bet', tier: 'wiki' },
      { label: 'Drinks', value: 'Burgoze (sweet), floon (less so), fatah (at work)', tier: 'wiki' },
      { label: 'Swear word', value: 'Chuta', tier: 'wiki' },
      { label: 'Known for', value: 'Gambling, tiny machines, long ship names', tier: 'wiki' },
      { label: 'Met in person from', value: 'Trouble on Paradise', tier: 'measured' },
    ],
    sections: [
      {
        title: 'Watch the antennas',
        text: [
          'The face will not help you. A Jeraptha smile looks like a spider having lunch. All the feeling is in the two antennas. They greet, bow, doubt, panic and slap each other in triumph. They are strong enough to hold things, and one has been seen to push a set of orders out of sight into a pocket.',
          'On four legs they are neighbours. On two they are looming, and they know it. They also run on two.',
        ],
      },
      {
        title: 'The house always wins',
        text: [
          'Betting is a branch of government. Every wager is written down, and buoys carry the slips home from the far end of space. Nobody will save you from your debts. A captain who cannot pay out his crew’s winnings soon has no crew.',
          'It is also how they think. Their spies learn what a rumour is worth by seeing who will put money on it. An honest bet is the most serious thing a Jeraptha can say.',
          'Pomp bores them. Rudeness, belching and itching powder are recognised tools of diplomacy.',
        ],
      },
      {
        title: 'How they fight',
        text: [
          'Cheerfully, and with excellent information. They make spying machines as small as pebbles, which drift past an enemy fleet as dust and count it. Their fleets then arrive where it will hurt, in ships with names like We Avoid Temptation But It Keeps Finding Us. Officers offer odds on the result during the battle.',
          'The Ethics and Compliance Office sees to it that gambling law is obeyed, in the sense of being profitable. Everything sketchy goes through that office.',
        ],
      },
      {
        title: 'What they want',
        text: [
          'A sporting chance. They serve the Rindhalu, whom they find creepy, and look after the Ruhar, whom they like, and the Torgalau, whom they cannot stand. They are kinder to less advanced peoples than anyone else of their rank.',
        ],
      },
      {
        title: 'And humans',
        book: 12,
        text: [
          'A species with terrible odds that keeps winning is irresistible. The Rindhalu forbade any dealings with humans. Soon after, a number of Jeraptha warships were stolen, and turned up in the human navy. The office in charge of ethics is looking into it. It was the office in charge of ethics that did it.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'What colour they are, how long they live, and how they came to be this way. We can offer seven to two that it began with a dare.',
        ],
      },
    ],
    named: {
      title: 'Known Jeraptha',
      list: [
        { name: 'Uhtavio Scorandum', also: ['Big Score'], note: 'Captain in the Ethics and Compliance Office. Neither word describes him.', book: 11 },
        { name: 'Gost-Ren Tashallo', note: 'Admiral of the Mighty 98th Fleet. Collects victories and old burgoze.', book: 4 },
        { name: 'Vencerientu Gumbano', note: 'Skipper of the Sure Thing. In debt.', book: 6 },
        { name: 'Ammarie Viso', note: 'Married to Gumbano, the Sure Thing and the debt.', book: 6 },
        { name: 'Ernt Dahl', also: ['Arlon Dahl'], note: 'Saved by a human crew, and would not leave without them.', book: 6 },
        { name: 'Saksey', note: 'Inspected an enemy flagship with a drink in his hand. He was sober the whole time.', book: 3.5 },
        { name: 'Gammeria', note: 'Keeps a bottle in her desk for Scorandum’s visits.', book: 11 },
        { name: 'Zilleen Fentenu', note: 'Commanded the stealth frigate We Were Never Here. She was there.', book: 11 },
      ],
    },
    sources: [exforceWiki('Jeraptha'), exforceWiki('Spacecraft'), exforceWiki('Timeline')],
  },
};
