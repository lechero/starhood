import { speciesPage, type SpeciesText } from '../text';

export const alumari: SpeciesText = {
  id: 'alumari',
  name: 'Alumari',
  type: 'Insect-like founders',
  description:
    'An insect-like people who tested the first humans they met and then founded the United Systems with them.',
  color: '#9fc7b5',
  height: { meters: 1.7, level: 'ours' },
  faction: 'united-systems',
  sections: [
    {
      title: 'Body and way of life',
      text: 'The story calls them insect-like and leaves the rest open. They rely on machines for their comfort and for their survival. They live under many governments with a shared one above them, as humans do, and they keep their own troublemakers in check.',
    },
    {
      title: 'Their place in the story',
      text: 'Human envoys first came to them unarmed, and the Alumari tried to profit from it. They learned that the humans had better technology, and a partnership grew out of that. Later they fought the Knuknu over a border world rich in platinum. The first modern battleship of the United Systems had an Alumari name that means Spear of Justice.',
    },
    {
      title: 'Aboard their ships',
      text: 'This part is ours. Since they depend on machines, an Alumari cabin has an air and climate unit of its own, and each bridge post has a socket for one. We leave the seats open until we know more about their bodies.',
    },
  ],
  facts: [
    { label: 'Body', value: 'Insect-like', level: 'official', at: 'ch 3, 27:05; ch 16, 2:42:37' },
    { label: 'Government', value: 'Many governments under a shared one', level: 'official', at: 'ch 36, 7:58:55' },
    {
      label: 'In a Marine squad',
      value: 'One of 13 in the squad the story follows',
      level: 'official',
      at: 'ch 30, 6:14:39',
    },
  ],
  links: [{ to: speciesPage('knuknu'), as: 'see also' }],
  aliases: 'alomari alamari alumar insect insectoid Spear of Justice Renegade',
};
