// Bow is +X, port is +Y. These are schematic coordinates, not metres.
// A and B follow the published duty areas. C–H are Starhood interiors.
export const equipment = {
  bridge: 'Command',
  console: 'Operations',
  table: 'Briefing',
  bunk: 'Quarters',
  rack: 'Stores',
  med: 'Medical',
  plant: 'Machinery',
  airlock: 'Access',
  fighter: 'Flight',
  apron: 'Recovery',
  shuttle: 'Hangar',
  tank: 'Reservoir',
  catapult: 'Launch',
  torpedo: 'Torpedoes',
  mini: 'Point defense',
  quad: 'Ordnance',
  reactor: 'Power',
  garden: 'Biology',
  bench: 'Workshop',
  dish: 'Instruments',
} as const;
export type Fitting = keyof typeof equipment;
export type Action =
  | 'navigation'
  | 'tactical'
  | 'local'
  | 'solar'
  | 'speed'
  | 'course'
  | 'wing'
  | 'shuttle'
  | 'drill'
  | 'bays'
  | 'preview';
export interface Duty {
  name: string;
  purpose: string;
  action?: Action;
}
export interface Room extends Duty {
  x: number;
  y: number;
  w: number;
  h: number;
  fitting: Fitting;
}
type Module = [name: string, width: number, fitting: Fitting, purpose: string, action?: Action];
export interface Deck {
  id: string;
  name: string;
  color: number;
  purpose: string;
  rooms: Room[];
}

// Each run of rooms faces a common passageway. The two central runs can
// stop short for high bays, the command capsule or a large process hall.
function row(y: number, h: number, modules: Module[], start = -56, end = 56): Room[] {
  const scale = (end - start) / modules.reduce((sum, m) => sum + m[1], 0);
  let edge = start;
  return modules.map(([name, weight, fitting, purpose, action]) => {
    const w = weight * scale,
      x = edge + w / 2;
    edge += w;
    return { name, purpose, action, x, y, w: w - 0.76, h: h - 0.76, fitting };
  });
}
function quarters(name: string, who: string, w = 13): Module {
  return [name, w, 'bunk', `Sleeping cabins, personal lockers and a private washroom for ${who}.`];
}
function lock(name: string, where: string, w = 7): Module {
  return [name, w, 'airlock', `A pressure seal and suit checks isolate ${where} from the main passage.`];
}
function stores(name: string, what: string, w = 9): Module {
  return [name, w, 'rack', `Secured racks hold ${what}. Restraints lock before a maneuver.`];
}
const head: Module = ['Washrooms', 6, 'tank', 'Crew sanitation and water recovery feed the gray-water loop.'];
const decksA: Room[] = [
  ...row(23, 12, [
    quarters('CAG quarters', 'the commander of the air group'),
    ['Port systems', 13, 'console', 'Local controls for the port power bus and atmosphere loop.', 'speed'],
    stores('Port lockers', 'flight suits and emergency supplies', 12),
    ['Break room', 14, 'table', 'Off-watch personnel eat and review the next shift assignment here.'],
    ['Pantry', 6, 'rack', 'Cold storage for the command galley.'],
    ['Galley', 9, 'bench', 'Food preparation and service to the captain’s mess.'],
    ['Captain’s mess', 14, 'table', 'A small dining room for senior staff and visiting officers.'],
    quarters('Captain’s quarters', 'the commanding officer', 15),
  ]),
  ...row(-23, 12, [
    quarters('Deputy CAG quarters', 'the assistant air group commander'),
    ['Starboard systems', 14, 'console', 'The backup control team monitors equipment on the starboard bus.', 'speed'],
    stores('Stbd lockers', 'breathing packs and seal kits', 12),
    [
      'Command briefing',
      20,
      'table',
      'Officers review the approach and assign stations for the next maneuver.',
      'course',
    ],
    head,
    quarters('Security chief', 'the chief of security', 14),
    quarters('XO quarters', 'the executive officer', 15),
  ]),
  ...row(
    8,
    13,
    [
      ['CAG office', 10, 'console', 'The air group commander assigns sorties and allocates ready aircraft.', 'wing'],
      ['Flight operations', 14, 'console', 'Coordinates launches and recoveries with both fighter bays.', 'bays'],
      ['Damage control', 13, 'console', 'Directs repair parties and coordinates pressure isolation.'],
      ['Missile ramp', 9, 'airlock', 'Protected transfer passage to the dorsal missile bay.'],
      ['Intelligence', 13, 'table', 'Analysts compare long-range observations with known tracks.', 'tactical'],
      lock('Port transfer', 'the port bridge entrance', 7),
    ],
    -56,
    15,
  ),
  ...row(
    -8,
    13,
    [
      ['Deputy CAG', 10, 'console', 'Tracks fighter readiness and relief pilots.', 'wing'],
      [
        'Tactical projection',
        14,
        'dish',
        'Plots nearby bodies and the reach of each sensor and weapon system.',
        'tactical',
      ],
      ['Combat control', 13, 'console', 'Coordinates the defensive batteries with the bridge tactical watch.', 'drill'],
      ['B deck ramp', 9, 'airlock', 'Protected passage between the command spaces and the flight deck.', 'bays'],
      ['Security office', 11, 'console', 'Monitors guarded access points into the command section.'],
      stores('Arms locker', 'the security watch’s equipment', 7),
      lock('Stbd transfer', 'the starboard bridge entrance'),
    ],
    -56,
    15,
  ),
  ...row(
    0,
    20,
    [
      ['Ready room', 9, 'table', 'The captain’s private planning space directly behind the bridge.', 'course'],
      [
        'Bridge',
        22,
        'bridge',
        'The command watch combines helm, navigation, tactical, science and communications. Enter the bridge to visit each station.',
      ],
      ['Projection', 6, 'dish', 'Drives the curved forward screen and its external camera mosaic.'],
    ],
    16,
    56,
  ),
  ...row(
    13.3,
    5,
    [
      stores('Rescue gear', 'emergency weapons and supplies'),
      ['Primary air', 8, 'plant', 'Independent air supply for the sealed bridge.'],
      ['Primary core', 9, 'rack', 'Processes the command watch’s displays and control inputs.'],
      lock('Escape lock', 'the rescue route'),
    ],
    16,
    56,
  ),
  ...row(
    -13.3,
    5,
    [
      stores('Backup gear', 'the second bridge emergency kit'),
      ['Reserve air', 8, 'plant', 'Secondary air supply in case the main loop is isolated.'],
      ['Backup core', 9, 'rack', 'Mirrors command data to keep the bridge available during a fault.'],
      lock('Rescue lock', 'the second rescue route'),
    ],
    16,
    56,
  ),
];
const decksB: Room[] = [
  ...[1, -1].flatMap((side) => {
    const bank = side === 1 ? 'Port' : 'Starboard';
    return [
      ...row(21.5 * side, 15, [
        [bank + ' maintenance', 16, 'bench', 'Ground crews inspect landing gear, engines and folded wings.', 'bays'],
        [
          bank + ' fighter bay',
          40,
          'fighter',
          'Four Eagle parking stands feed the launch locks. Launch or recall the escort wing here.',
          'wing',
        ],
        [
          bank + ' launch tubes',
          19,
          'catapult',
          'Paired forward catapults accelerate fighters clear of the bow.',
          'wing',
        ],
        [bank + ' control', 13, 'console', 'Clears catapults and confirms a clear recovery approach.', 'bays'],
      ]),
      ...row(
        6.6 * side,
        11,
        [
          [
            bank + ' lift',
            9,
            'airlock',
            'A transfer elevator moves small craft and crews between the apron and the hangar.',
          ],
          [bank + ' tow garage', 11, 'bench', 'Low-profile tractors handle unpowered craft.'],
          stores(bank + ' ordnance', 'ready stores beside the weapons lifts'),
          [
            side === 1 ? 'Medical lift' : 'Flight lab',
            10,
            side === 1 ? 'airlock' : 'bench',
            side === 1
              ? 'Gives rescue crews direct access to triage below.'
              : 'Tests flight instruments and calibrates landing sensors.',
          ],
          [bank + ' ready room', 11, 'table', 'Pilots brief together before moving through the launch locks.'],
        ],
        6,
        56,
      ),
    ];
  }),
  ...row(
    0,
    24,
    [
      [
        'Flight apron',
        14,
        'apron',
        'Two Petrel shuttles use the outer lanes. Launch or recall both from here.',
        'shuttle',
      ],
      ['Transfer locks', 8, 'airlock', 'Three pressure locks separate the exposed apron from the main hangar.'],
      [
        'Main hangar',
        32,
        'shuttle',
        'The Petrel pair stages on the apron outside the pressure locks. Direct departures and recoveries here.',
        'shuttle',
      ],
    ],
    -56,
    5,
  ),
];
function runs(...bands: Module[][]) {
  return bands.flatMap((modules, i) => row([22, 7.5, -7.5, -22][i], 13, modules));
}
export const decks: Deck[] = [
  { id: 'A', name: 'Command', color: 0x65e3ff, purpose: 'Bridge, command staff and flight direction', rooms: decksA },
  {
    id: 'B',
    name: 'Flight operations',
    color: 0xffbd66,
    purpose: 'Hangars, launch locks and recovery apron',
    rooms: decksB,
  },
  {
    id: 'C',
    name: 'Medical & science',
    color: 0x66eac1,
    purpose: 'Patient care, research and sample handling',
    rooms: runs(
      [
        ['Triage', 15, 'med', 'Incoming patients from B deck are assessed here.'],
        ['Trauma', 18, 'med', 'Stabilization beds for pressure injuries and flight casualties.'],
        ['Surgery', 15, 'med', 'Sterile operating theater with overhead diagnostic arms.'],
        ['Recovery', 25, 'med', 'Monitored beds for postoperative care.'],
        ['Pharmacy', 10, 'rack', 'Controlled storage and dispensing for the medical team.'],
      ],
      [
        ['Imaging', 14, 'dish', 'Scans and reconstructs diagnostic images.'],
        ['Infirmary', 26, 'med', 'Routine treatment and observation for the crew.'],
        ['Isolation', 14, 'med', 'Independent air and sanitation for quarantine.'],
        ['Dental', 10, 'med', 'Emergency and routine dental care.'],
        lock('Medical lock', 'the isolation ward'),
      ],
      [
        ['Observatory', 22, 'dish', 'Compares optical fixes with the system ephemeris.', 'solar'],
        ['Astrometry', 16, 'console', 'Calculates apparent positions and relative velocities.', 'speed'],
        ['Geology', 16, 'bench', 'Catalogs rock cores from survey teams.'],
        ['Clean room', 14, 'bench', 'Isolates pristine instruments from dust and humidity.'],
        stores('Sample vault', 'sealed survey specimens'),
      ],
      [
        ['Exobiology', 15, 'garden', 'Observes candidate ecosystems returned by scouts.'],
        ['Botany', 16, 'garden', 'Tracks plant health and growth cycles.'],
        ['Data lab', 18, 'console', 'Compares survey data with the ship’s astronomical catalog.', 'local'],
        ['Research library', 15, 'rack', 'Archives observations and annotated survey records.'],
        ['Science briefing', 16, 'table', 'Researchers review the next survey objective.', 'solar'],
      ],
    ),
  },
  {
    id: 'D',
    name: 'Habitation',
    color: 0xada0ff,
    purpose: 'Crew berths, recreation and provisioning',
    rooms: runs(
      [
        quarters('Pilots', 'flight crews'),
        quarters('Marines', 'the marine detachment'),
        quarters('Port berths', 'the port watch'),
        quarters('Guest cabins', 'diplomatic visitors'),
        lock('Port shelter', 'the port escape pods'),
      ],
      [
        ['Crew mess', 22, 'table', 'Communal dining and informal briefings between watches.'],
        ['Main galley', 18, 'bench', 'Produces meals for each duty rotation.'],
        stores('Cold stores', 'frozen meals and fresh produce', 13),
        ['Laundry', 10, 'plant', 'Cleans uniforms and recovers rinse water.'],
        head,
      ],
      [
        ['Training hall', 18, 'bench', 'Resistance equipment helps maintain strength on long deployments.'],
        ['Lounge', 17, 'table', 'Shared off-duty space with an external viewer.'],
        ['Simulators', 17, 'console', 'Rehearses the current flight plan without executing a burn.', 'preview'],
        ['Classroom', 14, 'table', 'Classroom instruction for the next watch.'],
        ['Personnel', 10, 'console', 'Maintains duty rosters and berth assignments.'],
      ],
      [
        quarters('Engineering berths', 'the engineering watches'),
        quarters('Science berths', 'the survey department'),
        quarters('Starboard berths', 'the starboard watch'),
        quarters('On-call cabins', 'the duty medical team'),
        lock('Stbd shelter', 'the starboard escape pods'),
      ],
    ),
  },
  {
    id: 'E',
    name: 'Logistics',
    color: 0xf8a071,
    purpose: 'Cargo, ship’s stores and fabrication',
    rooms: runs(
      [
        lock('Port freight lock', 'the port cargo collar'),
        stores('Cargo hold 1', 'oversize mission payloads', 26),
        stores('Cargo hold 2', 'general resupply pallets', 23),
        ['Cargo lift', 10, 'airlock', 'Links the cargo rail to the shuttle hangar.'],
      ],
      [
        ['Dispatch', 13, 'console', 'Coordinates unloading and station approach windows.', 'local'],
        ['Fabrication', 23, 'bench', 'Produces replacement housings and structural parts.'],
        ['Machine shop', 20, 'plant', 'Finishes precision parts for the drive and bay crews.'],
        stores('Tool crib', 'calibrated hand tools'),
      ],
      [
        ['Electronics', 18, 'bench', 'Repairs instrument cards and console assemblies.'],
        ['Suit service', 18, 'bench', 'Inspects pressure suits before exterior work.'],
        ['Inspection', 13, 'dish', 'Checks incoming goods for structural damage.'],
        stores('Parts archive', 'standard fittings and components', 20),
      ],
      [
        lock('Stbd freight lock', 'the starboard cargo collar'),
        stores('Cargo hold 3', 'sealed provisions', 22),
        stores('Cargo hold 4', 'outpost equipment', 22),
        ['Vehicle bay', 15, 'shuttle', 'Stores surface transports and their service cradles.'],
      ],
    ),
  },
  {
    id: 'F',
    name: 'Weapons',
    color: 0xff857e,
    purpose: 'Batteries, fire direction and protected magazines',
    rooms: runs(
      [
        ['Port torpedoes', 25, 'torpedo', 'Two forward tubes and one aft tube cover the port approach.', 'tactical'],
        stores('Port magazine', 'isolated torpedo reloads', 16),
        ['Port mini rails', 23, 'mini', 'Eight local mounts cover the port perimeter.', 'tactical'],
        ['Port tracking', 14, 'dish', 'Checks firing arcs against the approach corridor.', 'tactical'],
      ],
      [
        ['Quad mount 1', 15, 'quad', 'Aft port turret and its dorsal transfer shaft.', 'drill'],
        ['Quad mount 2', 15, 'quad', 'Forward port turret and its dorsal transfer shaft.', 'drill'],
        ['Gunnery control', 15, 'console', 'Coordinates the four quad mounts for a training salvo.', 'drill'],
        ['Missile launcher', 15, 'quad', 'Four launch cells connect to the dorsal doors.', 'tactical'],
      ],
      [
        ['Quad mount 3', 15, 'quad', 'Aft starboard turret and its dorsal transfer shaft.', 'drill'],
        ['Quad mount 4', 15, 'quad', 'Forward starboard turret and its dorsal transfer shaft.', 'drill'],
        ['Fire radar', 15, 'dish', 'Computes relative bearings for the tactical team.', 'tactical'],
        stores('Missile racks', 'reloads for the quad launcher', 15),
      ],
      [
        [
          'Stbd torpedoes',
          25,
          'torpedo',
          'Two forward tubes and one aft tube cover the starboard approach.',
          'tactical',
        ],
        stores('Stbd magazine', 'isolated torpedo reloads', 16),
        ['Stbd mini rails', 23, 'mini', 'Eight local mounts cover the starboard perimeter.', 'tactical'],
        ['Stbd tracking', 14, 'dish', 'Maintains a second independent tactical solution.', 'tactical'],
      ],
    ),
  },
  {
    id: 'G',
    name: 'Engineering',
    color: 0x61b3ff,
    purpose: 'Reactor plant, jump systems and propulsion',
    rooms: runs(
      [
        ['Drive 1', 17, 'plant', 'Outer port drive accelerates propellant through its stern nozzle.', 'speed'],
        ['Reactor 1', 14, 'reactor', 'Feeds the outer port drive and its radiation dome.'],
        ['Reactor 2', 14, 'reactor', 'Shares the inner port load through the cross-tie bus.'],
        ['Port exchangers', 18, 'plant', 'Move waste heat to the dorsal radiator panels.'],
      ],
      [
        ['Drive 2', 14, 'plant', 'Inner port nozzle balances the thrust axis.', 'speed'],
        ['Main engineering', 19, 'console', 'Monitors the commanded acceleration and propellant budget.', 'speed'],
        [
          'Jump core',
          24,
          'reactor',
          'Houses the experimental jump field equipment. Jump travel is outside the Sol flight simulation.',
        ],
        ['Field control', 15, 'console', 'Monitors the jump core’s isolation from the propulsion bus.'],
      ],
      [
        ['Drive 3', 14, 'plant', 'Inner starboard drive pairs with Drive 2.', 'speed'],
        ['Power routing', 19, 'console', 'Isolates faults between the four reactor buses.'],
        ['Accumulator bank', 24, 'tank', 'Buffers short peaks in electrical demand.'],
        ['Drive service', 15, 'bench', 'Inspects nozzle and propellant feed assemblies.'],
      ],
      [
        ['Drive 4', 17, 'plant', 'Outer starboard drive completes the main propulsion bank.', 'speed'],
        ['Reactor 3', 14, 'reactor', 'Supplies the starboard inner propulsion circuit.'],
        ['Reactor 4', 14, 'reactor', 'Supplies the starboard outer propulsion circuit.'],
        ['Stbd exchangers', 18, 'plant', 'Draw heat from the starboard drive coolant loop.'],
      ],
    ),
  },
  {
    id: 'H',
    name: 'Life support',
    color: 0x9eda75,
    purpose: 'Atmosphere, reserves and ventral access',
    rooms: runs(
      [
        ['Port propellant', 25, 'tank', 'Feeds both port drives and balances the central manifold.', 'speed'],
        ['Water reserve', 19, 'tank', 'Clean water storage doubles as passive radiation shielding.'],
        ['Hydroponics', 24, 'garden', 'Fresh greens and atmospheric exchange for long journeys.'],
        lock('Port EVA', 'the ventral access rail'),
      ],
      [
        ['Air processors', 20, 'plant', 'Remove carbon dioxide and distribute filtered air.'],
        ['Oxygen bank', 18, 'tank', 'Emergency oxygen storage for compartment isolation.'],
        ['Environmental control', 20, 'console', 'Monitors air recovery and compartment pressure.'],
        ['Atmosphere lab', 15, 'bench', 'Tests air quality across all eight decks.'],
      ],
      [
        ['Water recovery', 20, 'plant', 'Condenses humidity and treats gray water.'],
        ['Waste handling', 16, 'plant', 'Compacts dry waste and recovers reusable material.'],
        ['Emergency power', 19, 'reactor', 'Maintains critical loads if a main bus fails.'],
        ['Safe haven', 18, 'bunk', 'Independent emergency berths and breathing supplies.'],
      ],
      [
        ['Stbd propellant', 25, 'tank', 'Feeds the starboard motors and maneuvering system.', 'speed'],
        ['Heat sinks', 19, 'plant', 'Transfer heat from the ventral hull exchangers.'],
        ['Keel inspection', 24, 'bench', 'Access to hull reinforcement and the lower railgun tunnels.'],
        lock('Stbd EVA', 'the lower inspection passage'),
      ],
    ),
  },
];

export interface Station extends Duty {
  x: number;
  y: number;
  angle: number;
  color: number;
  code: string;
}
// The bridge looks forward along +Y. The captain sits behind helm and nav.
export const stations: Station[] = [
  {
    code: 'CO',
    name: 'Captain',
    x: 0,
    y: 0.85,
    angle: 0,
    color: 0xffbe61,
    purpose: 'The command chair overlooks the helm and the forward projection. Rehearse a plotted maneuver from here.',
    action: 'preview',
  },
  {
    code: 'HELM',
    name: 'Helm',
    x: 1.04,
    y: 3.22,
    angle: 0,
    color: 0x61e7ff,
    purpose: 'Monitor attitude, thrust and the current flight path. Open Navigation to choose a destination.',
    action: 'navigation',
  },
  {
    code: 'NAV',
    name: 'Navigation',
    x: -1.04,
    y: 3.22,
    angle: 0,
    color: 0x61e7ff,
    purpose: 'Review the planned transfer, destination and arrival window.',
    action: 'course',
  },
  {
    code: 'TAC',
    name: 'Tactical',
    x: 0,
    y: -1.53,
    angle: 0,
    color: 0xff8476,
    purpose: 'Oversee defensive ranges and the four main railgun banks.',
    action: 'tactical',
  },
  {
    code: 'SCI',
    name: 'Science',
    x: -3.24,
    y: 0.18,
    angle: 1.32,
    color: 0x73ebc2,
    purpose: 'Correlate the stellar catalog with the current system view.',
    action: 'solar',
  },
  {
    code: 'SENS',
    name: 'Sensors',
    x: -2.77,
    y: 2.06,
    angle: 0.87,
    color: 0x73ebc2,
    purpose: 'Track relative motion and the orbital neighborhood around the reference body.',
    action: 'local',
  },
  {
    code: 'ECM',
    name: 'Countermeasures',
    x: 2.77,
    y: 2.06,
    angle: -0.87,
    color: 0xff8476,
    purpose: 'Evaluate passive sensor reach and defensive coverage.',
    action: 'tactical',
  },
  {
    code: 'SYS',
    name: 'Systems',
    x: 3.24,
    y: 0.18,
    angle: -1.32,
    color: 0x66cdff,
    purpose: 'Monitor the drive, fuel reserves and changes in velocity.',
    action: 'speed',
  },
  {
    code: 'COM 1',
    name: 'Communications',
    x: 0,
    y: -3.65,
    angle: 0,
    color: 0xb6a6ff,
    purpose: 'Track the link and one-way signal delay to the selected destination.',
    action: 'navigation',
  },
  {
    code: 'COM 2',
    name: 'Port relay',
    x: -1.4,
    y: -4.65,
    angle: Math.PI,
    color: 0xb6a6ff,
    purpose: 'Route approach calls to the orbital station network.',
    action: 'local',
  },
  {
    code: 'COM 3',
    name: 'Starboard relay',
    x: 1.4,
    y: -4.65,
    angle: Math.PI,
    color: 0xb6a6ff,
    purpose: 'Monitor the long-range link to the destination system.',
    action: 'solar',
  },
  {
    code: 'AUX P',
    name: 'Port auxiliary',
    x: -3.38,
    y: -2.2,
    angle: 1.57,
    color: 0xffbe61,
    purpose: 'Coordinate recovery assignments with the flight deck.',
    action: 'bays',
  },
  {
    code: 'AUX S',
    name: 'Starboard auxiliary',
    x: 3.38,
    y: -2.2,
    angle: -1.57,
    color: 0xffbe61,
    purpose: 'Issue launch and recall orders to the Eagle wing.',
    action: 'wing',
  },
];
