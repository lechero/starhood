import { speciesPage, type SpeciesText } from '../text';

export const iselin: SpeciesText = {
  id: 'iselin',
  name: 'Iselin',
  type: 'Four-armed mammals',
  summary: 'A strong and disciplined people of the Republic, with four arms and a gift for keeping secrets.',
  color: '#d6a58a',
  height: { metres: 1.75, tier: 'stated', at: 'ch 14, 2:08:08' },
  faction: 'republic',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'The Iselin stand on two legs and have two pairs of arms. Very short fur covers all but the face, which looks stern even at rest. Their culture prepares them for conflict, and to many a death in battle is better than a quiet one. Families and governments keep secrets as a matter of course. To announce yourself is a mark of respect.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'Before they joined the Republic they helped the Junor into space. They share the Duii’s taste for a fight, and most quarrels aboard RSV Ninel are between the two. Unas, a ship head in the Republic’s fleet, is an Iselin.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'This part is ours. One Iselin can work two sets of controls, one for each pair of arms. Seats have no armrests, and doors are wide at the shoulder. On a shared ship their mark is heavy guns mounted in pairs.',
      ],
    },
  ],
  facts: [
    { label: 'Average mass', value: 81.6, unit: 'kg', tier: 'stated', at: 'ch 14, 2:08:08' },
    { label: 'Life span', value: 95, unit: 'years', tier: 'stated', at: 'ch 14, 2:08:08' },
    { label: 'Limbs', value: 'Two legs, four arms', tier: 'stated', at: 'ch 13, 1:58:47' },
    { label: 'Coat', value: 'Very short fur, except on the face', tier: 'stated', at: 'ch 13, 1:58:47' },
    { label: 'Named in the story', value: 'Unas, a ship head', tier: 'stated', at: 'ch 28, 5:38:33' },
  ],
  links: [
    { to: speciesPage('junor'), as: 'see also' },
    { to: speciesPage('duii'), as: 'see also' },
  ],
  aliases: ['isoland isan Unas four arms'],
};
