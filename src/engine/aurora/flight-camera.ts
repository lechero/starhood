import { Vector3, type PerspectiveCamera, type Quaternion } from 'three';
import type { OrbitInput } from '../camera';
import type { ShieldRun } from './shield-run';
import { fieldPoint } from './shield-field';
import type { Exercise } from './exercise';
import { trajectory, launchAt } from './ordnance';
import { shipOrbit } from '../ship-transit';
import { ramp, eaglePose, petrelPose, localTime, type Craft, type Flight } from './sortie';

export type Shot = 'Track' | 'Deck' | 'Wide';
export type Watch = { craft: Craft; shot: Shot; input: OrbitInput };
const pivot = new Vector3();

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
) {
  const { input, craft, shot } = watch;
  const moving = input.update(dt);
  const t = localTime(flight, craft);
  const fighter = craft === 'eagles';
  const launch = flight.outbound;
  const clear = launch ? ramp(t, 0.19, 0.46) : 1 - ramp(t, 0.45, 0.745);
  let azimuth: number, polar: number, distance: number;
  if (shot === 'Wide') {
    pivot.set(10, 0, 9);
    azimuth = -0.58;
    polar = 0.92;
    distance = 245;
  } else if (shot === 'Deck') {
    pivot.set(fighter ? 66 : 21, 0, 12);
    azimuth = fighter ? -0.38 : -0.81;
    polar = 0.63;
    distance = fighter ? 103 : 60;
  } else {
    const pose = fighter ? eaglePose(-1, true, t, launch) : petrelPose(-1, t, launch);
    pivot.set(pose.x, pose.y, pose.z + 0.43);
    if (fighter) {
      const pan = launch ? ramp(t, 0.068, 0.185) * (1 - ramp(t, 0.257, 0.41)) : 0;
      // Travel down the spine toward the tube while the transfer is enclosed.
      if (launch && t > 0.135 && t < 0.28) {
        const lead = ramp(t, 0.135, 0.28);
        pivot.x = 51.85 + 37.15 * lead;
        pivot.y = -15.4 + 2.9 * lead;
      }
      pivot.z += 6.8 * pan;
      azimuth = (launch ? 0.79 : -0.64) + (launch ? 0.39 : 1.55) * clear;
      polar = 0.49 + 0.82 * clear;
      distance = 16 + pan * 26 + 6 * clear;
      if (!launch) {
        polar += 0.195 * ramp(t, 0.69, 0.76) * (1 - ramp(t, 0.84, 0.945));
        azimuth -= 0.52 * ramp(t, 0.21, 0.56) * (1 - ramp(t, 0.63, 0.94));
      }
    } else {
      azimuth = -0.77 + clear * (launch ? -0.21 : 1.68);
      polar = 0.657 + 0.624 * clear;
      distance = 21.5 + clear * 4;
      if (!launch) polar += 0.28 * ramp(t, 0.29, 0.492) * (1 - ramp(t, 0.535, 0.735));
    }
    // Ease back to take in the last pair touching down.
    if (!launch) {
      const pair = ramp(t, 0.88, 1);
      pivot.x -= fighter ? 4.925 * pair : 0;
      pivot.y += fighter ? 0 : 5.8 * pair;
      distance += pair * (fighter ? 9 : 10);
      polar -= 0.12 * pair;
    }
  }
  shipOrbit(
    azimuth + input.azimuth,
    Math.min(1.64, Math.max(0.038, polar + input.polar - Math.PI / 2)),
    camera.quaternion,
  );
  camera.quaternion.premultiply(hull);
  // Fit the action in portrait and keep clear of the transport controls.
  const fit = Math.max(1, ((shot === 'Track' ? 0.78 : 1.25) * h) / w, h < 540 ? 1.32 : 1);
  camera.setViewOffset(w, h, 0, Math.min(h * 0.065, 58), w, h);
  camera.position
    .set(0, 0, (distance * fit * input.distance) / 360)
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
      pivot.set(79, -39, 69);
      azimuth = -1.14;
      polar = 1.19;
      distance = 190;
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
    pivot.set(111, -14, 3.2);
    azimuth = 0.89 - 0.52 * ramp(time, 0, 6);
    polar = 1.13;
    distance = 45;
  } else if (weapon === 'Flak') {
    pivot.set(16, -94, 15);
    azimuth = -0.88 + 0.53 * ramp(time, 0, 6);
    polar = 0.83;
    distance = 113;
  } else if (weapon === 'Railguns') {
    pivot.set(11, -23, 8);
    distance = 48;
    azimuth = -0.81 + 0.28 * ramp(time, 0, 6);
  } else if (weapon === 'Defense') {
    pivot.set(70 - 140 * ramp(time, 0.25, 5.75), -36, 9);
    distance = 94;
    azimuth = -0.34;
    polar = 0.74;
  } else {
    const vertical = weapon === 'Missiles';
    const age = time - launchAt(0, vertical);
    const follow = ramp(age, 0.14, 0.72) * (1 - ramp(time, 4.27, 5.93));
    trajectory(vertical, 0, age, pivot);
    pivot.x = (vertical ? 57 : -23) * (1 - follow) + pivot.x * follow;
    pivot.y = (vertical ? 0 : -31) * (1 - follow) + pivot.y * follow;
    pivot.z = (vertical ? 19 : 3) * (1 - follow) + pivot.z * follow;
    azimuth = vertical ? -0.94 - 0.57 * follow : 0.5 - 0.97 * follow;
    polar = (vertical ? 0.69 : 1.26) + follow * (vertical ? 0.56 : -0.3);
    distance = (vertical ? 34 : 37) + (8 + 43 * ramp(time, 2.55, 3.74)) * follow;
  }
  shipOrbit(
    azimuth + input.azimuth,
    Math.min(2.4, Math.max(0.05, polar + input.polar - Math.PI / 2)),
    camera.quaternion,
  );
  camera.quaternion.premultiply(hull);
  const fit = Math.max(1, ((shot === 'Range' ? 1.32 : wide ? 1.14 : 0.76) * h) / w, h < 540 ? 1.27 : 1);
  camera.setViewOffset(w, h, 0, Math.min(h * 0.065, 58), w, h);
  camera.position
    .set(0, 0, (distance * fit * input.distance) / 360)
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
  camera.setViewOffset(w, h, 0, Math.min(h * 0.053, 48), w, h);
  camera.position
    .set(0, 0, (distance * fit * input.distance) / 360)
    .applyQuaternion(camera.quaternion)
    .addScaledVector(pivot.applyQuaternion(hull), 1 / 360);
  return moving;
}
