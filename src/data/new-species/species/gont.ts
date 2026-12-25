import type { SpeciesText } from '../text';

export const gont: SpeciesText = {
  id: 'gont',
  name: 'Gont',
  type: 'Six-limbed engineers',
  description:
    'A people with four legs and two skilled hands, who build and mend the great ships of the United Systems.',
  color: '#b99a7a',
  height: { meters: 1.75, level: 'worked', at: 'ch 9, 1:23:26' },
  faction: 'united-systems',
  sections: [
    {
      title: 'Body and way of life',
      text: 'A Gont has the body of a bear, with four legs, and an upright chest with two arms in front. The fur is long and thick, and the hair on the head is like a human’s. They blunt their claws so that they can use screens. They have a proud warrior tradition, and others among them would sooner build. Tanar is one of their farming worlds.',
    },
    {
      title: 'Their place in the story',
      text: 'They governed themselves badly for a time, under leaders who were elected in name only. Joining the United Systems divided them, and the side in favor won. Today they have a democratic republic. Most of the engineers aboard USSS Thanatos are Gont, and the great carriers join their engineering to human ideas.',
    },
    {
      title: 'Aboard their ships',
      text: 'This part is ours. A Gont needs no chair. The post has a padded rest under the chest, a floor that grips, and controls at chest height. Corridors are wide enough to turn a long body, and doors are broad more than tall.',
    },
  ],
  facts: [
    { label: 'Limbs', value: 'Four legs, two arms', level: 'official', at: 'ch 3, 27:05' },
    { label: 'Coat', value: 'Long brown fur, black hair on the head', level: 'official', at: 'ch 9, 1:23:26' },
    { label: 'Teeth', value: 'Fangs of a meat eater', level: 'official', at: 'ch 36, 7:47:29' },
    { label: 'Government', value: 'Democratic republic', level: 'official', at: 'ch 36, 7:58:55' },
    { label: 'A world of theirs', value: 'Tanar, a farming world', level: 'official', at: 'ch 30, 6:20:27' },
  ],
  aliases: 'gaunt gaun gauns bear centaur Tanar engineers',
};
