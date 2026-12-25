import { speciesPage, type SpeciesText } from '../text';

export const knuknu: SpeciesText = {
  id: 'knuknu',
  name: 'Knuknu',
  type: 'Bird people',
  summary: 'A bird people who love peace, vote on everything, and serve beside the Marines as medics.',
  color: '#9cc4e0',
  height: { metres: 1.7, tier: 'ours' },
  faction: 'united-systems',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'The Knuknu have beaks and feathered arms, and when one of them laughs it can sound like a whole group. They are friendly to strangers, but they like to serve under a commander they know. Machines matter as much to them as to the Alumari, for comfort and for survival.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'They encouraged the first envoys to travel without weapons. They have also fought a war of their own, against the Alumari, over a border world. When the latest campaign against the Gont rebels began, they protested beside many humans. The battleship USSS Arumara is a Knuknu ship, and the Marines call Knuknu medics angels of death.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'This part is ours. A Knuknu post has a perch or a high, narrow seat with free space behind it. Rooms are lined so that voices do not echo, and the lighting is soft.',
      ],
    },
  ],
  facts: [
    {
      label: 'Body',
      value: 'Bird-like, with a beak and feathered arms',
      tier: 'stated',
      at: 'ch 3, 27:05; ch 21, 4:00:25; book 2, ch 36, 7:07:59',
    },
    { label: 'Drinks', value: 'Coffee, but never with caffeine', tier: 'stated', at: 'book 2, ch 39, 7:41:22' },
    { label: 'Government', value: 'Pure democracy', tier: 'stated', at: 'ch 36, 7:58:55' },
    { label: 'Known for', value: 'Love of peace', tier: 'stated', at: 'ch 7, 1:06:58; ch 25, 4:54:55' },
  ],
  links: [{ to: speciesPage('oan'), as: 'see also' }],
  aliases: ['nuk new nukus nooku nuku kukus kookn bird birds corpsman medic'],
};
