import { techPage, type PeopleText } from '../text';

export const drazzan: PeopleText = {
  id: 'tbs-drazzan',
  name: 'Drazzan',
  type: 'Plants that walk and hunt',
  summary: 'A tall people of vines and petals. They speak in color, and they keep other peoples as food.',
  color: '#9c7a4d',
  height: { metres: 3, tier: 'stated', at: 'ch 15, 5:39:54' },
  side: 'tbs-drazzan',
  sections: [
    {
      title: 'Body and way of life',
      text: [
        'A Drazzan stands on four legs and can be three meters tall. Eight vines serve as arms, four small arms sit at the belly, and every limb ends in a claw like a dagger. What looks like the head is false. It carries about a dozen eyes and no mouth. The true head sits lower, behind the chest, round like a mushroom.',
        'They talk by flashing the colors of their petals and leaves. A translator therefore says the mood first and the sentence after it. The wiki says that they are grown up at 45 and can live for more than six centuries.',
      ],
    },
    {
      title: 'Their place in the story',
      text: [
        'Raiders come for people, because people are food to them. That is all the story needs to be frightening, and it keeps the details short. They never harm their own kind. They bargain, send diplomats and sell important prisoners back.',
        'The Principality likes to paint them as mindless animals. The story says that this is propaganda, and that they fight with more discipline than most. On paper the raiders are outlaws at home as well.',
      ],
    },
    {
      title: 'Aboard their ships',
      text: [
        'A seat for a human is of no use to a pilot of three meters with four legs. So we gave their fighter one tall shell round the pilot instead of a cockpit with a chair, and their boarding pods a pole that twenty raiders hold on to. Doors open like petals. There are no straight corridors.',
      ],
    },
    {
      title: 'How sure we are',
      text: [
        'The story describes the body with care, and we follow it line by line. The wiki adds the life span and the ages. The inside of their ships is our own idea.',
      ],
    },
  ],
  facts: [
    { label: 'Limbs', value: 'Four legs, eight vine arms, four small arms', tier: 'stated', at: 'ch 15, 5:39:09' },
    { label: 'Eyes', value: 'About twelve, all on the false head', tier: 'stated', at: 'ch 15, 5:39:54' },
    { label: 'Speech', value: 'By the color of petals', tier: 'stated', at: 'ch 20, 8:47:16' },
    { label: 'Grown up at', value: 45, unit: 'years', tier: 'wiki' },
    { label: 'Life span', value: 'Over 600 years', tier: 'wiki' },
    { label: 'First seen', value: 'Chapter 15. A trial shows their fighters in chapter 6', tier: 'stated' },
  ],
  links: [{ to: techPage('jumps'), as: 'see also' }],
  // The captions spell by ear.
  aliases: ['plant people raiding petals vines'],
};
