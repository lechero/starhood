import type { BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { JungHull } from '../jung-fleet';
import { battleshipGeometry, battleshipMuzzles } from './battleship';
import { bomberGeometry, bomberMuzzles } from './bomber';
import { carrierGeometry, carrierMuzzles } from './carrier';
import { corvetteGeometry, corvetteMuzzles } from './corvette';
import { cruiserGeometry, cruiserMuzzles } from './cruiser';
import { destroyerGeometry, destroyerMuzzles } from './destroyer';
import { droneGeometry, droneMuzzles } from './drone';
import { engineerGeometry, engineerMuzzles } from './engineer';
import { frigateGeometry, frigateMuzzles } from './frigate';
import { gunboatGeometry, gunboatMuzzles } from './gunboat';
import { launcherGeometry, launcherMuzzles } from './launcher';
import { minerGeometry, minerMuzzles } from './miner';
import { picketGeometry, picketMuzzles } from './picket';
import { stationGeometry, stationMuzzles } from './station';
import { strikerGeometry, strikerMuzzles } from './striker';
import { tankerGeometry, tankerMuzzles } from './tanker';
import { troopshipGeometry, troopshipMuzzles } from './troopship';
import { tugGeometry, tugMuzzles } from './tug';

// Each hull is built on demand, with the muzzles of its forward guns in model
// units. The unarmed hulls have none.
const built: Record<JungHull, [geometry: () => BufferGeometry, muzzles: Vec3[]]> = {
  'jung-battleship': [battleshipGeometry, battleshipMuzzles],
  'jung-carrier': [carrierGeometry, carrierMuzzles],
  'jung-cruiser': [cruiserGeometry, cruiserMuzzles],
  'jung-destroyer': [destroyerGeometry, destroyerMuzzles],
  'jung-striker': [strikerGeometry, strikerMuzzles],
  'jung-launcher': [launcherGeometry, launcherMuzzles],
  'jung-frigate': [frigateGeometry, frigateMuzzles],
  'jung-picket': [picketGeometry, picketMuzzles],
  'jung-corvette': [corvetteGeometry, corvetteMuzzles],
  'jung-gunboat': [gunboatGeometry, gunboatMuzzles],
  'jung-troopship': [troopshipGeometry, troopshipMuzzles],
  'jung-station': [stationGeometry, stationMuzzles],
  'jung-engineer': [engineerGeometry, engineerMuzzles],
  'jung-miner': [minerGeometry, minerMuzzles],
  'jung-tanker': [tankerGeometry, tankerMuzzles],
  'jung-tug': [tugGeometry, tugMuzzles],
  'jung-bomber': [bomberGeometry, bomberMuzzles],
  'jung-drone': [droneGeometry, droneMuzzles],
};
export const jungGeometry = (hull: JungHull) => built[hull][0]();
export const jungMuzzles = (hull: JungHull) => built[hull][1];
