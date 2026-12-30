import { fleetFor, fleetKey, unitOf, type Capital } from '../../engine/capital-table';
import { orbitalPort } from '../flight/ship-stations';
import type { Contact } from './stations';

type Bridge = 'command' | 'citadel' | 'cruiser' | 'watch' | 'tender' | 'mining' | 'scout' | 'research';
const rooms: Record<Bridge, string> = {
  command: 'Flag bridge',
  citadel: 'Admiralty hall',
  cruiser: 'Navigation deck',
  watch: 'Sensor control',
  tender: 'Transfer control',
  mining: 'Excavation deck',
  scout: 'Flight cabin',
  research: 'Survey lab',
};

interface Watch {
  bridge: Bridge;
  name: string;
  greeting: string;
  question: string;
  reply: string;
  tip: string;
}

// Key by individual ship, since a sister in the lunar squadron has her own captain.
const watches: Record<string, Watch> = {
  defender: {
    bridge: 'command', name: 'Elias Ward',
    greeting: 'Come stand at the glass. That tiny light just under our bow is the yard where I learned to fly.',
    question: 'What did your first captain teach you?',
    reply: 'He made me land a launch with a cup of tea balanced on the dash. Six shirts in a week. I still have the cup.',
    tip: 'Pay the crew while you have the credits in hand. A captain who spends their wages on cargo can end up watching the convoy leave.',
  },
  intrepid: {
    bridge: 'command', name: 'Rei Calder',
    greeting: 'A clean catch on the stern spar. Half my watch just lost a bet on that approach.',
    question: 'What was the wager?',
    reply: 'That you’d drift wide when our armour cut off the sun. My pilot picked you to make it. She gets the observation chair tonight.',
    tip: 'Check the fuel left after the braking burn. Anyone can get up to speed. We pay our pilots to stop.',
  },
  shackleton: {
    bridge: 'command', name: 'Imani Vale',
    greeting: 'You made it up to the high watch. Give your eyes a moment. The lights down there run all the way to the pole.',
    question: 'Who keeps those lights on?',
    reply: 'The crews at the far-side array. My daughter works nights there. Once a shift they blink the western row for us.',
    tip: 'Before you cross back to Earth, check for paid work at the lunar port. An empty hold still costs you a crossing.',
  },
  vigil: {
    bridge: 'watch', name: 'Finn Torren',
    greeting: 'Headset on, please. That ticking in your left ear is your own hull cooling against ours.',
    question: 'Can you hear the whole fleet?',
    reply: 'Close enough to tell our tender by her pumps. Last week she went quiet and we called her. They’d finally fixed the bearings.',
    tip: 'Count the days you have provisions for before taking on passengers. Those extra mouths start eating as soon as they come aboard.',
  },
  avendahl: {
    bridge: 'citadel', name: 'Sevrin Or',
    greeting: 'Welcome to my chart room. Tell me, did you see the gold line running the length of the lock?',
    question: 'What does the gold line mark?',
    reply: 'The shortest walk to a lifeboat. You can follow the ridge with a gloved hand in a blackout. Every deck has one.',
    tip: 'Keep enough in your purse for the next berth. A beautiful hold full of goods is poor company when the harbour master wants cash.',
  },
  battleship: {
    bridge: 'citadel', name: 'Nara Sol',
    greeting: 'You have the bridge until the next gun drill. When the deck lights turn amber, mind your teeth.',
    question: 'How much does a broadside shake her?',
    reply: 'Enough to find every loose fitting on four wings. We leave a coin on each turret housing. A missing coin earns the crew an inspection.',
    tip: 'If your hull is hurt, see the yard before you commit to another contract. A delivery date comes around fast in a repair slip.',
  },
  cruiser: {
    bridge: 'cruiser', name: 'Tavio Renn',
    greeting: 'Good to have a guest. My officers have heard every one of my stories twice. Pick a window.',
    question: 'Why are the windows tinted blue?',
    reply: 'Plasma glare. The first time I fired the bow mounts I saw my own reflection for an hour. Now even the mess has blue glass.',
    tip: 'Read both sides of a trade. What the next exchange pays you matters more than how cheaply you can fill a pod here.',
  },
  'takaran-picket': {
    bridge: 'cruiser', name: 'Sera Venn',
    greeting: 'Your transponder came through clearly. The rest of the Earth lane is a tangle of echoes today.',
    question: 'Which tracks are real?',
    reply: 'Watch the two blue ones. The outer track is a tender. Its twin vanishes as soon as the Moon slips out from behind it.',
    tip: 'A full cargo hold changes what your fuel can do. Read the course again after the last pod is aboard.',
  },
  wayfarer: {
    bridge: 'tender', name: 'Rafi Costa',
    greeting: 'Mind the yellow rail. Everything beyond it moves with the crane, including the floor.',
    question: 'What are the orange lines for?',
    reply: 'Return vapour. We catch it, chill it and put it back in the flasks. Saves a whole tank over a long supply run.',
    tip: 'We supply the fleet. Independent captains buy fuel at the harbour office. Top up before a long haul, while you still have a berth.',
  },
  tranquility: {
    bridge: 'tender', name: 'Asha Diallo',
    greeting: 'Both seals are green. Feel that hum through your boots? We’re balancing the lunar reserve.',
    question: 'How do you balance a tanker?',
    reply: 'A little at a time, in opposite pairs. Empty one side too quickly and the ship tries to turn round her own plumbing.',
    tip: 'For a trip out to an empty rock, price the return burn with a full hold. Ore weighs a good deal more than a promise.',
  },
  karuzara: {
    bridge: 'mining', name: 'Petra Flint',
    greeting: 'Boot magnets on. The cutter just hit a seam and every loose tool on this deck wants to go dancing.',
    question: 'What did the cutter find?',
    reply: 'A pocket of ice behind a wall of iron. The night shift is already arguing over who gets the first hot shower.',
    tip: 'Recall your mining craft before you cast off. Check the space left in the hold before they come back loaded.',
  },
  'ev-01': {
    bridge: 'research', name: 'Jun Sato',
    greeting: 'You’re just in time. Those little green shoots have spent their entire lives in orbit.',
    question: 'Which way do their roots grow?',
    reply: 'Toward the dampest patch in the tube. Yesterday a leaking valve persuaded an entire row to take a left turn.',
    tip: 'Count your provisions in days with the crew you actually have. A longer crossing ties up stores and wages together.',
  },
  scout: {
    bridge: 'scout', name: 'Kira Moss',
    greeting: 'Take the spare seat. There are exactly two on this ship, so you outrank my flight bag.',
    question: 'How far can you see from here?',
    reply: 'Farther with the cabin dark. Kill those lights and the faint purple haze resolves into four separate stars.',
    tip: 'Preview the crossing before you sign for a rush job. A short line on the chart can still take a long time to fly.',
  },
  clavius: {
    bridge: 'scout', name: 'Leo Park',
    greeting: 'Look down past your left knee. We’re low enough to pick out the old survey tracks.',
    question: 'Why fly this low?',
    reply: 'We photograph the same ridge at sunrise and sunset. A few metres of shadow can give away a new cave mouth.',
    tip: 'Read the survey before sending a craft to dig. Check what’s left in the claim and how long a round trip will take.',
  },
};

export interface Captain extends Contact, Watch {
  ship: Capital;
  room: string;
  to: string;
}

export const callers = ['earth', 'moon'].flatMap((world) => fleetFor(world)).flatMap((ship): Captain[] => {
  const id = unitOf(ship);
  const watch = watches[id];
  if (!watch) return [];
  return [{
    ...watch, ship, to: fleetKey(ship), room: rooms[watch.bridge],
    portrait: '/uncharted/captains/' + id + '.webp',
    background: '/uncharted/bridges/' + watch.bridge + '.webp',
  }];
});

export function captainOf(to?: string) {
  return callers.find((person) => person.to === to);
}

/** Use the first ring berth, reachable from both the yard and a fleet orbit. */
export function returnPort(world: string) {
  return orbitalPort(world, 0);
}
