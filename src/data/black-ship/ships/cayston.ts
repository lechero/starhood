import type { BlackShipHull } from '../../../engine/black-ship-fleet';
import { battlePage, placePage, techPage, type ShipText } from '../text';

export const caystonShips: Partial<Record<BlackShipHull, ShipText>> = {
  'tbs-cayston-corvette': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Wyatt’s first real battle. Twenty Raptors go for a run-down corvette at the edge of the formation. Forty missiles fly, her turrets take seventeen, and thirteen hit. Her shield flickers and fails. A mine thrown into the plume kills half of her engines, and a mine of another kind leaves her drifting without power.',
          'Her rail gun, her lasers and her plasma cannons never matter. They were built to fight ships, and nobody sent a ship.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'An ugly box, says the book, and we took it at its word. Flat sides, bolted plates, patches in other colors, the mouth of a rail gun in the middle of the bow, and six engines with soot round them. She is the only ship of the book with a length, a width and a height.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Point defense', value: '8 turrets', tier: 'stated', at: 'ch 8, 2:16:11' },
      { label: 'Forty Hawks', value: '17 shot down, 13 hits', tier: 'stated', at: 'ch 8, 2:17:00' },
      { label: 'First seen', value: 'Chapter 8', tier: 'stated' },
    ],
    links: [
      { to: battlePage('gint-trax'), as: 'see also' },
      { to: techPage('mines'), as: 'see also' },
    ],
    aliases: ['corvette old box Third Fleet'],
  },
  'tbs-rightful-path': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The largest ship on the other side at Gint Trax. She has few fighters and keeps them near her guns, and she draws the whole attention of the loyal fleet. That is her purpose. While everybody looks at her, eleven ships that nobody sees move into place.',
          'She is left badly damaged, and her computers are wiped before anybody can read them. Even so, the wreck is worth three freighters full of parts and three light destroyers to Uriel Hoax.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'The family of the Navy cruiser, thicker and older. She has bow armor like the front of a locomotive, turrets of different ages, and six engines of which one does not match. House colors peel off the gray. The exact length is our own.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Commander', value: 'Baron Leno Cayston', tier: 'stated', at: 'ch 10, 3:05:49' },
      { label: 'Sister', value: 'Grace of Divination, First Patrol', tier: 'stated', at: 'ch 17, 6:50:54' },
      { label: 'First seen', value: 'Chapter 8', tier: 'stated' },
    ],
    links: [
      { to: battlePage('gint-trax'), as: 'see also' },
      { to: 'tbs-wood-shaft', as: 'see also' },
    ],
    aliases: ['battlecruiser bait Leno Grace of Divination'],
  },
  'tbs-asteroid-station': {
    sections: [
      {
        title: 'In the story',
        text: [
          'A common rock with a secret in it. The black ships come here for quick repairs and fuel. Three of them lie in the dock when a shuttle comes through the wall. Behind the wall there is a corridor of 300 meters, a barricade, an elevator and a hall with 300 defenders. At the end of the hall there is a ship that nobody had meant to give away.',
          'It has no hangar and no lifeboats. Later tugs pull the whole thing to Wood Shaft, which takes weeks.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'From one side it is only a rock. On the other a straight cut runs along it with clamps on both walls, and the destroyer lies in it like a boat at a quay. All lights are inside the cut. Look for the hole where the shuttle went in.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Longest corridor', value: 300, unit: 'm', tier: 'stated', at: 'ch 12, 4:39:42' },
      { label: 'Gravity', value: 'Low', tier: 'stated', at: 'ch 12, 4:40:32' },
      { label: 'First seen', value: 'Chapter 12', tier: 'stated' },
    ],
    links: [
      { to: battlePage('asteroid'), as: 'see also' },
      { to: 'tbs-noir-navio', as: 'see also' },
      { to: placePage('gint-trax'), as: 'see also' },
    ],
    aliases: ['secret dock rock hidden base'],
  },
  'tbs-jammer-post': {
    sections: [
      {
        title: 'In the story',
        text: [
          'After the battle no news leaves Gint Trax. House Cayston jams the whole region from outposts like this one, and the prince’s fleet has to guess what the rest of the realm is doing.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A ball of antennas on a small block for the crew. It has no gun, and we tried to make it look unfriendly anyway. The shape and the size are ours.',
        ],
      },
    ],
    facts: [{ label: 'Jams', value: 'All news around Gint Trax', tier: 'stated', at: 'ch 10, 3:07:27' }],
    links: [{ to: placePage('gint-trax'), as: 'based at' }],
    aliases: ['jamming outpost antenna'],
  },
};
