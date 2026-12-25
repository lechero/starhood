import { exforceWiki, type Article } from '../../encyclopedia/page';

// Peoples of whom we know one or two warships, and the first class of warship
// that humanity drew for itself. The wiki has no picture of any of them that
// we trust, so every shape here is ours and "Our model" says so.
const imperial = [
  { label: 'Weapons', value: 'Ship-killer missiles, railguns, masers, point defense', tier: 'wiki' as const },
  { label: 'Control', value: 'Standard Bosphuraq ship AI', tier: 'wiki' as const },
  { label: 'Small craft', value: 'Dropships', tier: 'wiki' as const },
];

export const ships: Record<string, Article> = {
  'bosphuraq-heavy-cruiser': {
    summary: 'An imperial cruiser of the bird-like Bosphuraq, big enough to command a whole task group and proud enough to be named after a very old victory.',
    aliases: ['Imperial heavy cruiser'],
    facts: [
      { label: 'Class', value: 'Heavy cruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Bosphuraq', tier: 'wiki' },
      ...imperial,
      { label: 'Engines', value: 3, tier: 'ours' },
      { label: 'Missile hatches', value: 18, tier: 'ours' },
    ],
    sections: [
      {
        title: 'A name with a long memory',
        text: [
          'Battle of Tashamabung is the fourth ship to carry her name. The battle itself was fought more than two thousand years ago. The Bosphuraq have not had many victories since that they would paint on a bow.',
        ],
      },
      {
        title: 'The day at Funandeng',
        book: 12,
        text: [
          'She was the command ship of 68 warships that guarded Funandeng, a planet taken from the Jeraptha. Her crew was thinking about dinner when a fleet of strangers appeared and said it was human. She raised her shields and opened her missile doors.',
          'Nobody fired. Since their defeat at Baspent, all Bosphuraq ships had orders to leave humans alone. The task group had almost five ships to every one of the visitors, and it packed up and left ahead of time. The visitors were Jeraptha in disguise.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Only her weapons are known. We drew a bird of prey, because her builders look like birds: a hooked bow with two railguns under it, a deep keel, a tall tail and stacked fins that lie along the stern like folded feathers. The bronze paint, the amber windows and the length are ours too. Open her missile doors to see her as she was that day.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'Battle of Tashamabung', also: ['Tashamabung'], note: 'Command ship of the task group at Funandeng', book: 12 }],
    },
    links: [
      { to: 'species/bosphuraq', as: 'built by' },
      { to: 'bosphuraq-battlecruiser', as: 'see also', note: 'The same bird with her wings out' },
    ],
    sources: [exforceWiki('The_Tashamabung'), exforceWiki('Bosphuraq')],
  },

  'bosphuraq-battlecruiser': {
    summary: 'The hunting bird of the Bosphuraq fleet. She goes in first, and smaller ships follow her.',
    aliases: ['Imperial battlecruiser', 'Bosphuraq battleship'],
    facts: [
      { label: 'Class', value: 'Battlecruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Bosphuraq', tier: 'wiki' },
      ...imperial,
      { label: 'Engines', value: 5, tier: 'ours' },
      { label: 'Missiles under the wings', value: 12, tier: 'ours' },
    ],
    sections: [
      {
        title: 'What she is for',
        text: [
          'A battlecruiser trades some armor for speed. She has the guns to hurt anything, and she can leave when something bigger comes. Like most warships of her day she rides to battle on a star carrier, together with the cruisers and destroyers she leads.',
        ],
      },
      {
        title: 'The end of the Kallistah',
        book: 11,
        text: [
          'Regent of Kallistah led an attack on a Jeraptha ship that carried new technology, the Rock-Solid And Suspiciously Convenient Alibi, and the few ships that were with her.',
          'Then the Alibi blew herself up. The blast took the Kallistah, a second battlecruiser, three light cruisers, four destroyers and the star carrier that had brought them all.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'We know her weapons and not her shape. Ours is a raptor with a split beak and a maser between the halves, railguns along the front of both wings and ship-killers hung below them. Five amber engines burn between two tall tail fins. The folding wings and the length are our own idea.',
          'One page of the wiki calls the Kallistah a battleship. Her own page says battlecruiser, and we follow that.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [{ name: 'Regent of Kallistah', also: ['Kallistah'], note: 'Lost when her target blew up', book: 11 }],
    },
    links: [{ to: 'species/bosphuraq', as: 'built by' }],
    sources: [exforceWiki('The_Kallistah'), exforceWiki('Bosphuraq')],
  },

  'bosphuraq-star-carrier': {
    summary:
      'The ship that brings a Bosphuraq fleet to its wars. The books mention her once, at the moment she is destroyed. Everything you see here is our design.',
    book: 11,
    aliases: ['Bosphuraq carrier'],
    facts: [
      { label: 'Class', value: 'Star carrier', tier: 'wiki' },
      { label: 'Built by', value: 'Bosphuraq', tier: 'wiki' },
      { label: 'Known to have carried', value: '2 battlecruisers, 3 light cruisers, 4 destroyers', tier: 'wiki' },
      { label: 'Docking bays', value: 16, tier: 'ours' },
    ],
    sections: [
      {
        title: 'What is known',
        text: [
          'One star carrier took nine warships to rob the Jeraptha of a secret. When the target blew herself up, the carrier was too close. She was lost with all nine, and no name for her is recorded.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Nobody has described her, so we asked what a people like birds would build, and drew a roost. A hooked head full of lit decks looks out over a keel like a long branch. Warships settle on perches along it, feet first. There are four stations. Each has two great perches, wide enough for a battlecruiser with her wings open, and two slim ones above and below.',
          'That makes sixteen bays, which is seven more than the one fleet we know of. Each is a lit deck with a control cabin, gangways and hoses, and a clamp that closes with four talons. Between the stations hang fuel tanks shaped like eggs. Over the seven drives stand thirteen long feathers. They glow along the spine because they are her radiators, and the tallest rises some 730 meters above the keel.',
          'Her length follows from the size of the ships that have to fit. “The roost” fills her perches. Heavy cruisers stand in for the light ones, and Wurgalan destroyers for the Bosphuraq kind, because we have not drawn those classes. Choose “Docking” to bring in a ship of your own choice.',
        ],
      },
    ],
    links: [
      { to: 'species/bosphuraq', as: 'built by' },
      { to: 'bosphuraq-battlecruiser', as: 'see also', note: 'The Kallistah was lost with her carrier', book: 11 },
      { to: 'jeraptha-star-carrier', as: 'see also', note: 'The carrier of the other side' },
    ],
    sources: [exforceWiki('The_Kallistah'), exforceWiki('Bosphuraq')],
  },

  'wurgalan-destroyer': {
    summary: 'A small warship of the seven-limbed Wurgalan. Its owners fight the wars that their patrons, the Bosphuraq, would rather not fight themselves.',
    aliases: ['Squid destroyer'],
    facts: [
      { label: 'Class', value: 'Destroyer', tier: 'wiki' },
      { label: 'Built by', value: 'Wurgalan', tier: 'wiki' },
      { label: 'Weapons', value: 'Masers and point defense', tier: 'wiki' },
      { label: 'Small craft', value: 'None', tier: 'wiki' },
      { label: 'Drive arms', value: 7, tier: 'ours' },
      { label: 'Control', value: 'A Ruhar ship AI, on the stolen ones', tier: 'wiki', book: 9.5 },
    ],
    sections: [
      {
        title: 'Out of the scrapyard',
        book: 9.5,
        text: [
          'The Achakai were Kristang without a clan, and they needed a planet to become one. They had soldiers and no fleet. So they stole old destroyers that the Wurgalan had thrown away, with some quiet help from the Jeraptha, and put a Ruhar computer in charge of them.',
          'Admiral Kekrando led the attack from the Battle of Lithoria Gundo. Her captain was an Achakai named Jallaven. The planet they went for was Stiglord, and it had belonged to the Wurgalan, who now met their own ships coming the other way.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'Nobody has described these ships, so we started from the people who built them. The body is a drop with seven drive arms behind it, and she flies like an octopus that swims backwards. One arm is longer than the rest. A single feeler with a sensor reaches out over the bow. Things come in sevens: teeth, ports and ribs.',
          'The second paint scheme shows one under Kristang colors, with green plates bolted over the holes and a red engine that was never meant to fit. Her length is our guess.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      book: 10,
      list: [
        { name: 'Battle of Lithoria Gundo', also: ['Lithoria Gundo'], note: 'Flagship of the Achakai attack', book: 9.5 },
        { name: 'Battle of Hungorastad', also: ['Hungorastad'], note: 'Stolen by the Achakai', book: 9.5 },
        { name: 'Battle of Nageratus', also: ['Nageratus'], note: 'Stolen by the Achakai', book: 9.5 },
      ],
    },
    links: [{ to: 'species/wurgalan', as: 'built by' }],
    sources: [exforceWiki('The_Lithoria_Gundo'), exforceWiki('Wurgalan'), exforceWiki('Timeline')],
  },

  'un-courageous': {
    book: 16,
    summary: 'The battlecruisers of the United Nations 3rd Fleet. Fourteen are known by name, from four nations and the UN itself.',
    aliases: ['Courageous-class', '3rd Fleet battlecruiser', 'UNS Courageous'],
    facts: [
      { label: 'Class', value: 'Battlecruiser', tier: 'wiki' },
      { label: 'Built by', value: 'Humanity, we assume. The wiki does not say', tier: 'ours' },
      { label: 'Fleet', value: 'United Nations Navy, 3rd Fleet', tier: 'wiki' },
      { label: 'Ships named', value: 14, tier: 'wiki' },
      { label: 'Weapons on our model', value: 'Three twin railgun turrets', tier: 'ours' },
      { label: 'Missile cells', value: 130, tier: 'ours' },
      { label: 'Engines', value: 4, tier: 'ours' },
    ],
    sections: [
      {
        title: 'Names from home',
        text: [
          'Earlier ships of the UN Navy are named after rivers and cities. These are named after virtues and hopes. Three of the names have been together before: Courageous, Glorious and Furious were British battlecruisers in the First World War. The United States, France, China and Britain chose three names each, and the United Nations chose two. The three Chinese ships have a Chinese name beside the English one.',
        ],
      },
      {
        title: 'Why she looks like a ship',
        tier: 'ours',
        text: [
          'Humanity went to war in captured hulls, made by and for somebody else. We imagined what people would draw when they could start with a clean sheet, and we think they would remember the sea. So she has a raked bow, a bridge with a view, a mast, and a deck where a dropship can land.',
        ],
      },
      {
        title: 'Our model',
        tier: 'ours',
        text: [
          'The class, the fleet and the names are all that is known. The hull, the guns, the paint, the length and the number 301 are ours. Three twin turrets stand on the center line, with blocks of missile hatches between them and the tower. Four engines sit in a square stern. The wiki does not say in which book the class appears, so the spoiler mark is an estimate.',
        ],
      },
    ],
    named: {
      title: 'Ships of this class',
      list: [
        { name: 'UNS Constellation', note: 'United States' },
        { name: 'UNS Freedom', note: 'United States' },
        { name: 'UNS Independence', note: 'United States' },
        { name: 'UNS Liberté', also: ['Liberte'], note: 'France' },
        { name: 'UNS Republique', note: 'France' },
        { name: 'UNS Vérité', also: ['Verite'], note: 'France' },
        { name: 'UNS Courageous', also: ['Qianghan'], note: 'China' },
        { name: 'UNS Dauntless', also: ['Dàwúwèi', 'Dawuwei'], note: 'China' },
        { name: 'UNS Intrepid', also: ['Yǒnggǎn', 'Yonggan'], note: 'China' },
        { name: 'UNS Furious', note: 'Britain' },
        { name: 'UNS Glorious', note: 'Britain' },
        { name: 'UNS Vanguard', note: 'Britain' },
        { name: 'UNS Defiant', note: 'United Nations' },
        { name: 'UNS Valiante', note: 'United Nations' },
      ],
    },
    links: [
      { to: 'species/human', as: 'built by', note: 'Our assumption' },
      { to: 'org/un-navy', as: 'operated by' },
    ],
    sources: [exforceWiki('United_Nations_Navy')],
  },
};
