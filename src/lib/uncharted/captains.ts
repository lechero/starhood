import { fleetFor, fleetKey, unitOf, type Capital } from '../../engine/capital-table';
import { beltSite } from '../flight/ship-belt';
import { orbitalPort } from '../flight/ship-stations';
import { townOn, towns } from './towns';
import { townIds } from './types';

const rooms = {
  command: 'Flag bridge',
  citadel: 'Admiralty hall',
  cruiser: 'Navigation deck',
  watch: 'Sensor control',
  tender: 'Transfer control',
  mining: 'Excavation deck',
  scout: 'Flight cabin',
  research: 'Survey lab',
  garden: 'Growing deck',
  trawler: 'Cold lockers',
  skimmer: 'Pressure cabin',
  kiln: 'Mirror control',
  quarry: 'Crusher deck',
  separator: 'Sorting gallery',
  salvage: 'Recovery bay',
  slip: 'Repair gantry',
};

interface Watch {
  bridge: keyof typeof rooms;
  name: string;
  greeting: string;
  welcomeBack: string;
  question: string;
  reply: string;
  tip: string;
}

// Key by individual ship, since a sister in the lunar squadron has her own captain.
const watches: Record<string, Watch> = {
  defender: {
    bridge: 'command', name: 'Elias Ward',
    greeting: 'Come stand at the glass. That tiny light just under our bow is the yard where I learned to fly.',
    welcomeBack: 'Your spot at the glass is free.',
    question: 'What did your first captain teach you?',
    reply: 'He made me land a launch with a cup of tea balanced on the dash. Six shirts in a week. I still have the cup.',
    tip: 'Pay the crew while you have the credits in hand. A captain who spends their wages on cargo can end up watching the convoy leave.',
  },
  intrepid: {
    bridge: 'command', name: 'Rei Calder',
    greeting: 'A clean catch on the stern spar. Half my watch just lost a bet on that approach.',
    welcomeBack: 'The watch won’t bet against you anymore.',
    question: 'What was the wager?',
    reply: 'That you’d drift wide when our armour cut off the sun. My pilot picked you to make it. She gets the observation chair tonight.',
    tip: 'Check the fuel left after the braking burn. Anyone can get up to speed. We pay our pilots to stop.',
  },
  shackleton: {
    bridge: 'command', name: 'Imani Vale',
    greeting: 'You made it up to the high watch. Give your eyes a moment. The lights down there run all the way to the pole.',
    welcomeBack: 'I left the pole lights on for you.',
    question: 'Who keeps those lights on?',
    reply: 'The crews at the far-side array. My daughter works nights there. Once a shift they blink the western row for us.',
    tip: 'Before you cross back to Earth, check for paid work at the lunar port. An empty hold still costs you a crossing.',
  },
  vigil: {
    bridge: 'watch', name: 'Finn Torren',
    greeting: 'Headset on, please. That ticking in your left ear is your own hull cooling against ours.',
    welcomeBack: 'I know that hull by ear now.',
    question: 'Can you hear the whole fleet?',
    reply: 'Close enough to tell our tender by her pumps. Last week she went quiet and we called her. They’d finally fixed the bearings.',
    tip: 'Count the days you have provisions for before taking on passengers. Those extra mouths start eating as soon as they come aboard.',
  },
  avendahl: {
    bridge: 'citadel', name: 'Sevrin Or',
    greeting: 'Welcome to my chart room. Tell me, did you see the gold line running the length of the lock?',
    welcomeBack: 'You can step over the gold line this time.',
    question: 'What does the gold line mark?',
    reply: 'The shortest walk to a lifeboat. You can follow the ridge with a gloved hand in a blackout. Every deck has one.',
    tip: 'Keep enough in your purse for the next berth. A beautiful hold full of goods is poor company when the harbour master wants cash.',
  },
  battleship: {
    bridge: 'citadel', name: 'Nara Sol',
    greeting: 'You have the bridge until the next gun drill. When the deck lights turn amber, mind your teeth.',
    welcomeBack: 'You’re just in time for the quiet watch.',
    question: 'How much does a broadside shake her?',
    reply: 'Enough to find every loose fitting on four wings. We leave a coin on each turret housing. A missing coin earns the crew an inspection.',
    tip: 'If your hull is hurt, see the yard before you commit to another contract. A delivery date comes around fast in a repair slip.',
  },
  cruiser: {
    bridge: 'cruiser', name: 'Tavio Renn',
    greeting: 'Good to have a guest. My officers have heard every one of my stories twice. Pick a window.',
    welcomeBack: 'Your window’s free. I’ve got a new story.',
    question: 'Why are the windows tinted blue?',
    reply: 'Plasma glare. The first time I fired the bow mounts I saw my own reflection for an hour. Now even the mess has blue glass.',
    tip: 'Read both sides of a trade. What the next exchange pays you matters more than how cheaply you can fill a pod here.',
  },
  'takaran-picket': {
    bridge: 'cruiser', name: 'Sera Venn',
    greeting: 'Your transponder came through clearly. The rest of the Earth lane is a tangle of echoes today.',
    welcomeBack: 'I picked your signal out of the noise.',
    question: 'Which tracks are real?',
    reply: 'Watch the two blue ones. The outer track is a tender. Its twin vanishes as soon as the Moon slips out from behind it.',
    tip: 'A full cargo hold changes what your fuel can do. Read the course again after the last pod is aboard.',
  },
  wayfarer: {
    bridge: 'tender', name: 'Rafi Costa',
    greeting: 'Mind the yellow rail. Everything beyond it moves with the crane, including the floor.',
    welcomeBack: 'The crane crew waved when you came in.',
    question: 'What are the orange lines for?',
    reply: 'Return vapour. We catch it, chill it and put it back in the flasks. Saves a whole tank over a long supply run.',
    tip: 'We supply the fleet. Independent captains buy fuel at the harbour office. Top up before a long haul, while you still have a berth.',
  },
  tranquility: {
    bridge: 'tender', name: 'Asha Diallo',
    greeting: 'Both seals are green. Feel that hum through your boots? We’re balancing the lunar reserve.',
    welcomeBack: 'Both seals green, just how we like it.',
    question: 'How do you balance a tanker?',
    reply: 'A little at a time, in opposite pairs. Empty one side too quickly and the ship tries to turn round her own plumbing.',
    tip: 'For a trip out to an empty rock, price the return burn with a full hold. Ore weighs a good deal more than a promise.',
  },
  karuzara: {
    bridge: 'mining', name: 'Petra Flint',
    greeting: 'Boot magnets on. The cutter just hit a seam and every loose tool on this deck wants to go dancing.',
    welcomeBack: 'I saved you a pair of magnetic boots.',
    question: 'What did the cutter find?',
    reply: 'A pocket of ice behind a wall of iron. The night shift is already arguing over who gets the first hot shower.',
    tip: 'Recall your mining craft before you cast off. Check the space left in the hold before they come back loaded.',
  },
  'ev-01': {
    bridge: 'research', name: 'Jun Sato',
    greeting: 'You’re just in time. Those little green shoots have spent their entire lives in orbit.',
    welcomeBack: 'Come see how tall those seedlings are.',
    question: 'Which way do their roots grow?',
    reply: 'Toward the dampest patch in the tube. Yesterday a leaking valve persuaded an entire row to take a left turn.',
    tip: 'Count your provisions in days with the crew you actually have. A longer crossing ties up stores and wages together.',
  },
  scout: {
    bridge: 'scout', name: 'Kira Moss',
    greeting: 'Take the spare seat. There are exactly two on this ship, so you outrank my flight bag.',
    welcomeBack: 'I moved my flight bag for you.',
    question: 'How far can you see from here?',
    reply: 'Farther with the cabin dark. Kill those lights and the faint purple haze resolves into four separate stars.',
    tip: 'Preview the crossing before you sign for a rush job. A short line on the chart can still take a long time to fly.',
  },
  clavius: {
    bridge: 'scout', name: 'Leo Park',
    greeting: 'Look down past your left knee. We’re low enough to pick out the old survey tracks.',
    welcomeBack: 'I found another track below your seat.',
    question: 'Why fly this low?',
    reply: 'We photograph the same ridge at sunrise and sunset. A few metres of shadow can give away a new cave mouth.',
    tip: 'Read the survey before sending a craft to dig. Check what’s left in the claim and how long a round trip will take.',
  },
  verdancy: {
    bridge: 'garden', name: 'Wangari Otieno',
    greeting: 'Here, hold this for me. Careful with the little leaves. That’s the next harvest for half the Phobos night shift.',
    welcomeBack: 'I saved the first ripe leaf for you.',
    question: 'Does the soil come from Mars?',
    reply: 'Coconut husk from Earth. We grow a mat of roots through it and cut the old fibres into air filters. Even the dust earns its keep.',
    tip: 'Occator imports every meal. Leave a few spaces beside a food contract for pods of your own.',
  },
  riveter: {
    bridge: 'slip', name: 'Beto Ríos',
    greeting: 'That rattle on the way in was my drill. Your ship and I haven’t had our proper introduction yet.',
    welcomeBack: 'I’d know that engine rattle anywhere.',
    question: 'Why is the drill painted red?',
    reply: 'We lost it for a month in a yard full of grey steel. Then a transport came back from Ceres with it still stuck to her belly.',
    tip: 'Load the cargo before checking the fuel estimate. Out here the weight of a few extra pumps adds up.',
  },
  brinicle: {
    bridge: 'trawler', name: 'Stellan Voss',
    greeting: 'Look through that chip. See the little bubble? That’s a piece of sky older than this whole operation.',
    welcomeBack: 'I put aside a piece of old sky for you.',
    question: 'Do you keep the best pieces?',
    reply: 'My grandson gets one a year in a flask. He’s ten now. Says he’ll melt the lot to make my retirement tea.',
    tip: 'Phobos pays well for clean ice. Compare the bid with the price of getting a full hold all the way to Mars.',
  },
  thawline: {
    bridge: 'slip', name: 'Mina Tse',
    greeting: 'Leave your gloves on the warm pipe. I’ve got five minutes before the next trawler needs a tow.',
    welcomeBack: 'Your spot by the warm pipe is free.',
    question: 'Why do they come back in pairs?',
    reply: 'One hauls the ice, one keeps the lines warm. When the heating fails we get to tow both of them.',
    tip: 'Bring power cells to Occator. A freezer crew will pay well to keep a catch from boiling away.',
  },
  aureole: {
    bridge: 'skimmer', name: 'Leela Das',
    greeting: 'Fresh from the yellow band. I brought up six flasks and a weather forecast that’ll make the mooring master swear.',
    welcomeBack: 'I have a fresh weather map for you.',
    question: 'What’s in the yellow band?',
    reply: 'Sulphur, mostly. The first balloon I sent through it came back with my name eaten right off the side.',
    tip: 'Our gas is cheap. The ships leaving Phobos need propellant and the skimmers here need heat tiles for the trip down.',
  },
  'lee-shore': {
    bridge: 'slip', name: 'Sol Baptiste',
    greeting: 'You found us. Ishtar has a landing net and a fine cook. For hull work the whole raft comes up here.',
    welcomeBack: 'The cook sent up an extra bowl for you.',
    question: 'What does the net catch?',
    reply: 'Tools, sample flasks, once an entire stove. The cook sent a tug after it before anyone could tell her the cost.',
    tip: 'Check the fuel quote here before taking a job sunward. The last burn into Mercury can empty a tank.',
  },
  annealer: {
    bridge: 'kiln', name: 'Han Min-jun',
    greeting: 'Take the violet glasses. In a moment we’ll swing three mirrors round and you’ll see a mountain turn to glass.',
    welcomeBack: 'Your violet glasses are by the hatch.',
    question: 'How do you keep the glass clear?',
    reply: 'A slow turn into shadow. A minute too fast and every lens has a little storm trapped in the middle.',
    tip: 'Ishtar pays for heat tiles and lenses. Watch both bids when you arrive. Each sale moves the next price.',
  },
  penumbra: {
    bridge: 'slip', name: 'Ada Kone',
    greeting: 'Welcome to the coolest patch of sky over Mercury. I paid for every metre of that shade myself.',
    welcomeBack: 'Still keeping a bit of shade for you.',
    question: 'How big is the screen?',
    reply: 'Just wide enough for a liner if the pilot folds her aerials. I have quite a collection of the ones they forgot.',
    tip: 'The foundry takes a lot of ore before its price moves. Check your return fuel before you spend the proceeds.',
  },
  talus: {
    bridge: 'quarry', name: 'Mele Aho',
    greeting: 'The crusher’s off for lunch. You can actually hear the music from the canteen all the way up here.',
    welcomeBack: 'I told the canteen to keep lunch hot.',
    question: 'What do you do with the dust?',
    reply: 'Pack it into moulds and fire it. A bit of this mountain rides home on the belly of every lander we supply.',
    tip: 'Take a look at the floor on Pallas. The breakers buy our basalt and heat tiles and sell machinery for the return run.',
  },
  capstan: {
    bridge: 'slip', name: 'Oran Pike',
    greeting: 'Mind the loop by your feet. That line can lift a quarry barge and it won’t even notice your boot.',
    welcomeBack: 'They rigged your favourite line.',
    question: 'Ever snapped a line?',
    reply: 'Once. It took the paint off a whole row of lockers. We left the bare stripe there for the apprentices.',
    tip: 'The winches at the Works eat power cells. Keep an eye on what the separator crew is charging over at Psyche.',
  },
  lodestone: {
    bridge: 'separator', name: 'Amos Bell',
    greeting: 'Set your keys on this shelf. Anything iron goes straight to the drums when I start the next batch.',
    welcomeBack: 'Your shelf is clear. Keys there, please.',
    question: 'What’s left after the drums?',
    reply: 'Enough nickel to make a decent cell. My sister runs the press below. She stamps each batch with the day of the week.',
    tip: 'Check the lane time before you sign. Occator buys both our cells and our ore and sells ice for the return leg.',
  },
  lamplighter: {
    bridge: 'slip', name: 'Darya Farah',
    greeting: 'Two lights out by the shaft. One’s our beacon. The other’s a cutter I brought home this morning.',
    welcomeBack: 'The cutters spotted you before I did.',
    question: 'How did you find the cutter?',
    reply: 'Her pilot flashed a mirror at us every turn. Nine hours of that. I put a fresh beacon on her myself.',
    tip: 'The shaft town has no repair dock. Get the hull sound here before risking another trip outside the patrol line.',
  },
  jackdaw: {
    bridge: 'salvage', name: 'Vera Quill',
    greeting: 'Go on, take a look through that lens. Found it in a wreck with half a million kilometres still on the warranty.',
    welcomeBack: 'You’ll like what I found in the last wreck.',
    question: 'Who honours a warranty here?',
    reply: 'The fellow who sold it to me sits across the bar every night. He’ll be delighted to hear I found him.',
    tip: 'Compare our tools with the price on the floor. A good set of machines can earn its passage to Vesta.',
  },
  'spare-hand': {
    bridge: 'slip', name: 'Bayu Santoso',
    greeting: 'Give me the length of one cup of tea. Then I’ll have a look at that seam under your lock.',
    welcomeBack: 'I’ve put the kettle on for you.',
    question: 'Where did you find the cup?',
    reply: 'First ship I broke up. Salvaged the galley intact. The engines fetched less than we got for the coffee machine.',
    tip: 'Pallas pays for heat tiles. The Works makes them from crushed rock and buys propellant from our side of the lane.',
  },
};

export interface Captain extends Watch {
  portrait: string;
  background: string;
  ship: Capital;
  room: string;
  to: string;
}

export const callers = townIds.flatMap((id) => fleetFor(towns[id].world, true)).flatMap((ship): Captain[] => {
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

export const orbitName = (world: string) => world === 'moon' ? 'lunar' : townOn(world)!.worldName;

/** Belt ports have a designated mining berth. Other worlds use the first ring berth. */
export function returnPort(world: string) {
  return orbitalPort(world, beltSite(world)?.slot ?? 0);
}
