import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'ruhar',
  name: 'Ruhar',
  nickname: 'Hamsters',
  tier: 3,
  coalition: 'rindhalu',
  patron: 'jeraptha',
  height: 2.0,
  heightTier: 'ours',
  color: 0xffe3b8,
  emblem: [
    ['M7.3 13.9A7.6 7.6 0 1 1 22.5 13.9A7.6 7.6 0 1 1 7.3 13.9Z', 'half'],
    ['M41.5 13.9A7.6 7.6 0 1 1 56.7 13.9A7.6 7.6 0 1 1 41.5 13.9Z', 'half'],
    ['M32 7.3C42.5 7.3 49.1 13 51 22.5C58.6 27.2 61.5 34.9 60.5 42.5C59.6 52 49.1 56.7 41.5 54.8C38.7 58.6 35.8 59.6 32 59.6C28.2 59.6 25.3 58.6 22.5 54.8C14.9 56.7 4.4 52 3.5 42.5C2.5 34.9 5.4 27.2 13 22.5C14.9 13 21.5 7.3 32 7.3Z'],
    ['M17.1 27.2A4 4 0 1 1 25.1 27.2A4 4 0 1 1 17.1 27.2ZM38.9 27.2A4 4 0 1 1 46.9 27.2A4 4 0 1 1 38.9 27.2Z', 'cut'],
    ['M6.3 42.5C7.3 36.8 12 34.9 15.8 36.8C20.6 39.6 20.6 46.3 18.7 51C12 52.9 7.3 49.1 6.3 42.5ZM57.7 42.5C56.7 36.8 52 34.9 48.2 36.8C43.4 39.6 43.4 46.3 45.3 51C52 52.9 56.7 49.1 57.7 42.5Z', 'cut'],
    ['M6.3 42.5C7.3 36.8 12 34.9 15.8 36.8C20.6 39.6 20.6 46.3 18.7 51C12 52.9 7.3 49.1 6.3 42.5ZM57.7 42.5C56.7 36.8 52 34.9 48.2 36.8C43.4 39.6 43.4 46.3 45.3 51C52 52.9 56.7 49.1 57.7 42.5Z', 'half'],
    ['M26.3 34.4H37.7L33.9 39.6C34.9 42.9 37.7 43.9 41 42.5L42.5 45.3C41 46.3 39.6 46.8 38.2 46.8V53.4H33.4V47.7H30.6V53.4H25.8V46.8C24.4 46.8 23 46.3 21.5 45.3L23 42.5C26.3 43.9 29.1 42.9 30.1 39.6Z', 'cut'],
  ],
  figure: true,
  article: {
    summary:
      'Tall, golden-furred and well mannered, they introduced themselves to humanity by bombing it. Their reasons turn out to be better than you would expect.',
    aliases: ['Hamsters', 'Callaras'],
    facts: [
      { label: 'Home', value: 'A star system with one early colony, and many worlds since', tier: 'wiki' },
      { label: 'Body', value: 'Two legs, fine golden fur, round face, whiskers', tier: 'wiki' },
      { label: 'Height', value: 'Tall. The books leave it at that', tier: 'wiki' },
      { label: 'Government', value: 'A federal state with planetary administrators', tier: 'wiki' },
      { label: 'Food', value: 'Meat, but only grown, never killed', tier: 'wiki' },
      { label: 'One acton', value: 0.8, unit: 'seconds', tier: 'wiki' },
      { label: 'Known for', value: 'Masers, good drives, a conscience', tier: 'wiki' },
      { label: 'First book', value: 'Columbus Day', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'Do not say hamster',
        text: [
          'It is the round cheeks and the whiskers. Soldiers named them on the first day and it was too late to take it back. The Ruhar are taller than most of the people who laugh. Their women can decide when to be fertile by thinking about it.',
        ],
      },
      {
        title: 'A bargain with beetles',
        text: [
          'On the first world they ever settled, the Ruhar found an Elder power tap that still worked. They gave it to the Jeraptha and got help to settle a second world. The small print was a war. The enemies of the Jeraptha had clients too, and those were the Kristang.',
          'They cannot stand the killing of animals for food. They grow meat in vats, and a computer plays the part of the nerves. Human prisoners who hoped for a barbecue were told no.',
        ],
      },
      {
        title: 'How they fight',
        text: [
          'With better tools than the Kristang and less armour. The rifle fires a maser beam or a railgun dart. The suit is a second skin that changes colour, hides body heat, shows the soldier the battle and can turn mirror-bright to throw a beam back. It will not lift a tank. Their warships jump further than Kristang ones, but they too need a star carrier to cross between stars.',
        ],
      },
      {
        title: 'Why they hit Earth',
        book: 1,
        text: [
          'Earth lies at the thin edge of Ruhar space, and a wormhole had just opened it to the Kristang. The Ruhar came to break its industry before the enemy could use it. They took care over whom they killed. It did not look that way from the ground.',
          'On the planet they call Gehtanu, which humans call Paradise, they became the jailers of a human army and then, slowly, its protectors. It helped that some human soldiers had refused to shoot civilians.',
        ],
      },
      {
        title: 'What they want',
        text: [
          'To hold what they have. Their fleets shadow Jeraptha star carriers and try to copy the controls. The Jeraptha know, and take bets on how it will go.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'Their height in figures, how long they live, and the name of their home world. The two metres on our chart are ours.',
        ],
      },
    ],
    named: {
      title: 'Known Ruhar',
      list: [
        { name: 'Baturnah Logellia', also: ['The Burgermeister'], note: 'Administrator on Gehtanu, first as deputy and later as chief. Joe Bishop learned a good deal from her.' },
        { name: 'Lester Cornhut', note: 'Explained to Joe Bishop where Ruhar meat comes from.', book: 1 },
        { name: 'Nert Dandurff', note: 'A cadet who fell in with the Mavericks and has not been the same since.', book: 6 },
        { name: 'Ferlant', note: 'Commodore, later admiral, of the task force at Gehtanu.', book: 3 },
        { name: 'Urmat Datha', note: 'The last adult officer of a dying ship. Gave her command to a human.', book: 6 },
        { name: 'Bift Colhsoon', note: 'A cadet who tried a mutiny, failed, and later stood up for the people he had turned on.', book: 6 },
        { name: 'Admiral Kune', note: 'Commands the 7th Fleet.', book: 9.5 },
      ],
    },
    links: [
      { to: 'species/human', as: 'see also', note: 'First enemy, later landlord. It is a long story.' },
    ],
    sources: [exforceWiki('Ruhar'), exforceWiki('Timeline')],
  },
};
