import { pick, type PlaceId, type TownId } from './types';
import type { KeeperId } from './towns';

// What the keepers say. A greeting is drawn by the port and the call, so a
// reload hears the same one. Nobody here comes from another game, book or film.

const greetings: Record<KeeperId, string[]> = {
  'odile-brandt': [
    'Pier nine. You are four minutes early, which I will allow.',
    'Papers first, Captain. Then whatever you came for.',
    'A Magpie. I have not signed for one of those in years. Welcome to Highport.',
  ],
  'tin-aguiar': [
    'Sit anywhere that is not the liner crews’ table.',
    'First round is twenty. So is every other round.',
    'You have the look of somebody who has just bought a ship.',
  ],
  'halvard-nkemelu': [
    'Slip three is free. It will not be by the afternoon.',
    'I can fit anything she has room for. Payment before the torch is lit.',
    'She is small, but she is square. Somebody built her properly.',
  ],
  'petra-ilves': [
    'Tanker traffic has the right of way. Everything else waits, including you.',
    'Fuel is cheap here because we make it. Take all you can pay for.',
    'Shackleton control had you at nine tonnes. Was that right?',
  ],
  'babajide-stroud': [
    'Eat first. Nobody hears anything useful on an empty stomach.',
    'Eggs are real. Do not ask about the bacon.',
    'The slips were hiring last week. This week they are letting people go. So: crew.',
  ],
  'iris-kowalczyk': [
    'I built hulls like yours. Let me look at her before you tell me what is wrong.',
    'Tier two is as far as this yard goes. I will not pretend otherwise.',
    'A Magpie with her first owner’s welds. Somebody has been kind to her.',
  ],
  'lucan-mbeki': [
    'It is fourteen ten, station time. What do you need?',
    'Phobos Yard keeps navy hours. The harbour office keeps mine.',
    'You came the long way with that drive. Good. It teaches patience.',
  ],
  'rosalind-achterberg': [
    'Navy leavers on the left, people who say they are on the right.',
    'A round buys you one true thing. I do not sell the other kind.',
    'Going on to Ceres? Then listen more than you drink.',
  ],
  'emeka-solheim': [
    'Navy parts are for the navy. Everything else on the wall is for sale.',
    'Spend it on her now. Out past the line there is nobody to sell you anything.',
    'Six hours for a first tier. A day for a second. Three for a third.',
  ],
  'yusra-halloran': [
    'Mind the yellow line. It is the only straight thing on Ceres.',
    'Water is cheap and everything else came a long way. Welcome to Occator.',
    'The outfitter is my cousin’s. The prices are his own fault.',
  ],
  'old-benedikt': [
    'Soup? Or did you come to ask me something I will answer with a question?',
    'What does a captain want with rumours? What does anybody?',
    'Sit. The bowl is two credits. What you hear over it costs more.',
  ],
  'anselm-rao': [
    'I do not say a site is good. I say what the paper says.',
    'The cabinet changes every six days. What you saw last week may be somebody else’s now.',
    'An assay is five in the hundred of the price and takes six hours. It has never once been wrong.',
  ],
  broker: [
    'Prices are by the pod. They move when you do.',
    'Buying or selling? The board is behind me.',
    'What the board says is what you pay. Nothing is added at the window.',
  ],
  agent: [
    'Postings on the left. Deliveries at the window.',
    'Take what she can carry, Captain. Three jobs in hand at most: the office makes no exceptions.',
    'Read what it pays, then read what it costs you. The second number is the one that matters.',
  ],
};

/** The greeting for this keeper on this call. */
export const greeting = (keeper: KeeperId, town: TownId, call: number, seed: number) =>
  pick(greetings[keeper], seed, 'greet', keeper, town, Math.round(call));

/** What a place is for, in a line under its name. */
export const placeLines: Record<PlaceId, string> = {
  harbour: 'Fuel, stores, the berth and her papers',
  exchange: 'Buy and sell by the pod',
  yard: 'Repairs, upgrades and small craft',
  bar: 'Rumours that are true, and crew for hire',
  jobs: 'Cargo and passengers to carry',
  claims: 'Ground in the belt, for sale',
};
export const allGreetings = greetings;
