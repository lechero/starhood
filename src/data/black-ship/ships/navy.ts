import type { BlackShipHull } from '../../../engine/black-ship-fleet';
import { battlePage, placePage, sidePage, techPage, type ShipText } from '../text';

export const navyShips: Partial<Record<BlackShipHull, ShipText>> = {
  'tbs-exalted-virtue': {
    sections: [
      {
        title: 'In the story',
        text: [
          'A cruiser of the First Fleet that got away from the coup with the Prince aboard. She is flagship, court and home for everybody who stayed loyal. A long guard of ships flies round her in a sphere.',
          'Most of the book’s quiet scenes happen here: a war room, a hall with a balcony, a brig, a gym, a mess hall in three parts, and rooms behind a storage floor that few people know. From the hangar to the Prince’s rooms it is only a few minutes on foot. That is worth remembering when somebody aboard turns out to be a traitor.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'With the royal yacht she is one of the few ships of the Principality that are both handsome and useful. So we drew a ship of state: one calm curve from bow to stern, thin gold lines and the crest on her back. Guns stand in even rows on all sides.',
          'The middle hangar mouth is 150 meters wide. The yacht and a garbage hauler once flew in side by side, and on our model they still can.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Ships around her', value: 21, tier: 'stated', at: 'ch 2, 11:14' },
      {
        label: 'Hangar',
        value: 'Several sections, each with room for 20 fighters',
        tier: 'stated',
        at: 'ch 9, 2:55:16',
      },
      { label: 'First seen', value: 'Chapter 2', tier: 'stated' },
    ],
    links: [
      { to: battlePage('gint-trax'), as: 'see also' },
      { to: 'tbs-raptor', as: 'carries' },
    ],
    aliases: ['flagship prince Exalted Glory cruiser First Fleet'],
  },
  'tbs-royal-favor': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Everybody in the Principality knows her outline. A garbage pilot at the edge of nowhere names her at one glance, with a black ship behind her. She may be the fastest ship they have. It does not help her, because she has only a few small guns and nobody answers her calls.',
          'Redford Kalon commands her, and Princess Clara is aboard. Before that she carried many loyal people out of the capital.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A curve like a swan, white and pale gold, with tall windows along a promenade deck and two engines that are far too large for her. The guns hide behind panels, because it would be rude to show them. The book gives no size. She fits through the hangar mouth of the flagship beside a hauler, and our model does too.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [{ label: 'First seen', value: 'Chapter 1', tier: 'stated' }],
    links: [
      { to: battlePage('royal-favor'), as: 'see also' },
      { to: 'tbs-exalted-virtue', as: 'based at' },
    ],
    aliases: ['royal yacht Clara Redford'],
  },
  'tbs-d22': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Wyatt flies one to Wood Shaft with the princess and thirty Royal Marines in the hold. A few hours later he flies one at a wall. He cuts the engines ten minutes out, lets her coast, turns her round and burns at full power in the last moment. She goes through the wall of a secret station backwards. The shuttle is scrap. Everybody inside gets up.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A plain, honest box with a sloped front and real windows, which no fighter of the Navy has. Doors on both sides can be blown off. The wide ramp is at the back, and four engines on short arms can turn. The hold is a block of its own that can be left behind.',
        ],
      },
    ],
    crew: ['tbs-human'],
    aboard: { tier: 'wiki' },
    facts: [
      { label: 'Aboard on the raid', value: '30 Royal Marines', tier: 'stated', at: 'ch 11, 3:14:41' },
      { label: 'Weapons', value: 'None', tier: 'wiki' },
      { label: 'First seen', value: 'Chapter 11', tier: 'stated' },
    ],
    links: [{ to: battlePage('asteroid'), as: 'see also' }],
    aliases: ['shuttle troop transport Marines'],
  },
  'tbs-navy-frigate': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The smallest ship that the Navy calls a warship. In one of the trials 177 people are still alive on a frigate that is falling apart, and Wyatt has to get them out. Her reactor goes up like a small star when gunfire reaches it, so a wounded frigate is a bad neighbor.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A round, hunched body of dark plates, like an armadillo, with short wings low on both sides and two missile boxes on her back. The Navy builds one hull for four duties: rapid response, scout, cyber warfare and support. One mount amidships makes the difference. The official sheet shows her from the side and the front, and the view from above is ours.',
        ],
      },
    ],
    crew: ['tbs-human'],
    aboard: { tier: 'worked', at: 'ch 6, 1:33:40' },
    facts: [{ label: 'Price', value: '229 to 390 million credits, by role', tier: 'wiki' }],
    aliases: ['frigate scout support cyberwarfare rapid response'],
  },
  'tbs-corvette-patrol': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Corvettes do the everyday work of the Navy, and in a small system one of them is often the strongest ship there is. The book does not tell the types apart. The official sheet of the wiki does, and shows three.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Long and slim with a split nose and a blue stripe. She is the smallest of three corvettes on one official sheet, and the three share no shape at all. Paint, lights and crest tell that they serve the same navy.',
        ],
      },
    ],
    crew: ['tbs-human'],
    links: [
      { to: 'tbs-corvette-escort', as: 'sister of' },
      { to: 'tbs-corvette-heavy', as: 'sister of' },
    ],
    aliases: ['corvette patrol'],
  },
  'tbs-corvette-escort': {
    sections: [
      {
        title: 'In the story',
        text: [
          'A long guard of ships flies round the flagship in a sphere. The book does not name their types. We think that this corvette was made for exactly that place.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'The strangest ship of the Navy: a round drum with a great disc at the bow, two long prongs that reach past it, and four engine pods. The disc is a sensor. An escort has to see a missile before anybody else does. That use is our own explanation of the drawing.',
        ],
      },
    ],
    crew: ['tbs-human'],
    aliases: ['corvette escort disc'],
  },
  'tbs-corvette-heavy': {
    sections: [
      {
        title: 'In the story',
        text: [
          'At 820 meters she stands just below the smallest destroyer. The one corvette that the book measures, an old Cayston, is of about the same size, and it takes twenty fighters to stop her.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Two long square beams side by side, joined by one short bridge, with open ends like a slipway. Gray with green fields. If one beam is shot to pieces, the other one can still get home. The sheet shows no plain side view, so her height is ours.',
        ],
      },
    ],
    crew: ['tbs-human'],
    aliases: ['corvette heavy twin hull'],
  },
  'tbs-navy-destroyer': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The prince’s line of battle has destroyers, a light cruiser and many smaller ships. After Gint Trax two destroyers are all that is left of the large ones. When Wyatt first sees the black ship in the asteroid he judges her a full destroyer by her length alone.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A sharp lance makes up half of the ship. Two pods on short arms carry round engines with bright rings, a crowded tower stands behind the middle, and the keel runs out into a long spike. The official front view does not fit the side view. We followed the side.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Largest ship a commodore may command', value: 'A destroyer', tier: 'stated', at: 'ch 23, 10:12:31' },
    ],
    links: [
      { to: 'tbs-light-destroyer', as: 'sister of' },
      { to: battlePage('gint-trax'), as: 'see also' },
    ],
    aliases: ['destroyer lance'],
  },
  'tbs-light-destroyer': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Wood Shaft owns three of these, which is three more than a station of smugglers should have. They are part of the price that Uriel Hoax pays for the wreck of a battlecruiser and a promise of autonomy.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'The lance of the large destroyer in little, with smaller pods and a lower tower. Doors, windows and small guns keep their real size, so she looks less crowded and more honest than her big sister.',
        ],
      },
    ],
    crew: ['tbs-human'],
    links: [{ to: sidePage('tbs-wood-shaft'), as: 'see also' }],
    aliases: ['destroyer light Wood Shaft'],
  },
  'tbs-navy-cruiser': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The last trial of the pilots is a cruiser that nobody has ever stopped alone. She opens with a dozen missiles and a stream of shells, and her two rail guns need time to warm up. Wyatt uses that time. Once her shield is down, four missiles and a mine take off the bridge. She still gets away, because spare command posts lie deeper inside.',
          'A real one, a light cruiser, falls at Gint Trax.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A long blue-gray wedge with swept wings at the stern, bright lines along the edges and four engines in two pairs. The bridge is a raised block on her back. It is proud, easy to find and easy to hit.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Rail guns', value: 2, tier: 'stated', at: 'ch 6, 1:43:09' },
      { label: 'Hangar', value: 'At least 40 fighters', tier: 'wiki' },
    ],
    links: [
      { to: battlePage('gint-trax'), as: 'see also' },
      { to: techPage('mines'), as: 'see also' },
    ],
    aliases: ['cruiser trial Honor in Death'],
  },
  'tbs-navy-battleship': {
    sections: [
      {
        title: 'In the story',
        text: [
          'A fleet with a battleship is a fleet. The Third has none and is laughed at for it. In Book one a battleship is seen only in a trial, where fighters fly beside her and feel small. She is the one ship of the Navy that can repair herself. When people learn that a black destroyer can do it as well, they go quiet.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A clean spearhead of nearly six kilometers with terraces that climb to a low command block, rows of large turrets above and below, and violet engines. Thousands of small lights carry the scale. Each one is a window for a person.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'In one fleet', value: 'At most three, and eight in the Fifth', tier: 'wiki' },
      { label: 'Price', value: '38 billion credits', tier: 'wiki' },
    ],
    aliases: ['battleship'],
  },
  'tbs-patrol-gunship': {
    sections: [
      {
        title: 'In the story',
        text: [
          'House Cayston brings a few old ones to Gint Trax. A patrol gunship has her own crew and flies for weeks, which sets her apart from the gunships that ride in a hangar. The black frigates are said to be larger than one of these, and that is how we know that she is shorter than 200 meters.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A beetle with two domed wing cases, a pointed snout and horns of antennas. Her engines are orange, and those of every other Navy ship are blue. The belly is crowded with guns, pipes and landing feet.',
        ],
      },
    ],
    crew: ['tbs-human'],
    links: [{ to: sidePage('tbs-cayston'), as: 'see also' }],
    aliases: ['gunship police patrol'],
  },
  'tbs-raptor': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Deadly, simple and effective, thinks Wyatt, and he should know. He learns her in trials, takes four squadrons of her against a corvette, and later flies one alone against thirty. She has two coil guns, four Hawk missiles, one mine and flares. With the engine off she is as good as invisible.',
          'There is an emergency afterburner. It gives three times the speed, and it kills the pilot unless somebody has put the right machines into his body.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Broad angular wings, plates like scales, and a closed armored hood where one would look for a window. The pilot sees through cameras. The cockpit is a small oval pod that can be thrown clear and keeps a person alive for some hours. She never lands on a world. A few steps lead up to her cockpit, and Wyatt falls from the fifth.',
        ],
      },
      {
        title: 'In Book two',
        text: [
          'Jincho studies the wreck of a famous ace’s fighter and builds a better Raptor: broader wings, a third coil gun, shields half again as strong and an afterburner that lasts twice as long. Perhaps this is how the Mark II begins. The book does not say so.',
        ],
        book: 2,
      },
      {
        title: 'In Book three',
        text: [
          'Five pilots get a prototype: black, without a mark, with short wings that fold in and a broad stern for a stronger reactor. A tiny rail gun turns in a turret and shoots once in ten seconds. One hit kills another Raptor through her shield, and in one volley five shots bring down five of them. The gun is in our catalog. The fighter is not built yet.',
        ],
        book: 3,
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Coil guns open fire at', value: 'Under 2 km', tier: 'stated', at: 'ch 8, 2:17:46' },
      { label: 'Price', value: 540000, unit: 'credits', tier: 'wiki' },
      { label: 'Five are', value: 'A squadron. Twenty are a wedge', tier: 'worked', at: 'ch 8, 2:16:11' },
      { label: 'First seen', value: 'Chapter 6, in a trial', tier: 'stated' },
    ],
    links: [
      { to: 'part/rail-micro-xs', as: 'see also' },
      { to: battlePage('ambush'), as: 'see also' },
      { to: techPage('implants'), as: 'see also' },
      { to: techPage('mines'), as: 'see also' },
    ],
    aliases: ['line fighter Wyatt Epsilon squadron Keno Mk2 ancestor'],
  },
  'tbs-raptor-2': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'She is not in Book one, and the wiki has two pictures of her and no words. She follows the first Raptor in the hangars of the Navy.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Sharper and flatter: a needle nose, one clean delta with a cut-out at the back, and engines in square frames. We kept the length of the first Raptor, because the hangars are built for it.',
        ],
      },
    ],
    crew: ['tbs-human'],
    links: [{ to: 'tbs-raptor', as: 'sister of' }],
    aliases: ['Raptor new model'],
  },
  'tbs-seagull': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'The smallest and cheapest fighter of the Navy. A person can fly her, or a machine. Lonely outposts have nothing else, and Outpost Kaelen has twenty-four. Pirates are said to be about as good, which is no compliment to either.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'The only friendly face in the Navy. Pale gray, a round body like a drop on a wide wing, and two round engines one above the other. No other fighter here has them that way.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [{ label: 'Price', value: 325000, unit: 'credits', tier: 'wiki' }],
    links: [{ to: 'tbs-outpost-kaelen', as: 'based at' }],
    aliases: ['patrol fighter'],
  },
  'tbs-vulture': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'A heavy fighter that never goes far from the station she protects, and has no need to. Do not mix her up with Vulture’s Pride. That is the name of a black warship.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A dart with a deep notch at the back, nearly black and matt, with tiny blue lights along the edges. The thick back holds a second magazine where other fighters keep fuel.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [{ label: 'Price', value: 450000, unit: 'credits', tier: 'wiki' }],
    aliases: ['defense fighter station'],
  },
  'tbs-aquilon': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Bombers are named only in passing in the book. The wiki adds the type and the price, three times that of a Raptor. A cruiser carries sixteen.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A blocky body with a split nose like a claw, short wings that hang down at the tips, and panels like bolted boxes. A long bay in the belly takes torpedoes that no Raptor can lift. Her length is our choice: long enough for the torpedoes, short enough for the hangars.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [{ label: 'Price', value: '1.5 million credits', tier: 'wiki' }],
    links: [{ to: 'tbs-navy-cruiser', as: 'based at' }],
    aliases: ['bomber Dreadclaw torpedo'],
  },
  'tbs-harrier': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'Two gunships ride in the hangars of large ships. This is the quick one. She carries most of her weapons on the wings, and twelve of her share a hangar with fighters and bombers.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A rounded armored nose with a ball turret, broad square wings that carry most of the weapons, four engines at the corners of a square, and two fins that lean outward. She wears the crest and thin gold lines.',
        ],
      },
    ],
    crew: ['tbs-human'],
    facts: [{ label: 'Price', value: '2.2 to 3.7 million credits', tier: 'wiki' }],
    links: [{ to: 'tbs-mauler-iv', as: 'sister of' }],
    aliases: ['gunship hangar fast'],
  },
  'tbs-mauler-iv': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'The other hangar gunship. She is slow, she is armored from beak to stern, and she is very hard to stop. A far larger warship shares her first name. The two have nothing to do with each other.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A turtle that flies. A domed shell of curved plates with rows of round vents, a pointed beak under it, and side fins like flippers. No other small craft of the Navy has a curve on her. That is how one tells her at a distance.',
        ],
      },
    ],
    crew: ['tbs-human'],
    aliases: ['gunship hangar turtle armored'],
  },
  'tbs-compost-hauler': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The book begins in her cockpit. Wyatt pushes containers of garbage from a station to a barren rock, where the garbage becomes compost, and flies back for the next one. He has done it for two years. Her computer is slow and crackles, she shakes at full speed, and her one small gun is there for rocks.',
          'Then a royal yacht flies past with something black behind her. Wyatt still has the container on his nose, and it is full of methane.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A round cabin with one scratched window, two engines that are each as large as the cabin, and four magnet feet that hold a container. Yellow paint that was bright once. Nobody ever gave her a name, so the plate beside the door is empty on our model.',
          'Try to stay unmoved by her. We could not.',
        ],
      },
    ],
    crew: ['tbs-human'],
    aboard: { tier: 'stated', at: 'ch 1, 0:00' },
    facts: [
      { label: 'Shield', value: 'None. Only the field that keeps dust off', tier: 'stated', at: 'ch 1, 3:12' },
      { label: 'Shot down with one gun', value: '3 missiles', tier: 'stated', at: 'ch 1, 4:00' },
      { label: 'First seen', value: 'Chapter 1, first line', tier: 'stated' },
    ],
    links: [
      { to: 'tbs-waste-container', as: 'carries' },
      { to: 'tbs-outpost-kaelen', as: 'based at' },
      { to: battlePage('royal-favor'), as: 'see also' },
    ],
    aliases: ['garbage ship Wyatt refuse'],
  },
  'tbs-waste-container': {
    sections: [
      {
        title: 'In the story',
        text: [
          'A box of biowaste that gives off methane as it rots. A splinter from a missile holes it, the gas streams out, and Wyatt sees what he has in front of him. He lets go, brakes as hard as the ship can, and the container flies on alone into a warship. One shot from his gun does the rest.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A ribbed box with warning signs, a relief valve and one corner that leaks. It holds about 5,000 cubic meters. We worked that out from the hole it makes.',
        ],
      },
    ],
    facts: [{ label: 'Volume', value: 5000, unit: 'm³', tier: 'worked' }],
    aliases: ['garbage container methane biowaste'],
  },
  'tbs-outpost-kaelen': {
    sections: [
      {
        title: 'In the story',
        text: [
          'A station at a red dwarf that nobody visits. The showers are shared, the bunks are too short, and the only cargo is garbage. When the royal yacht calls for help, Commander Thomas Cayston hears it and does not answer.',
          'The book never names the station. The wiki lists an Outpost Kaelen of the same fleet and the same frontier corps, with Wyatt on its rolls. We think that it is the same place.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'The standard station of the Principality: a spindle, a thick ring and plain gray boxes. Half of the windows are dark, and one arm was never finished. A rack with waste containers hangs at the lower end, beside a parking place for one small yellow ship.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'Wyatt comes back. One ship with a hole in her side and a handful of tired pilots hold the frontier against pirates. The air smells of coolant, and nobody has sent help for a long time. Clara leaves them a whole wing of Raptors. The name still rests on what we hear in the reading, so it may be another station.',
        ],
        book: 3,
      },
    ],
    crew: ['tbs-human'],
    facts: [
      { label: 'Fighters', value: '24 Seagulls in three watches', tier: 'wiki' },
      { label: 'Commander', value: 'Thomas Cayston', tier: 'stated', at: 'ch 1, 7:17' },
    ],
    links: [{ to: placePage('lingering'), as: 'see also' }],
    aliases: ['station red dwarf garbage'],
  },
  'tbs-life-pod': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Every proper ship has these. The hidden dock at Gint Trax has none, because its builders never expected anybody to find it.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Round, orange, one window, one handle. Somebody who has never seen one before has to understand it in the dark. The shape is ours.',
        ],
      },
    ],
    links: [{ to: 'tbs-asteroid-station', as: 'see also' }],
    aliases: ['escape pod lifeboat'],
  },
};
