import type { Introduction } from '../encyclopedia/introduction';

export const introduction: Introduction = {
  name: 'Starhood’s own Sol',
  summary:
    'The Solar System with real orbits and an invented crowd in it: two governments, four companies that matter, four raider crews, and a great many people with one ship and a loan.',
  about: [
    'This is the Sol you fly in. Its ports stand on worlds that really move round the Sun, and the powers that own them do not all like each other.',
    'What a page says about friends and rivals is how things stand on the first day. In a career it moves.',
  ],
  begin: {
    text: [
      'Start with the two governments, Earth’s and Mars’s. Halden Ore is the biggest mining company in the belt, and the raider crews live on other people’s cargo. Highport is the city over Earth, and a courier is the ship in which every free captain starts.',
    ],
    pages: ['org/earth-accord', 'org/mars-commonwealth', 'org/halden', 'org/raiders', 'port/highport', 'class-courier'],
  },
  overviews: ['chart/sizes'],
  ours: [
    'The worlds are real. Their sizes, orbits and days come from published measurements. The powers, ports, stations and ships are made up for this game, and none of them stands for a real company or country.',
  ],
  aliases: ['about these pages start introduction living sol'],
};
