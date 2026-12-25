import { placePage, sidePage, type SideText } from '../text';

export const draymor: SideText = {
  id: 'tbs-draymor',
  name: 'House Draymor',
  type: 'Ducal house, leader of the coup',
  summary: 'The Duke of Camrim and the houses that followed him against the crown.',
  color: '#a04a4a',
  sections: [
    {
      title: 'Who they are',
      text: [
        'Duke Cornelius Draymor was born an Astor. He is the uncle of the Prince and of Princess Clara, and he gave up their name for a title and the world of Camrim. Cayston, Cintor and Tigan are his vassals. The wiki names Ishtal and Wunder among his friends. Most ships with his colors are ordinary ships of the Principality, because his fleets are Royal Navy fleets that changed sides.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'Power, with a lawful face on it. His troops storm the council and besiege the palace, and within hours he calls himself Lord Regent. He still wants the Prince to agree to it. His agents promise commoners money, a pension and a noble rank, which the crown never did.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'They own the black ships. They show the enemy something large and old, and they strike from the side with something nobody can see. They leave before anyone can count them.',
      ],
    },
    {
      title: 'Names to know',
      text: [
        'Two men are called Cornelius, and readers mix them up. One is the Duke. The other is Cornelius Tigan, Admiral of the Third Fleet, whose older brother Hadrien is a marquis. The Duke has a son, Gabriel, who quarrels with him, and a daughter, Veronica, who does not.',
      ],
    },
    {
      title: 'His own flagship',
      text: ['Rightful Honor is a black battleship of 7,600 meters, the only one of her class.'],
      book: 3,
    },
    {
      title: 'In Book three',
      text: [
        'The Duke works toward one large blow that he calls Operation Hammerblow. He leaves House Cayston to its enemies for the sake of it.',
      ],
      book: 3,
    },
  ],
  facts: [
    { label: 'Head', value: 'Duke Cornelius Draymor of Camrim', tier: 'stated', at: 'ch 1, 8:04' },
    { label: 'Calls himself', value: 'Lord Regent', tier: 'stated', at: 'ch 3, 31:13' },
    { label: 'Vassals', value: 'Cayston, Cintor, Tigan', tier: 'wiki' },
    { label: 'Allies', value: 'Ishtal, Wunder', tier: 'wiki' },
    { label: 'Fleets', value: '3rd, 6th, 9th and most of the 10th', tier: 'wiki' },
    { label: 'Undecided', value: 'Ionatti and Emerald. The 5th Fleet stays at the Erebian border', tier: 'wiki' },
  ],
  links: [
    { to: sidePage('tbs-cayston'), as: 'ally of' },
    { to: sidePage('tbs-black-ships'), as: 'ally of' },
    { to: placePage('camrim'), as: 'based at' },
  ],
  aliases: ['Duke Cornelius Draymor Camrim Tigan Cintor Ishtal Wunder coup rebels Hadrien'],
};
