import type { BlackShipHull } from '../../engine/black-ship-fleet';
import { battlePage, placePage, sidePage, techPage, type TopicText } from './text';

// The battles of Book one, told in steps on a map from above. The map shows
// who stands where and in which order things happen. It is not to scale: with
// ships drawn at their real size beside real distances, every ship would
// vanish. The forces below each map are drawn on one scale.

/** One marker on the map: a single ship, or a group that moves together. */
export type Unit = {
  id: string;
  label: string;
  side: 'loyal' | 'foe' | 'neutral';
  hull?: BlackShipHull;
  /** How many of her, where the story says so. */
  count?: number;
};
/** Where a marker stands and which way she looks, in degrees: 0 is right, 90 is down. */
export type Spot = readonly [x: number, y: number, turn?: number];
export type Shot = readonly [from: string, to: string, by: 'missile' | 'gun' | 'beam' | 'mine'];
export type Step = {
  text: string;
  at: Readonly<Record<string, Spot>>;
  shots?: readonly Shot[];
  /** Destroyed or out of the fight from this step on. */
  lost?: readonly string[];
};
export type Battle = TopicText & { units: readonly Unit[]; steps: readonly Step[]; note: string };

export const battles: readonly Battle[] = [
  {
    id: 'royal-favor',
    name: 'Escape of the Royal Favor',
    type: 'Chapter 1',
    summary:
      'A yacht, a garbage hauler and a box of methane against the first black ship that anybody lives to describe.',
    color: '#e8d59a',
    units: [
      { id: 'yacht', label: 'Royal Favor', side: 'loyal', hull: 'tbs-royal-favor', count: 1 },
      { id: 'hauler', label: 'Wyatt’s hauler', side: 'loyal', hull: 'tbs-compost-hauler', count: 1 },
      { id: 'box', label: 'Container', side: 'loyal', hull: 'tbs-waste-container', count: 1 },
      { id: 'black', label: 'Black corvette', side: 'foe', hull: 'tbs-corvus', count: 1 },
    ],
    steps: [
      {
        text: 'The royal yacht runs, and something black follows her. Every channel is jammed. The station hears her and keeps silent.',
        at: { yacht: [560, 180], black: [160, 230], hauler: [380, 480, -40], box: [416, 450, -40] },
        shots: [['black', 'yacht', 'missile']],
      },
      {
        text: 'Wyatt leaves his route with a container still on the nose of his ship. Three missiles turn on him. He shoots them down with the one small gun he has.',
        at: { yacht: [700, 150], black: [310, 220], hauler: [440, 390, -80], box: [450, 345, -80] },
        shots: [['black', 'hauler', 'missile']],
      },
      {
        text: 'A splinter has holed the container, and methane streams out. He turns toward the black ship, lets the container go and brakes.',
        at: { yacht: [800, 130], black: [430, 210], hauler: [610, 380, -140], box: [530, 310, -140] },
      },
      {
        text: 'One burst from the little gun, and the gas goes up against her hull.',
        at: { yacht: [860, 120], black: [470, 215], hauler: [660, 360, -150], box: [490, 250, -140] },
        shots: [['hauler', 'box', 'gun']],
        lost: ['box'],
      },
      {
        text: 'The black ship turns away with fires on her hull. The yacht and the hauler leave the gravity of the star and jump side by side.',
        at: { yacht: [910, 200], black: [180, 120, 200], hauler: [900, 260], box: [490, 250] },
        lost: ['box'],
      },
    ],
    note: 'The book gives no distances here. Who is where follows the order of events, and the positions are ours.',
    sections: [
      { title: 'What decided it', text: ['Nobody aboard a warship looks twice at a garbage hauler.'] },
      {
        title: 'Losses',
        text: ['One container of biowaste. The black ship limps home with a breached outer hull.'],
      },
    ],
    facts: [
      { label: 'On one side', value: '1 yacht and 1 hauler', tier: 'stated', at: 'ch 1, 0:52' },
      { label: 'On the other', value: '1 black ship as large as a corvette', tier: 'stated', at: 'ch 1, 2:24' },
      { label: 'Where', value: 'The Lingering Systems', tier: 'stated', at: 'ch 3, 32:01' },
    ],
    links: [
      { to: 'tbs-compost-hauler', as: 'see also' },
      { to: 'tbs-royal-favor', as: 'see also' },
      { to: placePage('lingering'), as: 'based at' },
    ],
    aliases: ['yacht chase container methane Clara Redford'],
  },
  {
    id: 'gint-trax',
    name: 'Battle of Gint Trax',
    type: 'Chapter 8',
    summary:
      'A third of the prince’s fleet is lost to ships that nobody saw, while everybody looked at an old battlecruiser.',
    color: '#ff9f7a',
    units: [
      { id: 'fleet', label: 'The prince’s fleet', side: 'loyal', hull: 'tbs-exalted-virtue', count: 21 },
      { id: 'raptors', label: 'Four squadrons', side: 'loyal', hull: 'tbs-raptor', count: 20 },
      { id: 'path', label: 'Rightful Path and escorts', side: 'foe', hull: 'tbs-rightful-path', count: 1 },
      { id: 'box', label: 'Corvette', side: 'foe', hull: 'tbs-cayston-corvette', count: 11 },
      { id: 'beaks', label: 'Three black frigates', side: 'foe', hull: 'tbs-beak', count: 3 },
      { id: 'eight', label: 'Eight more black ships', side: 'foe', hull: 'tbs-impaler', count: 8 },
    ],
    steps: [
      {
        text: 'Twelve ships of House Cayston wait round an old battlecruiser. They keep their distance and shoot from as far away as they can. That looks timid. It is meant to.',
        at: { fleet: [220, 300], path: [780, 270, 180], box: [700, 440, 180], raptors: [330, 400, 20] },
        shots: [['path', 'fleet', 'missile']],
      },
      {
        text: 'Twenty Raptors go for a corvette at the edge. Forty Hawks fly. Her turrets take seventeen of them, and thirteen hit.',
        at: { fleet: [280, 290], path: [780, 270, 180], box: [700, 440, 180], raptors: [540, 460, -5] },
        shots: [['raptors', 'box', 'missile']],
      },
      {
        text: 'One mine goes into her engines and others burn out her power. She drifts. Then three black ships are suddenly there among the fighters.',
        at: {
          fleet: [330, 285],
          path: [780, 270, 180],
          box: [710, 450, 160],
          raptors: [640, 420, -90],
          beaks: [560, 370, 40],
        },
        shots: [['beaks', 'raptors', 'missile']],
        lost: ['box'],
      },
      {
        text: 'No missile can lock on to them, so the pilots fly up close and use their guns. All three black ships burn, and no fighter is lost to them.',
        at: {
          fleet: [360, 285],
          path: [780, 270, 180],
          box: [710, 450, 160],
          raptors: [600, 400, 200],
          beaks: [560, 370, 40],
        },
        shots: [['raptors', 'beaks', 'gun']],
        lost: ['box', 'beaks'],
      },
      {
        text: 'Meanwhile eight others strike the main formation, one of them as large as a cruiser. Three ships are destroyed and two crippled, and a destroyer follows later.',
        at: {
          fleet: [380, 285],
          path: [780, 270, 180],
          box: [710, 450, 160],
          raptors: [540, 380, 200],
          beaks: [560, 370, 40],
          eight: [340, 150, 80],
        },
        shots: [['eight', 'fleet', 'missile']],
        lost: ['box', 'beaks'],
      },
      {
        text: 'The Cayston ships are beaten and boarded. Six black ships are destroyed in all. The large one slips away, and thirteen Raptors think about where she will go.',
        at: {
          fleet: [420, 300],
          path: [780, 270, 180],
          box: [710, 450, 160],
          raptors: [600, 160, -30],
          beaks: [560, 370, 40],
          eight: [880, 70, -25],
        },
        lost: ['box', 'beaks', 'path'],
      },
    ],
    note: 'Eleven black ships are the sum of two reports in the text. The count of eleven smaller Cayston ships includes a few gunships.',
    sections: [
      {
        title: 'What decided it',
        text: [
          'Two battles happened at once, and the loyal fleet only knew of one. Against the Cayston ships numbers were enough. Against the black ones, nobody had been told that they had to look with their own eyes.',
        ],
      },
      {
        title: 'Losses',
        text: [
          'The prince loses a third of his ships: Pride of Axol, Raging Absolution and Justice Herald, a destroyer, and more that will not fly again. House Cayston loses nearly everything. Its Baron never expected to win. He expected to be watched.',
        ],
      },
    ],
    facts: [
      { label: 'For the Prince', value: '21 ships and about 24 squadrons', tier: 'stated', at: 'ch 8, 2:08:57' },
      { label: 'For the Duke', value: '12 Cayston ships and 11 black ships', tier: 'worked', at: 'ch 8, 2:29:42' },
      { label: 'Forty Hawks', value: '17 shot down, 13 hits', tier: 'stated', at: 'ch 8, 2:17:00' },
    ],
    links: [
      { to: placePage('gint-trax'), as: 'based at' },
      { to: battlePage('ambush'), as: 'see also' },
      { to: sidePage('tbs-cayston'), as: 'see also' },
      { to: 'part/hawk-pod', as: 'see also' },
    ],
    aliases: ['first battle fleet bait decoy Leno Cayston'],
  },
  {
    id: 'ambush',
    name: 'The ambush',
    type: 'Chapters 8 and 9',
    summary:
      'Thirteen fighters lie in the dark with their engines off, and a cruiser of three kilometers flies into their mines.',
    color: '#ffb35c',
    units: [
      { id: 'cruiser', label: 'Black cruiser', side: 'foe', hull: 'tbs-impaler', count: 1 },
      { id: 'mines', label: 'Eight mines', side: 'loyal' },
      { id: 'raptors', label: 'Thirteen Raptors', side: 'loyal', hull: 'tbs-raptor', count: 13 },
    ],
    steps: [
      {
        text: 'Wyatt reckons with the most likely way out. Thirteen Raptors lay their last eight mines across it and drift off to the side.',
        at: { cruiser: [80, 330], mines: [560, 300], raptors: [640, 440, -90] },
      },
      {
        text: 'Engines off, lights off, only the air stays on. Everybody waits.',
        at: { cruiser: [280, 320], mines: [560, 300], raptors: [660, 450, -90] },
      },
      {
        text: 'The mines go off along her side. Her launchers are wrecked, and three kilometers of hull lie open.',
        at: { cruiser: [520, 312], mines: [560, 300], raptors: [660, 450, -90] },
        shots: [['mines', 'cruiser', 'mine']],
      },
      {
        text: 'Twenty-six Hawks fly without a lock, on a set course into the holes. At least twenty turrets still fire. Sixteen come through, and one of them finds an ammunition store.',
        at: { cruiser: [600, 306, 8], mines: [560, 300], raptors: [650, 440, -95] },
        shots: [['raptors', 'cruiser', 'missile']],
        lost: ['mines'],
      },
      {
        text: 'She drifts. Then she destroys herself, so that nobody can take her. The fighters fly home, and nobody was lost here.',
        at: { cruiser: [680, 306, 14], mines: [560, 300], raptors: [420, 470, 180] },
        lost: ['mines', 'cruiser'],
      },
    ],
    note: 'The positions are ours. The story tells the order of events and the numbers.',
    sections: [
      {
        title: 'What decided it',
        text: [
          'Patience. A ship that hides from every scan trusts that nobody waits for her, and a fighter with its engine off hides just as well.',
        ],
      },
      {
        title: 'Losses',
        text: [
          'One cruiser with everybody aboard. When the pilots are back in their hangar, another pilot calls Wyatt a murderer. The nobles of the Principality think that an ambush is a dirty trick.',
        ],
      },
    ],
    facts: [
      { label: 'On one side', value: '13 Raptors, 8 mines, 26 Hawks', tier: 'stated', at: 'ch 9, 2:41:37' },
      { label: 'On the other', value: '1 cruiser, 3 km long', tier: 'stated', at: 'ch 9, 2:38:24' },
      { label: 'Hawks that came through', value: '16 of 26, and 2 missed', tier: 'stated', at: 'ch 9, 2:42:26' },
    ],
    links: [
      { to: techPage('mines'), as: 'see also' },
      { to: 'part/mine-clip', as: 'see also' },
      { to: placePage('gint-trax'), as: 'based at' },
    ],
    aliases: ['minefield dark patience Wyatt'],
  },
  {
    id: 'asteroid',
    name: 'Raid on the hidden station',
    type: 'Chapter 12',
    summary:
      'One shuttle and about twenty Royal Marines against three hundred defenders, and a prize that nobody had expected.',
    color: '#c9a27a',
    units: [
      { id: 'rock', label: 'Hidden station', side: 'foe', hull: 'tbs-asteroid-station', count: 1 },
      { id: 'shuttle', label: 'D22 shuttle', side: 'loyal', hull: 'tbs-d22', count: 1 },
      { id: 'ship', label: 'Black destroyer', side: 'foe', hull: 'tbs-noir-navio', count: 1 },
    ],
    steps: [
      {
        text: 'The station master of Wood Shaft wants a rock removed from his neighborhood. In return he offers ships, people and a way out.',
        at: { rock: [760, 280], ship: [770, 170], shuttle: [90, 420, -10] },
      },
      {
        text: 'Ten minutes out, Wyatt cuts the engines. The shuttle turns her back to the target and falls toward it without a light.',
        at: { rock: [760, 280], ship: [770, 170], shuttle: [360, 370, 170] },
      },
      {
        text: 'In the last moment all engines burn at once. She goes through the wall backwards and stops inside. Everybody is alive.',
        at: { rock: [760, 280], ship: [770, 170], shuttle: [690, 300, 170] },
        shots: [['shuttle', 'rock', 'gun']],
      },
      {
        text: 'A corridor of 300 meters, a barricade, an elevator, and a hall with about 300 defenders. The Royal Marines need very little time.',
        at: { rock: [760, 280], ship: [770, 170], shuttle: [700, 298, 170] },
        shots: [['shuttle', 'ship', 'gun']],
        lost: ['rock'],
      },
      {
        text: 'At the end of the hall a destroyer lies in her clamps, with 57 of her crew locked in on the bridge.',
        at: { rock: [760, 280], ship: [770, 170], shuttle: [735, 200, -80] },
        lost: ['rock'],
      },
    ],
    note: 'The map shows the approach. The fight is inside the rock and takes place on foot.',
    sections: [
      {
        title: 'What decided it',
        text: [
          'Surprise, and the quality of the Royal Marines. The station believed that nobody knew of it, so it had no fighters, no patrols and no lifeboats.',
        ],
      },
      {
        title: 'Losses',
        text: [
          'The attackers lose one shuttle. The defenders lose nearly everybody. The book does not look away from that, and Wyatt does not enjoy the victory.',
        ],
      },
    ],
    facts: [
      { label: 'On one side', value: '1 shuttle, about 20 Royal Marines', tier: 'worked', at: 'ch 12, 4:34:54' },
      { label: 'On the other', value: 'About 300 defenders', tier: 'stated', at: 'ch 12, 4:42:58' },
      { label: 'Engines off for', value: 10, unit: 'minutes', tier: 'stated', at: 'ch 12, 4:34:54' },
    ],
    links: [
      { to: 'tbs-asteroid-station', as: 'based at' },
      { to: 'tbs-noir-navio', as: 'see also' },
      { to: 'part/drop-rack', as: 'see also' },
    ],
    aliases: ['hot drop boarding Cynthia station capture'],
  },
  {
    id: 'wood-shaft',
    name: 'Defense of Wood Shaft',
    type: 'Chapters 15 to 18',
    summary: 'One ship against five, and a town of wrecks against five thousand raiders.',
    color: '#8f9cff',
    units: [
      { id: 'station', label: 'Wood Shaft', side: 'neutral', hull: 'tbs-wood-shaft', count: 1 },
      { id: 'noir', label: 'Noir Navio', side: 'loyal', hull: 'tbs-noir-navio', count: 1 },
      { id: 'raptor', label: 'Wyatt’s Raptor', side: 'loyal', hull: 'tbs-raptor', count: 1 },
      { id: 'near', label: 'First cruiser', side: 'foe', hull: 'tbs-drazzan-cruiser', count: 2 },
      { id: 'far', label: 'Second cruiser', side: 'foe' },
      { id: 'claw', label: 'Destroyer', side: 'foe', hull: 'tbs-drazzan-destroyer', count: 3 },
      { id: 'claws', label: 'Two destroyers', side: 'foe' },
      { id: 'swarm', label: 'Fighters', side: 'foe', hull: 'tbs-drazzan-fighter', count: 400 },
      { id: 'pods', label: 'Boarding pods', side: 'foe', hull: 'tbs-drazzan-pod' },
      { id: 'prince', label: 'The prince’s fleet', side: 'loyal', hull: 'tbs-exalted-virtue' },
    ],
    steps: [
      {
        text: 'Five Drazzan ships jump in and jam everything. Wyatt goes out alone to warn the station, and thirty fighters are sent after him. One mine takes twenty-three. Floating missiles and his guns take the rest.',
        at: {
          station: [130, 420],
          noir: [240, 90],
          near: [760, 330, 180],
          far: [900, 380, 180],
          claw: [680, 220, 180],
          claws: [800, 200, 180],
          raptor: [380, 330, -20],
          swarm: [500, 300, 160],
        },
        shots: [['raptor', 'swarm', 'mine']],
      },
      {
        text: 'Noir Navio opens fire from the dark. Eighty Hawks make the shield of one destroyer glow, and it holds. Then a rail gun fires. The first shot breaks the shield. The second goes through the ship.',
        at: {
          station: [130, 420],
          noir: [420, 110, 25],
          near: [700, 330, 180],
          far: [860, 370, 180],
          claw: [640, 210, 200],
          claws: [780, 200, 180],
          raptor: [260, 180, -140],
        },
        shots: [
          ['noir', 'claw', 'missile'],
          ['noir', 'claw', 'gun'],
        ],
      },
      {
        text: 'Four more shots take the engines of the destroyer. She spins away without power, and the others turn to hunt.',
        at: {
          station: [130, 420],
          noir: [470, 90, 35],
          near: [660, 300, 200],
          far: [830, 420, 200],
          claw: [650, 190, 250],
          claws: [760, 180, 190],
        },
        shots: [['claw', 'noir', 'missile']],
        lost: ['claw'],
      },
      {
        text: 'The bow lines up on two cruisers that are 50,000 kilometers apart. The near one brakes and rises out of the way. The far one takes the beam through her open hangars and is gone.',
        at: {
          station: [130, 420],
          noir: [500, 80, 45],
          near: [650, 180, 200],
          far: [840, 420, 200],
          claw: [600, 60, 290],
          claws: [760, 140, 190],
        },
        shots: [['noir', 'far', 'beam']],
        lost: ['claw', 'far'],
      },
      {
        text: 'More than four hundred fighters chase her, and their missiles find nothing to hold on to. Meanwhile pods bore into the station. Three thousand raiders come aboard, and later nearly five thousand.',
        at: {
          station: [130, 420],
          noir: [880, 90, -10],
          near: [560, 340, 180],
          far: [840, 420, 200],
          claw: [560, 40, 320],
          claws: [640, 230, 180],
          swarm: [720, 130, -10],
          pods: [250, 400, 175],
        },
        shots: [
          ['swarm', 'noir', 'missile'],
          ['pods', 'station', 'gun'],
        ],
        lost: ['claw', 'far'],
      },
      {
        text: 'The prince’s fleet arrives. The raiding ships leave, and the raiders on the station stay behind. It takes hours until the last corridor is quiet.',
        at: {
          station: [130, 420],
          noir: [560, 120, 180],
          near: [930, 480, 20],
          far: [840, 420, 200],
          claw: [520, 40, 350],
          claws: [900, 390, 20],
          prince: [330, 200, 150],
          pods: [190, 412, 175],
        },
        lost: ['claw', 'far', 'pods'],
      },
    ],
    note: 'The two cruisers are 50,000 km apart in the story. On a map at that scale Noir Navio would be a dot four hundred times thinner than a hair.',
    sections: [
      {
        title: 'What decided it',
        text: [
          'Noir Navio keeps the ships busy and scares them. The people of the station hold the corridors long enough. The fleet ends it. None of the three would have been enough alone.',
        ],
      },
      {
        title: 'Losses',
        text: [
          'More than a thousand people of the station and four Royal Marines die. The raiders lose a cruiser, a destroyer that is captured later, hundreds of fighters and everybody who went aboard. Wyatt’s Raptor is scrap, and he needs three days in a healing tank.',
        ],
      },
    ],
    facts: [
      {
        label: 'In space',
        value: '1 destroyer against 2 cruisers and 3 destroyers',
        tier: 'stated',
        at: 'ch 14, 5:23:53',
      },
      { label: 'On the station', value: '3,000 to 5,000 raiders', tier: 'stated', at: 'ch 16, 6:38:46' },
      {
        label: 'Wyatt alone',
        value: '30 fighters: 23 by a mine, 3 by missiles, 4 by guns',
        tier: 'stated',
        at: 'ch 16, 6:33:12',
      },
      { label: 'Dead on the station', value: 'Over 1,000', tier: 'stated', at: 'ch 16, 6:40:23' },
    ],
    links: [
      { to: 'tbs-wood-shaft', as: 'based at' },
      { to: 'tbs-noir-navio', as: 'see also' },
      { to: techPage('pulse-beam'), as: 'see also' },
      { to: 'part/pulse-beam', as: 'see also' },
      { to: sidePage('tbs-drazzan'), as: 'see also' },
    ],
    aliases: ['raid Drazzan boarding siege Uriel ace'],
  },
];
