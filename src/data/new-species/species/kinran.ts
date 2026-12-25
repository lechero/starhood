import { speciesPage, type SpeciesText } from '../text';

export const kinran: SpeciesText = {
  id: 'kinran',
  name: 'Kinran',
  type: 'Ten-limbed plant eaters',
  summary: 'A shy and courteous people of the Republic, who are quick at paperwork and seldom become soldiers.',
  color: '#b5c97f',
  height: { metres: 1.9, tier: 'ours' },
  faction: 'republic',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'The Kinran are insect-like, with compound eyes, mandibles and ten limbs that can all walk and hold. Their eyes go all round the head, so they need not turn to look at anyone. They have no eyelids, and surprise shows in the voice and in a twitch of the limbs. Newcomers are often startled by the way they move. They are gentle, sensitive and polite.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'Few Kinran become soldiers, and many could never kill. A Kinran in command is rare. The law of the Republic frees them from first-contact duty, and they may send somebody else. Toi, a Kinran, is lead engineer of RSV Ninel.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'This part is ours. A Kinran holds on to a frame and needs no seat. There are handholds on the floor, the walls and the ceiling, and many small controls within reach of ten limbs. Lights dim slowly, for eyes that never close. On a shared ship their mark is a pattern of small handholds and hatches.',
      ],
    },
  ],
  facts: [
    {
      label: 'Limbs',
      value: 'Ten, each with four joints like wrists',
      tier: 'stated',
      at: 'ch 13, 2:00:23; ch 14, 2:12:07',
    },
    { label: 'Diet', value: 'Plants', tier: 'stated', at: 'ch 13, 2:00:23' },
    {
      label: 'Eyes',
      value: 'Compound, all round the head, without eyelids',
      tier: 'stated',
      at: 'ch 13, 2:00:23; ch 15, 2:25:19; book 2, ch 12, 2:12:46',
    },
    { label: 'Named in the story', value: 'Toi, lead engineer of RSV Ninel', tier: 'stated', at: 'ch 28, 5:44:20' },
  ],
  links: [{ to: speciesPage('junor'), as: 'see also' }],
  aliases: ['kenron kinan ainan Toi insect ten limbs'],
};
