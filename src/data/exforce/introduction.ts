import type { Introduction } from '../encyclopedia/introduction';
import { exforceWiki } from '../encyclopedia/page';

export const introduction: Introduction = {
  name: 'Expeditionary Force',
  summary:
    'A run of science fiction novels by Craig Alanson, in which humanity learns that the galaxy is at war, that everybody in it is stronger, and that a talking beer can may be its only hope.',
  about: [
    'On Columbus Day ships of the Ruhar come down and wreck Earth’s industry. The Kristang drive them off. Grateful nations put together an army, the United Nations Expeditionary Force, and send it to fight beside the rescuers on a planet that the troops name Paradise.',
    'Behind both stand stronger peoples, and behind those the two old ones that lead the galaxy. Everybody else is somebody’s client, and the usual word for us is monkeys.',
  ],
  begin: {
    text: [
      'Begin with ourselves, as the galaxy sees us. The Ruhar came first and the Kristang came to the rescue. The Thuranin fly the star carriers that a war needs, and the Flying Dutchman is one of those. Skippy has asked to be mentioned.',
    ],
    pages: [
      'species/human',
      'species/ruhar',
      'species/kristang',
      'species/thuranin',
      'dutchman-1',
      'species/elder-ai',
    ],
  },
  overviews: ['chart/patrons', 'chart/heights', 'chart/sizes'],
  whose: [
    'The books, their people and their ships belong to Craig Alanson. These pages are written by fans in their own words. They are not made, checked or approved by him or his publisher.',
  ],
  ours: [
    'The books have few pictures and give almost no measurements. Every model and figure here is Starhood’s own design, drawn from what the text is said to say.',
  ],
  sure: ['The fan wiki is our main source.'],
  aliases: ['about these pages credits author Craig Alanson start introduction ExForce'],
  sources: [exforceWiki('Expeditionary_Force_by_Craig_Alanson_Wiki', 'Expeditionary Force fan wiki')],
};
