import type { NewSpeciesHull } from '../../../engine/new-species-fleet';
import type { ShipText } from '../text';

export const otherShips: Partial<Record<NewSpeciesHull, ShipText>> = {
  'tns-gont-cruiser': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Gont rebels captured a system with a shipyard and built cruisers there. They followed a class that the United Systems no longer builds. Their guns are strong, and their hulls are not.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. She is the squared bar of a battleship cut short, and the rebels welded her from two hulls of different widths. Between them is a thin waist around the reactors with hardly any armor, and that is where she breaks. Pipes run around everything that was in the way. Rust and bone paint covers her old number, and her hatches are wide and low, for people on four legs.',
        ],
      },
    ],
    crew: ['gont'],
    facts: [{ label: 'Destroyed by USSS Liberty', value: 7, tier: 'stated', at: 'ch 34, 7:21:59; ch 34, 7:22:06' }],
    links: [{ to: 'tns-liberty', as: 'see also' }],
    aliases: ['gaunt rebel insurrectionist warship'],
  },
  'tns-hss-aurora': {
    sections: [
      {
        title: 'In the story',
        text: [
          'HSS Aurora was an asteroid, then a space station, and then a carrier. She brought destroyers to a fight, so that they did not have to burn their own fuel. Today she is a museum of the First Contact Wars. Later carriers still have her round shape. She has nothing to do with UES Aurora.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The design is ours. Most of her is raw rock, and where docks and guns had to go in, the yard sawed it flat. Floodlights shine on her name, a pier for visitors stands at the bow, and one of her old destroyers still lies in a dock. Her four cannons are sealed, and the seats of her small guns are empty. Who is aboard is our own choice.',
        ],
      },
    ],
    crew: ['human'],
    facts: [
      { label: 'Destroyers aboard', value: 8, tier: 'stated', at: 'ch 36, 8:03:59' },
      {
        label: 'Retired',
        value: 'When the United Systems was founded',
        tier: 'stated',
        at: 'ch 36, 8:04:16',
      },
    ],
    aliases: ['asteroid station museum old'],
  },
};
