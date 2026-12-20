import { Vector3, type PerspectiveCamera, type Quaternion } from 'three';
import type { OrbitInput } from '../camera';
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
      pivot.z += 6.8 * pan;
      azimuth = (launch ? 0.79 : -0.64) + (launch ? 0.39 : 1.55) * clear;
      polar = 0.49 + 0.82 * clear;
      distance = 16 + pan * 26 + 6 * clear;
    } else {
      azimuth = -0.77 + clear * (launch ? -0.21 : 1.68);
      polar = 0.657 + 0.624 * clear;
      distance = 21.5 + clear * 4;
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
