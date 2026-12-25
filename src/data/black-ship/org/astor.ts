import { battlePage, sidePage, type SideText } from '../text';

export const astor: SideText = {
  id: 'tbs-astor',
  name: 'House Astor and the Royal Navy',
  type: 'Royal house and its fleet',
  summary: 'The royal house of the Principality, and the ships that stayed loyal to it after the coup.',
  color: '#c9a55a',
  sections: [
    {
      title: 'Who they are',
      text: [
        'The Astors rule the Principality until the coup of their uncle, the Duke, scatters them. The Prince holds what is left of the loyal fleet aboard Exalted Virtue. His sister, Princess Clara, escapes in her yacht with the help of a garbage pilot. The houses Kalon, Winfield and Valto serve them, and Finnegan, Gimor, Lintar and Tempest stand beside them.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'To gather their friends and take the realm back. First they need ships, supplies and somebody to trust, and a traitor sits at their own table. Clara goes out to bargain for them, because the Prince trusts nobody else to speak in his name. Their motto says that loyalty is its own reward.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'In the open, with lights, names and crests on the hull. Their ships screen each other in a sphere, and wings of fighters go out in front. The Royal Marines are not part of the Navy. They serve the house itself, and very few people survive a corridor with one of them in it.',
      ],
    },
    {
      title: 'Names to know',
      text: [
        'The Prince leads the fleet. Princess Clara is a pilot at heart. Redford Kalon commands the fighters and is the first to trust Wyatt. Juliana Winfield leads the Marines, and Cynthia, her younger sister, guards Clara. Wyatt Staples flies for them.',
      ],
    },
    {
      title: 'Ranks',
      text: [
        'Pilots fly in squadrons of five, and four squadrons make a wedge. The higher ranks rise from lieutenant to lieutenant commodore, lieutenant commander, commodore, captain and rear admiral. So a commodore stands below a captain here, and may command nothing larger than a destroyer. A commoner could rise no higher than warrant officer until the Prince broke that rule for Wyatt.',
      ],
    },
    {
      title: 'One ship changes sides',
      text: [
        'Noir Navio is taken from her builders and becomes the ship of Princess Clara. She is listed with the black ships, because that is what she was built as.',
      ],
      book: 1,
    },
    {
      title: 'A house divided',
      text: [
        'In the book Lukax Ishtal is one of the commanders of the Prince, and the wiki lists House Ishtal among the friends of Draymor. Both are right. The book says in chapter 12 that his house went over to the Duke and he did not.',
      ],
    },
  ],
  facts: [
    { label: 'Head', value: 'The Prince, with Princess Clara', tier: 'stated', at: 'ch 2, 15:13' },
    { label: 'Vassals', value: 'Kalon, Winfield, Valto', tier: 'wiki' },
    { label: 'Allies', value: 'Finnegan, Gimor, Lintar, Tempest', tier: 'wiki' },
    { label: 'Fleets', value: '1st, 2nd, 4th, 7th and 8th', tier: 'wiki' },
    { label: 'A squadron', value: 5, unit: 'fighters', tier: 'worked', at: 'ch 8, 2:16:11' },
    { label: 'A wedge', value: 20, unit: 'fighters', tier: 'stated', at: 'ch 8, 2:25:02' },
    { label: 'A wing', value: 80, unit: 'fighters', tier: 'wiki' },
    { label: 'Motto', value: 'Loyalty is its own reward', tier: 'stated', at: 'ch 10, 3:11:29' },
    { label: 'The traitor', value: 'Frederick Anderson', tier: 'stated', at: 'ch 23, 10:36:26', book: 1 },
  ],
  links: [
    { to: sidePage('tbs-draymor'), as: 'rival of' },
    { to: sidePage('tbs-cayston'), as: 'rival of' },
    { to: sidePage('tbs-drazzan'), as: 'rival of' },
    { to: sidePage('tbs-wood-shaft'), as: 'ally of' },
    { to: sidePage('tbs-principality'), as: 'see also' },
    { to: battlePage('gint-trax'), as: 'see also' },
    { to: battlePage('royal-favor'), as: 'see also' },
  ],
  aliases: [
    'Astorian Royal Navy prince princess Clara Redford Kalon Winfield Juliana Cynthia Valto Lukax Ishtal Wyatt Staples Finnegan Gimor Lintar Tempest ranks commodore',
  ],
};
