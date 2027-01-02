import { burnOf, leg } from './legs';
import { HEAD_KG, POD_KG, magpie } from './ship';
import { DAY, type Game, type GoodsId, type PlaceId, type TownId } from './types';

// The four ports of the first release, five more from Mercury to Psyche, and
// the five beyond the belt, from Jupiter out (`far-ports.ts`).
// Each is one row: what it has, what it charges, who keeps its counters.
//
// Two names for one place, decided: the flight side calls its stations round
// Earth Meridian 01 to 08, and the world calls its port there Highport. On
// /uncharted the town belongs to the world. From any berth at that world the
// shuttle takes you across, and the town screen says so.

export type KeeperId =
  | 'odile-brandt'
  | 'tin-aguiar'
  | 'halvard-nkemelu'
  | 'petra-ilves'
  | 'babajide-stroud'
  | 'iris-kowalczyk'
  | 'lucan-mbeki'
  | 'rosalind-achterberg'
  | 'emeka-solheim'
  | 'yusra-halloran'
  | 'old-benedikt'
  | 'anselm-rao'
  | 'zdenka-aurelio'
  | 'coralie-nwosu'
  | 'tavish-oduya'
  | 'ragna-whitlow'
  | 'cormac-adeyemi'
  | 'philippa-renko'
  | 'ottoline-greaves'
  | 'dragan-moyo'
  | 'leopold-asante'
  | 'bronagh-idowu'
  | 'hesper-vallance'
  | 'little-anatol'
  | 'ysolde-ferreira'
  | 'quillon-mbatha'
  | 'nan-kettleby'
  | 'ephraim-dunmore'
  | 'solveig-marchbank'
  | 'ansgar-quaye'
  | 'bettina-osei'
  | 'ebbe-haugland'
  | 'marisol-ekwueme'
  | 'fenwick-sorley'
  | 'ulrike-penhallow'
  | 'domingo-stensrud'
  | 'kazimir-oduwole'
  | 'inga-batbayar'
  | 'celestine-mwale'
  | 'hedda-torvik'
  | 'barnaby-adisa'
  | 'broker'
  | 'agent';

export interface Keeper {
  id: KeeperId;
  name: string;
  role: string;
  /** One line on who they are. */
  about: string;
}
export const keepers: Record<KeeperId, Keeper> = {
  'odile-brandt': { id: 'odile-brandt', name: 'Odile Brandt', role: 'Harbour master', about: 'Runs the piers of Highport by the minute and has never once raised her voice.' },
  'tin-aguiar': { id: 'tin-aguiar', name: 'Mateus "Tin" Aguiar', role: 'Barkeeper', about: 'Pours for liner crews and listens to all of them.' },
  'halvard-nkemelu': { id: 'halvard-nkemelu', name: 'Halvard Nkemelu', role: 'Yard master', about: 'Has a slip free for anybody who pays before the work starts.' },
  'petra-ilves': { id: 'petra-ilves', name: 'Petra Ilves', role: 'Harbour master', about: 'Counts tankers in and out and knows what every one of them weighs.' },
  'babajide-stroud': { id: 'babajide-stroud', name: 'Babajide Stroud', role: 'Canteen cook', about: 'Makes the best breakfast in Sol and hears who is hiring over it.' },
  'iris-kowalczyk': { id: 'iris-kowalczyk', name: 'Iris Kowalczyk', role: 'Yard master', about: 'Built hulls like yours and still likes them.' },
  'lucan-mbeki': { id: 'lucan-mbeki', name: 'Lucan Mbeki', role: 'Harbour master', about: 'A retired commander. He gives the time first and the answer second.' },
  'rosalind-achterberg': { id: 'rosalind-achterberg', name: 'Rosalind Achterberg', role: 'Barkeeper', about: 'Knows which crews are navy leavers and which only say so.' },
  'emeka-solheim': { id: 'emeka-solheim', name: 'Emeka Solheim', role: 'Yard master', about: 'Fits navy parts for the navy and good parts for everybody else.' },
  'yusra-halloran': { id: 'yusra-halloran', name: 'Yusra Halloran', role: 'Harbour master', about: 'Keeps the long hall in order and the yellow line painted.' },
  'old-benedikt': { id: 'old-benedikt', name: 'Old Benedikt', role: 'Soup counter', about: 'Answers every question with another one, and a bowl.' },
  'anselm-rao': { id: 'anselm-rao', name: 'Anselm Rao', role: 'Registrar of claims', about: 'Never says a site is good. He says what the paper says.' },
  'zdenka-aurelio': { id: 'zdenka-aurelio', name: 'Zdenka Aurelio', role: 'Mooring master', about: 'Reads the wind before she reads your papers, and trusts the wind more.' },
  'coralie-nwosu': { id: 'coralie-nwosu', name: 'Coralie Nwosu', role: 'Galley cook', about: 'Feeds the whole raft from one stove and hears every vote before it is cast.' },
  'tavish-oduya': { id: 'tavish-oduya', name: 'Tavish Oduya', role: 'Market steward', about: 'Keeps the co-op’s prices. Every one was voted on, and he will say by whom.' },
  'ragna-whitlow': { id: 'ragna-whitlow', name: 'Ragna Whitlow', role: 'Harbour master', about: 'Keeps to the night side and has not stood in sunlight for six years, by choice.' },
  'cormac-adeyemi': { id: 'cormac-adeyemi', name: 'Cormac Adeyemi', role: 'Dock foreman', about: 'Mends hulls between furnace shifts and measures everything in heats.' },
  'philippa-renko': { id: 'philippa-renko', name: 'Philippa Renko', role: 'Canteen keeper', about: 'Runs the canteen for three shifts and knows which of them is behind.' },
  'ottoline-greaves': { id: 'ottoline-greaves', name: 'Ottoline Greaves', role: 'Harbour clerk', about: 'Halden’s clerk at the works. Stamps everything twice, once for the company.' },
  'dragan-moyo': { id: 'dragan-moyo', name: 'Dragan Moyo', role: 'Canteen cook', about: 'Cooks nine hundred portions a day and will not say which shift is his favourite.' },
  'leopold-asante': { id: 'leopold-asante', name: 'Leopold Asante', role: 'Registrar of the deep belt', about: 'A Halden man who files against Halden whenever the survey says so.' },
  'bronagh-idowu': { id: 'bronagh-idowu', name: 'Bronagh Idowu', role: 'Harbour master', about: 'Counts ships in at the shaft head, and counts again when one is late.' },
  'hesper-vallance': { id: 'hesper-vallance', name: 'Hesper Vallance', role: 'Weighmaster', about: 'Trusts the scale and nothing else on Psyche.' },
  'little-anatol': { id: 'little-anatol', name: 'Little Anatol', role: 'Canteen keeper', about: 'Two metres tall. Serves the last hot meal on the lane.' },
  'ysolde-ferreira': { id: 'ysolde-ferreira', name: 'Ysolde Ferreira', role: 'Berth keeper', about: 'Keeps the berth book of a port with no flag. Paid up is the only paper she reads.' },
  'quillon-mbatha': { id: 'quillon-mbatha', name: 'Quillon Mbatha', role: 'Floor dealer', about: 'Has never asked where a pod came from and will not start with yours.' },
  'nan-kettleby': { id: 'nan-kettleby', name: 'Nan Kettleby', role: 'Barkeeper', about: 'Pours for raider crews and freighter crews at one counter, a table apart.' },
  'ephraim-dunmore': { id: 'ephraim-dunmore', name: 'Ephraim Dunmore', role: 'Deed seller', about: 'Sells deeds from a folding table. The seal is real. He does not say whose it was.' },
  'solveig-marchbank': { id: 'solveig-marchbank', name: 'Solveig Marchbank', role: 'Landing master', about: 'Reads every hull’s dose badge before its papers. Four moons send her their sick and their mail.' },
  'ansgar-quaye': { id: 'ansgar-quaye', name: 'Ansgar Quaye', role: 'Dock foreman', about: 'Patches hulls with ice first and steel second, and will tell you which of the two has never leaked.' },
  'bettina-osei': { id: 'bettina-osei', name: 'Bettina Osei', role: 'Mess cook', about: 'Feeds the crews who work under the belts. They get the big spoon.' },
  'ebbe-haugland': { id: 'ebbe-haugland', name: 'Ebbe Haugland', role: 'Ferry master', about: 'Has taken the ferry down through the haze four thousand times and has yet to see the ground before he was on it.' },
  'marisol-ekwueme': { id: 'marisol-ekwueme', name: 'Marisol Ekwueme', role: 'Market steward', about: 'Buys metal by the gram and sells sea by the tonne.' },
  'fenwick-sorley': { id: 'fenwick-sorley', name: 'Fenwick Sorley', role: 'Barkeeper', about: 'Sailed the methane for twenty years. He talks about the tide as others talk about their in-laws.' },
  'ulrike-penhallow': { id: 'ulrike-penhallow', name: 'Ulrike Penhallow', role: 'Station manager', about: 'Runs Messina for Longline, by a timetable with nine lines on it. Seven say “winter”.' },
  'domingo-stensrud': { id: 'domingo-stensrud', name: 'Domingo Stensrud', role: 'Cook', about: 'Keeps one table for thirty people. Who comes late to it has come forty years too late for a second one.' },
  'kazimir-oduwole': { id: 'kazimir-oduwole', name: 'Kazimir Oduwole', role: 'Dock captain', about: 'Commanded a long ship for three voyages. That took him twenty-six years, and he sat down after it.' },
  'inga-batbayar': { id: 'inga-batbayar', name: 'Inga Batbayar', role: 'Rigger', about: 'Has every spare there is within twenty AU, and knows them by their first names.' },
  'celestine-mwale': { id: 'celestine-mwale', name: 'Celestine Mwale', role: 'Barkeeper', about: 'Warns you when the geysers are due, so that you can hold your glass.' },
  'hedda-torvik': { id: 'hedda-torvik', name: 'Hedda Torvik', role: 'Warden of the lamp', about: 'Keeps the light on at the end of the map. Nobody pays her for it, and nobody has dared to ask why.' },
  'barnaby-adisa': { id: 'barnaby-adisa', name: 'Barnaby Adisa', role: 'Warden of the kettle', about: 'Cook, doctor and shopkeeper. Three jobs, one apron.' },
  broker: { id: 'broker', name: 'The broker', role: 'Broker', about: 'A clerk in the grey of the exchange.' },
  agent: { id: 'agent', name: 'The shipping agent', role: 'Shipping agent', about: 'A clerk in the blue of the shipping office.' },
};

export interface Town {
  id: TownId;
  name: string;
  /** The body she must lie at for the town to be in reach. */
  world: string;
  worldName: string;
  owner: string;
  /** One sentence for the arrival screen. */
  line: string;
  /** The colour of the owner's emblem. */
  ink: string;
  yard: 0 | 1 | 2 | 3;
  places: PlaceId[];
  /** What each place is called here. A port by a moon has a ground office as well, once there is a company to let ground to (`moon-office.ts`). */
  names: Partial<Record<PlaceId, string>>;
  keepers: Record<PlaceId, KeeperId | undefined>;
  fuelPerTonne: number;
  berthFee: number;
  provisionsPerHeadDay: number;
  /** Goods the exchange sells, and goods it buys. */
  sells: GoodsId[];
  wants: GoodsId[];
  /** How far from the Sun, for the patrol line: no raider inside 1.9 AU. */
  au: number;
  /** The ports its job board posts for. */
  lanes: TownId[];
  /** Ports further out: the board has one more posting, for one of them. */
  far?: TownId[];
  /** Pods that move a price here by a third. A steady buyer takes more. Left out: 48. */
  depth?: number;
  /** Its claims office: the rings its cabinet holds (left out: all three), and whether anybody checks the paper. */
  cabinet?: { rings?: ('ground' | 'drift' | 'deep' | 'moon')[]; unchecked?: boolean };
}

const base = ['harbour', 'exchange', 'yard', 'bar', 'jobs'] as const satisfies readonly PlaceId[];
export const placeNames: Record<PlaceId, string> = {
  harbour: 'Harbour office',
  exchange: 'Exchange',
  yard: 'Shipyard',
  bar: 'Bar',
  jobs: 'Job board',
  claims: 'Claims office',
};

export const towns: Record<TownId, Town> = {
  highport: {
    id: 'highport',
    name: 'Highport',
    world: 'earth',
    worldName: 'Earth',
    owner: 'Earth Accord',
    line: 'The crowded ring over the day side of Earth, where everything is dear except the food.',
    ink: '#6fb3ff',
    yard: 3,
    places: [...base],
    names: {},
    keepers: { harbour: 'odile-brandt', exchange: 'broker', yard: 'halvard-nkemelu', bar: 'tin-aguiar', jobs: 'agent', claims: undefined },
    fuelPerTonne: 90,
    berthFee: 60,
    provisionsPerHeadDay: 2,
    sells: ['machinery', 'food', 'optics', 'electronics'],
    wants: ['ice', 'metals', 'iron-nickel', 'pgm', 'filters', 'ceramics', 'tar', 'cobalt', 'pallasite', 'deuterium', 'sheet', 'sections', 'alloy', 'plastics', 'helium3', 'nitrogen', 'tholin', 'comet-ice', 'ilmenite', 'sulfur', 'methane', 'oxygen', 'reactor-fuel', 'titanium', 'silicon'],
    au: 1,
    lanes: ['shackleton', 'phobos-yard', 'occator'],
    far: ['ishtar', 'terminator'],
  },
  shackleton: {
    id: 'shackleton',
    name: 'Shackleton Port',
    world: 'moon',
    worldName: 'the Moon',
    owner: 'Selene Combine',
    line: 'The Moon’s harbour: fuel made in the dark at one end, hulls made in the light at the other.',
    ink: '#d9dde6',
    yard: 2,
    places: [...base],
    names: { bar: 'Canteen', claims: 'Ground office' },
    keepers: { harbour: 'petra-ilves', exchange: 'broker', yard: 'iris-kowalczyk', bar: 'babajide-stroud', jobs: 'agent', claims: 'petra-ilves' },
    fuelPerTonne: 60,
    berthFee: 40,
    provisionsPerHeadDay: 3,
    sells: ['propellant', 'metals', 'cells'],
    wants: ['machinery', 'food', 'hydrate', 'basalt', 'optics', 'electronics', 'filters', 'ammonia', 'cobalt', 'deuterium', 'sheet', 'bits', 'sections', 'drones', 'glass', 'helium3', 'nitrogen', 'tholin', 'comet-ice', 'ilmenite', 'sulfur', 'oxygen', 'reactor-fuel', 'titanium', 'silicon'],
    au: 1,
    lanes: ['highport', 'phobos-yard', 'occator'],
    far: ['ishtar', 'terminator'],
  },
  'phobos-yard': {
    id: 'phobos-yard',
    name: 'Phobos Yard',
    world: 'mars',
    worldName: 'Mars',
    owner: 'Mars Commonwealth',
    line: 'Slips and warehouses on a dark moon, with Mars filling the sky and the food for the belt going out.',
    ink: '#ff8a5c',
    yard: 3,
    places: [...base],
    names: { claims: 'Ground office' },
    keepers: { harbour: 'lucan-mbeki', exchange: 'broker', yard: 'emeka-solheim', bar: 'rosalind-achterberg', jobs: 'agent', claims: 'lucan-mbeki' },
    fuelPerTonne: 83,
    berthFee: 50,
    provisionsPerHeadDay: 2,
    sells: ['food', 'filters'],
    wants: ['machinery', 'propellant', 'ice', 'metals', 'iron-nickel', 'cells', 'ceramics', 'optics', 'electronics', 'ammonia', 'tar', 'cobalt', 'pallasite', 'deuterium', 'sheet', 'medicine', 'sections', 'drones', 'glass', 'plastics', 'helium3', 'nitrogen', 'tholin', 'ilmenite', 'sulfur', 'methane', 'oxygen', 'reactor-fuel', 'titanium', 'silicon'],
    au: 1.52,
    lanes: ['highport', 'shackleton', 'occator'],
    far: ['ishtar', 'rheasilvia'],
  },
  occator: {
    id: 'occator',
    name: 'Occator Exchange',
    world: 'ceres',
    worldName: 'Ceres',
    owner: 'Occator Water Company',
    line: 'A long hall over the bright spot of Ceres. Cheap fuel, and every meal came a long way.',
    ink: '#8be4ff',
    yard: 1,
    places: [...base, 'claims'],
    names: { exchange: 'Exchange hall', yard: 'Outfitter', bar: 'Soup counter' },
    // The outfitter is a cage beside the harbour office, and she keeps its key.
    keepers: { harbour: 'yusra-halloran', exchange: 'broker', yard: 'yusra-halloran', bar: 'old-benedikt', jobs: 'agent', claims: 'anselm-rao' },
    fuelPerTonne: 68,
    berthFee: 30,
    provisionsPerHeadDay: 4,
    sells: ['ice', 'hydrate'],
    wants: ['machinery', 'food', 'ice', 'hydrate', 'iron-nickel', 'basalt', 'pgm', 'optics', 'electronics', 'cells', 'filters', 'ammonia', 'tar', 'cobalt', 'pallasite', 'deuterium', 'sheet', 'bits', 'medicine', 'drones', 'glass', 'plastics', 'alloy', 'helium3', 'nitrogen', 'tholin', 'comet-ice', 'ilmenite', 'sulfur', 'methane', 'oxygen', 'titanium', 'silicon'],
    au: 2.77,
    lanes: ['highport', 'shackleton', 'phobos-yard'],
    far: ['rheasilvia', 'psyche-deep', 'pallas-freehold'],
    cabinet: {},
  },
  // ── Five more, from Mercury to Psyche. None has a shipyard: three can mend a hull. ──
  ishtar: {
    id: 'ishtar',
    name: 'Ishtar Aerostat',
    world: 'venus',
    worldName: 'Venus',
    owner: 'Independents',
    line: 'A raft of gas cells riding above the clouds of Venus. The co-op sells what it distils and flies nobody’s flag.',
    ink: '#f2c36b',
    yard: 0,
    places: ['harbour', 'exchange', 'bar', 'jobs'],
    names: { harbour: 'Mooring office', exchange: 'Co-op market', bar: 'Galley' },
    keepers: { harbour: 'zdenka-aurelio', exchange: 'tavish-oduya', yard: undefined, bar: 'coralie-nwosu', jobs: 'agent', claims: undefined },
    fuelPerTonne: 64,
    berthFee: 20,
    provisionsPerHeadDay: 3,
    sells: ['propellant', 'filters', 'plastics'],
    wants: ['machinery', 'food', 'ice', 'metals', 'ceramics', 'optics', 'electronics', 'ammonia', 'tar', 'sheet', 'medicine', 'sections', 'glass', 'tholin', 'oxygen', 'titanium'],
    au: 0.72,
    lanes: ['highport', 'shackleton', 'phobos-yard', 'terminator'],
  },
  terminator: {
    id: 'terminator',
    name: 'Terminator Foundry',
    world: 'mercury',
    worldName: 'Mercury',
    owner: 'Earth Accord',
    line: 'A smelter that walks the line between day and night on Mercury. It buys ore by the pod and has never had enough.',
    ink: '#ffb347',
    yard: 0,
    places: ['harbour', 'exchange', 'yard', 'bar', 'jobs'],
    names: { exchange: 'Ore desk', yard: 'Repair dock', bar: 'Shift canteen' },
    keepers: { harbour: 'ragna-whitlow', exchange: 'broker', yard: 'cormac-adeyemi', bar: 'philippa-renko', jobs: 'agent', claims: undefined },
    fuelPerTonne: 98,
    berthFee: 45,
    provisionsPerHeadDay: 4,
    sells: ['metals', 'ceramics', 'optics', 'titanium', 'ilmenite'],
    wants: ['iron-nickel', 'hydrate', 'basalt', 'pgm', 'food', 'ice', 'machinery', 'electronics', 'cells', 'filters', 'tar', 'cobalt', 'pallasite', 'deuterium', 'bits', 'drones', 'alloy', 'helium3', 'oxygen', 'reactor-fuel', 'silicon'],
    au: 0.39,
    lanes: ['highport', 'shackleton', 'ishtar'],
    depth: 144,
  },
  rheasilvia: {
    id: 'rheasilvia',
    name: 'Rheasilvia Works',
    world: 'vesta',
    worldName: 'Vesta',
    owner: 'Halden Ore',
    line: 'Halden’s mines and refinery in the great southern basin of Vesta. Three shifts, one canteen, and the registrar of the deep belt.',
    ink: '#c9a06b',
    yard: 0,
    places: ['harbour', 'exchange', 'yard', 'bar', 'jobs', 'claims'],
    names: { exchange: 'Company store', yard: 'Repair shed', bar: 'Canteen' },
    // The shed is the company's, and so is she.
    keepers: { harbour: 'ottoline-greaves', exchange: 'broker', yard: 'ottoline-greaves', bar: 'dragan-moyo', jobs: 'agent', claims: 'leopold-asante' },
    fuelPerTonne: 75,
    berthFee: 40,
    provisionsPerHeadDay: 4,
    sells: ['metals', 'basalt', 'ceramics', 'glass'],
    wants: ['food', 'machinery', 'ice', 'propellant', 'iron-nickel', 'basalt', 'pgm', 'electronics', 'cells', 'filters', 'tar', 'cobalt', 'pallasite', 'sheet', 'bits', 'medicine', 'drones', 'plastics', 'sulfur', 'oxygen', 'titanium'],
    au: 2.36,
    lanes: ['occator', 'phobos-yard', 'psyche-deep', 'pallas-freehold'],
    cabinet: { rings: ['deep'] },
  },
  'psyche-deep': {
    id: 'psyche-deep',
    name: 'Psyche Deep',
    world: 'psyche',
    worldName: 'Psyche',
    owner: 'Halden Ore',
    line: 'A Halden shaft town on a world of metal. Fuel, a market, and more raiders on the lane than anywhere in Sol.',
    ink: '#b8c4d6',
    yard: 0,
    places: ['harbour', 'exchange', 'bar', 'jobs'],
    names: { exchange: 'Weigh house', bar: 'Shaft-head canteen', jobs: 'Notice wall' },
    keepers: { harbour: 'bronagh-idowu', exchange: 'hesper-vallance', yard: undefined, bar: 'little-anatol', jobs: 'agent', claims: undefined },
    fuelPerTonne: 105,
    berthFee: 35,
    provisionsPerHeadDay: 5,
    sells: ['iron-nickel', 'cells', 'alloy'],
    wants: ['food', 'machinery', 'ice', 'propellant', 'iron-nickel', 'pgm', 'optics', 'electronics', 'filters', 'cobalt', 'tar', 'sheet', 'bits', 'medicine', 'drones', 'glass', 'plastics', 'oxygen', 'reactor-fuel', 'titanium'],
    au: 2.92,
    lanes: ['occator', 'phobos-yard', 'rheasilvia', 'pallas-freehold'],
  },
  'pallas-freehold': {
    id: 'pallas-freehold',
    name: 'Pallas Freehold',
    world: 'pallas',
    worldName: 'Pallas',
    owner: 'Nobody',
    line: 'Nobody’s port. The raider crews call it home, and nobody on its market floor asks for papers.',
    ink: '#d06a6a',
    yard: 0,
    places: ['harbour', 'exchange', 'yard', 'bar', 'jobs', 'claims'],
    names: { exchange: 'The floor', yard: 'Breakers’ dock', jobs: 'The wall', claims: 'Deed table' },
    keepers: { harbour: 'ysolde-ferreira', exchange: 'quillon-mbatha', yard: 'ysolde-ferreira', bar: 'nan-kettleby', jobs: 'agent', claims: 'ephraim-dunmore' },
    fuelPerTonne: 94,
    berthFee: 25,
    provisionsPerHeadDay: 5,
    // The black market: dearer to buy, better to sell, and no paper asked for.
    sells: ['machinery', 'food', 'propellant', 'optics'],
    wants: ['ice', 'hydrate', 'iron-nickel', 'basalt', 'pgm', 'metals', 'electronics', 'cells', 'ceramics', 'ammonia', 'tar', 'cobalt', 'pallasite', 'deuterium', 'bits', 'medicine', 'sections', 'drones', 'glass', 'plastics', 'alloy', 'helium3', 'tholin', 'comet-ice', 'oxygen', 'reactor-fuel', 'titanium', 'silicon'],
    au: 2.77,
    lanes: ['occator', 'rheasilvia', 'psyche-deep'],
    cabinet: { unchecked: true },
  },
  // ── Five beyond the belt. They are small and far apart, so they buy a little of everything, and pay for the months. ──
  callisto: {
    id: 'callisto',
    name: 'Valhalla Landing',
    world: 'callisto',
    worldName: 'Callisto',
    owner: 'Jovian League',
    line: 'The harbour of four moons. It stands at Callisto because that is the only large one where Jupiter does not kill you by Tuesday.',
    ink: '#d98e5f',
    yard: 0,
    places: [...base],
    names: { harbour: 'Landing office', exchange: 'League market', yard: 'Ice dock', bar: 'Mess hall', claims: 'Ground office' },
    keepers: { harbour: 'solveig-marchbank', exchange: 'broker', yard: 'ansgar-quaye', bar: 'bettina-osei', jobs: 'agent', claims: 'solveig-marchbank' },
    fuelPerTonne: 72,
    berthFee: 35,
    provisionsPerHeadDay: 6,
    sells: ['propellant', 'ice', 'helium3'],
    wants: ['food', 'machinery', 'electronics', 'metals', 'optics', 'filters', 'cells', 'ceramics', 'medicine', 'sections', 'drones', 'alloy', 'plastics', 'glass', 'tholin', 'nitrogen', 'comet-ice', 'sulfur', 'basalt', 'methane', 'oxygen', 'reactor-fuel', 'titanium'],
    au: 5.2,
    lanes: ['occator', 'phobos-yard', 'psyche-deep', 'titan'],
  },
  titan: {
    id: 'titan',
    name: 'Kraken Harbour',
    world: 'titan',
    worldName: 'Titan',
    owner: 'Titan Assembly',
    line: 'Moored above the orange haze, with a ferry down to the only sea outside Earth that you can sail. It is methane, at 180 below.',
    ink: '#f5a83c',
    yard: 0,
    places: [...base],
    names: { harbour: 'Ferry office', exchange: 'Shore market', yard: 'Keel dock', bar: 'The Low Tide', claims: 'Ground office' },
    // The keels are his as well. There are not that many of them.
    keepers: { harbour: 'ebbe-haugland', exchange: 'marisol-ekwueme', yard: 'ebbe-haugland', bar: 'fenwick-sorley', jobs: 'agent', claims: 'ebbe-haugland' },
    fuelPerTonne: 70,
    berthFee: 35,
    provisionsPerHeadDay: 6,
    sells: ['helium3', 'tholin', 'plastics', 'propellant'],
    wants: ['food', 'machinery', 'metals', 'electronics', 'alloy', 'optics', 'filters', 'cells', 'ceramics', 'medicine', 'sections', 'drones', 'glass', 'comet-ice', 'methane', 'sulfur', 'deuterium', 'oxygen', 'reactor-fuel'],
    au: 9.6,
    lanes: ['callisto', 'highport', 'phobos-yard', 'titania'],
  },
  titania: {
    id: 'titania',
    name: 'Messina Station',
    world: 'titania',
    worldName: 'Titania',
    owner: 'Longline Deep Space',
    line: 'Longline’s pumping station at Uranus, above a canyon fifteen hundred kilometres long. The planet lies on its side in the window. Nobody has told it.',
    ink: '#6fe3dc',
    yard: 0,
    places: [...base],
    names: { harbour: 'Line office', exchange: 'Tank market', yard: 'Tender dock', bar: 'Long table' },
    keepers: { harbour: 'ulrike-penhallow', exchange: 'broker', yard: 'ulrike-penhallow', bar: 'domingo-stensrud', jobs: 'agent', claims: undefined },
    fuelPerTonne: 88,
    berthFee: 45,
    provisionsPerHeadDay: 8,
    sells: ['helium3', 'ice', 'propellant'],
    wants: ['food', 'machinery', 'metals', 'electronics', 'alloy', 'optics', 'filters', 'cells', 'plastics', 'medicine', 'sections', 'drones', 'glass', 'comet-ice', 'reactor-fuel'],
    au: 19.2,
    lanes: ['titan', 'callisto', 'highport', 'triton'],
  },
  triton: {
    id: 'triton',
    name: 'Cipango Dock',
    world: 'triton',
    worldName: 'Triton',
    owner: 'Longline Deep Space',
    line: 'Where Longline lays up its long ships. Triton goes round Neptune the wrong way, and now and then it spits nitrogen eight kilometres high.',
    ink: '#8fb0ff',
    yard: 0,
    places: [...base],
    names: { harbour: 'Dock office', exchange: 'Chandlery', yard: 'Long dock', bar: 'The Geyser' },
    keepers: { harbour: 'kazimir-oduwole', exchange: 'broker', yard: 'inga-batbayar', bar: 'celestine-mwale', jobs: 'agent', claims: undefined },
    fuelPerTonne: 96,
    berthFee: 50,
    provisionsPerHeadDay: 9,
    sells: ['nitrogen', 'tholin', 'propellant'],
    wants: ['food', 'machinery', 'metals', 'electronics', 'alloy', 'helium3', 'optics', 'filters', 'cells', 'plastics', 'medicine', 'sections', 'drones', 'glass', 'comet-ice', 'reactor-fuel', 'titanium'],
    au: 30.1,
    lanes: ['titania', 'titan', 'phobos-yard', 'pluto'],
  },
  pluto: {
    id: 'pluto',
    name: 'Tombaugh Halt',
    world: 'pluto',
    worldName: 'Pluto',
    owner: 'The Far Wardens',
    line: 'A lamp, a kettle and eleven wardens, over the white heart of Pluto. Sunlight takes five and a half hours to get here and warms nothing when it does.',
    ink: '#e8c3a6',
    yard: 0,
    places: ['harbour', 'exchange', 'bar', 'jobs'],
    names: { harbour: 'Lamp room', exchange: 'Swap table', bar: 'The Kettle', jobs: 'The door' },
    keepers: { harbour: 'hedda-torvik', exchange: 'barnaby-adisa', yard: undefined, bar: 'barnaby-adisa', jobs: 'hedda-torvik', claims: undefined },
    fuelPerTonne: 102,
    berthFee: 25,
    provisionsPerHeadDay: 9,
    sells: ['nitrogen', 'tholin', 'comet-ice'],
    wants: ['food', 'machinery', 'electronics', 'helium3', 'optics', 'filters', 'cells', 'plastics', 'medicine', 'drones', 'glass', 'reactor-fuel', 'propellant'],
    au: 39.5,
    lanes: ['triton', 'phobos-yard', 'highport', 'titan'],
  },
};

export const townOn = (world: string | undefined): Town | undefined =>
  Object.values(towns).find((town) => town.world === world);
export const placeName = (town: Town, place: PlaceId) => town.names[place] ?? placeNames[place];

/** The Julian date of the game's clock, once the flight has told it. */
export const dateOf = (game: Pick<Game, 'epoch' | 'at'> | undefined, at = game?.at ?? 0) =>
  game?.epoch === undefined ? undefined : game.epoch + at / DAY;

/** 26 December 2026: the date the tables below were read on, and the one a crossing is reckoned for when the game's date is not known. */
export const USUAL_JD = 2_461_400.5;
/** Days a crossing takes near the end of 2026, when the date is not known. */
const legs: Record<string, number> = {
  'highport>shackleton': 1.1,
  'highport>phobos-yard': 26,
  'shackleton>phobos-yard': 26,
  'phobos-yard>occator': 34,
  'highport>occator': 45,
  'shackleton>occator': 45,
};
/**
 * Days a careful crossing takes at 1 g, for the figures a posting shows
 * before the planner is asked. With the game it is the crossing on the
 * game's date, which the planner will agree with. Without, a usual one.
 */
export function typicalDays(from: TownId, to: TownId, game?: Pick<Game, 'epoch' | 'at'>, at?: number) {
  if (from === to) return 0;
  const jd = dateOf(game, at);
  if (jd !== undefined) return leg(towns[from].world, towns[to].world, jd).days;
  return legs[from + '>' + to] ?? legs[to + '>' + from] ?? leg(towns[from].world, towns[to].world, USUAL_JD).days;
}
/** The share of a full tank such a crossing burns, loaded, at 1 g. */
const burns: Record<string, number> = {
  'highport>shackleton': 0.08,
  'highport>phobos-yard': 0.62,
  'shackleton>phobos-yard': 0.62,
  'phobos-yard>occator': 0.72,
  'highport>occator': 0.68,
  'shackleton>occator': 0.68,
};
/** Her class as she left the builder, with a full hold and her four officers: the ship a posting reckons with. */
export const classLoad = { dryKg: magpie.dryKg, tankKg: magpie.tankKg, cargoKg: magpie.pods * POD_KG + 5 * HEAD_KG };
export function typicalBurn(from: TownId, to: TownId, game?: Pick<Game, 'epoch' | 'at'>, at?: number) {
  if (from === to) return 0;
  const jd = dateOf(game, at);
  if (jd !== undefined) return burnOf(leg(towns[from].world, towns[to].world, jd).deltaV, classLoad) / classLoad.tankKg;
  return burns[from + '>' + to] ?? burns[to + '>' + from] ?? burnOf(leg(towns[from].world, towns[to].world, USUAL_JD).deltaV, classLoad) / classLoad.tankKg;
}
