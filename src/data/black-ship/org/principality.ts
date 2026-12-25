import { placePage, sidePage, type SideText } from '../text';

export const principality: SideText = {
  id: 'tbs-principality',
  name: 'The Astorian Principality',
  type: 'A human realm of noble houses',
  summary:
    'The realm the houses fight over: many worlds, ten fleets, and freighters, docks and school shuttles in between.',
  color: '#7fa3c7',
  sections: [
    {
      title: 'Who they are',
      text: [
        'A human realm more than a thousand years old, ruled by a prince. Great houses own worlds and ships, and small houses serve the great ones. A commoner has to obey any noble unless a higher one forbids it. Many old houses began with a commoner who earned a title, and people like to forget that.',
      ],
    },
    {
      title: 'How it is governed',
      text: [
        'House Astor rules, and dukes, marquises and barons rule below it. Ten fleets belong to the crown in name. In the civil war each of them chooses a side, and one stays at the Erebian border.',
      ],
    },
    {
      title: 'Everyday ships',
      text: [
        'Most of its ships carry no guns worth a word. Freighters haul boxes, and they also serve as cruise ships, hospitals and schools. Stations follow one standard plan, so a traveler who knows one dock knows them all.',
      ],
    },
    {
      title: 'What it cannot build',
      text: [
        'Its best yards know no shield of two layers, no skin that hides a ship, and no drive for very short jumps. That is why one captured black ship matters so much.',
      ],
    },
  ],
  facts: [
    { label: 'Fleets', value: 10, tier: 'wiki' },
    { label: 'Peoples', value: 'Humans, with guests', tier: 'stated', at: 'ch 25, 11:26:17' },
    { label: 'Government', value: 'A prince, a council and noble houses', tier: 'stated', at: 'ch 2, 13:39' },
    { label: 'Largest ship a civilian may own', value: 'A heavy freighter', tier: 'wiki' },
  ],
  links: [
    { to: sidePage('tbs-draymor'), as: 'see also' },
    { to: sidePage('tbs-cayston'), as: 'see also' },
    { to: placePage('volantis'), as: 'see also' },
  ],
  aliases: [
    'Principality of Astor kingdom civil war civilians school Volantis Ionatti Emerald Tyrom Reid Tiravis Tallaro Olkara Undaj',
  ],
};
