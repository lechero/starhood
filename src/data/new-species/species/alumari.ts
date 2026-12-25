import { speciesPage, type SpeciesText } from '../text';

export const alumari: SpeciesText = {
  id: 'alumari',
  name: 'Alumari',
  type: 'Eight-limbed founders',
  summary:
    'An insect-like people who tested the first humans they met and then founded the United Systems with them.',
  color: '#9fc7b5',
  height: { metres: 1.5, tier: 'ours' },
  faction: 'united-systems',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'An Alumari has eight limbs, eight eyes, mandibles, claws and a shell. Their joints bend the way a human expects, and they move smoothly. Others think of them as short. Under stress an Alumari nibbles the backs of its claws clean. Before they had space travel they lived in vast hives. They rely on machines for their comfort and for their survival. They live under many governments with a shared one above them, as humans do, and they keep their own troublemakers in check.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'Human envoys first came to them unarmed, and the Alumari tried to profit from it. They learned that the humans had better technology, and a partnership grew out of that. Later they fought the Knuknu over a border world rich in platinum. The first modern battleship of the United Systems had an Alumari name that means Spear of Justice.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'This part is ours. Since they depend on machines, an Alumari cabin has an air and climate unit of its own, and each bridge post has a socket for one. An Alumari rests on a low saddle, with all its legs free.',
      ],
    },
  ],
  facts: [
    { label: 'Body', value: 'Insect-like, with a shell', tier: 'stated', at: 'ch 3, 27:05; book 2, ch 36, 7:07:51' },
    { label: 'Limbs', value: 'Eight', tier: 'stated', at: 'book 2, ch 1, 1:45' },
    { label: 'Eyes', value: 'Eight', tier: 'stated', at: 'book 2, ch 1, 1:45' },
    { label: 'Size', value: 'Short', tier: 'stated', at: 'book 2, ch 5, 56:30' },
    { label: 'Government', value: 'Many governments under a shared one', tier: 'stated', at: 'ch 36, 7:58:55' },
    {
      label: 'In a Marine squad',
      value: 'One of 13 in the squad the story follows',
      tier: 'stated',
      at: 'ch 30, 6:14:39',
    },
  ],
  links: [{ to: speciesPage('knuknu'), as: 'see also' }],
  aliases: ['alomari hive mandibles alamari alumar insect insectoid Spear of Justice Renegade'],
};
