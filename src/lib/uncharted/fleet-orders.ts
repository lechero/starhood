import type { GoodsId, TownId } from './types';

type Lot = [goods: GoodsId, unit: number, pods: number];
type Assignment = [title: string, brief: string, goods: GoodsId, pods: number, party?: 'engineers' | 'survey' | 'officer'];
export interface Duty {
  stock: Lot[];
  wants: Lot[];
  workshop?: { rate: number; ceiling: number };
  work: [local: Assignment, crossing: Assignment];
  destination?: TownId;
  pitch: string;
}

// Orders are from the visitor's perspective. Each ship has its own limited
// supply and demand, even when two ships have the same duty.
export const duties: Record<string, Duty> = {
  command: {
    stock: [['machinery', 168, 5], ['metals', 129, 6]],
    wants: [['food', 122, 8], ['propellant', 105, 6]],
    workshop: { rate: 11, ceiling: 0.8 },
    work: [
      ['Escort the relief officer', 'My relief officer has missed two shuttles. Can you get them and the watch recorder to the station?', 'machinery', 1, 'officer'],
      ['Replace the orbital guard’s rangefinders', 'The other watch is flying blind on one flank. Take these new rangefinders across before their next drill.', 'machinery', 6],
    ],
    pitch: 'We’ve got parts to spare. I need fresh stores before the next watch takes the line.',
  },
  citadel: {
    stock: [['metals', 117, 9], ['machinery', 174, 4]],
    wants: [['pgm', 2480, 2], ['ice', 205, 8]],
    workshop: { rate: 10, ceiling: 0.9 },
    work: [
      ['Return the cracked armour plates', 'Our inspection turned up hairline cracks. The station foundry wants the plates back in one piece.', 'metals', 6],
      ['Take the armourers to the lunar slips', 'Two of my best armourers have a date with a lunar dry dock. Their crates travel with them.', 'metals', 4, 'engineers'],
    ],
    pitch: 'Our forges are running warm. Bring ice for the cooling loops or platinum for the firing contacts.',
  },
  cruiser: {
    stock: [['propellant', 89, 8], ['machinery', 177, 6]],
    wants: [['metals', 165, 6], ['food', 132, 7]],
    workshop: { rate: 12, ceiling: 0.65 },
    work: [
      ['Deliver the gunnery recorder', 'A shot went wide on the range. Get these recorders to the inquiry before the next exercise.', 'machinery', 2],
      ['Carry sealed plasma cells', 'The patrol on the other side needs fresh cells. Keep the seals intact and the crates well clear of heat.', 'propellant', 8],
    ],
    pitch: 'We stripped a reserve launch for parts. The mess would trade the lot for fresh food.',
  },
  watch: {
    stock: [['machinery', 156, 3], ['food', 94, 4]],
    wants: [['metals', 169, 5], ['propellant', 112, 6]],
    work: [
      ['Take the damaged sensor array ashore', 'That gap on the display is a dead panel. The instrument shop wants to see exactly what hit it.', 'machinery', 3],
      ['Deliver the far-side listening buoys', 'The far-side team has a launch window coming up. I need these five buoys there before it closes.', 'machinery', 5],
    ],
    pitch: 'We need clean metal for the sensor sail. The spare receivers are yours if you have room.',
  },
  tender: {
    stock: [['propellant', 65, 12], ['ice', 99, 9]],
    wants: [['machinery', 225, 7], ['food', 125, 9]],
    workshop: { rate: 9, ceiling: 1 },
    work: [
      ['Restock the rescue launches', 'Two rescue launches came back on vapour. Can you run these flasks down to their crews?', 'propellant', 5],
      ['Carry reserve flasks across the Moon lane', 'The next convoy has drawn down its reserve. Take ten sealed flasks across and get the dockmaster’s signature.', 'propellant', 10],
    ],
    pitch: 'These flasks are sealed freight. If you want fuel in your own tank, ask for a fuel transfer.',
  },
  mining: {
    stock: [['iron-nickel', 189, 10], ['ice', 87, 8]],
    wants: [['machinery', 258, 8], ['food', 144, 10]],
    workshop: { rate: 7, ceiling: 1 },
    work: [
      ['Bring the assay cores to the lab', 'We struck a seam that fooled both scanners. Run these four cores to the lab and let them settle the bet.', 'iron-nickel', 4],
      ['Move the cutter crew and their samples', 'Two cutters found a curious vein. Can you take them and their samples to the lunar assay office?', 'iron-nickel', 7, 'engineers'],
    ],
    pitch: 'Fresh off the cutter this shift. We’re short of drill heads and anything green the crew can eat.',
  },
  scout: {
    stock: [['food', 86, 4], ['propellant', 72, 4]],
    wants: [['ice', 211, 3], ['machinery', 239, 3]],
    work: [
      ['Bring the mapping crew home', 'My cabin seats two. Three surveyors and their rocks need a lift back to the station. See my problem?', 'basalt', 2, 'survey'],
      ['Rush the crater samples to the survey office', 'These four cores show the same impact from different angles. The survey team across the lane wants the whole set.', 'basalt', 4],
    ],
    pitch: 'Two seats and a tiny locker. I can swap a few pods before we head out again.',
  },
  research: {
    stock: [['hydrate', 108, 6], ['food', 79, 5]],
    wants: [['basalt', 112, 5], ['ice', 214, 4]],
    work: [
      ['Take the seed vault ashore', 'Our seedlings have outgrown the lab. The station nursery has three beds waiting for them.', 'food', 3],
      ['Deliver frozen cultures to the lunar lab', 'The cultures are ready for a lunar trial. Give my survey team a berth and keep the sample cases cold.', 'hydrate', 5, 'survey'],
    ],
    pitch: 'Our greenhouse can spare a harvest. I’ll pay for clean ice or a few pods of untouched basalt.',
  },
  // Phobos supplies the belt with food and filters grown on the same racks.
  verdancy: {
    stock: [['food', 68, 12], ['filters', 84, 9]],
    wants: [['machinery', 319, 5], ['ice', 158, 10]],
    work: [
      ['Save the root stock', 'A leak has flooded the seed beds. Take these trays and two growers down to the Phobos nursery.', 'food', 4, 'engineers'],
      ['Fresh greens for the ice crews', 'The soup counter on Ceres paid in advance for a whole crop. Keep the roots wet until you arrive.', 'food', 17],
    ],
    destination: 'occator',
    pitch: 'Take the greens or the filters. I’ll pay for clean ice and a pump that can run through the night.',
  },
  riveter: {
    stock: [['machinery', 258, 6], ['filters', 92, 8]],
    wants: [['food', 99, 7], ['cells', 208, 6]],
    workshop: { rate: 8, ceiling: 1 },
    work: [
      ['Bring the yard crane back online', 'The main hoist has eaten its gears. Get these replacements to the yard before the next liner comes in.', 'machinery', 4],
      ['Refit the ice hall vents', 'Occator has ice dust in the lunch hall. My fitters have measured every vent and cut the filters to size.', 'filters', 12, 'engineers'],
    ],
    destination: 'occator',
    pitch: 'I can spare pumps and filters. My crew wants a hot dinner and my cranes need charged cells.',
  },
  brinicle: {
    stock: [['ice', 55, 14], ['hydrate', 72, 10]],
    wants: [['filters', 222, 6], ['food', 241, 7]],
    workshop: { rate: 10, ceiling: 0.7 },
    work: [
      ['Settle the ice weight', 'The scales on deck and in the hall disagree. Take my surveyors and a sealed weight to Occator.', 'ice', 5, 'survey'],
      ['Water the Phobos farms', 'The farms have one reservoir left. Take this clean cut straight to the yard. They’ll pipe it down from there.', 'ice', 18],
    ],
    destination: 'phobos-yard',
    pitch: 'Clear ice up front, mineral ice aft. Filters for the saws and food for the crew will buy you either.',
  },
  thawline: {
    stock: [['filters', 177, 6], ['ice', 66, 12]],
    wants: [['hydrate', 99, 9], ['cells', 244, 5]],
    workshop: { rate: 11, ceiling: 1 },
    work: [
      ['Restart the cold store', 'We have a good seal again. Bring these charged cells to the freezer crew and get the inspector there with them.', 'cells', 3, 'officer'],
      ['Test the lunar water line', 'The lunar fuel works wants to try our mineral ice. Two technicians are going along to see how much water they get.', 'hydrate', 13, 'engineers'],
    ],
    destination: 'shackleton',
    pitch: 'Spare filters came in with the last convoy. I need ore for the heaters and cells for a long tow.',
  },
  aureole: {
    stock: [['propellant', 68, 10], ['filters', 91, 6]],
    wants: [['ceramics', 246, 8], ['optics', 271, 4]],
    work: [
      ['Trace the yellow band', 'Three weather readers need a lift back to the raft. They’ve trapped samples in these scrubbers.', 'filters', 3, 'survey'],
      ['Fill the Mars convoy reserve', 'The last balloon train made double its quota. Get these flasks to the Phobos convoy office.', 'propellant', 17],
    ],
    destination: 'phobos-yard',
    pitch: 'Fresh gas and scrubber packs for sale. I need clear lenses and a new layer of tiles before we skim again.',
  },
  'lee-shore': {
    stock: [['ceramics', 195, 5], ['filters', 99, 7]],
    wants: [['propellant', 98, 9], ['metals', 209, 6]],
    workshop: { rate: 13, ceiling: 1 },
    work: [
      ['Mend the mooring ring', 'The west tether tore a strip off its mooring. Take two riggers and a coil of wire down to Ishtar.', 'metals', 4, 'engineers'],
      ['Clear the furnace air', 'The foundry has smoke in the changing rooms. Send our new scrubber packs to the night shift on Mercury.', 'filters', 16],
    ],
    destination: 'terminator',
    pitch: 'We have tiles left from a refit. I’ll trade for metal cable or propellant to get my crew back down.',
  },
  annealer: {
    stock: [['ceramics', 97, 12], ['optics', 152, 6]],
    wants: [['metals', 122, 8], ['filters', 205, 5]],
    work: [
      ['Find the warped mirror', 'The beam split in two this morning. The foundry has a bench large enough to test these mirrors.', 'optics', 3],
      ['Glaze the skimmer fleet', 'Ishtar has skimmers grounded with bare bellies. Take the tiles across and give my two glaziers a lift.', 'ceramics', 12, 'engineers'],
    ],
    destination: 'ishtar',
    pitch: 'The last firing gave us good lenses and tiles. I’m buying metal for the frames and filters for the ash.',
  },
  penumbra: {
    stock: [['metals', 101, 9], ['ceramics', 110, 8]],
    wants: [['optics', 198, 4], ['cells', 229, 6]],
    workshop: { rate: 10, ceiling: 1 },
    work: [
      ['Patch the walking foundry', 'A panel cracked on the sunward crawler. Its driver is here to guide you to the right loading platform.', 'ceramics', 5, 'officer'],
      ['Brace the balloon piers', 'The co-op ordered light spars for its landing piers. Ishtar needs them before the next wind shift.', 'metals', 17],
    ],
    destination: 'ishtar',
    pitch: 'I can spare shield plates and heat tiles. I’ll take cells for the screen motors and optics for the sun trackers.',
  },
  talus: {
    stock: [['basalt', 28, 14], ['ceramics', 109, 9]],
    wants: [['metals', 148, 7], ['filters', 239, 8]],
    workshop: { rate: 9, ceiling: 0.75 },
    work: [
      ['Check the quarry face', 'That whole wall rang like a bell. Take the survey crew and their samples to the registrar at the Works.', 'basalt', 4, 'survey'],
      ['Line the breakers’ dock', 'The cutters on Pallas burned right through the dock floor. They’ve ordered our heaviest tiles.', 'ceramics', 17],
    ],
    destination: 'pallas-freehold',
    pitch: 'Raw stone or fired tiles, your choice. We need new crusher teeth and a clean set of dust filters.',
  },
  capstan: {
    stock: [['metals', 121, 10], ['filters', 178, 5]],
    wants: [['basalt', 53, 12], ['cells', 249, 7]],
    workshop: { rate: 8, ceiling: 1 },
    work: [
      ['Balance the shaft lift', 'We cut a new counterweight for the main lift. Get it to the Works before the change of shift.', 'basalt', 6],
      ['String the Freehold cranes', 'Pallas has two idle cranes. My riggers can put them back to work if you carry the cable.', 'metals', 13, 'engineers'],
    ],
    destination: 'pallas-freehold',
    pitch: 'Steel rope and spare filters on deck. I’ll pay for counterweights and charged winch cells.',
  },
  lodestone: {
    stock: [['iron-nickel', 116, 12], ['cells', 136, 8]],
    wants: [['optics', 343, 4], ['ice', 158, 8]],
    workshop: { rate: 12, ceiling: 0.8 },
    work: [
      ['Calibrate the weigh house', 'The weighmaster wants a blind test. Take six identical bars to Psyche Deep and leave the seals alone.', 'iron-nickel', 6],
      ['Cast new slip rails', 'Phobos has worn a groove in the launch rails. They need a clean batch of nickel ore for the new castings.', 'iron-nickel', 18],
    ],
    destination: 'phobos-yard',
    pitch: 'Nickel straight from the drums or pressed into cells. We need ice to cool the bearings and lenses to line them up.',
  },
  lamplighter: {
    stock: [['optics', 277, 4], ['cells', 150, 6]],
    wants: [['iron-nickel', 147, 9], ['filters', 259, 7]],
    workshop: { rate: 14, ceiling: 1 },
    work: [
      ['Relight the shaft head', 'Our last beacon went dark. The rescue watch needs fresh lenses and a pilot to set the beam.', 'optics', 2, 'officer'],
      ['Keep the ice beacons lit', 'Three beacons on the Ceres approach are fading. Take our battery crew and the replacement cells to Occator.', 'cells', 13, 'engineers'],
    ],
    destination: 'occator',
    pitch: 'Beacon glass and power cells for sale. We’re short of clean filters and nickel for patching hulls.',
  },
  jackdaw: {
    stock: [['optics', 221, 5], ['machinery', 281, 7]],
    wants: [['propellant', 186, 8], ['ceramics', 258, 5]],
    work: [
      ['Identify the lost tug', 'A salvage crew found these cameras still recording. Bring them and the crew to the Freehold for a viewing.', 'optics', 3, 'survey'],
      ['Restart the quarry crusher', 'We pulled two good gearboxes from a derelict. The Works will take the lot, right down to the last bolt.', 'machinery', 17],
    ],
    destination: 'rheasilvia',
    pitch: 'Everything on this rack has passed a bench test. I need fuel for the cutter and tiles for the torch bay.',
  },
  'spare-hand': {
    stock: [['propellant', 154, 9], ['machinery', 298, 6]],
    wants: [['optics', 294, 4], ['cells', 267, 7]],
    workshop: { rate: 9, ceiling: 1 },
    work: [
      ['Return a borrowed generator', 'The floor dealer wants his generator back before the auction. I promised him a working one.', 'machinery', 3],
      ['Fuel the quarry tugs', 'Vesta has barges waiting in line for a tow. Take these recovered flasks and my two pump hands to the Works.', 'propellant', 13, 'engineers'],
    ],
    destination: 'rheasilvia',
    pitch: 'Rebuilt machines and reclaimed fuel. Bring me intact glass or cells that still hold a charge.',
  },
};
