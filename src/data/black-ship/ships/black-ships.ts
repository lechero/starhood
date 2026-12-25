import type { BlackShipHull } from '../../../engine/black-ship-fleet';
import { battlePage, techPage, type ShipText } from '../text';

export const blackShips: Partial<Record<BlackShipHull, ShipText>> = {
  'tbs-noir-navio': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Boarders find her in a dock inside an asteroid, asleep and nearly empty. They are few and they take her anyway. She carries more guns than ships of twice her weight, two shields where every other ship has one, and a skin that makes sensors slide off. She has no thinking computer. Whatever happens aboard, somebody has to do it by hand.',
          'In her first battle under new colors she meets two cruisers, three destroyers and hundreds of fighters, alone. She fires from the dark, is found by her own heat, and has to choose her last shot well.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A spear rather than an arrowhead: a long flat prow, a raised back, and two claws that hold the engine block. Bundles of thin spines reach back past the engines and make her outline. The bridge lies deep inside, so she has no windows at all. The ends of the ship are far apart. A pilot needs ten minutes at a run from the bridge to the hangar.',
          'Fifty small turrets sink into the hull when they are not needed. Use the slider above to watch her go dark.',
        ],
      },
      {
        title: 'Her names',
        text: [
          'Samuel Cayston, her first captain, called her Samuel’s Glory. Wyatt registers his hand at the captain’s station and gives her a new name on the spot. Officers of the Navy find it a little funny.',
        ],
        book: 1,
      },
      {
        title: 'Whose ship she is',
        text: [
          'At the end of the book the Prince gives her to Clara, who becomes her captain. Wyatt, a knight by then, will fly from her hangar.',
        ],
        book: 1,
      },
      {
        title: 'In Book two',
        text: [
          'At Hastrung she meets a whole Drazzan raiding fleet by herself. Her beam goes through one cruiser. A torpedo that mining drones pull out of its tube and guard on the way ends the swarm of fighters. It costs her a deck, one of her upper lasers and 67 people, and it takes a captured corvette to mend her.',
        ],
        book: 2,
      },
      {
        title: 'In Book three',
        text: [
          'Clara hunts the officers of House Cayston one after the other, so that their leader will come out. At Ralza the ship wipes out an empty outpost with one shot and cripples the ships in the docks without destroying one. At Fanhurst she comes up from below a pirate fleet and cuts a freighter of 2 km in two.',
          'She has limits, and her officers know them. They will not take her against a whole fleet, and they prefer rail guns to plasma, because plasma makes her warm.',
        ],
        book: 3,
      },
    ],
    crew: ['tbs-human', 'tbs-ykanti'],
    aboard: { tier: 'stated', at: 'ch 15, 6:03:55' },
    facts: [
      { label: 'Shields', value: 'Two layers, each read on its own', tier: 'stated', at: 'ch 15, 5:27:53' },
      { label: 'Hangar', value: 100, unit: 'fighters', tier: 'stated', at: 'ch 15, 5:47:56' },
      { label: 'Torpedoes aboard', value: '100 in the book, 20 on the wiki', tier: 'stated', at: 'ch 15, 6:10:35' },
      { label: 'Ship’s AI', value: 'None', tier: 'stated', at: 'ch 15, 5:35:56' },
      { label: 'Ships of her class', value: 6, tier: 'wiki' },
      { label: 'First seen', value: 'Chapter 12', tier: 'stated' },
    ],
    links: [
      { to: techPage('stealth'), as: 'see also' },
      { to: techPage('pulse-beam'), as: 'see also' },
      { to: techPage('chair'), as: 'see also' },
      { to: battlePage('asteroid'), as: 'see also' },
      { to: battlePage('wood-shaft'), as: 'see also' },
    ],
    aliases: ['Reckoning class Samuel’s Glory APV ACS Black Ship destroyer'],
  },
  'tbs-beak': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Three of them jump on Wyatt’s fighters at Gint Trax. They turn faster than any ship of their size should, and no missile can lock on to them. Then the fighters come so close that a lock is no longer needed. The hull is thin and the reactor sits right behind the engines, so a burst of gunfire into the plume finishes one. A single damaged survivor is found later at a hidden dock. The pilots first take these ships for heavy gunships.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A slim dagger, widest near the stern, with plates that lie over each other like feathers. One tall fin stands on her back. The two violet engines sit close together. That looks fast, and it is her weak spot.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'Three of them let themselves be followed and lead Noir Navio into a trap. By then it is known why there is no smaller black ship. Below the size of a Beak the skin does not work as it should.',
        ],
        book: 3,
      },
    ],
    facts: [
      { label: 'In the book', value: 200, unit: 'm', tier: 'stated', at: 'ch 8, 2:26:35' },
      { label: 'Weapons', value: 'Four coil gun turrets', tier: 'stated', at: 'ch 8, 2:27:23' },
      { label: 'First seen', value: 'Chapter 8', tier: 'stated' },
    ],
    links: [
      { to: battlePage('gint-trax'), as: 'see also' },
      { to: techPage('stealth'), as: 'see also' },
    ],
    aliases: ['black frigate small black ship'],
  },
  'tbs-corvus': {
    sections: [
      {
        title: 'In the story',
        text: [
          'The first black ship anybody lives to describe. She follows the royal yacht out of a jump, jams every call and shoots. All that Wyatt can see of her is a rough arrowhead against the stars and two faint lights. Then a container full of methane bursts on her hull. Fires burn there as she limps away.',
          'Much later a marquis reports to the Duke that Vulture’s Pride came home from hunting the yacht with a breached outer hull, because a garbage hauler had thrown its cargo at her. That must be this ship. The book never says of which class Vulture’s Pride is.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Swept wings, two fins, a flat belly with a wide door. The middle one of her three engines goes dark when she hides. Six of her mounts are larger than the guns on them, because this class is rebuilt for every new job. Try her on the fitting screen: she is the best ship to learn it on.',
        ],
      },
      {
        title: 'In Book two',
        text: [
          'Five of them guard the envoys of the Duke. Three are captured. One is taken apart to mend Noir Navio, because both use the same plates, plugs and modules. The other two join Clara under new names: Reaper’s Eye, a scout, and Reaper’s Blade, who waits in the dark for a wounded enemy.',
        ],
        book: 2,
      },
      {
        title: 'In Book three',
        text: [
          'Reaper’s Eye flies ahead and counts an enemy fleet without being seen. She fills foreign sensors with ships that do not exist, and once she hides a minefield from the people who laid it. Reaper’s Blade brings the troops, and at Fanhurst she destroys twenty pirate ships.',
        ],
        book: 3,
      },
    ],
    facts: [
      { label: 'Hangar', value: '20 fighters or drones', tier: 'wiki' },
      { label: 'First seen', value: 'Chapter 1', tier: 'stated' },
    ],
    links: [
      { to: battlePage('royal-favor'), as: 'see also' },
      { to: techPage('stealth'), as: 'see also' },
    ],
    aliases: ['black corvette Vulture’s Pride Reaper'],
  },
  'tbs-shadow': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'She is not in Book one. A light destroyer that carries important people without being noticed. She has enough guns to surprise a hunter, and then she should be gone. One of them is called Gallant Venture.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A needle nose that is almost half the ship, and curved wings at the stern like those of a bat. She has fewer steps and seams than any of her sisters. We gave her a small arrival bay for guests, apart from the hangar.',
        ],
      },
      {
        title: 'In Book two',
        text: [
          'Gallant Venture brings the envoys of the Duke to a peace table, and later turns on Noir Navio with sixty fighters and five corvettes. Wyatt goes aboard alone and takes her. The engineers of the Prince pull her apart to learn how a black ship is made.',
        ],
        book: 2,
      },
    ],
    facts: [{ label: 'Ships of her class', value: 'Nobody knows how many', tier: 'wiki' }],
    links: [{ to: techPage('stealth'), as: 'see also' }],
    aliases: ['Gallant Venture'],
  },
  'tbs-revenant': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'She is not in Book one. The larger and slower cousin of Noir Navio. She gives up the great beam in the bow for more missiles and more cooling. She opens with one terrible volley and then she stays, which no other black ship likes to do. Two or three hundred people fly her, and machines do the rest.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'The same spear with heavier claws, smooth as horn, and fewer, thicker spines. Long slots between the plates are radiators. They open in battle and glow, because a ship that stays has to lose her heat somewhere.',
        ],
      },
    ],
    facts: [{ label: 'Crew', value: '200 to 300', tier: 'wiki' }],
    links: [
      { to: 'tbs-noir-navio', as: 'sister of' },
      { to: techPage('stealth'), as: 'see also' },
    ],
    aliases: ['heavy destroyer'],
  },
  'tbs-impaler': {
    sections: [
      {
        title: 'In the story',
        text: [
          'She strikes the prince’s main formation together with seven others. Three of his ships are destroyed and two are crippled. A cruiser should not be that fast. Then she leaves by the most likely way out. Thirteen fighters lie there with their engines off, and eight mines lie in front of them.',
          'The mines tear her open along one side. Her guns still shoot down most of what follows, but one missile flies in through a hole and finds an ammunition store. She destroys herself, and for some seconds there is a second star.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A long pointed prow, a stern with four nacelles, orange intakes and blue engines. Two hangars open to the sides. She has no plasma cannon and no beam in the bow, because both would make her too warm. That this class is the cruiser of the battle is our reading: length and duty fit, and the story gives no class name.',
        ],
      },
    ],
    facts: [
      { label: 'Hangars', value: '160 fighters, 16 bombers and 12 gunships', tier: 'wiki' },
      {
        label: 'Point defense',
        value: 'At least 20 turrets still work after the mines',
        tier: 'stated',
        at: 'ch 9, 2:42:26',
      },
      { label: 'First seen', value: 'Chapter 8', tier: 'stated' },
    ],
    links: [
      { to: battlePage('ambush'), as: 'see also' },
      { to: battlePage('gint-trax'), as: 'see also' },
      { to: techPage('mines'), as: 'see also' },
    ],
    aliases: ['black cruiser stealth cruiser'],
  },
  'tbs-mauler': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'She is not in Book one. The bruiser of the black fleet does not hide. She wants every gun of the enemy turned on her while smaller sisters slip round the side. Eight are confirmed, and at most fourteen may exist. The best known is Resurgence of Magnificence, the flagship of Andrew Cayston.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A broad stepped nose with a square mouth, heavy collars, and three round engines in a row. Her armor is made of tiles that one can see. Two great fins lie along the stern like those of a whale, with four small ones above and below. The official drawing is more than twice as wide and high as the numbers printed beside it. The book measures her again and finds the numbers, so we kept to them.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'Resurgence of Magnificence lies at a civilian station as bait, with five small black ships beside her. The crew of Reaper’s Eye measures her: almost 4 km long and 1 km at her widest. They see raised levels along her sides, a swelling amidships, a few spikes and two great fins at the stern, and no gun at all. Every weapon lies under the skin. Our model shows them, so that you can find them.',
          'Missiles with mines on a line turn off her shields. Boarders come through her hull and take the bridge, but by then the bridge no longer matters. They have to leave, and she stays with her captain.',
        ],
        book: 3,
      },
    ],
    facts: [
      { label: 'Crew', value: '3,000 to 4,000', tier: 'wiki' },
      {
        label: 'In the book',
        value: 'Almost 4 km long, 1 km wide, 500 m high near the stern',
        tier: 'stated',
        at: 'ch 58, video 134, 13:51',
      },
      { label: 'On the drawing', value: '0.57 of her length wide, not 0.25', tier: 'measured' },
    ],
    links: [{ to: techPage('shields'), as: 'see also' }],
    aliases: ['Resurgence of Magnificence Andrew Cayston battlecruiser'],
  },
  'tbs-regent': {
    sections: [
      {
        title: 'What the wiki tells',
        text: [
          'She is not in Book one. Rightful Honor is the only Regent ever seen, and the Duke travels aboard her. Noir Navio would fit into her four times over. She carries the one positron lance in this universe, 480 fighters and 60 bombers.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'The odd one out in her family. Hardly a curve anywhere: blocks, terraces and trenches like a fortress, a tower with masts, and seven round engines in one frame. We gave her a great deal of fine detail, because a smooth hull of this size looks like a toy.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'The Duke plans his war aboard her, at a long table with the map hanging over it in light. The book calls her a battleship and tells nothing else about her.',
        ],
        book: 3,
      },
    ],
    facts: [{ label: 'Hangars', value: '480 fighters and 60 bombers', tier: 'wiki' }],
    links: [{ to: 'org/tbs-draymor', as: 'see also' }],
    aliases: ['Rightful Honor Duke flagship positron lance'],
  },
  'tbs-hot-pod': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Noir Navio has sixteen of them. A hot drop means arriving at full speed, through a wall, with braking left to the last possible moment. Wyatt does it with a shuttle. This pod is made for it.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A thick dart with a ring of teeth and a short engine. The teeth bite, a charge clears the plate, and the front falls open. Everything about the shape is ours.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'Fighters first strip a patch of the enemy’s hull of its guns. Then the pods go straight through the plates. They are large and gray, says the book, and the Royal Marines leave them first.',
        ],
        book: 3,
      },
    ],
    facts: [{ label: 'Aboard Noir Navio', value: 16, tier: 'stated', at: 'ch 15, 5:29:30' }],
    links: [{ to: 'tbs-noir-navio', as: 'based at' }],
    aliases: ['boarding pod hot drop'],
  },
  'tbs-orbital-pod': {
    sections: [
      {
        title: 'In the story',
        text: ['Twenty of these stand ready aboard Noir Navio for a landing on a world. Nobody uses one in Book one.'],
      },
      {
        title: 'Our model',
        text: [
          'A blunt cone behind a heat shield, scorched even when it is new, with legs that fold out near the ground. It falls most of the way and brakes at the end.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'They fall on Rankov behind a barrage from orbit. One marine rides with four others: seats with a harness, cameras on the outside, a shield against the heat, and engines that brake in the last seconds. After the landing the doors are blown off.',
        ],
        book: 3,
      },
    ],
    facts: [{ label: 'Aboard Noir Navio', value: 20, tier: 'stated', at: 'ch 15, 5:29:30' }],
    links: [{ to: 'tbs-noir-navio', as: 'based at' }],
    aliases: ['landing pod'],
  },
  'tbs-mantis': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Two tanks named after an insect ride in the hold of Noir Navio. Book one gives the name and nothing more.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'Book three describes her from bow to stern, and we built what it says. Four broad treads carry her when the lifting engines rest. The turret holds one long cannon with three sides, a pulse laser on each cheek, a small gun against missiles on the roof and a pod with eight missiles behind it. A pair of coil guns turns on each shoulder. She is deep purple, with the shield of House Astor on both sides.',
        ],
      },
      {
        title: 'In Book three',
        text: [
          'Shuttles drop Indomitable Fire and Glorious Assault from two meters up, one tank to a shuttle. One shell opens a pirate tank. Later some pirates on hover bikes come close behind a field that hides them and climb on top of a Mantis. She loses her rear treads, her crew lives, and a shuttle takes her home.',
        ],
        book: 3,
      },
    ],
    aboard: { tier: 'stated', at: 'ch 54, video 119, 15:51' },
    facts: [
      { label: 'Weight', value: 150, unit: 'tons', tier: 'stated', at: 'ch 54, video 119, 13:33' },
      { label: 'Aboard Noir Navio', value: 2, tier: 'stated', at: 'ch 15, 5:29:30' },
    ],
    links: [
      { to: 'tbs-noir-navio', as: 'based at' },
      { to: 'tbs-d22', as: 'see also' },
    ],
    aliases: ['tank vehicle treads Indomitable Fire Glorious Assault'],
  },
  'tbs-mining-drone': {
    sections: [
      {
        title: 'In the story',
        text: [
          'Two hundred of these feed the workshops of a black ship. They cut ore out of asteroids, bring it home, and the ship makes her own spare parts. A warship of the Principality has to go home for that, unless she is a battleship.',
        ],
      },
      {
        title: 'Our model',
        text: [
          'A cage round a tank, a drill laser in front, and eight arms round it that hold on to rock with no weight to help them. Book two counts the arms. The rest of the shape is ours.',
        ],
      },
    ],
    facts: [{ label: 'Aboard Noir Navio', value: 200, tier: 'wiki' }],
    links: [{ to: 'tbs-noir-navio', as: 'based at' }],
    aliases: ['drone ore'],
  },
  'tbs-probe': {
    sections: [
      {
        title: 'In the story',
        text: [
          'A ship that hides must not scan, because a scan can be heard. So she sends a probe to do it somewhere else. In the battle for Wood Shaft the captured frigate does the scanning for Noir Navio for the same reason.',
        ],
      },
      {
        title: 'Our model',
        text: ['A dark needle that rides on a missile rail. Its fins open once it is away.'],
      },
    ],
    links: [{ to: techPage('stealth'), as: 'see also' }],
    aliases: ['sensor drone scanner'],
  },
};
