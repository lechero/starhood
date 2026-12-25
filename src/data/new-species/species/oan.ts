import type { SpeciesText } from '../text';

export const oan: SpeciesText = {
  id: 'oan',
  name: 'Oan',
  type: 'Bird people',
  summary: 'A numerous bird people with many seats in the senate of the Republic, who smile with their eyes.',
  color: '#e0b98c',
  height: { metres: 1.7, tier: 'ours' },
  faction: 'republic',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'The Oan have beaks, feathers and talons for hands, and a smile shows in their eyes. They look almost the same as the Knuknu of the United Systems, apart from a faint ridge along the spine. The story does not say that the two are related.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'They brought a huge population and wide territory into the Republic. That gave them many senators, and it caused unrest. One of their colonies is ruled by a dictator, within limits set by law. RSV Ninel began as an Oan battleship, and an Oan, Fleet Leader Barlin, commands her.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'This part is ours. An Oan sits on a perch or a high, narrow seat, with a back that leaves the ridge free. On a shared ship their mark is a bow like a beak and a ridge along the back of the hull.',
      ],
    },
  ],
  facts: [
    {
      label: 'Body',
      value: 'Bird-like, with a beak, feathers, talons and a faint spinal ridge',
      tier: 'stated',
      at: 'ch 13, 2:00:55; ch 27, 5:32:36; book 2, ch 31, 6:11:51; book 2, ch 38, 7:36:03',
    },
    { label: 'Named in the story', value: 'Fleet Leader Barlin of RSV Ninel', tier: 'stated', at: 'ch 27, 5:25:50' },
  ],
  aliases: ['oon onah onaya Barlin bird birds'],
};
