import { Vector3, type PerspectiveCamera, type Quaternion } from 'three';
import { modelNear, type OrbitInput } from '../camera';
import type { ShieldRun } from './shield-run';
import { fieldPoint } from './shield-field';
import { launchAt, type Exercise } from './exercise';
import { lanes, roundState } from './ordnance-flight';
import { shipOrbit } from '../ship-transit';
import type { Wing } from '../../lib/flight/aurora/grid';
import { apronX, apronY, launchTubes, lengthM, lift, liftTop } from './airframes';
import { metresPerUnit } from './profile';
import { turrets } from './fittings';
import { ramp, leadPose, localTime, type Craft, type Flight } from './sortie';

export type Shot = 'Track' | 'Chase' | 'Deck' | 'Wide';
export type Watch = { craft: Craft; shot: Shot; input: OrbitInput };
const pivot = new Vector3();
const focus = new Vector3();

// Direct the shot in the moving carrier frame. Look down into the wells
// during capture, then lower to the horizon as the lead ship clears the rim.
export function flightCamera(
  camera: PerspectiveCamera,
  hull: Quaternion,
  watch: Watch,
  flight: Flight,
  w: number,
  h: number,
  dt: number,
  wing: Wing = 'eagle',
) {
  const { input, craft, shot } = watch;
  const moving = input.update(dt);
  const t = localTime(flight, craft);
  const fighter = craft === 'eagles';
  const launch = flight.outbound;
  const clear = launch ? ramp(t, 0.312, 0.467) : 1 - ramp(t, 0.45, 0.745);
  let azimuth: number, polar: number, distance: number;
  if (shot === 'Wide') {
    pivot.set(0, 0, 0);
    azimuth = -0.43;
    polar = 0.92;
    distance = 274;
  } else if (shot === 'Deck') {
    pivot.set(fighter ? 78 : apronX, 0, fighter ? 8 : 4);
    azimuth = fighter ? -0.22 : -0.81;
    polar = fighter ? 0.46 : 0.62;
    distance = fighter ? 76 : 43;
  } else {
    const pose = leadPose(craft, flight, wing);
    const length = lengthM[fighter ? wing : 'petrel'] / metresPerUnit;
    const chase = shot === 'Chase';
    pivot.set(pose.x, pose.y, pose.z + 0.05 * length);
    azimuth = chase ? pose.yaw - 1.31 : (launch ? 0.54 : -0.57) + (launch ? 0.49 : 1.3) * clear;
    polar = (fighter ? 0.39 : 0.68) + (fighter ? 0.83 : 0.51) * clear;
    if (chase) polar += 0.13 * clear;
    distance = length * ((fighter ? 2.45 : 2.04) + 0.36 * clear);
    if (fighter && launch) {
      // The Eagle rides the rail inside the closed bay, so watch the lane
      // door open over the slot until the shot comes out of it.
      const tube = launchTubes[0];
      const pan = 1 - ramp(t, 0.227, 0.334);
      const gate = 1 - ramp(t, 0.331, 0.365);
      pivot.x += (tube.x - pose.x) * gate;
      pivot.y += (-tube.y - pose.y) * gate;
      pivot.z += (tube.z - pose.z) * gate + 7 * pan + (chase ? 1.6 : 0.5) * gate;
      distance += 23 * pan + (chase ? 6 : 3) * gate;
      azimuth += (chase ? 0.44 : 0.66) * gate;
      polar += (chase ? 0 : 0.53) * gate;
    }
    // Ease back to take in the last pair touching down.
    if (!launch) {
      const pair = ramp(t, 0.91, 1);
      if (fighter) {
        // Stay over the lift while it takes the lead below, for the wingman.
        const below = ramp(t, 0.72, 0.8);
        pivot.x += (lift.x - pose.x) * below;
        pivot.y += (-lift.y - pose.y) * below;
        pivot.z += (liftTop + 0.6 - pose.z) * below;
      }
      pivot.y += fighter ? 0 : apronY * pair;
      distance += pair * (fighter ? 12 : 14);
      polar -= 0.13 * pair;
    }
  }
  shipOrbit(
    azimuth + input.azimuth,
    Math.min(1.64, Math.max(0.038, polar + input.polar - Math.PI / 2)),
    camera.quaternion,
  );
  camera.quaternion.premultiply(hull);
  // Fit the action in portrait and keep clear of the transport controls.
  const fit = Math.max(1, ((shot === 'Track' || shot === 'Chase' ? 0.71 : 1.15) * h) / w, h < 540 ? 1.32 : 1);
  const radius = (distance * fit * input.distance) / 360;
  camera.near = modelNear(radius);
  camera.setViewOffset(w, h, 0, Math.min(h * 0.065, 58), w, h);
  camera.position
    .set(0, 0, radius)
    .applyQuaternion(camera.quaternion)
    .addScaledVector(pivot.applyQuaternion(hull), 1 / 360);
  return moving;
}

export type WeaponView = { play: Exercise; input: OrbitInput };
export function weaponCamera(
  camera: PerspectiveCamera,
  hull: Quaternion,
  view: WeaponView,
  w: number,
  h: number,
  dt: number,
) {
  const {
    input,
    play: { weapon, time, camera: shot },
  } = view;
  const moving = input.update(dt);
  let azimuth = -0.65,
    polar = 1.05,
    distance = 75;
  const wide = shot === 'Wide';
  if (shot === 'Range') {
    if (weapon === 'Railguns' || weapon === 'Flak') {
      pivot.set(11, -84, 14);
      azimuth = -1.24;
      polar = 0.89;
      distance = 179;
    } else if (weapon === 'Defense') {
      pivot.set(0, -62, 5);
      azimuth = -0.13;
      polar = 0.57;
      distance = 256;
    } else if (weapon === 'Plasma') {
      pivot.set(162, -9, 4);
      azimuth = 0.32;
      polar = 1.02;
      distance = 169;
    } else if (weapon === 'Missiles') {
      pivot.set(65, -44, 58);
      azimuth = -1.14;
      polar = 1.19;
      distance = 218;
    } else {
      pivot.set(-58, -57, 8);
      azimuth = 0.07;
      polar = 0.78;
      distance = 317;
    }
  } else if (wide) {
    pivot.set(0, -24, 14);
    distance = 268;
    azimuth = -0.41;
    polar = 0.8;
  } else if (weapon === 'Plasma') {
    pivot.set(108, -5, 2.5);
    azimuth = 0.89 - 0.52 * ramp(time, 0, 6);
    polar = 1.13;
    distance = 34;
  } else if (weapon === 'Flak') {
    pivot.set(16, -94, 15);
    azimuth = -0.88 + 0.53 * ramp(time, 0, 6);
    polar = 0.83;
    distance = 113;
  } else if (weapon === 'Railguns') {
    // Open on the starboard lift. Pull back to include its partner as
    // the second volley starts, then return to the hatch as it closes.
    const [aft, fore] = turrets;
    const pair = ramp(time, 1.15, 2.45) * (1 - ramp(time, 4.65, 5.85));
    pivot.set(aft.x + (fore.x - aft.x) * pair / 2, aft.y - 1.6, aft.z + 1);
    distance = 10.5 + 15.5 * pair;
    polar = 0.82 + 0.19 * pair;
    azimuth = -0.68 + 0.7 * ramp(time, 0, 6);
  } else if (weapon === 'Defense') {
    pivot.set(70 - 140 * ramp(time, 0.25, 5.75), -36, 9);
    distance = 94;
    azimuth = -0.34;
    polar = 0.74;
  } else {
    const vertical = weapon === 'Missiles';
    const lane = lanes[weapon][0];
    const age = time - launchAt(0, vertical);
    const follow = ramp(age, 0, 0.42);
    const impact = ramp(age, lane.impact - 0.32, lane.impact + 0.1);
    const reset = ramp(age, lane.impact + 0.27, lane.impact + 1.48);
    const state = roundState(lane, age);
    // Keep the lens on the mouth until release, follow the actual centre
    // of mass, then widen to show the impact and the remaining launches.
    pivot
      .fromArray(lane.mouth)
      .lerp(focus.fromArray(state.position), follow)
      .lerp(focus.fromArray(lane.target), impact)
      .multiplyScalar((1 - reset) / metresPerUnit);
    // Centre the opening shot between the three banks before following
    // the lead round, keeping the bow pair below the drill controls.
    if (vertical) pivot.x += 8 * (1 - follow);
    pivot.y -= 17 * reset;
    azimuth = vertical ? -0.94 - 0.57 * follow : 0.55 - 0.92 * follow;
    polar = (vertical ? 0.69 : 1.26) + follow * (vertical ? 0.56 : -0.12);
    // The same lens distance lets the two different lengths read at scale.
    const close = 132 / metresPerUnit;
    distance = (close + 13 * (1 - follow) + 32 * impact) * (1 - reset) + 295 * reset;
  }
  shipOrbit(
    azimuth + input.azimuth,
    Math.min(2.4, Math.max(0.05, polar + input.polar - Math.PI / 2)),
    camera.quaternion,
  );
  camera.quaternion.premultiply(hull);
  const fit = Math.max(1, ((shot === 'Range' ? 1.32 : wide ? 1.14 : 0.76) * h) / w, h < 540 ? 1.27 : 1);
  const radius = (distance * fit * input.distance) / 360;
  camera.near = modelNear(radius);
  camera.setViewOffset(w, h, 0, Math.min(h * 0.065, 58), w, h);
  camera.position
    .set(0, 0, radius)
    .applyQuaternion(camera.quaternion)
    .addScaledVector(pivot.applyQuaternion(hull), 1 / 360);
  return moving;
}

export type ShieldView = { play: ShieldRun; input: OrbitInput };
export function shieldCamera(
  camera: PerspectiveCamera,
  hull: Quaternion,
  view: ShieldView,
  w: number,
  h: number,
  dt: number,
) {
  const { input, play } = view;
  const moving = input.update(dt);
  const close = play.camera === 'Impact',
    far = play.camera === 'Approach';
  let azimuth = -0.35,
    polar = 0.97,
    distance = 290;
  pivot.set(0, -8, 0);
  if (close) {
    const first = play.contacts.find((c) => !c.intercepted)!;
    fieldPoint(first.x, first.bearing, pivot);
    pivot.y += 6;
    azimuth = play.kind === 'Missile salvo' ? -0.78 : 0.73;
    polar = 1.12;
    distance = play.kind === 'Missile salvo' ? 143 : 101;
  } else if (far) {
    pivot.set(0, -43, 3);
    distance = 340;
    azimuth = 0.19;
    polar = 0.39;
  }
  shipOrbit(
    azimuth + input.azimuth,
    Math.min(2.57, Math.max(0.05, polar + input.polar - Math.PI / 2)),
    camera.quaternion,
  );
  camera.quaternion.premultiply(hull);
  const fit = Math.max(1, ((close ? 0.9 : 1.27) * h) / w, h < 540 ? 1.27 : 1);
  const radius = (distance * fit * input.distance) / 360;
  camera.near = modelNear(radius);
  camera.setViewOffset(w, h, 0, Math.min(h * 0.053, 48), w, h);
  camera.position
    .set(0, 0, radius)
    .applyQuaternion(camera.quaternion)
    .addScaledVector(pivot.applyQuaternion(hull), 1 / 360);
  return moving;
}
