// What it is like at the nine ports of the living Sol. Owner, world, role and
// services are in src/lib/world/ports.ts and the page reads them from there.
// Several stations and outposts have nearly the same names as a port, so each
// page says how to tell them apart.
import type { Article } from '../encyclopedia/page';

export const portArticles: Record<string, Article> = {
  highport: {
    summary: 'A city over Earth that began as a fuel dump and never stopped having things bolted on to it.',
    sections: [
      {
        title: 'What it is like',
        text: [
          'Loud, bright and always somebody’s morning. The upper ring has the Assembly and the good windows. The lower ring has the yards, the bars and the people who know things. Between them are nine kilometers of corridor and one working tram. The navy keeps the best piers. Liners leave from the side with the carpet.',
          'Newcomers look at Earth for an hour. After that they look at the departure board, like everybody else.',
        ],
      },
      {
        title: 'The Ring overhead',
        text: [
          'The Ring goes all the way round the Earth, or it will. About a seventh of it is still bare frames with welders on them, and two of those stretches are in plain view of the berths. The day it will be finished has been announced four times, each time with a band.',
          'An elevator hangs from it, the Plumb Line. Nobody can tie it to the ground, because the Ring goes round faster than the ground does. So it stops a hundred kilometers up, at a station called the Bob, where a shuttle from below can catch it with a quarter of the speed of an orbit. The way down takes a little over an hour. The window seats face the other cars.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'The numbered Meridian stations and Meridian Gateway share the same sky. They are neighbors with owners of their own. If your ticket says Meridian, you are in the wrong queue.',
        ],
      },
    ],
    links: [
      { to: 'site/gateway', as: 'see also', note: 'The passenger port next door' },
      { to: 'station/earth/yard', as: 'see also', note: 'Meridian Yard, a Selene shipyard, not Highport’s own' },
    ],
  },
  shackleton: {
    summary: 'The Moon’s harbor, where the fuel is made in the dark and the ships are made in the light. Most new captains start here.',
    sections: [
      {
        title: 'What it is like',
        text: [
          'Everything smells faintly of metal and cold water. Tankers load at one end, behind three sets of doors and a row of signs about sparks. At the other end the slipways throw sparks all day. The Combine is very proud that the two have never met.',
          'It is a working port with no view to speak of and the best breakfast in Sol. Captains who bought their first ship here tend to come back for both.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'Shackleton Landing is the camp down on the ground, where the ice comes out of the crater. The numbered Selene stations are other people’s, whatever the name suggests. The battleship Shackleton belongs to another story altogether.',
        ],
      },
    ],
    links: [{ to: 'site/shackleton', as: 'see also', note: 'The camp on the ground' }],
  },
  'phobos-yard': {
    summary: 'The navy base, factory and front door of Mars, bolted to a moon that is slowly falling down.',
    sections: [
      {
        title: 'What it is like',
        text: [
          'Mars fills the window. It turns the wrong way as you look at it, because Phobos goes round faster than the planet does, and first-time visitors have to sit down. In some tens of millions of years the moon will break up. The yard has a committee on it.',
          'Half the place is slipways and half is warehouses that smell of basil, since all the food for the belt goes out through here. Warships and tomato crates share the lifts. The tomatoes have right of way.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'The numbered Ares stations and Ares Anchorage circle the planet itself. They sell fuel, beds and repairs. If somebody salutes you, it is the Yard.',
        ],
      },
    ],
    links: [{ to: 'site/ares', as: 'see also', note: 'A fuel port in orbit round Mars' }],
  },
  ishtar: {
    summary: 'A town that floats above the clouds of Venus and belongs to the people who live in it.',
    sections: [
      {
        title: 'What it is like',
        text: [
          'Fifty kilometers up, the air of Venus is warm and about as thick as Earth’s, and ordinary air will float in it like a cork. So the town is its own balloon. People live inside the gasbag, among gardens, in a yellow light that never quite goes out. You can stand on the balcony in a mask and an acid coat. Nobody stands there long.',
          'Everything is decided by vote, including lunch. Envoys from quarrelling powers meet here, and are given a turn at the washing-up.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'Ishtar Pier is a Meridian freight pier in orbit, a long way above. Cargo for the town changes ships there. The co-op would like it known that the coffee at the Pier is nothing to do with them.',
        ],
      },
    ],
    links: [{ to: 'station/venus/9', as: 'see also', note: 'Ishtar Pier, which is Meridian’s' }],
  },
  terminator: {
    summary: 'A smelter at Mercury that runs on sunlight, a very long way from anyone who could help.',
    sections: [
      {
        title: 'What it is like',
        text: [
          'The mirrors do the work. They catch a Sun more than twice as wide as the one over Earth and pour it into a crucible, and the metal comes out as bright as the thing that melted it. Crews work in the shade behind the mirrors. You learn to feel where the edge of the shadow is, with your back.',
          'About three hundred people live here on two-year papers. Letters are read aloud. When a navy squadron calls there is a dance, and it is taken very seriously.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'Kiln Point is Halden’s foundry round the same planet, and a sore subject. The numbered Caloris stations are relays, depots and laboratories. None of them has a band.',
        ],
      },
    ],
    links: [{ to: 'station/mercury/9', as: 'see also', note: 'Kiln Point, the rival foundry' }],
  },
  occator: {
    summary: 'The market at the middle of the belt, where everyone comes for water and leaves their war at the door.',
    sections: [
      {
        title: 'What it is like',
        text: [
          'A long hall with a price board at one end, a soup counter at the other and a yellow line down the middle. Miners, clerks, officers from both navies and people who do not give a name stand in the same queue. It is quieter than you would expect. Everybody is listening.',
          'The fuel is cheap and the water tastes faintly of salt, which regulars claim to miss when they are away. Leave your weapon in the rack by the lock. There is a hook for every flag.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'The numbered Occator stations round Ceres are ore and ice ports, with no market. Occator Springs is the well field on the ground. The Occator Water Company owns all of them, and you cannot buy lunch at most.',
        ],
      },
    ],
    links: [
      { to: 'site/ice', as: 'see also', note: 'Occator Springs, the well field on the ground' },
      { to: 'station/ceres/0', as: 'see also', note: 'The first of the numbered stations' },
    ],
  },
  rheasilvia: {
    summary: 'Halden’s mines and refinery at Vesta, over a hole so large that it has a mountain in it.',
    sections: [
      {
        title: 'What it is like',
        text: [
          'Something hit Vesta’s south pole long ago and left a basin nearly as wide as the world itself. The peak in the middle is about as high as anything known in Sol. Halden saw all that broken rock and thought of it as a head start.',
          'The refinery never stops, so neither does the noise. People talk with their hands and shout out of habit, even in the canteen. The first Halden wedge hangs over the bar. Do not touch it unless you are asked to, and if you are asked to, do.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'The numbered Rheasilvia stations are ore ports in the same orbit. Rheasilvia Cut is the pit on the ground. Halden runs them all, so the bill goes to the same place.',
        ],
      },
    ],
    links: [
      { to: 'site/quarry', as: 'see also', note: 'Rheasilvia Cut, the pit on the ground' },
      { to: 'station/vesta/0', as: 'see also', note: 'The first of the numbered stations' },
    ],
  },
  'psyche-deep': {
    summary: 'A lonely claim on a world of metal. It is the richest place in the belt, and you will want to leave.',
    sections: [
      {
        title: 'What it is like',
        text: [
          'Small, bare and very heavily locked. There is fuel, there is a trading desk, and there is nobody to mend your ship. The rock below shines in the floodlights like a wet road. Everything that people need has to be shipped in, water most of all, so a shower is a birthday present.',
          'The crew watch the plot all the time. While the claims patrol is in, they sleep. When it leaves they start to count the dark places between the stars.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'The numbered Psyche Deep stations are ore ports that Halden runs round the same world. The Ferrum Line is the launch rail on the ground, which throws sealed metal into orbit. This page is about the port with the trading desk and the worried people.',
        ],
      },
    ],
    links: [
      { to: 'site/driver', as: 'see also', note: 'The Ferrum Line, on the ground' },
      { to: 'station/psyche/0', as: 'see also', note: 'The first of the numbered stations' },
    ],
  },
  'pallas-freehold': {
    summary: 'Nobody owns it, nobody guards it and nobody asks. It is the raiders’ home, and also a town with a school.',
    sections: [
      {
        title: 'What it is like',
        text: [
          'A mining town that lost its owner and kept going. The corridors are patched with panels from forty kinds of ship, and people give directions by them: left at the liner door, down past the bit of Earth Navy. The market sells everything except receipts. Prices for food are high and nobody jokes about it.',
          'Strangers are safe as long as they pay and do not take pictures. The three rules over the lock apply to everyone. There are guns outside, for guests who come in groups.',
        ],
      },
      {
        title: 'Not to be confused with',
        text: [
          'The numbered Pallas Freehold stations and Freehold Wharf are Halden’s ore ports, bought when the old company failed. They stand in plain view of the raiders’ town. Each side has agreed not to have seen the other.',
        ],
      },
    ],
    links: [
      { to: 'station/pallas/0', as: 'see also', note: 'Halden’s ore ports, which kept the name' },
      { to: 'site/water', as: 'see also', note: 'Freehold Wash, the ore works on the ground' },
    ],
  },
};
