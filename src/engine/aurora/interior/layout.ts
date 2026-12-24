import { apron, apronDeck, bay, slot } from '../airframes';
import { drawn, fixtures, placed, units } from '../canon';
import { missileBanks } from '../launchers';
import { driveOffsets } from '../profile';

// Principal pressure levels share the exterior hull frame. Bow +X, port +Y, up +Z.
// Values are model units. Extra headroom is reserved for holds, wells and shafts.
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
  missile: 'Ordnance',
  reactor: 'Power',
  garden: 'Biology',
  bench: 'Workshop',
  dish: 'Instruments',
} as const;
export type Fitting = keyof typeof equipment;
export type Action =
  'navigation' | 'tactical' | 'solar' | 'speed' | 'course' | 'wing' | 'shuttle' | 'drill' | 'bays' | 'preview';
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

export interface Deck {
  id: string;
  name: string;
  z: number;
  color: number;
  purpose: string;
  rooms: Room[];
}
type Compartment = [name: string, fitting: Fitting, purpose: string, action?: Action];
// Room runs terminate at physical frames, with a service gap between bulkheads.
function row(start: number, end: number, y: number, h: number, spaces: Compartment[]): Room[] {
  const pitch = (end - start) / spaces.length;
  return spaces.map(([name, fitting, purpose, action], i) => ({
    name,
    fitting,
    purpose,
    action,
    x: start + (i + 0.5) * pitch,
    y,
    w: pitch - 0.42,
    h: h - 0.42,
  }));
}
const space = (x: number, y: number, w: number, h: number, [name, fitting, purpose, action]: Compartment): Room => ({
  name,
  fitting,
  purpose,
  action,
  x,
  y,
  w,
  h,
});

// The flight level and the bridge as the B deck and A deck sheets draw
// them: see canon.ts. The main hangar ends at its forward bulkhead, the
// three locks join it to the apron, and a fighter bay lies along each side.
const [hangarLength, hangarWidth] = drawn.bDeck.mainHangar.map(units);
const bulkhead = placed(fixtures.hangarBulkhead).x;
export const hangar = { aft: bulkhead - hangarLength, fore: bulkhead, half: hangarWidth / 2 };
const [citadelLength, citadelWidth] = drawn.aDeck.citadel.map(units);
export const citadel = { x: placed(fixtures.bridge).x, length: citadelLength, width: citadelWidth };
// A deck forward is one short island: 8 m ahead of the citadel, 31 m abaft.
const [ahead, , abaft] = drawn.aDeck.frames.map(units);
export const island = {
  aft: citadel.x - citadelLength / 2 - abaft,
  fore: citadel.x + citadelLength / 2 + ahead,
  half: units(drawn.aDeck.width) / 2,
};
// A reactor stands under each radiation dome and rises through every deck
// above its own. The well around the four is open from G deck to the crown.
const [foreDome, aftDome] = fixtures.domes.map(placed);
export const well = { aft: aftDome.x - 7.7, fore: foreDome.x + 7.7, half: aftDome.y + 7.3 };
// The drive bank fills the stern abaft this frame, from D deck to A deck.
export const driveBank = -91;
// Each quad mount stands on D deck under its tunnel through the waist.
const [foreQuad, aftQuad] = fixtures.quadRails.map(placed);
const [outerStbd, innerStbd, innerPort, outerPort] = driveOffsets;

export const decks: Deck[] = [
  {
    id: 'A',
    name: 'Crown',
    z: 4.6,
    purpose: 'Bridge citadel and missile cells · aft systems galleries',
    color: 0x69e5ff,
    rooms: [
      space(citadel.x, 0, citadel.length, citadel.width, [
        'Bridge',
        'bridge',
        'An armored citadel 21 m long on the forward centerline seats the watch under the crown.',
      ]),
      ...row(72, 77, 0, 7, [
        ['Projection', 'dish', 'Drives the curved forward screen and its external camera mosaic.'],
      ]),
      ...missileBanks.map(({ x, y }, i) =>
        space(x, y, 6.6, 5, [
          i === 0 ? 'Missile launcher' : y > 0 ? 'Port missile bank' : 'Starboard missile bank',
          'missile',
          i === 0
            ? 'The original four launch cells sit between the recovery lifts. Two additional banks feed the bow doors.'
            : 'Four cold-launch cells share the ship’s 120-missile supply. Starhood fitted this bank ahead of the bridge.',
          'tactical',
        ]),
      ),
      ...row(-102, -89, 0, 17, [
        ['Damage control', 'console', 'Directs repair parties and coordinates pressure isolation.'],
      ]),
      ...row(-87, -72, 0, 17, [
        ['Environmental control', 'console', 'Monitors air recovery and compartment pressure.'],
      ]),
      ...row(-94, -49, 23, 9, [
        ['Port systems', 'console', 'Local controls for the port power bus and atmosphere loop.', 'speed'],
        ['Port exchangers', 'plant', 'Move waste heat to the dorsal radiator panels.'],
        [
          'Port lockers',
          'rack',
          'Secured racks hold flight suits and emergency supplies. Restraints lock before a maneuver.',
        ],
      ]),
      ...row(-94, -49, -23, 9, [
        ['Starboard systems', 'console', 'The backup control team monitors equipment on the starboard bus.', 'speed'],
        ['Stbd exchangers', 'plant', 'Draw heat from the starboard drive coolant loop.'],
        [
          'Stbd lockers',
          'rack',
          'Secured racks hold breathing packs and seal kits. Restraints lock before a maneuver.',
        ],
      ]),
    ],
  },
  {
    id: 'B',
    name: 'Flight gallery',
    z: 0,
    purpose: 'Main hangar, fighter bays and launch tubes · service shops aft',
    color: 0xffbb5c,
    rooms: [
      ...row(bay.aft, bay.fore, (bay.inner + bay.outer) / 2, bay.outer - bay.inner, [
        [
          'Port fighter bay',
          'fighter',
          'Two rows hold 24 folded Eagles or 20 larger interceptors. Fighters taxi forward to the launch tubes and come home down the recovery lift in the inboard wall.',
          'wing',
        ],
      ]),
      ...row(bay.aft, bay.fore, -(bay.inner + bay.outer) / 2, bay.outer - bay.inner, [
        [
          'Starboard fighter bay',
          'fighter',
          'Two rows hold 24 folded Eagles or 20 larger interceptors. Fighters taxi forward to the launch tubes and come home down the recovery lift in the inboard wall.',
          'wing',
        ],
      ]),
      ...row(bay.fore + 0.2, slot.aft, (slot.inner + slot.outer) / 2, slot.outer - slot.inner + 0.6, [
        [
          'Port launch tubes',
          'catapult',
          'Tubes 1 and 2. Each has a launch airlock at its after end and a catapult that throws a folded fighter out of its door in the bow plating.',
          'wing',
        ],
      ]),
      ...row(bay.fore + 0.2, slot.aft, -(slot.inner + slot.outer) / 2, slot.outer - slot.inner + 0.6, [
        [
          'Starboard launch tubes',
          'catapult',
          'Tubes 3 and 4. Each has a launch airlock at its after end and a catapult that throws a folded fighter out of its door in the bow plating.',
          'wing',
        ],
      ]),
      ...row(apron.aft, apron.fore, 0, 2 * apron.half, [
        [
          'Flight apron',
          'apron',
          'A recessed apron opens to space at the waist. Two Petrels flank the clear center lane to the pressure locks.',
          'shuttle',
        ],
      ]),
      ...row(apron.fore, hangar.aft, 0, 2 * hangar.half, [
        ['Transfer locks', 'airlock', 'Three pressure locks separate the exposed apron from the main hangar.'],
      ]),
      ...row(hangar.aft, hangar.fore, 0, 2 * hangar.half, [
        [
          'Main hangar',
          'shuttle',
          'A bay 149 m long behind the three pressure locks, open to the crown abaft the missile cells. The Petrels park outside on the apron. The two recovery lifts land in its forward corners.',
          'shuttle',
        ],
      ]),
      ...row(bay.fore + 0.4, 92, 3.5, 6.6, [
        ['Port control', 'console', 'Clears catapults and confirms a clear recovery approach.', 'bays'],
        ['Port ready room', 'table', 'Pilots brief together before moving through the launch locks.'],
      ]),
      ...row(bay.fore + 0.4, 92, -3.5, 6.6, [
        ['Starboard control', 'console', 'Clears catapults and confirms a clear recovery approach.', 'bays'],
        ['Starboard ready room', 'table', 'Pilots brief together before moving through the launch locks.'],
      ]),
      ...row(hangar.fore + 0.2, bay.fore, 0, 2 * bay.inner - 0.6, [
        ['Flight operations', 'console', 'Coordinates launches and recoveries with both fighter bays.', 'bays'],
      ]),
      ...row(driveBank + 1, well.aft - 1, 0, 20, [
        ['Drive service', 'bench', 'Inspects nozzle and propellant feed assemblies.'],
        ['Machine shop', 'plant', 'Finishes precision parts for the drive and bay crews.'],
      ]),
      ...row(driveBank + 0.5, -40, 23.4, 10, [
        ['Port maintenance', 'bench', 'Ground crews inspect landing gear, engines and wing mounts.', 'bays'],
        ['Port tow garage', 'bench', 'Low-profile tractors handle unpowered craft.'],
        [
          'Port ordnance',
          'rack',
          'Secured racks hold ready stores beside the weapons lifts. Restraints lock before a maneuver.',
        ],
      ]),
      ...row(driveBank + 0.5, -40, -23.4, 10, [
        ['Starboard maintenance', 'bench', 'Ground crews inspect landing gear, engines and wing mounts.', 'bays'],
        ['Starboard tow garage', 'bench', 'Low-profile tractors handle unpowered craft.'],
        [
          'Starboard ordnance',
          'rack',
          'Secured racks hold ready stores beside the weapons lifts. Restraints lock before a maneuver.',
        ],
      ]),
    ],
  },
  {
    id: 'C',
    name: 'Upper spine',
    z: -2.6,
    purpose: 'Lift machinery · watch offices · crew support',
    color: 0x68dcff,
    rooms: [
      ...row(driveBank + 1, well.aft - 1, 0, 20, [
        ['Power routing', 'console', 'Isolates faults between the four reactor buses.'],
        ['Field control', 'console', 'Monitors the jump core’s isolation from the propulsion bus.'],
      ]),
      ...row(well.fore + 0.5, -29, 0, 20, [
        ['Security office', 'console', 'Monitors guarded access points into the command section.'],
      ]),
      ...row(driveBank + 0.5, -42, 24, 12, [
        [
          'CAG quarters',
          'bunk',
          'Sleeping cabins, personal lockers and a private washroom for the commander of the air group.',
        ],
        ['CAG office', 'console', 'The air group commander assigns sorties and allocates ready aircraft.', 'wing'],
        ['Pantry', 'rack', 'Cold storage for the command galley.'],
        ['Galley', 'bench', 'Food preparation and service to the captain’s mess.'],
        ['Captain’s mess', 'table', 'A small dining room for senior staff and visiting officers.'],
      ]),
      ...row(driveBank + 0.5, -42, -24, 12, [
        [
          'Deputy CAG quarters',
          'bunk',
          'Sleeping cabins, personal lockers and a private washroom for the assistant air group commander.',
        ],
        ['Deputy CAG', 'console', 'Tracks fighter readiness and relief pilots.', 'wing'],
        ['Break room', 'table', 'Off-watch personnel eat and review the next shift assignment here.'],
        ['Washrooms', 'tank', 'Crew sanitation and water recovery feed the gray-water loop.'],
        [
          'Security chief',
          'bunk',
          'Sleeping cabins, personal lockers and a private washroom for the chief of security.',
        ],
      ]),
      ...row(-28, 8, 6, 9, [
        [
          'Command briefing',
          'table',
          'Officers review the approach and assign stations for the next maneuver.',
          'course',
        ],
        ['Intelligence', 'table', 'Analysts compare long-range observations with known tracks.', 'tactical'],
      ]),
      ...row(-28, 8, -6, 9, [
        [
          'Tactical projection',
          'dish',
          'Plots nearby bodies and the reach of each sensor and weapon system.',
          'tactical',
        ],
        ['Combat control', 'console', 'Coordinates the defensive batteries with the bridge tactical watch.', 'drill'],
      ]),
      ...row(54, 89, 5, 8, [
        [
          'Port transfer',
          'airlock',
          'A pressure seal and suit checks isolate the port bridge entrance from the main passage.',
        ],
        [
          'Captain’s quarters',
          'bunk',
          'Sleeping cabins, personal lockers and a private washroom for the commanding officer.',
        ],
        ['Ready room', 'table', 'The captain’s private planning space directly behind the bridge.', 'course'],
      ]),
      ...row(54, 89, -5, 8, [
        [
          'Stbd transfer',
          'airlock',
          'A pressure seal and suit checks isolate the starboard bridge entrance from the main passage.',
        ],
        ['XO quarters', 'bunk', 'Sleeping cabins, personal lockers and a private washroom for the executive officer.'],
        ['Flight ramp', 'airlock', 'Protected passage between the command spaces and the flight deck.', 'bays'],
      ]),
      ...row(91, 102, 0, 13, [['Observatory', 'dish', 'Compares optical fixes with the system ephemeris.', 'solar']]),
      ...row(58, 85, 15.5, 9, [
        ['Port lift', 'airlock', 'A transfer elevator moves crews and stores between the port fighter bay and the decks below.'],
        ['Medical lift', 'airlock', 'Gives rescue crews direct access to triage below.'],
      ]),
      ...row(58, 85, -15.5, 9, [
        [
          'Starboard lift',
          'airlock',
          'A transfer elevator moves crews and stores between the starboard fighter bay and the decks below.',
        ],
        ['Flight lab', 'bench', 'Tests flight instruments and calibrates landing sensors.'],
      ]),
    ],
  },
  {
    id: 'D',
    name: 'Main concourse',
    z: -5,
    purpose: 'Stern drive bank · fire control · forward sickbay',
    color: 0x6beac9,
    rooms: [
      // The quarters narrow to the stern, so the outer pair stand ahead of
      // the inner pair, as their thrust ports do.
      ...row(-106, driveBank, outerPort, 10, [
        ['Drive 1', 'plant', 'Outer port drive accelerates propellant through its stern nozzle.', 'speed'],
      ]),
      ...row(-113, driveBank, innerPort, 10, [
        ['Drive 2', 'plant', 'Inner port nozzle balances the thrust axis.', 'speed'],
      ]),
      ...row(-113, driveBank, innerStbd, 10, [
        ['Drive 3', 'plant', 'Inner starboard drive pairs with Drive 2.', 'speed'],
      ]),
      ...row(-106, driveBank, outerStbd, 10, [
        ['Drive 4', 'plant', 'Outer starboard drive completes the main propulsion bank.', 'speed'],
      ]),
      ...row(driveBank + 0.5, -42, 26.8, 9.8, [
        ['Electronics', 'bench', 'Repairs instrument cards and console assemblies.'],
        ['Tool crib', 'rack', 'Secured racks hold calibrated hand tools. Restraints lock before a maneuver.'],
        [
          'Engineering berths',
          'bunk',
          'Sleeping cabins, personal lockers and a private washroom for the engineering watches.',
        ],
        [
          'On-call cabins',
          'bunk',
          'Sleeping cabins, personal lockers and a private washroom for the duty medical team.',
        ],
      ]),
      ...row(driveBank + 0.5, -42, -26.8, 9.8, [
        [
          'Parts archive',
          'rack',
          'Secured racks hold standard fittings and components. Restraints lock before a maneuver.',
        ],
        [
          'Science berths',
          'bunk',
          'Sleeping cabins, personal lockers and a private washroom for the survey department.',
        ],
        ['Washrooms', 'tank', 'Crew sanitation and water recovery feed the gray-water loop.'],
        ['Laundry', 'plant', 'Cleans uniforms and recovers rinse water.'],
      ]),
      ...row(driveBank + 2, well.aft - 1.5, 0, 18, [
        ['Accumulator bank', 'tank', 'Buffers short peaks in electrical demand.'],
      ]),
      // The torpedo rooms lie inboard of the forward doors in the shoulders
      // of the aft ramp.
      ...row(-35, -9, 18.6, 9, [
        ['Port magazine', 'rack', 'The magazines share a load of 60 torpedoes. Restraints lock before a maneuver.'],
        [
          'Port torpedoes',
          'torpedo',
          'Two forward tubes and one aft tube cover the port approach, each behind a flush door in the armor. Blow-out panels vent the room outboard.',
          'tactical',
        ],
      ]),
      ...row(-35, -9, -18.6, 9, [
        ['Stbd magazine', 'rack', 'The magazines share a load of 60 torpedoes. Restraints lock before a maneuver.'],
        [
          'Stbd torpedoes',
          'torpedo',
          'Two forward tubes and one aft tube cover the starboard approach, each behind a flush door in the armor. Blow-out panels vent the room outboard.',
          'tactical',
        ],
      ]),
      ...row(aftQuad.x - 9, foreQuad.x + 9, aftQuad.y + 0.6, 8.6, [
        ['Quad mount 1', 'quad', 'Aft port turret and its dorsal transfer shaft.', 'drill'],
        ['Quad mount 2', 'quad', 'Forward port turret and its dorsal transfer shaft.', 'drill'],
      ]),
      ...row(aftQuad.x - 9, foreQuad.x + 9, -aftQuad.y - 0.6, 8.6, [
        ['Quad mount 3', 'quad', 'Aft starboard turret and its dorsal transfer shaft.', 'drill'],
        ['Quad mount 4', 'quad', 'Forward starboard turret and its dorsal transfer shaft.', 'drill'],
      ]),
      ...row(-37, 28, 5, 7, [
        ['Port tracking', 'dish', 'Checks firing arcs against the approach corridor.', 'tactical'],
        ['Gunnery control', 'console', 'Coordinates the four quad mounts for a training salvo.', 'drill'],
        [
          'Missile racks',
          'rack',
          'Three quad launchers draw on a common supply of 120 missiles. Restraints lock before a maneuver.',
        ],
        ['Missile ramp', 'airlock', 'Protected transfer passage to the dorsal missile bay.'],
      ]),
      ...row(-37, 28, -5, 7, [
        ['Stbd tracking', 'dish', 'Maintains a second independent tactical solution.', 'tactical'],
        ['Plasma control', 'console', 'Trains the paired bow turrets and monitors the plasma cooling loop.', 'tactical'],
        [
          'Arms locker',
          'rack',
          'Secured racks hold the security watch’s equipment. Restraints lock before a maneuver.',
        ],
        ['Dispatch', 'console', 'Coordinates unloading and station approach windows.', 'navigation'],
      ]),
      ...row(36, 92, 16, 11, [
        [
          'Medical lock',
          'airlock',
          'A pressure seal and suit checks isolate the isolation ward from the main passage.',
        ],
        ['Triage', 'med', 'Incoming patients from B deck are assessed here.'],
        ['Trauma', 'med', 'Stabilization beds for pressure injuries and flight casualties.'],
        ['Surgery', 'med', 'Sterile operating theater with overhead diagnostic arms.'],
        ['Recovery', 'med', 'Monitored beds for postoperative care.'],
      ]),
      ...row(36, 91, 5, 8, [
        ['Pharmacy', 'rack', 'Controlled storage and dispensing for the medical team.'],
        ['Imaging', 'dish', 'Scans and reconstructs diagnostic images.'],
        ['Infirmary', 'med', 'Routine treatment and observation for the crew.'],
        ['Isolation', 'med', 'Independent air and sanitation for quarantine.'],
        ['Dental', 'med', 'Emergency and routine dental care.'],
      ]),
      ...row(36, 91, -5, 8, [
        [
          'Rescue gear',
          'rack',
          'Secured racks hold emergency weapons and supplies. Restraints lock before a maneuver.',
        ],
        ['Primary air', 'plant', 'Independent air supply for the sealed bridge.'],
        ['Primary core', 'rack', 'Processes the command watch’s displays and control inputs.'],
        ['Escape lock', 'airlock', 'A pressure seal and suit checks isolate the rescue route from the main passage.'],
      ]),
      ...row(36, 91, -16, 11, [
        [
          'Backup gear',
          'rack',
          'Secured racks hold the second bridge emergency kit. Restraints lock before a maneuver.',
        ],
        ['Reserve air', 'plant', 'Secondary air supply in case the main loop is isolated.'],
        ['Backup core', 'rack', 'Mirrors command data to keep the bridge available during a fault.'],
        [
          'Rescue lock',
          'airlock',
          'A pressure seal and suit checks isolate the second rescue route from the main passage.',
        ],
      ]),
      ...row(93, 104, 0, 16, [
        ['Astrometry', 'console', 'Calculates apparent positions and relative velocities.', 'speed'],
      ]),
    ],
  },
  {
    id: 'E',
    name: 'Promenade',
    z: -7.4,
    purpose: 'Living quarters · training · laboratories · defense',
    color: 0x98caff,
    rooms: [
      ...row(-100, -44, 25, 10, [
        ['Port berths', 'bunk', 'Sleeping cabins, personal lockers and a private washroom for the port watch.'],
        ['Guest cabins', 'bunk', 'Sleeping cabins, personal lockers and a private washroom for diplomatic visitors.'],
        [
          'Port shelter',
          'airlock',
          'A pressure seal and suit checks isolate the port escape pods from the main passage.',
        ],
        ['Personnel', 'console', 'Maintains duty rosters and berth assignments.'],
      ]),
      ...row(-100, -44, -25, 10, [
        [
          'Starboard berths',
          'bunk',
          'Sleeping cabins, personal lockers and a private washroom for the starboard watch.',
        ],
        [
          'Stbd shelter',
          'airlock',
          'A pressure seal and suit checks isolate the starboard escape pods from the main passage.',
        ],
        ['Lounge', 'table', 'Shared off-duty space with an external viewer.'],
        ['Training hall', 'bench', 'Resistance equipment helps maintain strength on long deployments.'],
      ]),
      ...row(driveBank + 1.5, well.aft - 1, 0, 24, [
        ['Simulators', 'console', 'Rehearses the current flight plan without executing a burn.', 'preview'],
      ]),
      ...row(-34, 28, 11, 15, [
        ['Main galley', 'bench', 'Produces meals for each duty rotation.'],
        ['Crew mess', 'table', 'Communal dining and informal briefings between watches.'],
        [
          'Cold stores',
          'rack',
          'Secured racks hold frozen meals and fresh produce. Restraints lock before a maneuver.',
        ],
      ]),
      ...row(-34, 28, -11, 15, [
        ['Marines', 'bunk', 'Sleeping cabins, personal lockers and a private washroom for the marine detachment.'],
        ['Classroom', 'table', 'Classroom instruction for the next watch.'],
        ['Pilots', 'bunk', 'Sleeping cabins, personal lockers and a private washroom for flight crews.'],
      ]),
      ...row(29, 83, 17, 10, [
        ['Port mini rails', 'mini', 'Eight local mounts cover the port perimeter.', 'tactical'],
        ['Clean room', 'bench', 'Isolates pristine instruments from dust and humidity.'],
        ['Geology', 'bench', 'Catalogs rock cores from survey teams.'],
      ]),
      ...row(29, 83, -17, 10, [
        ['Stbd mini rails', 'mini', 'Eight local mounts cover the starboard perimeter.', 'tactical'],
        ['Science briefing', 'table', 'Researchers review the next survey objective.', 'solar'],
        ['Research library', 'rack', 'Archives observations and annotated survey records.'],
      ]),
      ...row(30, 91, 5, 10, [
        ['Exobiology', 'garden', 'Observes candidate ecosystems returned by scouts.'],
        ['Botany', 'garden', 'Tracks plant health and growth cycles.'],
      ]),
      ...row(30, 91, -5, 10, [
        ['Data lab', 'console', 'Compares survey data with the ship’s astronomical catalog.', 'navigation'],
        ['Sample vault', 'rack', 'Secured racks hold sealed survey specimens. Restraints lock before a maneuver.'],
      ]),
      ...row(93, 106, 0, 19, [['Safe haven', 'bunk', 'Independent emergency berths and breathing supplies.']]),
    ],
  },
  {
    id: 'F',
    name: 'Cargo spine',
    z: -9.8,
    purpose: 'Freight locks · cargo handling · forward vehicle bay',
    color: 0xf3bc72,
    rooms: [
      ...row(-97, -43, 24.5, 11, [
        [
          'Port EVA',
          'airlock',
          'A pressure seal and suit checks isolate the ventral access rail from the main passage.',
        ],
        [
          'Port freight lock',
          'airlock',
          'A pressure seal and suit checks isolate the port cargo collar from the main passage.',
        ],
        ['Cargo hold 1', 'rack', 'Secured racks hold oversize mission payloads. Restraints lock before a maneuver.'],
      ]),
      ...row(-97, -43, -24.5, 11, [
        [
          'Stbd EVA',
          'airlock',
          'A pressure seal and suit checks isolate the lower inspection passage from the main passage.',
        ],
        [
          'Stbd freight lock',
          'airlock',
          'A pressure seal and suit checks isolate the starboard cargo collar from the main passage.',
        ],
        ['Cargo hold 3', 'rack', 'Secured racks hold sealed provisions. Restraints lock before a maneuver.'],
      ]),
      ...row(driveBank + 1, well.aft - 1, 0, 25, [
        ['Fabrication', 'bench', 'Produces replacement housings and structural parts.'],
      ]),
      ...row(-21, 39, 9.5, 15, [
        ['Cargo hold 2', 'rack', 'Secured racks hold general resupply pallets. Restraints lock before a maneuver.'],
        ['Cargo lift', 'airlock', 'Vertical lift between the cargo rail and the shuttle service galleries.'],
      ]),
      ...row(-21, 39, -9.5, 15, [
        ['Cargo hold 4', 'rack', 'Secured racks hold outpost equipment. Restraints lock before a maneuver.'],
        ['Suit service', 'bench', 'Inspects pressure suits before exterior work.'],
      ]),
      ...row(41, 83, 0, 30, [['Vehicle bay', 'shuttle', 'Stores surface transports and their service cradles.']]),
      ...row(84, 103, 0, 18, [['Inspection', 'dish', 'Checks incoming goods for structural damage.']]),
    ],
  },
  {
    id: 'G',
    name: 'Lower machinery',
    z: -12.2,
    purpose: 'Engineering control · reactor foundations · life support',
    color: 0x60deff,
    rooms: [
      ...row(aftDome.x - 7, aftDome.x + 7, aftDome.y, 14, [
        ['Reactor 1', 'reactor', 'Feeds the outer port drive and its radiation dome.'],
      ]),
      ...row(foreDome.x - 7, foreDome.x + 7, foreDome.y, 14, [
        ['Reactor 2', 'reactor', 'Shares the inner port load through the cross-tie bus.'],
      ]),
      ...row(aftDome.x - 7, aftDome.x + 7, -aftDome.y, 14, [
        ['Reactor 4', 'reactor', 'Supplies the starboard outer propulsion circuit.'],
      ]),
      ...row(foreDome.x - 7, foreDome.x + 7, -foreDome.y, 14, [
        ['Reactor 3', 'reactor', 'Supplies the starboard inner propulsion circuit.'],
      ]),
      ...row(driveBank + 2.5, well.aft - 1, 0, 23, [
        [
          'Main engineering',
          'console',
          'Oversee all four reactors and the propellant lines leading to the stern drives from the control deck between them. Select a reactor or drive to inspect its service platforms.',
          'speed',
        ],
      ]),
      ...row(-33, -10, 0, 26, [
        [
          'Jump core',
          'reactor',
          'Synchronizes the two field generators. Open ship systems to charge the banks and run a jump test.',
        ],
      ]),
      ...row(-92, -54, 23, 10, [
        ['Port propellant', 'tank', 'Feeds both port drives and balances the central manifold.', 'speed'],
        ['Air processors', 'plant', 'Remove carbon dioxide and distribute filtered air.'],
      ]),
      ...row(-92, -54, -23, 10, [
        ['Stbd propellant', 'tank', 'Feeds the starboard motors and maneuvering system.', 'speed'],
        ['Water recovery', 'plant', 'Condenses humidity and treats gray water.'],
      ]),
      ...row(-8, 40, 0, 22, [
        ['Water reserve', 'tank', 'Clean water storage doubles as passive radiation shielding.'],
        ['Hydroponics', 'garden', 'Fresh greens and atmospheric exchange for long journeys.'],
      ]),
      ...row(41, 72, 0, 16, [
        ['Atmosphere lab', 'bench', 'Samples air returning from the crew spaces and flight bays.'],
      ]),
    ],
  },
  {
    id: 'H',
    name: 'Keel',
    z: -14.6,
    purpose: 'Emergency systems · storage · belly access',
    color: 0xa2d889,
    rooms: [
      ...row(-91, -51, 0, 25, [
        ['Oxygen bank', 'tank', 'Emergency oxygen storage for compartment isolation.'],
        ['Emergency power', 'reactor', 'Maintains critical loads if a main bus fails.'],
      ]),
      ...row(-48, -13, 0, 21, [
        ['Heat sinks', 'plant', 'Transfer heat from the ventral hull exchangers.'],
        ['Waste handling', 'plant', 'Compacts dry waste and recovers reusable material.'],
      ]),
      ...row(-11, 27, 0, 14, [
        ['Keel inspection', 'bench', 'Access to hull reinforcement and the lower railgun tunnels.'],
      ]),
    ],
  },
];
export const isHighBay = (r: Room) => r.fitting === 'apron' || r.name === 'Main hangar' || r.name === 'Transfer locks';
// The apron stands on its own plate in the notch, outside the pressure hull.
export const roomFloor = (d: Deck, r: Room) => (r.fitting === 'apron' ? apronDeck : d.z);
export const engineRoom = (r: Room) => r.name === 'Main engineering' || /^Reactor [1-4]$|^Drive [1-4]$/.test(r.name);
export const engineSpaces = decks.flatMap((deck, i) =>
  deck.rooms.flatMap((room, j) => (engineRoom(room) ? [{ room, deck: i, index: j }] : [])),
);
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
    action: 'navigation',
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
    purpose: 'Manage the power grid, isolate damaged systems and dispatch a repair team.',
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
    action: 'navigation',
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
    purpose: 'Issue launch and recall orders to the fighter wing.',
    action: 'wing',
  },
];
