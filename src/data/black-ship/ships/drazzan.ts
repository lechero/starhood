import type { BlackShipHull } from '../../../engine/black-ship-fleet';
import { battlePage, techPage, type ShipText } from '../text';

export const drazzanShips: Partial<Record<BlackShipHull, ShipText>> = {
  'tbs-drazzan-cruiser': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Two of them lead the raid on Wood Shaft. From far away one looks like a huge almond, smooth and almost kind, and the book calls that look a lie. Half of her is a warship and half is a hold for prisoners. Her armor is thicker than anything the Principality builds. She turns slowly, and strong brakes at the bow have to help her.',
          'Noir Navio cannot break that armor. She waits until the hangars in the sides are open.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'One closed seed with long soft ridges. No windows, no towers and no straight edge. A slit along each side opens into the hangar, and when it is shut it is only a line. The wiki shows no picture of a cruiser, so we followed the book and her smaller sister. Her engines are blue, as the book says.',
        ],
      },
    ],
    crew: ['tbs-drazzan'],
    facts: [
      { label: 'Bridge', value: 'Near the middle of the ship', tier: 'stated', at: 'ch 15, 5:47:07' },
      { label: 'Weak point', value: 'Her open hangars', tier: 'stated', at: 'ch 15, 6:17:52' },
      { label: 'First seen', value: 'Chapter 15', tier: 'stated' },
    ],
    links: [
      { to: battlePage('wood-shaft'), as: 'see also' },
      { to: techPage('pulse-beam'), as: 'see also' },
    ],
    aliases: ['raiding cruiser almond'],
  },
  'tbs-drazzan-destroyer': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Three come to Wood Shaft. They cannot resist a chase, and Noir Navio counts on it. Her first eighty missiles make the shield of one of them glow and no more. Then a rail gun fires. The shield breaks with the first shot, and the next one goes in at one side and out at the other. The crippled ship is captured afterwards.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A long body that bends down toward the bow like a finger with a claw, and the claw has two points. Fine rings run across the hull like the bands of a shell. Green light shows in the gaps. The length is from the book. Beam and height are ours, from one official picture that shows her at an angle.',
        ],
      },
    ],
    crew: ['tbs-drazzan'],
    facts: [
      { label: 'Point defense', value: 'Took half of the first 40 missiles', tier: 'stated', at: 'ch 15, 6:12:59' },
      {
        label: 'Shield',
        value: 'Held about 48 hits and broke at one rail shot',
        tier: 'stated',
        at: 'ch 15, 6:14:41',
      },
      { label: 'First seen', value: 'Chapter 15', tier: 'stated' },
    ],
    links: [
      { to: battlePage('wood-shaft'), as: 'see also' },
      { to: 'tbs-drazzan-cruiser', as: 'sister of' },
    ],
    aliases: ['raiding destroyer claw'],
  },
  'tbs-drazzan-fighter': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Thirty of them go after a single Raptor. They bunch up for the kill, and one mine takes twenty-three. Later more than four hundred chase Noir Navio, and their missiles find nothing to lock on to.',
          'The sources do not agree on how fast they are. A trial calls them a little faster than a Raptor. In the real fight they are slower and turn worse. The wiki says faster. On our ship cards she is as fast and turns worse.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A crescent whose wings sweep forward and end in blades, with a short beak in the middle and two round green engines. A pilot of three meters with four legs needs room, which explains why the book calls her bulky.',
        ],
      },
    ],
    crew: ['tbs-drazzan'],
    aboard: { tier: 'worked' },
    facts: [
      { label: 'Shield', value: 'Gone after two seconds of coil gun fire', tier: 'stated', at: 'ch 6, 1:24:56' },
    ],
    links: [
      { to: 'tbs-drazzan-cruiser', as: 'based at' },
      { to: techPage('mines'), as: 'see also' },
    ],
    aliases: ['swarm crescent'],
  },
  'tbs-drazzan-gunship': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'The book does not show her. The wiki has a picture and a name, and little else. We set her beside the gunships of the Navy, because she has the same work to do.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A flat ray with hooked blades on both sides like the legs of a crab, a split beak, high curved fins, and plates that overlap like horn. She is black where her sisters are bronze.',
        ],
      },
    ],
    crew: ['tbs-drazzan'],
    links: [{ to: 'tbs-drazzan-cruiser', as: 'based at' }],
    aliases: ['gunship ray crab'],
  },
  'tbs-drazzan-pod': {
    sections: [
      {
        title: 'In the story',
        text: [
          'They fly ahead of the ships, and even the scanners of the station see them late. Point defense gets some. The rest bore through the wall, foam closes the hole around them, and twenty raiders step out into a corridor. Around two hundred pods reach Wood Shaft.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A seed: smooth, dark and closed, with a ring of curved teeth at the tip and a short engine. Inside, the raiders stand in rings round one pole. When it has arrived, the tip opens like petals. The book gives the number of raiders, and we worked the size out from that.',
        ],
      },
    ],
    crew: ['tbs-drazzan'],
    aboard: { tier: 'stated', at: 'ch 16, 6:36:21' },
    facts: [
      { label: 'In the first wave', value: '3,000 raiders, so about 170 pods', tier: 'worked', at: 'ch 16, 6:37:59' },
      { label: 'First seen', value: 'Chapter 16', tier: 'stated' },
    ],
    links: [{ to: battlePage('wood-shaft'), as: 'see also' }],
    aliases: ['boarding pod seed'],
  },
  'tbs-drazzan-shuttle': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Groups of about thirty raiders are met soon after the first pods land. That is more than a pod holds, so we take it that they came in something larger. It also has to fly home again, because the prisoners must get aboard the ships somehow.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'The skin of the pod on a flat body like a beetle, with a wide ramp in front. The shape is ours, since the book says only that they come.',
        ],
      },
    ],
    crew: ['tbs-drazzan'],
    aboard: { tier: 'worked', at: 'ch 16, 6:36:21' },
    links: [
      { to: 'tbs-drazzan-pod', as: 'sister of' },
      { to: battlePage('wood-shaft'), as: 'see also' },
    ],
    aliases: ['boarding shuttle beetle'],
  },
};
