import type { SpeciesText } from '../text';

export const urakari: SpeciesText = {
  id: 'urakari',
  name: 'Urakari',
  type: 'Scaled reptiles',
  description: 'A reptile people, and the first from the Republic to meet humanity.',
  color: '#8fbf9a',
  height: { meters: 1.6, level: 'official', at: 'ch 1, 0:32' },
  faction: 'republic',
  sections: [
    {
      title: 'Body and way of life',
      text: 'The Urakari walk upright and have no tail. Their scales come in many colors, even within one family: Uleena is brown and green, and his sister is purple and blue. They hatch from eggs, and those who hatch together are thought to stay close for life. Family members share a syllable in their names.',
    },
    {
      title: 'Their place in the story',
      text: 'Uleena, an Urakari, commands RSV Lowelana. She is ambushed by the Omni Union, jumps blind and arrives in Sol, and so two great powers meet. The Republic’s ambassador, Ulun, seems to be an Urakari too. By that account they had to unite among themselves before they could join the wider community of peoples.',
    },
    {
      title: 'Aboard their ships',
      text: 'This part is ours. Seats and controls sit a little lower than human ones, and no seat needs a gap for a tail. The galley keeps fish, wheat and baking soda apart, with clear labels. On a shared ship their mark is a row of overlapping panels, like scales.',
    },
  ],
  facts: [
    { label: 'Average mass', value: 61, unit: 'kg', level: 'official', at: 'ch 1, 0:32' },
    { label: 'Life span', value: 105, unit: 'years', level: 'official', at: 'ch 1, 0:32' },
    { label: 'Limbs', value: 'Two legs, two arms, no tail', level: 'official', at: 'ch 1, 0:25' },
    { label: 'Hearts', value: 2, level: 'official', at: 'ch 24, 4:40:04' },
    { label: 'Diet', value: 'Plants and meat', level: 'official', at: 'ch 13, 1:58:40' },
    {
      label: 'Not safe to eat',
      value: 'Fish, wheat and baking soda',
      level: 'official',
      at: 'ch 13, 1:58:40; ch 13, 2:01:44',
    },
    {
      label: 'Named in the story',
      value: 'Uleena, ship head of RSV Lowelana',
      level: 'official',
      at: 'ch 24, 4:40:04',
    },
  ],
  aliases: 'urari orari Uleena Ulina Ulun Lowelana reptile lizard scales',
};
