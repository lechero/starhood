import type { SpeciesText } from '../text';

export const junor: SpeciesText = {
  id: 'junor',
  name: 'Junor',
  type: 'Gentle machine walkers',
  summary: 'A mild people of the Republic who move with mechanical limbs and love to talk about music.',
  color: '#b7b3d9',
  height: { metres: 1.7, tier: 'ours' },
  faction: 'republic',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'The Junor get about on mechanical limbs. They eat mulch, and they speak in one level tone. Music is a favorite subject, but they do not listen to it in company, because that belongs to courtship.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'The Iselin helped them into space. They once tried to change their own genes, to be closer to their neighbors and free of the limits of their bodies, and it ended in disaster. With the Kinran they count as the mildest peoples of the Republic. Cunius, a head of intelligence, is a Junor.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'This part is ours. A Junor post has no seat. The limbs lock to a rail in the floor beside a power socket and a cradle for repairs. Sound does not carry from one post to the next, so nobody shares music by accident. On a shared ship their mark is a set of work arms outside the hull.',
      ],
    },
  ],
  facts: [
    { label: 'Limbs', value: 'Mechanical', tier: 'stated', at: 'ch 13, 1:58:56' },
    { label: 'Diet', value: 'Mulch', tier: 'stated', at: 'ch 13, 1:59:04' },
    { label: 'Helped into space by', value: 'The Iselin', tier: 'stated', at: 'ch 13, 1:58:56' },
    { label: 'Named in the story', value: 'Cunius, head of intelligence', tier: 'stated', at: 'ch 28, 5:42:06' },
  ],
  aliases: ['gentor junor amic Cunius mechanical limbs music'],
};
