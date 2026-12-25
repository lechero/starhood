import type { SpeciesText } from '../text';

export const human: SpeciesText = {
  id: 'human',
  name: 'Human',
  type: 'Upright mammals',
  summary: 'A long-lived people from Earth who do most of the fighting for the United Systems.',
  color: '#d9c7b0',
  height: { metres: 1.87, tier: 'stated', at: 'ch 4, 29:56' },
  faction: 'united-systems',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'Humans walk on two legs and have no tail. Skin and hair come in many colors, and the face is flat and moves a great deal. Many live under a free market, where machines grow the food and most work pays for luxuries. Every human also serves a term. Some Marines have their genes altered. They grow taller and stronger, and they need little sleep.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'Humans and Alumari founded the United Systems together after first contact. The long wars against Gont rebels then made humans its army in all but name. The story begins for them when a damaged ship of the Republic jumps blind into Sol, with an enemy close behind. Sol is still home to about 1.5 trillion people, though it is no longer among their largest systems.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'This part is ours. The human bridge is the measure for the others: one seat to a post, controls for five fingers, and screens at eye level. Doors leave room for a Marine in armor.',
      ],
    },
  ],
  facts: [
    { label: 'Average mass', value: 84, unit: 'kg', tier: 'stated', at: 'ch 4, 29:56' },
    { label: 'Life span', value: 170, unit: 'years', tier: 'stated', at: 'ch 4, 30:11' },
    { label: 'Limbs', value: 'Two legs, two arms', tier: 'stated', at: 'ch 28, 5:44:42' },
    { label: 'Height of an altered Marine', value: 2.2, unit: 'm', tier: 'worked', at: 'ch 30, 6:18:09' },
    { label: 'Government', value: 'Many governments under a shared one', tier: 'stated', at: 'ch 36, 7:58:55' },
    { label: 'People on Earth', value: '312 billion', tier: 'stated', at: 'ch 16, 2:39:57' },
  ],
  aliases: ['humans humanity mankind Earth Sol Saul genAl Power Wong Young Neil'],
};
