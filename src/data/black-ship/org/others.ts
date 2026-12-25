import { sidePage, type SideText } from '../text';

export const others: SideText = {
  id: 'tbs-others',
  name: 'Powers beyond the Principality',
  type: 'Neighbors and strangers',
  summary: 'The other states of this universe, with the little that is known of each.',
  color: '#9fb0bd',
  sections: [
    {
      title: 'Erebian Commonwealth',
      text: [
        'The main enemy of the Principality. One whole fleet stays at the border with them even during the civil war. The wiki describes their ships as heavy, plain and brutal. We have no picture and no size, so we built none.',
      ],
    },
    {
      title: 'Albion Federation',
      text: ['Humans too, known for good destroyers and light cruisers. That is all the wiki tells.'],
    },
    {
      title: 'Tilgor Alliance',
      text: [
        'Five peoples, humans among them, with no single fleet between them. Book one mentions them once, as makers of old station parts. The wiki shows one of their fighters, and we built her.',
      ],
    },
    { title: 'Zarma Compact', text: ['Insect people who fly small, quick ships, says the wiki.'] },
    {
      title: 'Imperium, Qin Xiu Commonality and Pax Humanitas',
      text: ['Little more than names. Pax Humanitas is a union of 27 human nations.'],
    },
    {
      title: 'Somebody from the later books',
      text: [
        'The Ur Diviners. They come without anybody noticing, ask politely to be let in, and want to speak with one person only. Their speaker wears a long robe and a round mask that leaves the mouth free. The wiki adds powers of the mind, and one sign that stands on everything they own.',
      ],
      book: 3,
    },
  ],
  facts: [
    { label: 'Erebian Commonwealth', value: 'Main enemy of the Principality', tier: 'wiki' },
    {
      label: 'Peoples of the Tilgor Alliance',
      value: 'Humans, Jikonians, Kolgadon, K’Rellians and Maa’kulozea',
      tier: 'wiki',
    },
    { label: 'Nations in Pax Humanitas', value: 27, tier: 'wiki' },
    { label: 'Named in Book one', value: 'Tilgor, for old station parts', tier: 'stated', at: 'ch 11, 3:49:45' },
  ],
  links: [
    { to: sidePage('tbs-principality'), as: 'see also' },
    { to: 'guide/tbs-peoples', as: 'see also' },
  ],
  aliases: [
    'Erebian Commonwealth Albion Federation Tilgor Alliance Zarma Compact Pax Humanitas Imperium Qin Xiu Commonality',
  ],
};
