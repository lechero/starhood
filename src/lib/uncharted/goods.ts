import { credit, haggle } from './crew';
import { isFarTown, nearTownIds } from './far-ports';
import { tankBy } from './fuel-market';
import { swingOn } from './market';
import { book, short } from './money';
import { landed } from './powers-signed';
import { sheet } from './upgrades';
import { cr, did, no, dayOf, DAY, type Did, type Game, type GoodsId, type Lot, type TownId } from './types';
import { towns } from './towns';
import { afterDeal, answer, say } from './words';

// Buy low at one port and sell high at another, by the pod. One scale for the
// whole page: a pod is 50 kg, a price is credits for a pod.

export const goodsNames: Record<GoodsId, string> = {
  machinery: 'Machinery',
  food: 'Food',
  propellant: 'Propellant',
  ice: 'Water ice',
  metals: 'Metals',
  hydrate: 'Hydrated ore',
  'iron-nickel': 'Iron-nickel',
  basalt: 'Basalt',
  pgm: 'Platinum group',
  optics: 'Optics',
  electronics: 'Electronics',
  ceramics: 'Heat tiles',
  filters: 'Air filters',
  cells: 'Power cells',
  ammonia: 'Ammonia salts',
  tar: 'Carbon tar',
  cobalt: 'Cobalt',
  pallasite: 'Pallasite',
  deuterium: 'Heavy ice',
  glass: 'Glass',
  plastics: 'Plastics',
  alloy: 'Hard alloy',
  sheet: 'Solar sheet',
  bits: 'Drill heads',
  medicine: 'Medicine',
  sections: 'Hull sections',
  drones: 'Work drones',
  helium3: 'Helium-3',
  nitrogen: 'Nitrogen ice',
  tholin: 'Tholins',
  'comet-ice': 'First ice',
  ilmenite: 'Ilmenite',
  sulfur: 'Sulfur',
  methane: 'Liquid methane',
  oxygen: 'Liquid oxygen',
  'reactor-fuel': 'Fuel pellets',
  titanium: 'Titanium',
  silicon: 'Silicon',
};
/** What is made of what other plants made. Nobody but a company has it, so no lift and no station order asks a captain for it. */
export const plantGoods: readonly GoodsId[] = ['glass', 'plastics', 'alloy', 'sheet', 'bits', 'medicine', 'sections', 'drones', 'titanium', 'silicon'];
/** What a refinery makes beside propellant, and the gas some of them run on. Nobody sells it, so nobody but a company has it either. */
export const fuelGoods: readonly GoodsId[] = ['oxygen', 'reactor-fuel', 'methane'];
/** What only the worlds beyond the belt have. Nobody expects it from the next ship in, so no lift and no station order asks for it either. */
export const farGoods: readonly GoodsId[] = ['helium3', 'nitrogen', 'tholin', 'comet-ice'];
/** What the ground of a moon has, and no rock of the belt. A company digs it, so nobody asks a captain for it. */
export const moonGoods: readonly GoodsId[] = ['ilmenite', 'sulfur', 'methane'];
/** What a port buys from anybody: its lifts and its orders are drawn from this. */
export const commonWants = (town: TownId) => towns[town].wants.filter((goods) => ![plantGoods, farGoods, moonGoods, fuelGoods].some((list) => list.includes(goods)) && !(goods === 'propellant' && town === 'pluto'));

/** What a pod is worth at each exchange on a quiet day, with the reason in a word. */
export const prices: Record<TownId, Partial<Record<GoodsId, [price: number, why: string]>>> = {
  highport: {
    machinery: [180, 'made here'],
    food: [80, 'grown below'],
    ice: [190, 'the ring drinks'],
    metals: [150, 'the yards'],
    'iron-nickel': [320, 'the yards'],
    pgm: [2_400, 'the electronics works'],
    optics: [180, 'precision glassworks'],
    electronics: [560, 'chips cut on the ring'],
    filters: [146, 'the ring breathes'],
    ceramics: [198, 'reentry shields'],
    tar: [205, 'plastics and seals'],
    cobalt: [640, 'the battery works'],
    pallasite: [2_050, 'the jewellers'],
    deuterium: [5_400, 'the reactors'],
    sheet: [620, 'the ring wants light'],
    sections: [840, 'the yards'],
    alloy: [270, 'the tool rooms'],
    plastics: [260, 'a million cups'],
    helium3: [2_000, 'the fusion works'],
    nitrogen: [1_950, 'the ring leaks air'],
    tholin: [1_020, 'dyes, drugs and paint'],
    'comet-ice': [7_200, 'older than any world'],
    ilmenite: [165, 'titanium for the yards'],
    sulfur: [130, 'the farms below'],
    methane: [150, 'the lifters burn it'],
    oxygen: [140, 'the ring breathes'],
    'reactor-fuel': [5_000, 'the fusion works'],
    titanium: [430, 'hulls, and hips'],
    silicon: [290, 'the chip works'],
  },
  shackleton: {
    propellant: [60, 'made here'],
    metals: [110, 'smelted here'],
    machinery: [240, 'the slips'],
    food: [120, 'nothing grows'],
    hydrate: [210, 'the fuel works'],
    basalt: [85, 'the builders'],
    cells: [128, 'solar farms'],
    optics: [206, 'polar observatories'],
    electronics: [630, 'the slips’ controls'],
    filters: [169, 'dust in the locks'],
    ammonia: [150, 'the domes grow beans'],
    cobalt: [560, 'the cell works'],
    deuterium: [4_700, 'the reactor school'],
    sheet: [580, 'solar farms'],
    bits: [560, 'ice shafts at the pole'],
    sections: [870, 'the slips'],
    drones: [700, 'the slips are short-handed'],
    glass: [140, 'domes'],
    helium3: [1_850, 'the reactor school'],
    nitrogen: [2_050, 'air for the domes'],
    tholin: [940, 'the plastics lab'],
    'comet-ice': [6_800, 'the institute'],
    ilmenite: [96, 'oxygen and titanium'],
    sulfur: [155, 'concrete without water'],
    oxygen: [95, 'the domes breathe'],
    'reactor-fuel': [4_700, 'the reactor school'],
    titanium: [455, 'light hulls'],
    silicon: [300, 'solar farms'],
  },
  'phobos-yard': {
    food: [70, 'the farms of Mars'],
    machinery: [300, 'the yards'],
    propellant: [200, 'ships bound out'],
    ice: [150, 'the farms'],
    metals: [240, 'the slips'],
    'iron-nickel': [280, 'the slips'],
    filters: [88, 'grown fibre membranes'],
    cells: [197, 'yard cranes'],
    ceramics: [207, 'atmospheric landers'],
    optics: [250, 'the survey office'],
    electronics: [710, 'the farms steer themselves'],
    ammonia: [175, 'feeds the farms of Mars'],
    tar: [190, 'hoses and seals'],
    cobalt: [600, 'turbine blades'],
    pallasite: [1_400, 'the medal makers'],
    deuterium: [4_300, 'the long-haul drives'],
    sheet: [600, 'weak sun on Mars'],
    medicine: [1_350, 'towns without a clinic'],
    sections: [910, 'the slips'],
    drones: [740, 'the farms'],
    glass: [145, 'greenhouses'],
    plastics: [250, 'pipes for the farms'],
    helium3: [1_800, 'the long-haul drives'],
    nitrogen: [2_200, 'four parts in five of air'],
    tholin: [980, 'black soil for the farms'],
    ilmenite: [175, 'the slips'],
    sulfur: [210, 'concrete and fertilizer'],
    methane: [160, 'the landers burn it'],
    oxygen: [120, 'landers burn it'],
    'reactor-fuel': [5_200, 'the long-haul drives'],
    titanium: [480, 'landers'],
    silicon: [320, 'panels for the farms'],
  },
  occator: {
    ice: [60, 'cut below'],
    hydrate: [75, 'cut below'],
    machinery: [340, 'nothing is made here'],
    food: [230, 'every meal came a long way'],
    'iron-nickel': [150, 'for the trip in'],
    basalt: [40, 'ballast'],
    pgm: [1_100, 'for the trip in'],
    optics: [310, 'rock hunters want eyes'],
    electronics: [825, 'every rig needs a brain'],
    cells: [228, 'the freezer banks'],
    filters: [212, 'ice dust'],
    ammonia: [70, 'the brine works'],
    tar: [95, 'the filter plant'],
    cobalt: [300, 'the cell plant'],
    pallasite: [850, 'for the trip in'],
    deuterium: [2_700, 'the separators'],
    sheet: [660, 'the sun is far'],
    bits: [690, 'every rock wears them out'],
    medicine: [1_500, 'nobody grows it here'],
    drones: [840, 'hands are scarce'],
    glass: [125, 'every window came by ship'],
    plastics: [200, 'hoses crack in the cold'],
    alloy: [290, 'the rig fitters'],
    helium3: [1_650, 'for the trip in'],
    nitrogen: [1_900, 'air for the long hall'],
    tholin: [610, 'the chemists'],
    'comet-ice': [4_600, 'they bottle it'],
    ilmenite: [120, 'air for the long hall'],
    sulfur: [150, 'the cell plant'],
    methane: [115, 'the chemists'],
    oxygen: [60, 'the long hall breathes'],
    titanium: [530, 'the rig fitters'],
    silicon: [340, 'the cell plant'],
  },
  ishtar: {
    propellant: [70, 'distilled from the air'],
    machinery: [260, 'nothing is built on a raft'],
    food: [130, 'no ground to grow on'],
    ice: [200, 'water is weight'],
    metals: [190, 'the raft grows'],
    filters: [95, 'scrubber workshops'],
    ceramics: [230, 'skimmer shields'],
    optics: [252, 'weather cameras'],
    electronics: [690, 'acid eats the boards'],
    ammonia: [165, 'the hanging gardens'],
    tar: [215, 'the raft leaks'],
    sheet: [560, 'light, so it can fly'],
    medicine: [1_400, 'acid lungs'],
    sections: [890, 'the raft grows'],
    plastics: [130, 'spun from the clouds'],
    glass: [150, 'acid leaves glass alone'],
    tholin: [1_060, 'the still makes drugs of it'],
    oxygen: [125, 'the raft breathes'],
    titanium: [490, 'acid cannot touch it'],
  },
  terminator: {
    metals: [95, 'smelted on the spot'],
    'iron-nickel': [340, 'the furnaces never stop'],
    hydrate: [220, 'water for the works'],
    basalt: [100, 'furnace lining'],
    pgm: [2_500, 'refined here'],
    food: [150, 'far from any farm'],
    ice: [210, 'nothing stays frozen'],
    machinery: [270, 'the heat eats it'],
    ceramics: [102, 'solar kilns'],
    optics: [156, 'annealed in shadow'],
    electronics: [670, 'heat cooks the boards'],
    cells: [214, 'night shifts'],
    filters: [187, 'foundry fumes'],
    tar: [180, 'electrodes'],
    cobalt: [660, 'hard steel'],
    pallasite: [1_250, 'the olivine ovens'],
    deuterium: [4_100, 'the night reactor'],
    bits: [620, 'hard rock'],
    drones: [860, 'nobody works in that heat'],
    alloy: [280, 'furnace doors'],
    helium3: [1_950, 'the night reactor'],
    oxygen: [160, 'the furnaces breathe first'],
    'reactor-fuel': [4_900, 'the night reactor'],
    titanium: [345, 'from a slag heap'],
    silicon: [330, 'panels by the acre'],
    ilmenite: [95, 'the slag heap'],
  },
  rheasilvia: {
    metals: [120, 'refined below'],
    basalt: [30, 'spoil from the shafts'],
    food: [240, 'three shifts eat'],
    machinery: [350, 'the works wear it out'],
    ice: [110, 'no ice on Vesta'],
    propellant: [230, 'ore ships bound in'],
    'iron-nickel': [170, 'the refinery'],
    pgm: [1_200, 'for the trip in'],
    electronics: [840, 'the refinery runs itself'],
    ceramics: [116, 'fired basalt'],
    cells: [232, 'the quarry winches'],
    filters: [214, 'the crushers'],
    tar: [120, 'belts and seals'],
    cobalt: [330, 'the smelter'],
    pallasite: [900, 'for the trip in'],
    glass: [65, 'basalt, twice melted'],
    sheet: [700, 'the works want light'],
    bits: [760, 'three shifts of drills'],
    medicine: [1_480, 'nine hundred miners'],
    drones: [880, 'cheaper than a fourth shift'],
    plastics: [215, 'belts for the crushers'],
    sulfur: [180, 'belts for the crushers'],
    oxygen: [130, 'three shifts breathe'],
    titanium: [550, 'crusher jaws'],
  },
  'psyche-deep': {
    'iron-nickel': [120, 'the whole world is ore'],
    food: [270, 'the end of every lane'],
    machinery: [380, 'the shafts break it'],
    ice: [140, 'a world of metal'],
    propellant: [260, 'nobody makes it here'],
    pgm: [1_150, 'for the trip in'],
    cells: [142, 'nickel electrodes'],
    optics: [322, 'shaft alignment'],
    electronics: [890, 'the last spares on the lane'],
    filters: [242, 'metal dust'],
    cobalt: [310, 'nickel cobalt cells'],
    tar: [140, 'the shafts leak'],
    alloy: [200, 'nickel and cobalt'],
    sheet: [740, 'so far from the sun'],
    bits: [820, 'a world of metal'],
    medicine: [1_650, 'the last doctor left'],
    drones: [940, 'nobody goes down there'],
    glass: [150, 'the end of every lane'],
    plastics: [230, 'the shafts leak'],
    oxygen: [170, 'metal all round, no air'],
    'reactor-fuel': [5_300, 'light for the shafts'],
    titanium: [570, 'a cage that lasts'],
  },
  // The black market: no papers, so dearer to buy and better to sell.
  'pallas-freehold': {
    machinery: [320, 'no papers'],
    food: [190, 'no papers'],
    propellant: [160, 'no papers'],
    ice: [120, 'no questions'],
    hydrate: [150, 'no questions'],
    'iron-nickel': [230, 'no questions'],
    basalt: [70, 'no questions'],
    pgm: [1_500, 'no questions'],
    metals: [230, 'no questions'],
    optics: [262, 'salvaged lenses'],
    electronics: [870, 'no questions'],
    cells: [255, 'no questions'],
    ceramics: [245, 'no questions'],
    ammonia: [110, 'no questions'],
    tar: [135, 'no questions'],
    cobalt: [420, 'no questions'],
    pallasite: [1_300, 'no questions'],
    deuterium: [3_300, 'no questions'],
    bits: [740, 'no questions'],
    medicine: [1_600, 'no questions'],
    sections: [960, 'no questions'],
    drones: [900, 'no questions'],
    glass: [130, 'no questions'],
    plastics: [210, 'no questions'],
    alloy: [320, 'no questions'],
    helium3: [1_750, 'no questions'],
    tholin: [1_100, 'no questions'],
    'comet-ice': [7_000, 'no questions'],
    oxygen: [125, 'no questions'],
    'reactor-fuel': [5_100, 'no questions'],
    titanium: [560, 'no questions'],
    silicon: [350, 'no questions'],
  },
  // Beyond the belt: what the trip in costs is what the trip out pays, by the day.
  callisto: {
    propellant: [75, 'cut and cracked here'],
    ice: [65, 'the whole moon'],
    helium3: [1_320, 'landed from Saturn'],
    food: [480, 'four moons eat here'],
    machinery: [610, 'the cold breaks it'],
    electronics: [1_010, 'the belts eat the boards'],
    metals: [500, 'a moon of ice and gravel'],
    optics: [590, 'everybody watches Jupiter'],
    filters: [490, 'four moons breathe'],
    cells: [540, 'the sun is weak here'],
    ceramics: [500, 'skimmer shields'],
    medicine: [1_950, 'too many hours near Io'],
    sections: [1_320, 'shelters are double here'],
    drones: [1_240, 'they go where people may not'],
    alloy: [610, 'sledge runners'],
    plastics: [480, 'hoses at 140 below'],
    glass: [490, 'lead glass wears thin'],
    tholin: [700, 'the League’s paint works'],
    nitrogen: [1_500, 'air for four moons'],
    'comet-ice': [4_400, 'the League’s museum'],
    sulfur: [95, 'it comes in by the sledge'],
    basalt: [190, 'ice is no foundation'],
    methane: [170, 'the sledges burn it'],
    oxygen: [150, 'shelters are shut for weeks'],
    'reactor-fuel': [5_400, 'four moons, one grid'],
    titanium: [850, 'light landers'],
  },
  titan: {
    helium3: [700, 'skimmed from Saturn'],
    tholin: [230, 'it falls from the sky'],
    plastics: [80, 'the sea is made of it'],
    propellant: [70, 'pumped from the shore'],
    food: [790, 'nothing grows under the haze'],
    machinery: [910, 'the cold breaks it'],
    metals: [820, 'there is none on Titan'],
    electronics: [1_310, 'the last boards for years'],
    alloy: [920, 'boats for the lakes'],
    optics: [900, 'eyes for the fog'],
    filters: [810, 'the haze gets in'],
    cells: [850, 'no sun at all'],
    ceramics: [820, 'ferries come down hot'],
    medicine: [2_400, 'one doctor, one moon'],
    sections: [1_660, 'the harbour grows'],
    drones: [1_560, 'hands freeze first'],
    glass: [790, 'the sea has a view'],
    'comet-ice': [4_900, 'water that nobody drank'],
    methane: [45, 'one more hose in the sea'],
    sulfur: [320, 'there is none on Titan'],
    deuterium: [2_600, 'everything here hangs on a reactor'],
    oxygen: [420, 'methane burns with nothing else'],
    'reactor-fuel': [6_000, 'no sun at all'],
  },
  titania: {
    helium3: [380, 'the easiest well there is'],
    ice: [80, 'canyon walls'],
    propellant: [95, 'made from the walls'],
    food: [1_420, 'one table, thirty people'],
    machinery: [1_560, 'the pumps never rest'],
    metals: [1_450, 'the next mine is Psyche'],
    electronics: [1_960, 'nobody makes them here'],
    alloy: [1_560, 'pump blades'],
    optics: [1_530, 'looking at what comes'],
    filters: [1_440, 'thirty people breathe'],
    cells: [1_500, 'forty years of night'],
    plastics: [1_400, 'hoses for the skimmers'],
    medicine: [3_050, 'there is no doctor'],
    sections: [2_300, 'a second tank farm'],
    drones: [2_200, 'the skimmers fly alone'],
    glass: [1_420, 'the window is the cinema'],
    'comet-ice': [5_600, 'the directors collect it'],
    'reactor-fuel': [6_600, 'Longline’s ships'],
  },
  triton: {
    nitrogen: [85, 'the ground is made of it'],
    tholin: [210, 'the pink part of the ice'],
    propellant: [115, 'melted and cracked'],
    food: [2_150, 'two years from a farm'],
    machinery: [2_300, 'the long ships wear it'],
    metals: [2_150, 'the long ships need plate'],
    electronics: [2_700, 'the long ships’ brains'],
    alloy: [2_300, 'the long ships’ ribs'],
    helium3: [2_400, 'the long ships burn it'],
    optics: [2_280, 'much to look at'],
    filters: [2_180, 'sulphur, somehow'],
    cells: [2_250, 'the sun is a star here'],
    plastics: [2_150, 'seals at 235 below'],
    medicine: [3_950, 'crews come in old'],
    sections: [3_050, 'a slip with no end'],
    drones: [2_950, 'they mend the far side'],
    glass: [2_150, 'geysers break windows'],
    'comet-ice': [6_200, 'captains trade in it'],
    'reactor-fuel': [7_400, 'the long ships burn it'],
    titanium: [2_580, 'the long ships’ skin'],
  },
  pluto: {
    nitrogen: [80, 'the heart is made of it'],
    tholin: [190, 'swept off the doorstep'],
    'comet-ice': [2_900, 'long ships leave it here'],
    food: [2_650, 'the wardens are polite about it'],
    machinery: [2_800, 'one pump, one spare'],
    electronics: [3_200, 'for the listening post'],
    helium3: [2_800, 'it keeps the lamp lit'],
    optics: [2_780, 'the telescope'],
    filters: [2_680, 'eleven people breathe'],
    cells: [2_750, 'for when the lamp fails'],
    plastics: [2_650, 'everything cracks here'],
    medicine: [4_500, 'the doctor is the cook'],
    drones: [3_450, 'somebody to talk to'],
    glass: [2_650, 'for the other window'],
    'reactor-fuel': [7_800, 'the lamp'],
    propellant: [190, 'the last hose there is'],
  },
};

/** How many pods, bought or sold, move a price by a third. A port's row may say more: a steady buyer. */
export const DEPTH = 48;
/** Few people a year want what a plant finishes, so the price of it moves sooner: two bases that make the same thing earn less than two that do not. */
const thin: Partial<Record<GoodsId, number>> = { sheet: 12, bits: 12, sections: 12, drones: 12, medicine: 4, titanium: 24, silicon: 24, 'reactor-fuel': 4, helium3: 24, nitrogen: 24, tholin: 24, 'comet-ice': 6 };
/** A port beyond the belt is small: half the depth for what it buys, and a price that falls further. So it pays for a mixed hold, and not for a shipload of one thing. What it digs or pumps itself it has plenty of. */
export const depthOf = (town: TownId, goods: GoodsId) => isFarTown(town)
  ? sellsHere(town, goods) ? (goods === 'comet-ice' ? 6 : 2 * DEPTH) : Math.max(4, (thin[goods] ?? DEPTH) / 2)
  : ((towns[town].depth ?? DEPTH) * (thin[goods] ?? DEPTH)) / DEPTH;
const SWING = 1 / 3, FAR_SWING = 1 / 2;
/** The share of a price that a glut can take away at most. */
export const swingOf = (town: TownId) => (isFarTown(town) ? FAR_SWING : SWING);
const SPREAD = 0.05;
/** A port forgets what you sold it in about ten days. */
const MEMORY = 10 * DAY;

/** How far she has pushed a price here: plus when she sold, minus when she bought. */
export function glut(game: Game, town: TownId, goods: GoodsId) {
  const mark = game.glut[town]?.[goods];
  if (!mark) return 0;
  return mark.pods * Math.max(0, 1 - (game.at - mark.at) / MEMORY);
}
/** The list price on the day, with what goes on at that port. */
export const marketPrice = (game: Pick<Game, 'seed' | 'company' | 'at'>, town: TownId, goods: GoodsId) => {
  const base = prices[town][goods]?.[0];
  return base === undefined ? undefined : base * swingOn(game, town, goods) * (goods === 'propellant' ? tankBy(game, town) : 1);
};
const mid = (town: TownId, goods: GoodsId, pushed: number, base: number) => {
  return base * (1 - swingOf(town) * Math.max(-1, Math.min(1, pushed / depthOf(town, goods))));
};
/** A captain follows local scarcity but fills orders from a separate hold. */
export function shipPrice(game: Game, town: TownId, goods: GoodsId, usual: number) {
  const base = prices[town][goods]?.[0];
  return base ? usual * mid(town, goods, glut(game, town, goods), marketPrice(game, town, goods)!) / base : usual;
}
export const sellsHere = (town: TownId, goods: GoodsId) => towns[town].sells.includes(goods);
export const wantsHere = (town: TownId, goods: GoodsId) => towns[town].wants.includes(goods);

/** What so many pods cost here now. Each pod moves the price for the next. */
export function quoteBuy(game: Game, town: TownId, goods: GoodsId, pods: number) {
  if (!sellsHere(town, goods)) return undefined;
  let total = 0;
  const start = glut(game, town, goods), base = marketPrice(game, town, goods)!;
  for (let i = 0; i < pods; i++) total += mid(town, goods, start - i, base) * (1 + SPREAD) * (1 - haggle(game));
  return Math.round(total);
}
export function quoteSell(game: Game, town: TownId, goods: GoodsId, pods: number) {
  if (!wantsHere(town, goods)) return undefined;
  let total = 0;
  const start = glut(game, town, goods), base = marketPrice(game, town, goods)!;
  for (let i = 0; i < pods; i++) total += mid(town, goods, start + i, base) * (1 - SPREAD) * (1 + haggle(game));
  return Math.round(total);
}

export const usedPods = (game: Pick<Game, 'hold'>) => game.hold.reduce((n, lot) => n + lot.pods, 0);
export const freePods = (game: Pick<Game, 'hold' | 'upgrades'>) => sheet(game).pods - usedPods(game);
export const ownPods = (game: Pick<Game, 'hold'>, goods: GoodsId) =>
  game.hold.filter((lot) => lot.goods === goods && !lot.job).reduce((n, lot) => n + lot.pods, 0);
export const ownCost = (game: Pick<Game, 'hold'>, goods: GoodsId) =>
  game.hold.filter((lot) => lot.goods === goods && !lot.job).reduce((n, lot) => n + (lot.cost ?? 0), 0);

/** Put pods in the hold. Her own goods of one kind are kept as one lot. */
export function stow(hold: Lot[], goods: GoodsId, pods: number, cost = 0, job?: string): Lot[] {
  if (job) return [...hold, { goods, pods, job }];
  const own = hold.find((lot) => lot.goods === goods && !lot.job);
  if (!own) return [...hold, { goods, pods, cost }];
  return hold.map((lot) => (lot === own ? { ...lot, pods: lot.pods + pods, cost: (lot.cost ?? 0) + cost } : lot));
}
/** Take her own pods of one kind out of the hold. */
export function unstow(hold: Lot[], goods: GoodsId, pods: number): Lot[] {
  return hold
    .map((lot) => {
      if (lot.goods !== goods || lot.job) return lot;
      const left = lot.pods - pods;
      return { ...lot, pods: left, cost: lot.pods ? Math.round(((lot.cost ?? 0) * left) / lot.pods) : 0 };
    })
    .filter((lot) => lot.pods > 0);
}
export function push(game: Game, town: TownId, goods: GoodsId, pods: number): Game['glut'] {
  return { ...game.glut, [town]: { ...game.glut[town], [goods]: { pods: glut(game, town, goods) + pods, at: game.at } } };
}

/** One pod is a pod: the ledger counts as people do. */
const podsOf = (pods: number) => (pods === 1 ? '1 pod' : pods + ' pods');

export function buy(game: Game, town: TownId, goods: GoodsId, pods: number): Did {
  if (pods < 1) return no('Say how many pods.');
  const cost = quoteBuy(game, town, goods, pods);
  if (cost === undefined) return no(towns[town].name + ' does not sell ' + goodsNames[goods].toLowerCase() + '.');
  if (pods > freePods(game)) return no(answer(game, town, 'exchange', 'full', 'The hold has room for ' + freePods(game) + ' more pods.'));
  const missing = short(game, cost);
  if (missing) return no(answer(game, town, 'exchange', 'short', 'You are ' + cr(missing) + ' short for ' + pods + ' pods.'));
  const next = purchasePods(game, towns[town].name, goods, pods, cost);
  return did({ ...next, glut: push(game, town, goods, -pods) }, answer(game, town, 'exchange', 'bought', podsOf(pods) + ' aboard for ' + cr(cost) + '.'));
}

/** Settle a checked quote. The exchange or the captain owns prices and stock. */
export function purchasePods(game: Game, seller: string, goods: GoodsId, pods: number, cost: number) {
  const next = book(game, 'Trade', say.booking('bought', { pods: podsOf(pods), cargo: goodsNames[goods].toLowerCase(), town: seller }), -cost);
  return credit({
    ...next, hold: stow(next.hold, goods, pods, cost), tally: { ...next.tally, deals: next.tally.deals + 1 },
  }, 'operations', cost);
}

export const ores: GoodsId[] = ['ice', 'hydrate', 'iron-nickel', 'basalt', 'pgm', 'ammonia', 'tar', 'cobalt', 'pallasite', 'deuterium', 'nitrogen', 'tholin', 'comet-ice', ...moonGoods];
export function sell(game: Game, town: TownId, goods: GoodsId, pods: number): Did {
  if (pods < 1) return no('Say how many pods.');
  const gain = quoteSell(game, town, goods, pods);
  if (gain === undefined) return no(towns[town].name + ' does not buy ' + goodsNames[goods].toLowerCase() + '.');
  if (pods > ownPods(game, goods)) return no(answer(game, town, 'exchange', 'none', 'You have ' + ownPods(game, goods) + ' pods of your own to sell.'));
  const { next, cost } = deliverToPort(game, town, towns[town].name, goods, pods, gain);
  return did(
    next,
    answer(game, town, 'exchange', 'sold', 'Sold for ' + cr(gain) + (cost ? ', ' + cr(gain - cost) + (gain >= cost ? ' over' : ' under') + ' what they cost.' : '.')),
  );
}

/** Sales to the exchange and the station owner both supply the local market. */
export function deliverToPort(game: Game, town: TownId, buyer: string, goods: GoodsId, pods: number, gain: number) {
  const { next, cost } = deliverPods(game, buyer, goods, pods, gain);
  return { next: landed({ ...next, glut: push(game, town, goods, pods) }, town, goods, pods), cost };
}

export function deliverPods(game: Game, buyer: string, goods: GoodsId, pods: number, gain: number) {
  const cost = Math.round((ownCost(game, goods) * pods) / ownPods(game, goods));
  const ore = ores.includes(goods) && cost === 0;
  let next = book(game, ore ? 'Ore' : 'Trade', say.booking('sold', { pods: podsOf(pods), cargo: goodsNames[goods].toLowerCase(), town: buyer }), gain);
  next = { ...next, hold: unstow(next.hold, goods, pods) };
  next = { ...next, tally: { ...next.tally, deals: next.tally.deals + 1, oreSold: next.tally.oreSold + (ore ? pods : 0) } };
  return { next: afterDeal(credit(next, 'operations', gain), gain, cost), cost };
}

/** Write down what this exchange asks today, to read at another port. */
export function seePrices(game: Game, town: TownId): Game {
  const day = dayOf(game.at);
  if (game.seen[town]?.day === day) return game;
  const shown: Partial<Record<GoodsId, number>> = {};
  for (const goods of Object.keys(prices[town]) as GoodsId[]) shown[goods] = Math.round(mid(town, goods, glut(game, town, goods), marketPrice(game, town, goods)!));
  return { ...game, seen: { ...game.seen, [town]: { day, prices: shown } } };
}
/** The price on a quiet day, for the rumours and the sums. */
export const listPrice = (town: TownId, goods: GoodsId) => prices[town][goods]?.[0];
/** What a pod in a store of ours counts for: the price at the port that stands for the belt, or the lowest anybody gives for what only a plant makes. */
export const storePrice = (goods: GoodsId) =>
  listPrice('occator', goods) ?? (plantGoods.includes(goods) || farGoods.includes(goods) || moonGoods.includes(goods) || goods === 'reactor-fuel' ? Math.min(...nearTownIds.flatMap((town) => listPrice(town, goods) ?? [])) : 100);
