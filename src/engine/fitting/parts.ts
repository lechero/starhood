import type { BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Component } from '../../lib/fitting/components';
import type { Mount, Size } from '../../lib/fitting/hardpoints';
import { HullBuilder } from '../aurora/mesh';
import { laserGun, particleGun, pulseBeam } from './parts/beams';
import { cargoFrame, droneBay, dropBlock, fighterBay, shipDock, shuttleBay, shuttleHall, troopBay } from './parts/bays';
import { coilGun, kineticDefense, massDriver, microRail, triCannon } from './parts/coils';
import { coolantLoop, radiator } from './parts/cooling';
import { buoy, disruptor, ftlDrive, preciseDrive } from './parts/drives';
import { baffles, decoys, flareBox, shipsMind, tacLink } from './parts/electronics';
import { plasmaGun, pulseGun } from './parts/energy';
import { autocannon, chainGun, laser, laserGrid } from './parts/guns';
import { counterTubes, dartPod, hawkPod, mineClip, probeRack } from './parts/hawks';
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
} from './parts/hearts';
import { cells, magazine, mineRail, pylon, rack, torpedoTubes, trapRack } from './parts/launchers';
import { mac, macPlan } from './parts/macs';
import { emitter, plating, shieldGenerator, twinShield } from './parts/protection';
import { railGun } from './parts/rails';
import { reactor } from './parts/reactors';
import { brig, clamp, dropRack, droneYard, fabricator, garden, medicare, podRack, shipClamps } from './parts/rooms';
import { seeker, sensorArray, sensorSuite } from './parts/sensors';
import { hangarField, reactiveTiles, shellArmor, stealthSkin } from './parts/skins';
import { thrusters } from './parts/thrusters';
import { bore, block, dark, drum, joint, ringRadius, shell, tube, type Detail, type Pen } from './shapes';

// Models of the parts in real metres. One builder serves each family, and
// every size of it. A part comes with the places its shots leave from.
export type PartModel = {
  geometry: BufferGeometry;
  /** Barrel tips, tube mouths and laser eyes. Shots leave them along +X. */
  muzzles: Vec3[];
  /** Cells that open out of the hull. What they hold leaves along +Z. */
  hatches: Vec3[];
};
type Draw = (pen: Pen, part: Component, fixed: boolean) => Vec3[] | void;

const macs: Draw = (pen, part, fixed) => mac(pen, part.length, part.size, fixed);
const rails: Draw = (pen, part, fixed) => railGun(pen, part.length, part.size, fixed);
const plasmas: Draw = (pen, part, fixed) => plasmaGun(pen, part.length, part.size, fixed);
const pulses: Draw = (pen, part, fixed) => pulseGun(pen, part.length, part.size, fixed);

const coils: Draw = (pen, part, fixed) => coilGun(pen, part.length, part.size, fixed);
const skins: Draw = (pen, part) => stealthSkin(pen, part.length);
const shields: Draw = (pen, part) => shieldGenerator(pen, part.length);
const reactors: Draw = (pen, part) => reactor(pen, part.length);
const drives: Draw = (pen, part) => ftlDrive(pen, part.length);
const thrust: Draw = (pen, part) => thrusters(pen, part.length);
const fins: Draw = (pen, part) => radiator(pen, part.length);
const loops: Draw = (pen, part) => coolantLoop(pen, part.length);
const tubes = ({ effect }: Component) => (effect.kind === 'launcher' ? effect.tubes : 0);
const holds = ({ effect }: Component) =>
  effect.kind === 'launcher' ? effect.holds : effect.kind === 'magazine' ? effect.missiles : 0;

const room = ({ effect, length: l }: Component): [number, number, number] =>
  effect.kind === 'hold' ? effect.room : [0.9 * l, 0.6 * l, 0.3 * l];
const fighters: Draw = (pen, part) => fighterBay(pen, part.length, room(part));
const freight: Draw = (pen, part) => cargoFrame(pen, part.length, room(part));

const draws: Record<string, Draw> = {
  'mac-mini': macs,
  mac: macs,
  'mac-heavy': macs,
  'mac-mega': macs,
  'mac-spinal': macs,
  'rail-xs': rails,
  'rail-s': rails,
  'rail-m': rails,
  'rail-l': rails,
  'rail-xl': rails,
  'plasma-xs': plasmas,
  'plasma-m': plasmas,
  'plasma-l': plasmas,
  'pulse-xs': pulses,
  'pulse-s': pulses,
  pylon: (pen, part) => pylon(pen, part.length),
  'rack-s': (pen, part) => rack(pen, part.length),
  'cells-m': (pen, part) => cells(pen, part.length, tubes(part)),
  'tubes-l': (pen, part) => torpedoTubes(pen, part.length),
  'mine-rail': (pen, part) => mineRail(pen, part.length, holds(part)),
  'trap-rack': (pen, part) => trapRack(pen, part.length, holds(part)),
  magazine: (pen, part) => magazine(pen, part.length, holds(part)),
  'shield-s': shields,
  'shield-m': shields,
  'shield-l': shields,
  'shield-xl': shields,
  emitter: (pen, part) => emitter(pen, part.length),
  'plating-light': (pen, part) => plating(pen, part.length, 1),
  plating: (pen, part) => plating(pen, part.length, 2),
  'plating-heavy': (pen, part) => plating(pen, part.length, 3),
  'reactor-s': reactors,
  'reactor-m': reactors,
  'reactor-l': reactors,
  'reactor-xl': reactors,
  'ftl-s': drives,
  'ftl-m': drives,
  'ftl-l': drives,
  'ftl-xl': drives,
  'ftl-precise': (pen, part) => preciseDrive(pen, part.length),
  'thrusters-s': thrust,
  'thrusters-m': thrust,
  'thrusters-l': thrust,
  'thrusters-xl': thrust,
  radiator: fins,
  'radiator-l': fins,
  'coolant-loop-s': loops,
  'coolant-loop': loops,
  disruptor: (pen, part) => disruptor(pen, part.length),
  'disruptor-buoy': (pen, part) => buoy(pen, part.length),
  'sensor-xs': (pen, part) => seeker(pen, part.length),
  'sensor-suite': (pen, part) => sensorSuite(pen, part.length),
  'sensor-array': (pen, part) => sensorArray(pen, part.length),
  'tac-link': (pen, part) => tacLink(pen, part.length),
  decoys: (pen, part) => decoys(pen, part.length),
  'decoys-xs': (pen, part) => flareBox(pen, part.length),
  baffles: (pen, part) => baffles(pen, part.length),
  'ai-core': (pen, part) => shipsMind(pen, part.length),
  'shuttle-bay': (pen, part) => shuttleBay(pen, part.length, room(part)),
  'drone-bay': (pen, part) => droneBay(pen, part.length, tubes(part)),
  'fighter-bay': fighters,
  'fighter-deck': fighters,
  // A frigate and a destroyer of the United Systems, at their true sizes.
  'ship-dock': (pen, part) => shipDock(pen, part.length, room(part), [160, 38, 30]),
  'ship-dock-xl': (pen, part) => shipDock(pen, part.length, room(part), [300, 62, 48]),
  'troop-bay': (pen, part) => troopBay(pen, part.length, room(part)),
  'drop-block': (pen, part) => dropBlock(pen, part.length),
  'cargo-frame': freight,
  'cargo-frame-l': freight,
  'chain-gun': (pen, part) => chainGun(pen, part.length),
  'chain-gun-twin': (pen, part) => chainGun(pen, part.length, true),
  'autocannon-50': (pen, part, fixed) => autocannon(pen, part.length, fixed),
  pdl: (pen, part) => laser(pen, part.length),
  'pdl-grid': (pen, part) => laserGrid(pen, part.length),
  // The Black Ship.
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
  'shield-xs': shields,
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

/** A plain stand-in of the right size, for a part without a model of its own. */
const standIn: Draw = (pen, part, fixed) => {
  const { length: l } = part;
  if (part.effect.kind !== 'gun') {
    block(pen, [-l / 2, l / 2], [-l * 0.28, l * 0.28], [-0.02 * l, l * 0.12], shell, { cap: dark });
    return;
  }
  const r = l * 0.045;
  if (!fixed)
    drum(
      pen,
      [
        [0, l * 0.18],
        [l * 0.12, l * 0.15],
      ],
      shell,
      { cap: dark },
    );
  tube(
    pen,
    [
      [-0.3 * l, r * 1.6],
      [0.1 * l, r * 1.6],
      [0.12 * l, r],
      [0.7 * l, r],
    ],
    shell,
    { z: l * 0.08, cap: bore },
  );
  return [[0.7 * l, 0, l * 0.08]];
};
export const hasModel = (id: string) => id in draws;

/** The rings of light on the coils of a MAC, breech first, in metres: the charge meter. */
export function macCoils(
  part: Component,
  mount: Mount = part.mounts[0],
): { x: number; radius: number; height: number }[] {
  if (part.family !== 'mac') return [];
  const { coils, c, axis } = macPlan(part.length, part.size, mount === 'fixed');
  return coils.map((x) => ({ x, radius: c, height: axis }));
}

/** Sides of a round shape. More on a large part, which is seen from close by. */
const sides: Record<Size, number> = { XS: 12, S: 14, M: 16, L: 20, XL: 24 };
const opensUp = new Set(['cells-m']);

const built = new Map<string, PartModel>();
/** The model of a part. It is built once and shared, so never dispose of it. */
export function partModel(part: Component, mount: Mount = part.mounts[0], detail: Detail = 'near'): PartModel {
  const fixed = mount === 'fixed';
  const key = `${part.id}:${fixed}:${detail}`;
  let model = built.get(key);
  if (!model) {
    const b = new HullBuilder();
    const near = detail === 'near';
    const mouths =
      (draws[part.id] ?? standIn)({ b, detail, near, steps: near ? sides[part.size] : 6 }, part, fixed) ?? [];
    model = {
      geometry: b.geometry(),
      ...(opensUp.has(part.id) ? { muzzles: [], hatches: mouths } : { muzzles: mouths, hatches: [] }),
    };
    built.set(key, model);
  }
  return model;
}

export type Turning = {
  /** The part without its barrels. */
  still: BufferGeometry;
  /** One set of barrels round the X axis, and where each set stands on the part. */
  barrels: BufferGeometry;
  at: Vec3[];
};
const turning = new Map<string, Turning | undefined>();
/** A rotary gun in two pieces, so that its barrels can turn. Shared like the model. */
export function turningModel(part: Component): Turning | undefined {
  if (part.effect.kind !== 'gun' || part.family !== 'gun') return;
  if (!turning.has(part.id)) {
    const b = new HullBuilder(),
      rotor = { b: new HullBuilder(), at: [] as Vec3[] };
    (draws[part.id] ?? standIn)({ b, detail: 'near', near: true, steps: sides[part.size], rotor }, part, false);
    turning.set(
      part.id,
      rotor.at.length ? { still: b.geometry(), barrels: rotor.b.geometry(), at: rotor.at } : undefined,
    );
  }
  return turning.get(part.id);
}

/** The flat cap on a mount with nothing on it, in metres. */
export function capModel(size: Size): BufferGeometry {
  const key = 'cap:' + size;
  let model = built.get(key);
  if (!model) {
    const b = new HullBuilder(),
      r = ringRadius[size],
      pen: Pen = { b, detail: 'near', near: true, steps: 20 };
    drum(
      pen,
      [
        [-0.1 * r, r],
        [0.06 * r, r],
        [0.1 * r, 0.9 * r],
      ],
      dark,
    );
    drum(
      pen,
      [
        [0.1 * r, 0.62 * r],
        [0.13 * r, 0.58 * r],
      ],
      joint,
    );
    for (const a of [0.25, 0.75, 1.25, 1.75])
      b.box(
        0.77 * r * Math.cos(a * Math.PI),
        0.77 * r * Math.sin(a * Math.PI),
        0.11 * r,
        0.1 * r,
        0.1 * r,
        0.05 * r,
        shell,
      );
    model = { geometry: b.geometry(), muzzles: [], hatches: [] };
    built.set(key, model);
  }
  return model.geometry;
}
