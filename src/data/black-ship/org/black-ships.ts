import { battlePage, techPage, type SideText } from '../text';

export const blackShips: SideText = {
  id: 'tbs-black-ships',
  name: 'The black ships',
  type: 'A fleet without a builder',
  summary: 'Warships that no radar holds and no shipyard admits to. Nobody knows who built them.',
  color: '#7a5cff',
  sections: [
    {
      title: 'Who they are',
      text: [
        'They are black as space, sharp and smooth, with no lights and no names. They serve the Duke’s side. Few people fly them, machines do most of the work, and yet there is no thinking computer aboard. Inside everything is white and gray, tidy and impersonal, as if nobody had ever moved in.',
      ],
    },
    {
      title: 'Who built them?',
      text: [
        'The story does not say, and neither do we. No yard of the Principality can make such a skin. The records aboard were wiped. Three frigates and one destroyer were delivered half a year before the raid on the hidden station, and nobody there could say by whom. Wyatt and Cynthia guess at the Imperium or the Qin Xiu Commonality, because both are more advanced. It stays a guess.',
      ],
    },
    {
      title: 'How they fight',
      text: [
        'They hunt in packs, strike once out of the dark and leave. A long fight is bad for them. Every shot warms the ship, and a warm black ship can be seen. That one weakness runs through every battle of the book.',
      ],
    },
    {
      title: 'How to see one',
      text: [
        'By eye, close to the engine plume. By the trails of its missiles, which lead back to where they started. By its heat after a long fight, and by the radiation from a wound. Its jump can never be hidden.',
      ],
    },
    {
      title: 'In Book two',
      text: ['A fifth class turns up: Shadow, a light destroyer for guests whom nobody is supposed to see.'],
      book: 2,
    },
    {
      title: 'In Book three',
      text: [
        'Two more classes: Mauler, a battlecruiser, and the battleship of the Duke. Each class is drawn for one task, and none is a larger copy of another. Clara takes the trouble to capture one only if she is as large as a Shadow. Even the Duke’s best spy cannot find out who sent them.',
      ],
      book: 3,
    },
    {
      title: 'In the later books',
      text: ['One class is left that we know from the wiki alone: Revenant.'],
      book: 4,
    },
  ],
  facts: [
    { label: 'Classes in Book one', value: 'Beak, Corvus, Reckoning and Impaler', tier: 'wiki' },
    { label: 'Delivered first', value: 'Three frigates and one destroyer', tier: 'stated', at: 'ch 13, 4:49:16' },
    { label: 'Ship’s AI', value: 'None', tier: 'stated', at: 'ch 15, 5:35:56' },
    { label: 'Builder', value: 'Not known, even to their crews', tier: 'stated', at: 'ch 18, 7:20:01' },
  ],
  links: [
    { to: techPage('stealth'), as: 'see also' },
    { to: techPage('pulse-beam'), as: 'see also' },
    { to: battlePage('gint-trax'), as: 'see also' },
  ],
  aliases: ['stealth fleet Boogeyman Reckoning class black fleet unknown builder'],
};
