import type { BlackShipHull } from '../../../engine/black-ship-fleet';
import { battlePage, placePage, sidePage, type ShipText } from '../text';

export const civilShips: Partial<Record<BlackShipHull, ShipText>> = {
  'tbs-freighter': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Wyatt remembers one of these from the year when he was about eight. The Allure of Jass took his school to the games on another world, 571 pupils and 18 adults, with lessons aboard and no windows. She flew half a day ahead of the others and met the raiders first.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Cabin in front, a long spine, cargo blocks on both sides and three plain engines. The blocks can be exchanged, so the same ship is a freighter today and a school, a hospital or a colony ship tomorrow. Two small turrets keep rocks away. They look a little sad, and they should.',
        ],
      },
    ],
    crew: ['tbs-human'],
    aboard: { tier: 'worked', at: 'ch 20, 8:34:41' },
    facts: [
      { label: 'Aboard the Allure of Jass', value: '571 pupils and 18 staff', tier: 'stated', at: 'ch 20, 8:34:41' },
      { label: 'First seen', value: 'Chapter 20, in a memory', tier: 'stated' },
    ],
    links: [{ to: placePage('volantis'), as: 'see also' }],
    aliases: ['Allure of Jass school ship cargo hospital colony'],
  },
  'tbs-passenger-shuttle': {
    sections: [
      {
        title: 'In the story',
        text: [
          'An old bus with engines. It smells of metal and rust, it thrums, and it has no windows at all. Fifty children are strapped in on both sides, a red light comes on, everything becomes very heavy, and then nothing has any weight.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A blunt box with stub wings, thick landing legs and a gate at the back as wide as the cabin. Faded city colors, scratches from thousands of landings, and scorched paint below. The light inside changes from red to white when she has docked.',
        ],
      },
    ],
    crew: ['tbs-human'],
    aboard: { tier: 'stated', at: 'ch 20, 8:25:05' },
    facts: [{ label: 'Gravity aboard', value: 'None', tier: 'stated', at: 'ch 20, 8:29:07' }],
    links: [
      { to: 'tbs-volantis-dock', as: 'see also' },
      { to: 'tbs-d22', as: 'see also' },
    ],
    aliases: ['school bus shuttle Volantis'],
  },
  'tbs-civil-fighter': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'Freighter lines and small towns buy these, because nobody will sell them a Raptor. Any fighter of the Navy is better. Against a pirate who flies a rebuilt hauler, it is enough.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A dark red body with worn paint, a blunt nose with two lamps, two launch tubes on the back, and short wings that lean down. A row of small orange engines marks her as a civil craft.',
        ],
      },
    ],
    crew: ['tbs-human'],
    links: [{ to: 'tbs-freighter', as: 'see also' }],
    aliases: ['defense escort civilian'],
  },
  'tbs-dragonfly': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'Not everything that flies fast wants to shoot. This is a sports craft for races. The wiki shows her once, standing on the ground with her hood open.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Two long blades reach forward with the cockpit low between them, on tall jointed legs like an insect’s. She is purple with yellow edges and carries a race number of our own. Her hood is clear, which no fighter of the Navy allows.',
          'Her mounts take real guns. She will not thank you for it.',
        ],
      },
    ],
    crew: ['tbs-human'],
    aliases: ['racer sport race'],
  },
  'tbs-volantis-dock': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The first station that Wyatt ever saw. A shuttle glides through a faint blue field into a bay full of other shuttles, and on the far side of a long walk a tall window shows him his whole world at once.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'The same plan as lonely Outpost Kaelen, four times as large, clean, bright and full of traffic. The Principality builds its docks from one standard drawing, and an identical one hangs above the moon Valac. Look for the landing bay across the bottom and for the band of windows round the ring.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Gravity', value: 'Yes', tier: 'stated', at: 'ch 20, 8:29:07' },
      { label: 'First seen', value: 'Chapter 20', tier: 'stated' },
    ],
    links: [
      { to: placePage('volantis'), as: 'based at' },
      { to: 'tbs-outpost-kaelen', as: 'sister of' },
    ],
    aliases: ['orbital dock space port Volantis Valac'],
  },
  'tbs-tug': {
    sections: [
      {
        title: 'In the story',
        text: [
          'House Cayston lost a station and Wood Shaft gained one. Between the two events stand a few tugs, some weeks of slow pulling, and a very satisfied station master.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Nearly all engine, with four thick arms in front. She can hold a dead destroyer, or a small asteroid if there is time. The shape and the size are ours.',
        ],
      },
    ],
    crew: ['tbs-human'],
    links: [
      { to: 'tbs-asteroid-station', as: 'see also' },
      { to: sidePage('tbs-wood-shaft'), as: 'see also' },
    ],
    aliases: ['tow tractor'],
  },
};

export const woodShaftShips: Partial<Record<BlackShipHull, ShipText>> = {
  'tbs-wood-shaft': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Behind the moon of a planet at Gint Trax hangs a town made of dead ships. Smugglers, traders and people whom nobody asks about live here, tens of thousands of them. There are shops and kiosks along badly lit corridors, and parts from half a dozen peoples are bolted into the walls. Nobody protects a visitor. Traffic never stops, and there are always tools and spare parts to be had.',
          'When the raiders come, the turrets fire until they are gone, and then the fight goes on in the corridors. More than a thousand people of the station die.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'In the middle sits a clean old drum, the military post that was here first. A reef has grown round it. We used the finished ships of this universe for it, cut up and rusted: decks of a Navy cruiser, a Cayston corvette, a freighter, a Drazzan shell and a Ykanti blade. See how many you can name. The green light comes from a garden, which is in the book, and its glass roof is ours.',
          'One long arm is large enough for Noir Navio. The book gives no size. It calls the station vast and takes over 20,000 people away without emptying it, so we chose eight kilometers.',
        ],
      },
      {
        title: 'The people',
        text: [
          'Uriel Hoax rules from the deck of an old cruiser with a cigar, good manners and many eyes. He trades in information and spare parts, he keeps his bargains, and he does nothing for free. When it is over he stands with Clara.',
        ],
        book: 1,
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Main areas', value: 'Docks, market, homes, gardens', tier: 'stated', at: 'ch 16, 6:38:46' },
      { label: 'Left with Clara', value: 'Over 20,000 people', tier: 'stated', at: 'ch 25, 11:17:37', book: 1 },
      { label: 'First seen', value: 'Chapter 8', tier: 'stated' },
    ],
    links: [
      { to: battlePage('wood-shaft'), as: 'see also' },
      { to: placePage('gint-trax'), as: 'based at' },
    ],
    aliases: ['smugglers station market Uriel Hoax junk reef'],
  },
  'tbs-defense-satellite': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Satellites and gun platforms are strewn round Wood Shaft, and nobody knows how many still work. The raiders find out in a few minutes.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A drum with one turret and two solar wings. Ours is made of scrap, as things at Wood Shaft are. The shape and the size are our own.',
        ],
      },
    ],
    links: [
      { to: 'tbs-wood-shaft', as: 'based at' },
      { to: battlePage('wood-shaft'), as: 'see also' },
    ],
    aliases: ['turret satellite drone'],
  },
  'tbs-gun-platform': {
    sections: [
      {
        title: 'In the story',
        text: ['The larger relative of the satellite. It guards one door and cannot chase anybody.'],
      },
      {
        title: 'Our model',
        text: [
          'A slab of armor with one large turret on top and a power plant below. Fit another gun and see how far a station can reach. The shape and the size are ours.',
        ],
      },
    ],
    links: [
      { to: 'tbs-wood-shaft', as: 'based at' },
      { to: 'tbs-defense-satellite', as: 'sister of' },
    ],
    aliases: ['turret platform defense'],
  },
};

export const otherShips: Partial<Record<BlackShipHull, ShipText>> = {
  'tbs-tilgor-fighter': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'The Tilgor are an alliance far from the wars of this book. Only their parts turn up, built into Wood Shaft. The wiki shows one fighter.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A smooth white body with a long dark window, for a pilot who likes to look outside. Two arms curve down like the wings of a gull, and each ends in an engine pod. There is not a bolt to be seen on her.',
        ],
      },
    ],
    links: [{ to: 'tbs-wood-shaft', as: 'see also' }],
    aliases: ['Tilgor Alliance white gull'],
  },
  'tbs-ur-diviner': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'They are not in Book one. Somebody built these long ago, and nobody has met the builders. The wiki shows one ship and one sign that is said to stand on all their works.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A silver sphere in a frame of dark thorns, with four long spikes. A violet sign glows on the front, which we drew ourselves. Everything else in this encyclopedia has a bow, a stern and somebody aboard. We are not sure that this has any of them.',
          'It stands upright, so its height is the length that we measure.',
        ],
      },
    ],
    aliases: ['ancient sphere sign unknown builders'],
  },
};
