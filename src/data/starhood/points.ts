// The ships of the balance points and the people who keep the peace there. Their
// sizes, crews, weapons and names are in src/lib/world/point-ships.ts, and the
// pages read them there.
import type { PointShipId } from '../../lib/world/point-ships';
import type { Organisation } from '../encyclopedia/organisation';
import type { Article } from '../encyclopedia/page';

export const stillWatch: Organisation = {
  id: 'org/still-watch',
  name: 'Still Watch',
  kind: 'Agency',
  universe: 'starhood',
  origin: 'Everywhere',
  color: 0xff8b3d,
  // A pocket watch. It has stopped, and so has whatever you were up to.
  emblem: [
    ['M25 8.5a7 7 0 1 0 14 0a7 7 0 1 0 -14 0ZM28.8 8.5a3.2 3.2 0 1 1 6.4 0a3.2 3.2 0 1 1 -6.4 0Z'],
    ['M9 39.5a23 23 0 1 0 46 0a23 23 0 1 0 -46 0ZM14.5 39.5a17.5 17.5 0 1 1 35 0a17.5 17.5 0 1 1 -35 0Z'],
    ['M17.3 43H46.7A15 15 0 0 1 17.3 43Z', 'half'],
    ['M30.1 41V25.5L32 23L33.9 25.5V41Z'],
    ['M31 37.7L41 31.9L43.8 32.3L42.9 35.2L32.9 41Z'],
  ],
  article: {
    summary:
      'The police of the balance points. Nothing there ever moves, so neither do they, and it is surprising how many people that catches.',
    aliases: ['the Watch', 'Lagrange police', 'the Kettles'],
    facts: [
      { label: 'Motto', value: 'Nothing to report' },
      { label: 'Called', value: 'Kettles, because one is always on' },
      { label: 'Paid by', value: 'Everybody who moors, out of the berth fee' },
      { label: 'Most common offence', value: 'Drifting without a reason' },
    ],
    sections: [
      {
        title: 'The job',
        text: [
          'A balance point is a place where things stay put: fuel, freight, old ships, and people who would like not to be found. No planet wants to pay for the guard of an empty spot in space. So the way stations took a few coins off every berth, bought two secondhand cutters and hired the first twelve people who said that they did not mind waiting.',
          'They check papers, chase off raiders and untangle moorings. They tow you home when you run dry, and they do not mention it again until the next time.',
        ],
      },
      {
        title: 'The colors',
        text: [
          'Every ship is cream above and dark below, with an orange sash and a blue lamp. The sash leans aft, so that she looks as if she were doing something. The cream is from the first two cutters. They had been built to carry milk.',
        ],
      },
      {
        title: 'The Watch houses',
        text: [
          'At the busy points the Watch has a house on the station, with fighters on the rails in front of it. The pilots race to the rails when the bell goes. The bell also goes for dinner, and the times are about the same.',
        ],
      },
      {
        title: 'Who is allowed to join',
        text: [
          'Anybody who can sit in front of a window for six hours and then say exactly what was different. New recruits are shown a picture of nothing twice. The ones who ask which of the two they should look at are sent to the Orbital Guard.',
        ],
      },
    ],
    links: [{ to: 'org/orbital-guard', as: 'rival of', note: 'Mostly at darts' }],
  },
};

export const pointArticles: Record<PointShipId, Article> = {
  constable: {
    summary:
      'The patrol cutter of the Still Watch. She is slow, round in the cheeks and always there, which is the whole idea of her.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'Most cutters are built to catch you. A Constable is built to be in front of you when you arrive. She has bunks that do not fold, a galley with a door, and a bridge with windows all the way round. Crews stay out for two months and come back heavier.',
          'One deck gun sits on her bow. The searchlights on both sides of the bridge have settled far more arguments.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'The blue lamp, twice. Then a voice that sounds as if it has just sat down. You are asked where you are going and whether you have had something to eat. Only the first answer is written down.',
        ],
      },
      {
        title: 'Elsewhere',
        text: [
          'The Orbital Guard and the Phobos Watch tried one for the long beats, where a small cutter runs out of everything after a week. They each bought a few. Neither has got round to painting over the orange.',
        ],
      },
    ],
  },
  bailiff: {
    summary:
      'What comes when a Constable asks for help: a corvette with three turrets and a reputation for bringing the paperwork herself.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'The Watch wanted a warship and could pay for half of one. It got the front half of a frigate with the engines of a tug, and that turned out to be very hard to push about. Her belly is armored. Her captains like to show it to people.',
          'Two Whistles hang in the open on her flanks. There is no hangar. The pilots get in through a hatch in the floor of the mess, often with a sandwich.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'She does most of her work at Jupiter’s two points, where the next friend is a month away. A raider who sees her has two choices, and she waits quite patiently while they think about it.',
        ],
      },
    ],
  },
  whistle: {
    summary:
      'The interceptor of the Still Watch: one pilot, two cannons, and an engine that was meant for something twice as large.',
    sections: [
      {
        title: 'To fly',
        text: [
          'She weighs nothing and turns like a thought. There is no bunk, no galley and no lavatory, and the handbook has a page about that. A patrol lasts fifty minutes for a reason.',
        ],
      },
      {
        title: 'The flight',
        text: [
          'They go out in threes and fours, because one Whistle is a nuisance and four are an argument. The leader calls the turns. Number four has the best view and the worst temper, since everybody else brakes without telling her.',
        ],
      },
      {
        title: 'The name',
        text: [
          'In vacuum nobody can hear you blow one. So the Watch painted it orange, gave it cannons and sent it instead.',
        ],
      },
    ],
  },
  truncheon: {
    summary:
      'A heavy fighter, built around a cannon that is longer than she is. She has one opinion and is always ready to give it.',
    sections: [
      {
        title: 'To fly',
        text: [
          'The pilot points her and the gunner apologizes. When the cannon fires, the whole ship stops for a moment. New pilots take it for a fault and report it. The mechanics keep the reports on the wall.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'Always two of them, well apart and rather slow. A Whistle is there to find out what you are doing. A Truncheon has been told.',
        ],
      },
    ],
  },
  matron: {
    summary:
      'The rescue tender of the Still Watch. She has forty beds, two long arms and a red heart on her side, and she will not hear a word about it until you have slept.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'The arms are for getting people out of things: a jammed lock, a bent cockpit, once a washing machine. Behind them is a ward with a window for each bed. Somebody asked for curtains as well, and she has the only curtains in the Watch.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'You hope not to, and then you are very glad. She asks three things on the radio: how many, how much air, and is anybody allergic to soup. The soup is not a question.',
        ],
      },
      {
        title: 'The bill',
        text: [
          'There is none. Every free captain in Sol knows that, and there is a tin on the bar of every way station that is never empty.',
        ],
      },
    ],
  },
  turnkey: {
    summary: 'An armored box with seats. What is in it has to arrive, and would sometimes rather not.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'Sixty seats with straps, and a door that only opens from the outside. On Mondays she takes prisoners to Highport. On Tuesdays she takes the children of the Torus to the swimming pool. They are the same seats, and the crew say that Monday is the quiet day.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'Keep clear. She has a twin turret on her back and a crew who have been told not to stop for anyone. If a pair of Whistles is with her, she is carrying money, or the swimming trophy.',
        ],
      },
    ],
  },
  clydesdale: {
    summary:
      'The container ship of the balance points. Forty-eight boxes, fourteen people and all the time in the world, which is what the freight rate says too.',
    sections: [
      {
        title: 'To fly',
        text: [
          'She starts slowly and stops even more slowly, and between the two there is nothing at all to do. The crews read. There are fourteen of them and about two thousand books, and it is rude to tell anybody how one ends.',
        ],
      },
      {
        title: 'What is in the boxes',
        text: [
          'The ones at the front have a label. The ones in the middle have a label too, but another ship’s. Nobody looks in the last row. It has been on board since her first voyage, and it pays its freight on time.',
        ],
      },
    ],
  },
  dromedary: {
    summary:
      'A tanker with three humps and a very calm crew. Every way station has its drink from her, and so has every ship that calls there.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'Three round tanks in a row, with a cabin in front and the engines as far from both as the law demands. She can take hydrogen or water. She may not take one and then the other without a wash, and every crew has a story about the time that somebody thought that it would be fine.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'Give her room, and not only for her sake. She comes alongside at the speed of a person looking for their glasses. Two of them often lie at a filling station for days, one waiting to fill it up and the other waiting to be filled. It is best not to ask.',
        ],
      },
    ],
  },
  charabanc: {
    summary:
      'A bus with a glass roof. She takes 280 people to look at a place where nothing moves, and they come home delighted.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'The roof is one long window. So is most of the floor, which the company found out about after the first booking. There is a bar at the back. The red stripe along her side is straight when she leaves the yard, and by the end of a season it is where the children have been.',
        ],
      },
      {
        title: 'The trip',
        text: [
          'The guide explains what a balance point is. It is a place where the Earth, the Moon and the Sun all pull and none of them wins. Somebody always says that it sounds like their family. The guide laughs, every time, and has asked for more pay.',
        ],
      },
      {
        title: 'When something goes past',
        text: ['All 280 move to one side to look. Her autopilot has a setting for it.'],
      },
    ],
  },
  stork: {
    summary:
      'A heavy lifter with a gap where her middle ought to be. She brings new rooms to old stations, one at a time and very carefully.',
    sections: [
      {
        title: 'To fly',
        text: [
          'Without a load she is two engines, a cabin and a good deal of beam, and she flaps. With a load she is a house with a cabin in front. The pilots prefer the house. It knows where it is going.',
        ],
      },
      {
        title: 'The delivery',
        text: [
          'The room comes finished, with the lamps in it and the beds made. A note on the door says who ordered it. Twice it has turned out that nobody had. Both of them are now the nicest rooms on their stations, and nobody has asked for them back.',
        ],
      },
    ],
  },
  errand: {
    summary:
      'The mail. Four tonnes of letters, parts and birthday cake, in a ship that is mostly engine and has never once been early.',
    sections: [
      {
        title: 'To fly',
        text: [
          'Two pilots share a cabin the size of a wardrobe. They brake so late that stations have complained, and she is off again in less than half a minute. The rest of the trip is the same letter being read aloud through a bulkhead, which is not allowed.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'You will not, unless you are waiting for a parcel. In that case she came while you were asleep. There is a card on the lock, and your parcel is with a neighbor who is ninety thousand kilometers away.',
        ],
      },
    ],
  },
  badger: {
    summary:
      'A heavy tug with a flat face full of fenders. She is as wide as she is long, she does not like to be looked at while she works, and she can move anything.',
    sections: [
      {
        title: 'To fly',
        text: [
          'It is all in the knees, the skippers say, and nobody has found out whose. She has four engines that swing, and can push in any direction, including one that the handbook calls impossible. There is a stripe down her face so that the crew of the other ship can see which way up she is.',
        ],
      },
      {
        title: 'The long tow',
        text: [
          'Old ships do not steer. So one Badger pulls, another pushes, and the two skippers talk to each other all the way from the parking lot to the hull works. It takes eleven days. Two of them are married now. They bought the hull.',
        ],
      },
    ],
  },
  pickpocket: {
    summary:
      'What most raiders fly: a fast, ugly ship made of pieces of better ones. You will notice her when you reach for something and it is no longer there.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'No two are quite the same. Each began as somebody’s yacht or somebody’s tug, and has had plates from five others bolted on since. The engines never match. She is black where it can be seen and rust where it cannot, and somebody has painted teeth on her, always a little crooked.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'She comes from behind and out of the sun. The two hooks at the front are for holding on. If you have a hold full of something nice, drop a little of it and keep going. They do stop to pick things up. Nobody in that trade ever had enough to leave any.',
        ],
      },
      {
        title: 'The number',
        text: [
          'A ship has to have a number on her side. Every one of them says zero. They think that it is very funny, and it is a bit.',
        ],
      },
    ],
  },
};
