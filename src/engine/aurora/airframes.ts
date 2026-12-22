import type { Wing } from '../../lib/flight/aurora/grid';
import { metresPerUnit } from './profile';

// Nose to tail, excluding exhaust. The fleet inspector and the carrier
// use the same lengths, even with the wings folded and the gear down.
export const lengthM = { eagle: 17, corinari: 21, takaran: 23, petrel: 42 };
const meshLength = { eagle: 14.4, corinari: 14.315, takaran: 14.475, petrel: 12.03 };
export const petrelMetres = lengthM.petrel / meshLength.petrel;
export const deckScale = (type: Wing | 'petrel') => lengthM[type] / meshLength[type] / metresPerUnit;

// Local distances from the airframe origin to the extended landing shoes.
export const fighterFeet = 1.575;
export const petrelFeet = 1.868;
export const fighterDeck = 6.78;
export const apronDeck = 3.69;
export const fighterPadZ = (type: Wing) => fighterDeck + fighterFeet * deckScale(type);
export const shuttlePadZ = apronDeck + petrelFeet * deckScale('petrel');
export const fighterX = (lead: boolean) => (lead ? 51.85 : 42);
export const reserveX = (lead: boolean) => (lead ? 71.55 : 61.7);
export const fighterY = 15.4;
export const apronX = 21.3;
export const apronY = 5.8;
export const launchTubes = [
  { x: 94, y: 12.5, z: 10.6 },
  { x: 88, y: 18.5, z: 10.8 },
];
