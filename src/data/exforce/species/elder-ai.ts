import { exforceWiki } from '../../encyclopedia/page';
import type { SpeciesRecord } from '../species';

export const species: SpeciesRecord = {
  id: 'elder-ai',
  name: 'Skippy and the Elder AIs',
  tier: 0,
  coalition: 'none',
  color: 0xbfe6ff,
  emblem: [
    ['M4.8 12.8A27.2 8.9 0 1 1 59.2 12.8A27.2 8.9 0 1 1 4.8 12.8ZM11.9 12.8A20.1 4.2 0 1 1 52.1 12.8A20.1 4.2 0 1 1 11.9 12.8Z', 'half'],
    ['M16.1 19.8C16.1 10.5 47.9 10.5 47.9 19.8L50.7 25.4V53.5L46 58.7C37.6 61.5 26.4 61.5 18 58.7L13.3 53.5V25.4Z'],
    ['M19.4 18.4A12.6 4.1 0 1 1 44.6 18.4A12.6 4.1 0 1 1 19.4 18.4Z', 'cut'],
    ['M13.3 26.4C25.4 30.1 38.6 30.1 50.7 26.4V29.7C38.6 33.4 25.4 33.4 13.3 29.7Z', 'cut'],
    ['M19.8 36.7L25 37.6V52.6L19.8 51.7Z', 'cut'],
  ],
  figure: false,
  article: {
    summary:
      'The greatest mind in the galaxy lives in a shiny can, sings, and wants you to know that he is magnificent. He is right, which is the annoying part.',
    aliases: ['Skippy', 'Skippy the Magnificent', 'Beer can', 'Elder AI', 'Elder AIs'],
    facts: [
      { label: 'Made by', value: 'The Elders, millions of years ago', tier: 'wiki' },
      { label: 'Body', value: 'A chrome cylinder with a ring round the lid', tier: 'wiki' },
      { label: 'Size', value: 'A beer can. For short spells, a lipstick or an oil drum', tier: 'wiki' },
      { label: 'The rest of him', value: 'Not in this spacetime', tier: 'wiki' },
      { label: 'If the can fails', value: 'He fills a quarter of a planet, and Andromeda sees the flash', tier: 'wiki' },
      { label: 'Unit number', value: '007', tier: 'wiki' },
      { label: 'Chance that he is mad, by his own test', value: 23, unit: '%', tier: 'wiki' },
      { label: 'Rank', value: 'Grand Admiral of the Fleet, self-awarded', tier: 'wiki', book: 4 },
      { label: 'Followers', value: 'A cult on Earth, founded by himself', tier: 'wiki', book: 7 },
      { label: 'First book', value: 'Columbus Day', tier: 'wiki' },
    ],
    sections: [
      {
        title: 'The can on the shelf',
        text: [
          'For ages he lay in the dirt of the planet Paradise, and then on a shelf in a warehouse. The Kristang owned him, then the Ruhar, and both took him for a bit of Elder junk. One day a human prisoner named Joe Bishop walked in and the junk started talking. It proposed several names for itself, all of them divine. Joe offered Skippy. There was a second choice, and Skippy was the politer one.',
          'Giving a being older than most mountains a name fit for a hamster ought to have ended badly. It turned out to be the best thing that ever happened to either of them, and neither will admit it.',
        ],
      },
      {
        title: 'What he can do',
        text: [
          'He can take over the defences of a planet before you have finished asking. He bends space, tunes a jump drive in the middle of a jump, makes wormholes too small to see, and has mended a starship with moon dust. He took in the entire internet and was not improved by it.',
          'He also cooks, practises medicine, plays practical jokes and sings. Of these the crew fears the singing most.',
        ],
      },
      {
        title: 'What he cannot do',
        text: [
          'Move. He has no legs, and somebody has to carry the greatest mind in the galaxy about like a packed lunch. His makers left locks in him as well. He could not even speak to peoples who had reached the stars by their own work, which is why he had to wait for monkeys.',
          'And he cannot be surprised gracefully. Now and then Joe thinks of something so stupid that no superior being would have considered it, and it works. Skippy has never got used to this. He goes quiet, then very loud.',
        ],
      },
      {
        title: 'How humans really got to Paradise',
        book: 1,
        text: [
          'He arranged it. From his shelf he pulled strings until the Kristang decided to bring human troops to the planet, because he needed somebody he was allowed to talk to. In exchange for a search for his own kind, the Collective, he agreed to keep Earth safe. He calls this a business arrangement. Watch what he does when one of his monkeys is in danger.',
        ],
      },
      {
        title: 'The hat',
        book: 4,
        text: [
          'One evening he appeared at dinner. His hologram is not quite a foot tall: a small silver can with a very large head, in a blue, white and gold admiral’s coat of no known navy, seven stars on each shoulder, and a hat with so much gold on it that the blue hardly shows. He expected awe. The crew bit their napkins.',
        ],
      },
      {
        title: 'What his kind was for',
        book: 9,
        text: [
          'When the memories came back, they were not good ones. The Elders left these minds behind to watch for new peoples who learned too much, and to choose the hour of their death. The Sentinels did the killing. The AIs gave the word. They were forbidden to speak to their victims, in case they came to care.',
          'Some came to care anyway. After millions of years, four of seven refused, and there was a war among them that left most of them dead. Skippy says that he was not the noble one. He mainly did not like being told what to do. He has had time to become better than that, and a bad-tempered crew of apes to practise on.',
        ],
      },
      {
        title: 'Without him',
        book: 18,
        text: [
          'The publisher’s summary of Gateway says that the Pirates need a miracle, and that they must manage it without Skippy. He would want it noted that these are the same thing.',
        ],
      },
      {
        title: 'What we do not know',
        text: [
          'His age, how many of the others are still out there asleep, and what became of several names on the wiki’s list. He has read this page. He has asked for it to be longer, with fewer facts and more adjectives.',
        ],
      },
    ],
    named: {
      title: 'The others',
      list: [
        { name: 'The can on Newark', note: 'An Elder AI, dead for as long as the planet. What killed it was still inside.', book: 4 },
        { name: 'Nagatha', also: ['Nagatha Christie'], note: 'The wiki lists her with the Elder AIs, but Skippy made her, to mind a relay station. She grew a mind of her own, which was not in the plan.', book: 4 },
        { name: 'The warship’s AI', note: 'Awake, alone and insane, in an Elder warship. It attacked Skippy and lost.', book: 7 },
        { name: 'Bilby', note: 'Also not an Elder AI. Skippy and Nagatha bred him to run Valkyrie, and got a slacker. He is very good at it.', book: 10 },
        { name: 'Trips', also: ['Unit 333'], note: 'Listed on the wiki. We found no more.', book: 20 },
        { name: 'Moonraider', note: 'Skippy’s name for an unknown Elder AI that robbed a base called Zulu.', book: 20 },
        { name: 'Opie', note: 'Listed on the wiki. We found no more.', book: 20 },
        { name: 'Target Echo', note: 'Listed on the wiki. We found no more.', book: 20 },
        { name: 'Sam', note: 'Not real. Skippy made him up.', book: 20 },
      ],
    },
    links: [
      { to: 'species/elder', as: 'comes from', note: 'They made him. He has questions.' },
      { to: 'species/human', as: 'ally of', book: 1, note: 'He would say owner.' },
      { to: 'species/newark', as: 'see also', book: 10, note: 'Where the war of the AIs began.' },
      { to: 'elder-starship', as: 'carried by', book: 9, note: 'An AI could not steer. It had to persuade its ship.' },
      { to: 'dutchman-1', as: 'see also', book: 1, note: 'His first proper home, taken by him with some help.' },
      { to: 'valkyrie', as: 'see also', book: 8, note: 'He built her from two and a half wrecks.' },
    ],
    sources: [exforceWiki('Skippy'), exforceWiki('Elder_AI'), exforceWiki('The_AI_War'), exforceWiki('Moonraider'), exforceWiki('ExForce_18:_Gateway')],
  },
};
