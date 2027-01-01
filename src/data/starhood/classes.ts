// What each ship class of the living Sol is like to fly and to meet. Her
// numbers, role, operator and description are in src/lib/flight/registry.ts
// and the page reads them from there.
import type { Class } from '../../lib/flight/registry';
import type { Article } from '../encyclopedia/page';

/** The classes whose length is stated. Such a page has its place in the order by size and a scale view. The registry states none: hers is on her ship sheet. */
export const classLengths: Partial<Record<Class, number>> = { Magpie: 140 };
export const classArticles: Record<Class, Article> = {
  Hauler: {
    summary: 'The ship that everybody has flown and nobody has a picture of. If it came in a box, a hauler brought it.',
    sections: [
      {
        title: 'To fly',
        text: [
          'She does what you ask, a little later than you asked it. Loaded, she takes a long time to start and a longer time to stop, so you plan your braking over breakfast. Empty, she is almost lively. No two loads balance alike, and a good pilot can tell by the hum which pod was packed in a hurry.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'She is on every plot and in every queue. Raiders like her, because there is something in every hold. Customs officers sigh, because there is something in every hold.',
        ],
      },
    ],
  },
  Courier: {
    summary: 'A pilot’s seat, a strong box and far more engine than either needs. Every free captain starts in one, and some never want another.',
    sections: [
      {
        title: 'To fly',
        text: [
          'Quick to answer and quick to punish. She leaps when she is light, and she can brake so late that dock crews have a word for it. There is one cabin. You will learn exactly how loud your cooling pump is. The hold is small, so carry dear things or carry them often.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'You see her go past. A raider will look, do the sum and leave her alone, unless somebody has told them what is in the box. If you do meet trouble in a courier, run. It is what she is for.',
        ],
      },
    ],
  },
  Tanker: {
    summary: 'A slow and careful ship that carries what every other ship needs. Everyone is pleased to see her, from a safe distance.',
    sections: [
      {
        title: 'To fly',
        text: [
          'The load moves. Start a turn and it goes on turning after you have stopped, so you learn to steer once, gently, and wait. Tanker pilots are calm people, or they become calm. Nobody runs aboard, and nobody has worn metal heels twice.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'She has the right of way, whatever the rules say. A depot that has been waiting for her will ring the bell. Raiders want the cargo badly and shoot at her with great care, which gives an escort time to work.',
        ],
      },
    ],
  },
  Prospector: {
    summary: 'Half ship and half tool. She goes out for months to places with no name and comes home covered in dust.',
    sections: [
      {
        title: 'To fly',
        text: [
          'In open space she is a brick. She was built for the last hundred meters, where she can creep up to a tumbling rock, match it and hold on. Then the work starts, and the whole hull rings with it for weeks. Crews say that the silence afterwards is what wakes them.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'Usually as a light on a rock where you did not expect one. Call before you come close. A crew that has just found something good will be very friendly, will tell you nothing and will want to know when you are leaving.',
        ],
      },
    ],
  },
  'Bulk freighter': {
    summary: 'A mountain with a drive. She is the cheapest way to move a great deal of anything to someone who is in no hurry.',
    sections: [
      {
        title: 'To fly',
        text: [
          'You do not steer her so much as make a suggestion. Everything she does was decided hours ago. When she is full there is no quick stop, no clever turn and very little fuel to spare for a change of mind, so the skill is all in the plan. Pilots who come from couriers find it maddening. Pilots who stay learn to knit.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'Give her room. She has seen you, and there is nothing she can do about it. For raiders she is slow, rich and very hard to carry away, so they take the best frame and leave her the rest.',
        ],
      },
    ],
  },
  Liner: {
    summary: 'A hotel that crosses space on time. The passengers see stars and dinner. The crew see the clock.',
    sections: [
      {
        title: 'To fly',
        text: [
          'The rule is that nobody must notice. A liner is flown so that a full glass on deck six stays full, which takes better hands than any fighting ship. Behind the carpet it is another world, of narrow ladders, hot pipes and stewards who can run without seeming to.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'She is all lights, and she will not change course for you. She does not carry much worth stealing, but her passengers are important to somebody, so she seldom sails far without an escort. Raiders who stop a liner make the news for a month and hate every day of it.',
        ],
      },
    ],
  },
  Magpie: {
    summary:
      'A small trader with two guns, thirty-two pods and nowhere to hide either. Every Magpie has had an owner before you, and it shows.',
    sections: [
      {
        title: 'What she is like',
        text: [
          'A cabin, a beam and two drives. The load rides outside on racks, where the cold is free and every port can count it. An arm on a rail stacks the pods, long ones and short ones, and is the only hand aboard that never complains. Two small craft hang in cradles under the stern, because she is too small to keep them indoors. She makes one g all day and one and a half when it matters, and at one and a half something in the galley always comes loose.',
          'There are four cabins for passengers and six bunks for the crew, and after a week nobody is sure which is which. Every one of her kind has been mended by someone in a hurry. Somewhere on her is a plate from another ship, and it is usually the best plate she has.',
        ],
      },
      {
        title: 'Who flies them',
        text: [
          'Free captains who could not afford a courier, or who had one and wanted to carry more than a box. A Magpie takes the jobs between the jobs: thirty pods to a rock that no line calls at, four passengers who ask no questions and answer none, a drill and its crew to a place that has no name yet.',
          'She carries two small guns. One shoots at missiles and the other at whoever sent them. Neither will win a fight, but both are better than a strongly worded letter.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'The courier. A courier is fast, sealed and proud, and carries one dear thing in a vault. A Magpie is none of those, and carries anything. From far off they are easy to tell apart: the courier is the one that has already gone.',
        ],
      },
    ],
  },
  Cutter: {
    summary: 'The small, busy boat that wants to see your papers. Every police force and port guard in Sol flies the same one.',
    sections: [
      {
        title: 'To fly',
        text: [
          'She can turn round inside her own shadow, and in a crowded harbor nothing touches her. Out in the lanes she is short of legs and shorter of comfort. The bunks fold, and so must you. New crews are sick for a week and then cannot fly anything else without complaining.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'First a light, then a voice, then a request to hold your course. She is not much of a warship. One cutter will not stop a raider, and they both know it. But she can talk to things that will, and she writes everything down.',
        ],
      },
    ],
  },
  Frigate: {
    summary: 'A narrow, quiet ship that lives by not being noticed. Escorts and raiders fly the same hull, for the same reason.',
    sections: [
      {
        title: 'To fly',
        text: [
          'Most of the job is waiting. You cut the drive, let her cool and drift with everything turned down, while the crew whisper for no good reason. When it is time she is fast and light, and she has to be, because there is almost nothing between you and the other side. A frigate that is still being hit has already made her mistake.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'You do not, at first. There is an empty place on the plot, and then there is not. If her transponder comes on, she is somebody’s escort. If it stays dark, check what you are carrying and how much of it you would miss.',
        ],
      },
    ],
  },
  Destroyer: {
    summary: 'A very large gun with a crew. She is made to get there first and to settle the matter before anyone else arrives.',
    sections: [
      {
        title: 'To fly',
        text: [
          'The gun runs down the middle and does not turn, so you aim the ship. A good helm and a good gunner have to think as one person. When it fires, every cup aboard jumps off its hook. She is louder than a frigate and thinner than a cruiser, and her crew will tell you that both are signs of character.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'Watch the bow. If it is pointing at you, so is everything else. Her slug cannot be shot down and it does not follow you either, so keep moving sideways. Mars builds its navy round her, and one crew of raiders has got hold of one. Nobody has ever explained how.',
        ],
      },
    ],
  },
  Cruiser: {
    summary: 'The ship that stands in the way. She can take more punishment than anything her own size, and it is her job to.',
    sections: [
      {
        title: 'To fly',
        text: [
          'Heavy, steady and slow to be surprised. The crew live deep inside, behind armor, and may go a week without seeing a window. You do not dodge in a cruiser. You pick the place where the trouble is coming from, put her there and leave her there while the small ships get away behind you.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'You will hear her long before you can do anything about it, and she does not mind. Raiders do not fight cruisers. They look up when the next one is due and arrange to be elsewhere. A cruiser over a port is the quietest thing in Sol.',
        ],
      },
    ],
  },
  Carrier: {
    summary: 'The largest warship in Sol and the rarest. She hardly ever moves, and everyone always knows where she is.',
    sections: [
      {
        title: 'To fly',
        text: [
          'It is less like flying than like being mayor. She has streets, a bakery and two flight decks that never sleep. She does no fighting with her own hands. She sends drones, three at a time, and the people who fly them do it from chairs, with their shoes off.',
        ],
      },
      {
        title: 'To meet',
        text: [
          'She is the loudest ship there is, so the surprise is never where she is. It is how far away she can reach you. Get close and she is in real trouble, which is why there is always a cruiser next to her, looking bored.',
        ],
      },
    ],
  },
};

// The Magpie's own boats. They are no classes of the registry, so their pages have
// their numbers from src/lib/uncharted/ship.ts and their words from here.
export const wrenArticle: Article = {
  summary:
    'A shuttle that is mostly frame: two seats, two clamps and four small thrusters. She hangs under a Magpie and does everything the ship is too big to do.',
  sections: [
    {
      title: 'What she is like',
      text: [
        'A blunt cabin with two seats, and behind it an open frame with two clamps. The clamps take two pods, or a cabin module for passengers, or a drill pack. Whatever she carries rides outside, so a port can count it before you have said a word.',
        'She has no drive worth the name. Four small thrusters stand on outriggers, and she has skids to stand on herself. She lets go of her cradle, sinks clear of the ship and goes about her business, and a leg to a station or a rock takes her as long as it takes anyone.',
      ],
    },
    {
      title: 'Who flies them',
      text: [
        'Whoever the captain can spare. A Magpie leaves the yard with one for cargo and a Lark for people, and another Wren costs less than most things that keep air in. Yards sell them without questions, because there is nothing about a Wren to ask.',
      ],
    },
    {
      title: 'Not to be confused with',
      text: [
        'The Petrel. A Petrel has a ramp, a roof over its cargo and a hangar to go home to, and is too long for a cradle by a wide margin. A Wren has never been indoors.',
      ],
    },
  ],
};

export const larkArticle: Article = {
  summary:
    'A Wren for people. The same thrusters, skids and lugs, with one long cabin where the clamps would be, four seats and a row of lit windows.',
  sections: [
    {
      title: 'What she is like',
      text: [
        'One closed hull with a teal back. The seats face the windows, and there is a door on each side near the stern, where a station’s gangway wants it. She has nothing to clamp a pod to and nothing to plug a drill into, and yards have stopped answering letters about it.',
        'She is no faster than a Wren. She is only ready sooner, because nobody has to hang a cabin on her first. On a short run that saves a fifth of the time.',
      ],
    },
    {
      title: 'Who flies them',
      text: [
        'The same people who fly the Wren beside her, in a cleaner jacket. Captains go ashore in theirs. Clerks, inspectors and officers on leave pay to sit in the back, and look out of the window like everyone else.',
      ],
    },
    {
      title: 'Not to be confused with',
      text: [
        'A Wren with a cabin module. That is a box with four seats in it, hung in the open from two clamps. It is just as safe. Nobody who has tried both has ever asked for the box.',
      ],
    },
  ],
};
