import type { FareId, TownId } from './types';

// Passengers, kept small: a party is a kind, a number of heads and a port.
// Each kind asks for one thing the game can check without a judgement call.
// Meet it for a tip. Miss it and you are still paid.

export interface Fare {
  id: FareId;
  name: string;
  heads: [min: number, max: number];
  found: TownId[];
  /** Credits a head: once for coming aboard, and for each day of the trip. */
  boarding: number;
  perDay: number;
  asks: string;
  /** The share of the pay added when the wish is met. */
  tip: number;
  aboard: string;
  pleased: string;
  sour: string;
}

export const fares: Record<FareId, Fare> = {
  survey: {
    id: 'survey', name: 'Survey team', heads: [3, 4], found: ['highport', 'shackleton', 'ishtar', 'titan', 'triton', 'pluto'], boarding: 40, perDay: 28,
    asks: 'Keep 2 pods free for instrument cases on arrival', tip: 0.15,
    aboard: 'The survey team stacks its cases in the passage and apologises to each of them.',
    pleased: 'The cases came through without a mark. The team leader counts them twice and tips.',
    sour: 'The cases rode in the cabins with them. They pay, and say nothing about it.',
  },
  clerk: {
    id: 'clerk', name: 'Company clerk', heads: [1, 1], found: ['highport', 'shackleton', 'phobos-yard', 'occator', 'terminator', 'rheasilvia', 'psyche-deep', 'callisto', 'titania', 'triton'], boarding: 45, perDay: 26,
    asks: 'Arrive on time', tip: 0.1,
    aboard: 'The clerk asks when you arrive, writes it down, and asks again at supper.',
    pleased: 'On the day. The clerk shows you the page where it was written down.',
    sour: 'Late. The clerk corrects the page in front of you and pays to the credit.',
  },
  miners: {
    id: 'miners', name: 'Miners on rotation', heads: [2, 4], found: ['phobos-yard', 'occator', 'terminator', 'rheasilvia', 'psyche-deep', 'callisto', 'titan', 'titania'], boarding: 20, perDay: 12,
    asks: 'Nothing. They sleep', tip: 0,
    aboard: 'The miners find their bunks and are asleep before the lock is closed.',
    pleased: 'The miners wake up, thank the cook and go.',
    sour: 'The miners wake up, thank the cook and go.',
  },
  family: {
    id: 'family', name: 'A family moving out', heads: [3, 4], found: ['highport', 'phobos-yard', 'ishtar', 'callisto', 'titan'], boarding: 30, perDay: 21,
    asks: 'Avoid combat on the way', tip: 0.2,
    aboard: 'A family comes aboard with everything they own in six bags and one very quiet child.',
    pleased: 'A quiet crossing. The child gives Mirela a drawing of the ship. It has too many engines.',
    sour: 'They heard the guns. They pay in full and leave without looking back.',
  },
  officer: {
    id: 'officer', name: 'Navy officer on leave', heads: [1, 1], found: ['phobos-yard', 'highport'], boarding: 55, perDay: 42,
    asks: 'No stop on the way', tip: 0.15,
    aboard: 'The officer looks at your two guns, says nothing, and offers to stand a watch with Tactical.',
    pleased: 'Straight there. The officer shakes hands with each of the crew by name.',
    sour: 'You called somewhere on the way. The officer pays and reminds you what leave is for.',
  },
  nameless: {
    id: 'nameless', name: 'Somebody who gives no name', heads: [1, 1], found: ['occator', 'pallas-freehold', 'pluto'], boarding: 90, perDay: 53,
    asks: 'Drop them off before paying docking fees', tip: 0.2,
    aboard: 'One passenger, one bag, no name. Paid for the cabin furthest from the lock.',
    pleased: 'Gone before the harbour master looked up. The cabin is clean and there is a tip on the bunk.',
    sour: 'Your passenger watched you pay the docking fees first, sighed, and left by the long way.',
  },
  engineers: {
    id: 'engineers', name: 'Two engineers and their crates', heads: [2, 2], found: [], boarding: 60, perDay: 35,
    asks: 'Keep their crates aboard until arrival', tip: 0.1,
    aboard: 'Two engineers check the lashings on their crates themselves, then check them again.',
    pleased: 'Crates and engineers both arrive in one piece. They buy the crew a round.',
    sour: 'They pay what was agreed.',
  },
};
