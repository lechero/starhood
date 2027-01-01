// The ships that the Earth Navy keeps at Norfolk, its harbor on the Ring. Their
// sizes, crews and weapons are in src/lib/world/navy.ts, and the pages read them there.
import type { NavyId } from '../../lib/world/navy';
import type { Article } from '../encyclopedia/page';

export const navyArticles: Record<NavyId, Article> = {
  yorktown: {
    summary:
      'Nearly a kilometer of flat deck with sixty fighters on it. Wherever she goes, the argument is usually over by the time she has parked.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'The landing lane runs across her deck at an angle, so that a pilot who misses it flies off over the side and not into the parked aircraft. Two catapults point over the bow and two over the corner of the angle. Four lifts at the edge bring fighters up from a hangar that is as long as a street and about as loud.',
          'None of it needs to be flat. There is no wind over the deck and nothing to fall on to. The Navy tried a round one once. Nobody could find anything, and three officers asked for a transfer.',
        ],
      },
      {
        title: 'The island',
        text: [
          'Everyone who is not flying is in the gray tower on her starboard side. The flat plates on its corners are her radars. They look in all directions at once and never turn, which took visitors from Mars some time to believe.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'EAS Concord, which has led the Home Fleet for as long as anyone can remember. She is older, smaller and has never lost her place in the formation. The crews do not speak of it, except all the time.',
        ],
      },
    ],
  },
  tarawa: {
    summary:
      'A carrier for people who mean to get out. She brings 1,600 marines, the landers to put them on the ground, and a dock in her stern for the heavy things.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'Her deck is straight, because a lander goes up and down and needs no lane. There are eight spots for them. The island is long and low and has two masts, and from a distance people take her for a carrier. From close by they see the marines, who are running laps.',
        ],
      },
      {
        title: 'The dock',
        text: [
          'The gate in her stern folds down to a ramp. Behind it is a hall with a craft in it that carries two vehicles to any surface that is more or less level. Crews call the hall the garage. Officers call it the well deck, and have given up correcting them.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'Most of her work is done after an accident. When a dome fails or a mine floods, she is the ship with the beds, the pumps and a thousand people who like being told what to lift. The moons of Saturn have a holiday named after her.',
        ],
      },
    ],
  },
  decatur: {
    summary:
      'The ship that the Navy sends when it is not sure what it needs. Slim, gray and full of missiles, with four radars that never blink.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'Everything on her leans inwards, so that a radar beam glances off. The eight-sided plates on the corners of her house are her own radars. Between them they watch the whole sky, and they can tell you the size of a dropped spanner at ten thousand kilometers.',
          'The missiles stand in two blocks of square lids, one ahead of the bridge and one on the house aft. You cannot see which lids are full. That is the idea.',
        ],
      },
      {
        title: 'The number',
        text: [
          'Each ship of the class has her number on the bow in white with a black shadow, as at sea four centuries ago. It can be read from a lighter without any equipment. New captains ask whether it could be a little smaller. It could not.',
        ],
      },
      {
        title: 'The red bottom',
        text: [
          'Below the black line she is red. On the old oceans that paint kept weeds off the hull. No weed has been reported in Earth orbit since then, so it clearly works.',
        ],
      },
    ],
  },
  barracuda: {
    summary:
      'A black boat with a sail, built to be somewhere without anyone knowing. The Navy has four of them, or says so.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'Round from end to end, because a round hull gives no flat face to a radar. Tiles soak up what is left. Her drive sits inside a ring that hides the glow from the side, and her heat goes into a tank of ice that she fills in port. When the ice has melted she must go home, whatever she is doing.',
        ],
      },
      {
        title: 'The sail',
        text: [
          'The fin on her back is called a sail and has never been one. It holds the masts that she puts up to look and listen while the rest of her stays cold. On the long watches it is also the only place on board with a window.',
        ],
      },
      {
        title: 'To meet',
        text: ['You have not. If you are sure that you have, the Navy would like the time and the place.'],
      },
    ],
  },
  yellowjacket: {
    summary:
      'The fighter on the deck of every Navy carrier. Two seats, two engines, six missiles and a yellow stripe that the pilots repaint themselves.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'The wings are radiators. Two engines at full burn make more heat than a small town, and the wings are where it goes. They fold up for the hangar, where she takes a third of the room, and then she must not run her engines at all.',
          'The pilot sits in front. The one behind works the radar and the missiles, and keeps a count of the fuel in a voice that is known to everybody in the squadron.',
        ],
      },
      {
        title: 'Coming home',
        text: [
          'She comes in over the stern along a lane of lamps, puts a hook out and takes one of four wires. A computer could do it without a bump. Every pilot has the right to let it, and there is a jar on the bar at Norfolk for those who did.',
        ],
      },
    ],
  },
};
