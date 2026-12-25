import { room } from '../bays';
import type { Draw } from '../../parts';
import { shieldGenerator } from '../protection';
import type { Pattern } from '../../salvo';
import { laserGun, particleGun, pulseBeam } from './beams';
import { coilGun, kineticDefense, massDriver, microRail, triCannon } from './coils';
import { counterTubes, dartPod, hawkPod, mineClip, probeRack } from './hawks';
import {
  activeScanner,
  antimatterCore,
  burner,
  capacitor,
  captainsChair,
  cyberSuite,
  dampers,
  fighterMind,
  heatBank,
  plasmaCore,
  powerCell,
  quietDrive,
  scrambler,
} from './hearts';
import {
  brig,
  clamp,
  dropRack,
  droneYard,
  fabricator,
  garden,
  medicare,
  podRack,
  shipClamps,
  shuttleHall,
} from './rooms';
import { twinShield } from './shields';
import { hangarField, reactiveTiles, shellArmor, stealthSkin } from './skins';

// How the parts of The Black Ship look, and how their shots do. parts.ts and
// salvo.ts take what they need from here and from nowhere else in this folder.
const coils: Draw = (pen, part, fixed) => coilGun(pen, part.length, part.size, fixed);
const skins: Draw = (pen, part) => stealthSkin(pen, part.length);

export const blackDraws: Record<string, Draw> = {
  'coil-xs': coils,
  'coil-s': coils,
  'pd-kinetic': (pen, part) => kineticDefense(pen, part.length, part.size),
  'pd-xs': (pen, part) => kineticDefense(pen, part.length, part.size),
  'cannon-tri-s': (pen, part, fixed) => triCannon(pen, part.length, part.size, fixed),
  'rail-micro-xs': (pen, part) => microRail(pen, part.length),
  'mass-driver-m': (pen, part, fixed) => massDriver(pen, part.length, part.size, fixed),
  'laser-m': (pen, part) => laserGun(pen, part.length, part.size),
  'laser-l': (pen, part) => laserGun(pen, part.length, part.size),
  'particle-l': (pen, part, fixed) => particleGun(pen, part.length, part.size, fixed),
  'particle-xl': (pen, part, fixed) => particleGun(pen, part.length, part.size, fixed),
  'pulse-beam': (pen, part, fixed) => pulseBeam(pen, part.length, part.size, fixed),
  'pulse-beam-turret': (pen, part, fixed) => pulseBeam(pen, part.length, part.size, fixed),
  'hawk-pod': (pen, part) => hawkPod(pen, part.length),
  'counter-tubes': (pen, part) => counterTubes(pen, part.length),
  'mine-clip': (pen, part) => mineClip(pen, part.length),
  'dart-pod-xs': (pen, part) => dartPod(pen, part.length),
  'probe-rack': (pen, part) => probeRack(pen, part.length),
  'shield-xs': (pen, part) => shieldGenerator(pen, part.length),
  'shield-twin-l': (pen, part) => twinShield(pen, part.length),
  'shield-twin-xl': (pen, part) => twinShield(pen, part.length),
  'capacitor-m': (pen, part) => capacitor(pen, part.length),
  'hangar-field': (pen, part) => hangarField(pen, part.length),
  'reactive-s': (pen, part) => reactiveTiles(pen, part.length),
  'reactive-l': (pen, part) => reactiveTiles(pen, part.length),
  'shell-l': (pen, part) => shellArmor(pen, part.length),
  'shell-xl': (pen, part) => shellArmor(pen, part.length),
  'skin-m': skins,
  'skin-l': skins,
  'skin-xl': skins,
  'cell-xs': (pen, part) => powerCell(pen, part.length),
  'core-plasma-l': (pen, part) => plasmaCore(pen, part.length, 1),
  'core-plasma-xl': (pen, part) => plasmaCore(pen, part.length, 3),
  'core-antimatter-xl': (pen, part) => antimatterCore(pen, part.length),
  'heat-bank-m': (pen, part) => heatBank(pen, part.length),
  'heat-bank-l': (pen, part) => heatBank(pen, part.length),
  'quiet-drive-l': (pen, part) => quietDrive(pen, part.length),
  'burner-xs': (pen, part) => burner(pen, part.length),
  'dampers-xs': (pen, part) => dampers(pen, part.length),
  'scanner-active': (pen, part) => activeScanner(pen, part.length),
  scrambler: (pen, part) => scrambler(pen, part.length),
  'cyber-suite': (pen, part) => cyberSuite(pen, part.length),
  'captains-chair': (pen, part) => captainsChair(pen, part.length),
  'mind-xs': (pen, part) => fighterMind(pen, part.length),
  'drop-rack': (pen, part) => dropRack(pen, part.length, room(part), 8),
  'pod-rack': (pen, part) => podRack(pen, part.length, room(part), 20),
  'mining-drones': (pen, part) => droneYard(pen, part.length, room(part)),
  'fabricator-m': (pen, part) => fabricator(pen, part.length, false),
  'fabricator-l': (pen, part) => fabricator(pen, part.length, true),
  medicare: (pen, part) => medicare(pen, part.length),
  brig: (pen, part) => brig(pen, part.length),
  garden: (pen, part) => garden(pen, part.length),
  'clamp-s': (pen, part) => clamp(pen, part.length),
  'berth-xl': (pen, part) => shipClamps(pen, part.length),
  'berth-l': (pen, part) => shipClamps(pen, part.length),
  'shuttle-hall': (pen, part) => shuttleHall(pen, part.length, room(part), 40),
};

// A beam is there all at once and stays for a moment: its tail is longer than the way.
const beam = (color: number, width: number, stays: number): Pattern => ({
  rounds: 1,
  gap: 0,
  flight: 0.1,
  tail: 10 * stays,
  width,
  color,
});
/** Guns that do not look like the rest of their family. */
export const blackPatterns: Record<string, Pattern> = {
  'laser-m': beam(0xff8d5a, 0.05, 0.5),
  'laser-l': beam(0xff8d5a, 0.05, 0.7),
  'particle-l': beam(0xe2a0ff, 0.035, 0.6),
  'particle-xl': beam(0xe2a0ff, 0.035, 0.9),
  'pulse-beam': beam(0x7fc4ff, 0.05, 1.5),
  'pulse-beam-turret': beam(0x7fc4ff, 0.05, 1.3),
  'mass-driver-m': { rounds: 2, gap: 0.8, flight: 0.9, tail: 0.05, width: 0.05, color: 0xffd9a0 },
  'coil-xs': { rounds: 10, gap: 0.13, flight: 0.36, tail: 0.08, width: 0.04, color: 0x9fd8ff },
  'coil-s': { rounds: 10, gap: 0.13, flight: 0.36, tail: 0.08, width: 0.04, color: 0x9fd8ff },
  'pd-kinetic': { rounds: 16, gap: 0.05, flight: 0.3, tail: 0.05, width: 0.03, color: 0xffcf83 },
  'pd-xs': { rounds: 16, gap: 0.05, flight: 0.3, tail: 0.05, width: 0.03, color: 0xffcf83 },
  'cannon-tri-s': { rounds: 2, gap: 0.9, flight: 0.5, tail: 0.12, width: 0.05, color: 0xffb060 },
  'rail-micro-xs': { rounds: 1, gap: 0, flight: 0.3, tail: 0.4, width: 0.06, color: 0xbfe2ff },
};
