// What a production build reads in place of a universe that waits for its
// author: the same names, with nothing in them. scripts/waiting-universes.ts
// puts this file where any file with black-ship in its path is asked for, so
// the text, the names and the hulls are never read and cannot be sent.
//
// Each name here is one that shared code imports, and has the type of the real
// one. The build stops when a name is missing. Imports here are types only.
type Bench = typeof import('../../engine/fitting/parts/black-ship');
type Clamps = typeof import('../../engine/black-ship/clamps');
type Coats = typeof import('../../engine/black-ship/coats');
type Drills = typeof import('../../engine/fitting/black-ship-drills');
type Entries = typeof import('../../engine/encyclopedia-black-ship');
type Fire = typeof import('../../engine/black-ship/fire');
type Fleet = typeof import('../../engine/black-ship-fleet');
type Hulls = typeof import('../../engine/black-ship/hulls');
type Parts = typeof import('../fitting/components/black-ship');
type Row = typeof import('../../data/black-ship/universe');

/** For a table that must have every row, and here has none. Nobody can ask it
 * for one, because the ids of its rows are left out too. */
const empty = Object.freeze({}) as never;
const never = (): never => {
  throw new Error('This universe is not in this build.');
};

// Her row in the table of universes, her pages and her outlines.
export const blackShipSetting: Row['blackShipSetting'] = empty;
export const blackShipMoved: Row['blackShipMoved'] = empty;
export const blackShipEntries: Entries['blackShipEntries'] = [];
export const blackShipIntroduction: Entries['blackShipIntroduction'] = empty;
export const blackShipSilhouettes: (typeof import('../../data/black-ship/silhouettes'))['blackShipSilhouettes'] = empty;
export const BlackShipScene: (typeof import('../../components/encyclopedia/scenes/black-ship'))['BlackShipScene'] = () =>
  null;

// Her ships.
export const blackShip: Fleet['blackShip'] = empty;
export const blackShipUniverse: Fleet['blackShipUniverse'] = '' as never;
export const isBlackShip: Fleet['isBlackShip'] = (_id): _id is never => false;
export const builtHulls: Hulls['builtHulls'] = [];
export const hulls: Hulls['hulls'] = {};
export const blackShipShip: Hulls['blackShipShip'] = () => undefined;
export const blackShipCoats: Coats['blackShipCoats'] = empty;
export const oddCoats: Coats['oddCoats'] = {};
export const blackShipClamps: Clamps['blackShipClamps'] = {};
export const oddClamps: Clamps['oddClamps'] = {};
export const company: (typeof import('../../engine/black-ship/company'))['company'] = {};
export const places: (typeof import('../../engine/black-ship/company'))['places'] = () => [];
export const looks: (typeof import('../../engine/black-ship/looks'))['looks'] = {};
export const hurt: (typeof import('../../engine/black-ship/wounds'))['hurt'] = {};
export const burning: Fire['burning'] = never;

// Her parts, and how the fitting bench draws and tries them.
export const blackParts: Parts['blackParts'] = [];
export const blackRounds: Parts['blackRounds'] = empty;
export const blackMissiles: Parts['blackMissiles'] = [];
export const blackMines: Parts['blackMines'] = [];
export const blackEffort: Parts['blackEffort'] = {};
export const blackDrills: (typeof import('../fitting/black-ship-drills'))['blackDrills'] = [];
export const drill: Drills['drill'] = never;
export const blackDraws: Bench['blackDraws'] = {};
export const blackPatterns: Bench['blackPatterns'] = {};
export const roles: (typeof import('../../engine/black-ship/roles'))['roles'] = [];
