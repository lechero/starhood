import { battlePage, placePage, type SideText } from '../text';

export const cayston: SideText = {
  id: 'tbs-cayston',
  name: 'House Cayston and the Third Fleet',
  type: 'Vassal house with old ships',
  summary: 'The smallest and poorest fleet of the Principality, flown by a house that wants to be more.',
  color: '#8a5a44',
  sections: [
    {
      title: 'Who they are',
      text: [
        'The Third Fleet guards the frontier that nobody else wants. It has no battleship, and the other fleets call it the Dead Man’s Fleet. House Cayston gives it many of its officers. Wyatt’s own station belonged to this fleet.',
      ],
    },
    {
      title: 'What they want',
      text: [
        'To rise with the Duke. The Caystons were trusted with the first black ships, and one of them named his after himself. They also took a share of the trade at Wood Shaft and left it alone in return.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'With ships that are out of date and in need of repair. They fly in a loose formation and keep their few fighters close to the guns. At Gint Trax they are the bait, and they play it well. A jamming post keeps the news of the battle from getting out.',
      ],
    },
    {
      title: 'Names to know',
      text: [
        'Baron Leno Cayston commands Rightful Path. Samuel Cayston is the first captain of the black destroyer. Thomas Cayston commands the lonely station where Wyatt works, and he does not answer when the yacht calls for help.',
      ],
    },
    {
      title: 'How we drew them',
      text: [
        'They get the shapes of the Royal Navy with a hard life behind them. Edges are square, plates come from three different years, one light in four is dark and one engine never matches the others. The faded rust red is our own idea.',
      ],
    },
    {
      title: 'In Book three',
      text: [
        'Most of its ships turn out to be patrol ships in the shape of warships, because the Marquis wanted many and paid for few. His son Andrew was one of the best soldiers of the Principality. Clara hunts his relatives to draw him out. He understands that, and sets out his own flagship as bait.',
      ],
      book: 3,
    },
  ],
  facts: [
    { label: 'Commander', value: 'Baron Leno Cayston at Gint Trax', tier: 'stated', at: 'ch 10, 3:05:49' },
    { label: 'Battleships', value: 0, tier: 'stated', at: 'ch 4, 41:45' },
    { label: 'At Gint Trax', value: '12 ships round Rightful Path', tier: 'stated', at: 'ch 7, 2:03:16' },
    { label: 'Serves', value: 'House Draymor', tier: 'stated', at: 'ch 4, 42:37' },
  ],
  links: [
    { to: placePage('gint-trax'), as: 'based at' },
    { to: battlePage('gint-trax'), as: 'see also' },
    { to: battlePage('asteroid'), as: 'see also' },
  ],
  aliases: ['Third Fleet Samuel Leno Thomas Cayston Grace of Divination'],
};
