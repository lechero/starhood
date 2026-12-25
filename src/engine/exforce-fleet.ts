// The ships of Craig Alanson's Expeditionary Force books. They stand in the
// encyclopedia only: no orbit, no chart key, no place in any roster. The live
// fleet is the table in capitals.ts, and these must never be added to it.
//
// A row is what the game must know to show a ship. Her story and her facts are
// in src/data/exforce/ships, and her model is one file in ./exforce/hulls.
export const exforceSpecies = {
  human: { name: 'Humanity', color: 0x6fb2ff },
  kristang: { name: 'Kristang', color: 0xff5a3c },
  ruhar: { name: 'Ruhar', color: 0xffe3b8 },
  thuranin: { name: 'Thuranin', color: 0xc9d6d2 },
  bosphuraq: { name: 'Bosphuraq', color: 0xffb04a },
  wurgalan: { name: 'Wurgalan', color: 0xb57bff },
  jeraptha: { name: 'Jeraptha', color: 0x58f0a0 },
  maxolhx: { name: 'Maxolhx', color: 0x9fc4ff },
  rindhalu: { name: 'Rindhalu', color: 0xb8f7c6 },
  elder: { name: 'Elders', color: 0xe4d3ff },
} as const;
export type ExforceSpecies = keyof typeof exforceSpecies;

export type ExforceShip = {
  id: string;
  // The file in ./exforce/hulls.
  hull: string;
  name: string;
  species: ExforceSpecies;
  category: 'Ships' | 'Small craft';
  type: string;
  // Length in metres. No length is published for any of them. Every number is
  // ours, held to the size clues in the books: see docs/EXFORCE-FLEET.md.
  metres: number;
  sizeLabel?: string;
};

const ship = (species: ExforceSpecies) => (hull: string, name: string, type: string, metres: number, id = hull) => ({
  id,
  hull,
  name,
  species,
  category: 'Ships' as const,
  type,
  metres,
});
const craft = (species: ExforceSpecies, id: string, name: string, type: string, metres: number) => ({
  id,
  hull: 'craft-' + id,
  name,
  species,
  category: 'Small craft' as const,
  type,
  metres,
});
const human = ship('human'),
  kristang = ship('kristang'),
  ruhar = ship('ruhar'),
  thuranin = ship('thuranin'),
  bosphuraq = ship('bosphuraq'),
  jeraptha = ship('jeraptha'),
  maxolhx = ship('maxolhx'),
  rindhalu = ship('rindhalu'),
  elder = ship('elder');

export const exforceFleet: ExforceShip[] = [
  human('dutchman-1', 'Flying Dutchman', 'Star carrier', 3000),
  human('dutchman-2', 'Flying Dutchman 2.0', 'Rebuilt star carrier', 1300),
  human('dutchman-3', 'Flying Dutchman 3.0', 'Rebuilt star carrier', 800),
  human('dutchman-4', 'Flying Dutchman 4.0', 'Armed star carrier', 900),
  human('valkyrie', 'Valkyrie', 'Battlecruiser', 1000),
  human('uns-boston', 'UNS Boston', 'Destroyer', 290),
  human('un-courageous', 'Courageous class', 'Battlecruiser', 640),

  kristang('kristang-frigate', 'Kristang frigate', 'Frigate', 180),
  kristang('kristang-glory', 'Glory-class frigate', 'Frigate', 200),
  kristang('kristang-destroyer', 'Kristang destroyer', 'Destroyer', 260),
  kristang('kristang-transport', 'Kristang troop transport', 'Troop transport', 320),
  kristang('kristang-light-cruiser', 'Kristang light cruiser', 'Light cruiser', 340),
  kristang('kristang-heavy-cruiser', 'Kristang heavy cruiser', 'Heavy cruiser', 430),
  kristang('kristang-battlecruiser', 'Kristang battlecruiser', 'Battlecruiser', 560),
  kristang('kristang-battleship', 'Kristang battleship', 'Battleship', 620),

  ruhar('ruhar-frigate', 'Ruhar frigate', 'Frigate', 170),
  ruhar('ruhar-destroyer', 'Ruhar destroyer', 'Destroyer', 240),
  ruhar('ruhar-light-cruiser', 'Ruhar light cruiser', 'Light cruiser', 340),
  ruhar('ruhar-heavy-cruiser', 'Ruhar heavy cruiser', 'Heavy cruiser', 440),
  ruhar('ruhar-battlecruiser', 'Ruhar battlecruiser', 'Battlecruiser', 540),
  ruhar('ruhar-battleship', 'Ruhar battleship', 'Battleship', 620),
  ruhar('ruhar-assault-carrier', 'Ruhar assault carrier', 'Assault carrier', 700),

  thuranin('thuranin-cruiser', 'Thuranin cruiser', 'Cruiser', 480),
  thuranin('thuranin-battleship', 'Thuranin battleship', 'Battleship', 780),

  bosphuraq('bosphuraq-heavy-cruiser', 'Bosphuraq heavy cruiser', 'Heavy cruiser', 500),
  bosphuraq('bosphuraq-battlecruiser', 'Bosphuraq battlecruiser', 'Battlecruiser', 680),
  bosphuraq('bosphuraq-star-carrier', 'Bosphuraq star carrier', 'Star carrier', 3800),
  ship('wurgalan')('wurgalan-destroyer', 'Wurgalan destroyer', 'Destroyer', 240),

  jeraptha('jeraptha-frigate', 'Jeraptha frigate', 'Frigate', 200),
  jeraptha('jeraptha-destroyer', 'Ante-Up class destroyer', 'Destroyer', 290),
  jeraptha('jeraptha-light-cruiser', 'Jeraptha light cruiser', 'Light cruiser', 360),
  jeraptha('jeraptha-transport', 'Jeraptha troop transport', 'Troop transport', 420),
  jeraptha('jeraptha-heavy-cruiser', 'Jeraptha heavy cruiser', 'Heavy cruiser', 500),
  jeraptha('jeraptha-battlecruiser', 'Jeraptha battlecruiser', 'Battlecruiser', 650),
  jeraptha('jeraptha-fast-battleship', 'Jeraptha fast battleship', 'Fast battleship', 760),
  jeraptha('jeraptha-star-carrier', 'Jeraptha star carrier', 'Star carrier', 5000),
  jeraptha('sure-thing', 'Sure Thing', 'Civilian star carrier', 2500),
  jeraptha('eco-frigate', 'Jeraptha stealth frigate', 'Stealth frigate', 190),
  jeraptha('eco-cruiser', 'Jeraptha stealth cruiser', 'Stealth cruiser', 460),
  jeraptha('eco-battleship', 'Jeraptha stealth battleship', 'Stealth battleship', 740),

  maxolhx('maxolhx-destroyer', 'Herva-class destroyer', 'Destroyer', 380),
  maxolhx('maxolhx-patrol-cruiser', 'Vortan', 'Patrol cruiser', 460),
  maxolhx('maxolhx-light-cruiser', 'Maxolhx light cruiser', 'Light cruiser', 520),
  maxolhx('maxolhx-heavy-cruiser', 'Maxolhx heavy cruiser', 'Heavy cruiser', 700),
  maxolhx('maxolhx-extinction', 'Extinction-class battlecruiser', 'Battlecruiser', 900),
  maxolhx('maxolhx-vengeance', 'Vengeance-class battlecruiser', 'Battlecruiser', 1000),
  maxolhx('maxolhx-fast-battleship', 'Maxolhx fast battleship', 'Fast battleship', 1100),
  maxolhx('maxolhx-battleship', 'Maxolhx battleship', 'Battleship', 1200),

  rindhalu('rindhalu-cruiser', 'Rindhalu cruiser', 'Cruiser', 520),
  rindhalu('rindhalu-fast-battleship', 'Rindhalu fast battleship', 'Fast battleship', 790),
  rindhalu('rindhalu-battleship', 'Rindhalu battleship', 'Battleship', 1250),
  rindhalu('rindhalu-star-carrier', 'Rindhalu star carrier', 'Star carrier', 4200),

  elder('elder-starship', 'Elder starship', 'AI-carrying starship', 1600),
  { ...elder('elder-sentinel', 'Sentinel', 'War machine', 6000), sizeLabel: 'Width' },
  { ...elder('elder-guardian', 'Guardian', 'Defense machine', 60), sizeLabel: 'Width' },

  craft('kristang', 'dragon', 'Dragon', 'Dropship', 40),
  craft('kristang', 'jawkuar', 'Jawkuar', 'Assault dropship', 34),
  craft('ruhar', 'dodo', 'Dodo', 'Dropship', 64),
  craft('ruhar', 'whale', 'Whale', 'Heavy lander', 100),
  craft('ruhar', 'vulture', 'Vulture', 'Gunship', 32),
  craft('thuranin', 'condor', 'Condor', 'Dropship', 56),
  // Starhood already has a Falcon, from the Frontiers Saga.
  { ...craft('thuranin', 'thuranin-falcon', 'Falcon', 'Light dropship', 36) },
  craft('maxolhx', 'panther', 'Panther', 'Dropship', 48),
  craft('jeraptha', 'dragonfly', 'Dragonfly', 'Dropship', 44),
  craft('jeraptha', 'scarab', 'Scarab', 'Dropship', 30),
  { ...craft('elder', 'elder-dropship', 'Elder dropship', 'Dropship', 40), hull: 'craft-elder' },
];
export const exforceShip = (id: string) => exforceFleet.find((s) => s.id === id);
