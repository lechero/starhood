import { Matrix4, type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { pickSurface } from './admiral-pick';
import { isPilotKey, type Stick, stickFrom } from './aurora/helm';
import { modelNear, ORBIT_TURN, OrbitInput } from './camera';
import { shipOrbit } from './ship-transit';

/** Orbit a point on the model, stand still and look about, fly the camera by hand, or ride behind a craft the pilot flies. */
export type FreeMode = 'orbit' | 'look' | 'fly' | 'chase';

/** The keys that move a camera flown by hand, by their place on the keyboard. */
export const flyKeys = {
  KeyW: 'Ahead',
  KeyS: 'Back',
  KeyA: 'Left',
  KeyD: 'Right',
  KeyE: 'Up',
  KeyQ: 'Down',
  KeyR: 'Up',
  KeyF: 'Down',
  ShiftLeft: 'Faster',
  ShiftRight: 'Faster',
} as const;
const isFlyKey = (code: string) => code in flyKeys;

/**
 * How fast a camera flown by hand moves, in the units of the clearance, a
 * second. It covers its distance to whatever lies ahead in about a second, so
 * it slows as it closes. With nothing ahead it keeps to a pace set by the
 * subject's length.
 */
export function flySpeed(clearance: number | undefined, length: number) {
  if (clearance === undefined) return length * 0.25;
  return Math.max(length * 4e-4, Math.min(length * 0.75, clearance * 1.1));
}
/** How far the lens of a free look opens and closes. At one it is the lens of the main view. */
export const widest = 0.6;
export const closest = 24;
/** A look turns this much faster than the sky under the finger, so that two swipes show what lies behind. */
const LOOK_TURN = 2;
/** From farther off than this, in subject lengths, a look does not stand where the camera is. It stands beside her. */
const LOOK_FROM = 8;
/** A flying lens stops this far short of the surface it looks at, in subject lengths. */
export const standoff = 2e-4;
// A craft's nose is +X and its canopy +Z. The camera looks along -Z with +Y up.
const astern = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(-1, 0, 0)),
);
const canopy = new Vector3(0, 0, 1);
const wing = new Vector3(1, 0, 0);

// A separate input keeps the main zoom ruler, bearing lock and tracked
// contact intact. The pivot lives on the model, even while it manoeuvres.
export function shipFreeView(
  surface: HTMLElement,
  camera: PerspectiveCamera,
  bearing: Pick<OrbitInput, 'azimuth' | 'polar'>,
  wake: () => void,
  pickContact?: (x: number, y: number) => boolean,
) {
  // Flying keys are taken before the orbit input sees them, so an arrow
  // turns the fighter and not the camera.
  const held = new Set<string>();
  let mode: FreeMode = 'orbit';
  let steer: ((stick: Stick) => void) | undefined;
  const mine = (code: string) => (mode === 'fly' ? isFlyKey(code) : mode === 'chase' && isPilotKey(code));
  function key(event: KeyboardEvent) {
    const down = event.type === 'keydown';
    // A key let go always counts, or a chord with a modifier would leave it held.
    if (down && (event.ctrlKey || event.metaKey || event.altKey || !mine(event.code))) return;
    if (!down && !held.has(event.code)) return;
    if (down) held.add(event.code);
    else held.delete(event.code);
    event.preventDefault();
    event.stopImmediatePropagation();
    steer?.(stickFrom(held));
    wake();
  }
  function letGo() {
    if (!held.size) return;
    held.clear();
    steer?.(stickFrom(held));
  }
  const keys = { capture: true };
  surface.addEventListener('keydown', key, keys);
  surface.addEventListener('keyup', key, keys);
  surface.addEventListener('blur', letGo);
  const input = new OrbitInput(surface, wake);
  input.minPolar = 0;
  input.maxPolar = Math.PI;
  input.zoomFrequency = 14;
  // Measure zoom in subject lengths, so it follows the dolly from a
  // launch aperture to the much smaller fighter without losing user input.
  const nearest = 1 / 150;
  input.minDistance = nearest;
  const center = new Vector3();
  const local = new Vector3();
  const pivot = new Vector3();
  const offset = new Vector3();
  const back = new Vector3();
  let subject: Object3D | undefined;
  let home = 1;
  let followed: number | undefined;
  // Look and fly: where the camera is, in the subject's frame, so it rides along with her.
  const eye = new Vector3();
  const standing = (m: FreeMode) => m === 'look' || m === 'fly';
  // Look: how far the lens is closed, where that is going, and the view it began with.
  let lens = 1;
  let lensGoal = 1;
  let began = { eye: new Vector3(), azimuth: 0, polar: 0 };
  const glide = new Vector3();
  const want = new Vector3();
  let clearance: number | undefined;
  let probed = 0;
  let reach = 1;
  // Chase: the attitude the camera has caught up with, and the bearing the look starts from.
  const follow = new Quaternion();
  const attitude = new Quaternion();
  const look = new Quaternion();
  let caught = false;
  let ahead = { azimuth: 0, polar: 0, distance: 1 };
  const chaseHome = 3.4;

  function reset() {
    if (mode === 'chase') {
      input.setAngles(ahead.azimuth, ahead.polar);
      input.setDistance(chaseHome);
      return wake();
    }
    if (mode === 'look') {
      eye.copy(began.eye);
      input.turnTo(began.azimuth, began.polar);
      lensGoal = 1;
      return wake();
    }
    if (mode === 'fly') set('orbit');
    local.copy(center);
    input.setAngles(bearing.azimuth, bearing.polar);
    input.setDistance(home);
    wake();
  }

  // What lies straight ahead of the lens, and how far.
  function probe() {
    if (!subject) return;
    camera.updateMatrixWorld();
    const near = camera.near;
    camera.near = 0;
    clearance = pickSurface([subject], camera, 0, 0, true)?.distance;
    camera.near = near;
  }

  // Move the lens by hand, keeping its place in the subject's frame.
  function shift(x: number, y: number, z: number) {
    if (!subject) return;
    // Ahead is -Z. It cannot be pushed through the surface it looks at.
    if (clearance !== undefined && z < 0) z = -Math.min(-z, Math.max(0, clearance - reach * standoff));
    offset.set(x, y, z).applyQuaternion(camera.quaternion);
    subject.localToWorld(eye).add(offset);
    subject.worldToLocal(eye);
    if (clearance !== undefined) clearance = Math.max(0, clearance + z);
    wake();
  }

  function pan(dx: number, dy: number) {
    if (!subject) return;
    if (mode === 'fly') {
      const depth = clearance ?? reach;
      const units = (2 * depth) / (surface.clientHeight * camera.projectionMatrix.elements[5]);
      return shift(-dx * units, dy * units, 0);
    }
    const units = (2 * camera.position.distanceTo(pivot)) / (surface.clientHeight * camera.projectionMatrix.elements[5]);
    offset.set(-dx, dy, 0).applyQuaternion(camera.quaternion).multiplyScalar(units);
    subject.localToWorld(local).add(offset);
    subject.worldToLocal(local);
    wake();
  }
  input.onAlternatePan = pan;

  // On the spot a wheel or a pinch closes the lens, as on a pair of binoculars.
  function focusLens(deltaLog: number) {
    lensGoal = Math.max(widest, Math.min(closest, lensGoal * Math.exp(-deltaLog)));
    wake();
  }
  function keepBeginning() {
    began = { eye: eye.clone(), azimuth: input.azimuth, polar: input.polar };
  }

  // Take up a look: where the camera stands now, turned as it is turned, so that
  // nothing jumps. The next one it is turned to, or one that is too far off to
  // see anything of her, is looked at from her side.
  function stand(root: Object3D, length: number, distance: number, aperture?: Vector3) {
    root.updateWorldMatrix(true, false);
    root.localToWorld(aperture ? pivot.copy(aperture) : pivot.setScalar(0));
    camera.updateMatrixWorld();
    if (!subject && camera.position.distanceTo(pivot) < LOOK_FROM * length) {
      // The main view keeps her clear of the panels, so it is not turned quite to the middle of the screen.
      back.set(0, 0, 0.5).unproject(camera).sub(camera.position).normalize();
      const level = Math.hypot(back.x, back.y);
      input.setAngles(level > 1e-3 ? Math.atan2(-back.x, back.y) : bearing.azimuth, Math.atan2(level, -back.z));
      eye.copy(camera.position);
      lens = lensGoal = Math.max(widest, Math.min(closest, camera.zoom));
    } else {
      if (!subject) input.setAngles(bearing.azimuth, bearing.polar);
      back.set(0, 0, 1).applyQuaternion(shipOrbit(input.azimuth, input.polar, camera.quaternion));
      eye.copy(pivot).addScaledVector(back, distance);
    }
    root.worldToLocal(eye);
    if (aperture) center.copy(aperture);
    else center.setScalar(0);
    local.copy(center);
    clearance = undefined;
    keepBeginning();
  }

  // A wheel or a pinch carries a flying lens toward what it looks at.
  function dolly(deltaLog: number) {
    probe();
    shift(0, 0, (clearance ?? reach) * (Math.exp(deltaLog) - 1));
  }

  function set(next: FreeMode, stick?: (stick: Stick) => void) {
    letGo();
    steer = next === 'chase' ? stick : undefined;
    if (next === mode) return;
    if (mode === 'chase') {
      input.minDistance = nearest;
      input.setDistance(ahead.distance);
    }
    if (standing(mode) && !standing(next) && subject) {
      // Orbit on about the point the lens was looking at, from where it is.
      probe();
      if (mode === 'look' && clearance === undefined) {
        // Whoever was looking at the sky goes back to circling her.
        local.copy(center);
        input.setDistance(home);
      } else {
        const depth = clearance ?? reach;
        back.set(0, 0, 1).applyQuaternion(camera.quaternion);
        subject.localToWorld(local.copy(eye)).addScaledVector(back, -depth);
        subject.worldToLocal(local);
        input.setDistance(Math.max(input.minDistance, depth / reach));
      }
    }
    if (standing(next) && !standing(mode) && subject) {
      // Start from where the orbit would stand without its long lens.
      back.set(0, 0, 1).applyQuaternion(camera.quaternion);
      clearance = input.distance * reach;
      subject.localToWorld(eye.copy(local)).addScaledVector(back, clearance);
      subject.worldToLocal(eye);
    }
    if (next === 'fly') {
      glide.setScalar(0);
      probed = 0;
    }
    if (next === 'look') {
      lens = lensGoal = 1;
      keepBeginning();
    } else input.turnRate = ORBIT_TURN;
    if (next === 'chase') {
      ahead = { azimuth: input.azimuth, polar: input.polar, distance: input.distance };
      input.setDistance(chaseHome);
      caught = false;
    }
    input.onZoom = next === 'fly' ? dolly : next === 'look' ? focusLens : undefined;
    // On the spot there is nothing to slide, so Shift and a drag turns the view as well.
    input.onAlternatePan = next === 'look' ? undefined : pan;
    mode = next;
    wake();
  }

  function focus(event: MouseEvent) {
    if (!subject || event.defaultPrevented || mode !== 'orbit') return;
    const rect = surface.getBoundingClientRect();
    if (pickContact?.(event.clientX - rect.left, event.clientY - rect.top)) return;
    const x = (2 * (event.clientX - rect.left)) / rect.width - 1;
    const y = 1 - (2 * (event.clientY - rect.top)) / rect.height;
    const hit = pickSurface([subject], camera, x, y, true);
    if (!hit) return;
    subject.worldToLocal(local.copy(hit.point));
    wake();
  }
  surface.addEventListener('click', focus);

  return {
    reset,
    get mode() {
      return mode;
    },
    /** Stand still and turn the lens any way, or go back to orbiting. */
    look(enabled: boolean) {
      set(enabled ? 'look' : 'orbit');
    },
    /** Fly the lens by hand with W A S D, or go back to orbiting. */
    fly(enabled: boolean) {
      set(enabled ? 'fly' : 'orbit');
    },
    /** Ride behind the subject while the pilot's keys go to `stick`, or go back to orbiting. */
    chase(stick?: (stick: Stick) => void) {
      set(stick ? 'chase' : 'orbit', stick);
    },
    pan(enabled: boolean) {
      input.onPan = enabled ? pan : undefined;
    },
    zoom(direction: 'in' | 'out') {
      const step = direction === 'in' ? Math.log(0.7) : -Math.log(0.7);
      if (mode === 'fly') return dolly(step);
      if (mode === 'look') return focusLens(step);
      input.zoomBy(direction === 'in' ? 0.7 : 1 / 0.7);
    },
    update(
      dt: number,
      root: Object3D,
      length: number,
      depth: number,
      aperture?: Vector3,
      battleId?: number,
      // Seconds since the last frame. `dt` is far longer when easing is switched off.
      elapsed = dt,
    ) {
      const step = Math.min(elapsed, 0.1);
      reach = length;
      if (mode === 'chase' && root === subject) {
        const turning = input.update(dt);
        // Catch up with her attitude a moment late, so a turn is seen as a turn.
        root.getWorldQuaternion(attitude);
        if (caught) follow.slerp(attitude, 1 - Math.exp(-step / 0.16));
        else follow.copy(attitude);
        const settling = follow.angleTo(attitude) > 1e-4;
        caught = true;
        camera.quaternion
          .copy(follow)
          .multiply(look.setFromAxisAngle(canopy, input.azimuth - ahead.azimuth))
          .multiply(astern)
          .multiply(look.setFromAxisAngle(wing, input.polar - ahead.polar));
        input.minDistance = 1.2;
        input.maxDistance = 60;
        const distance = input.distance * length;
        root.getWorldPosition(pivot);
        back.set(0, 0.15, 1).applyQuaternion(camera.quaternion);
        camera.position.copy(pivot).addScaledVector(back, distance);
        camera.zoom = 1;
        camera.near = modelNear(distance);
        camera.clearViewOffset();
        return turning || settling || held.size > 0;
      }
      const portrait = 1 / Math.min(1, camera.aspect);
      const battle = battleId !== undefined;
      // Frame the new subject along the short edge, even after rotating a
      // phone. A fighter can pull back far enough to see the whole fight.
      const unit = battle ? length * portrait : length;
      home = battle ? 1.35 : Math.min(1.35 * portrait, Math.max(0.7, depth / length));
      if (mode === 'look') {
        if (root !== subject || followed !== battleId) {
          stand(root, length, home * unit, aperture);
          subject = root;
          followed = battleId;
        }
        const turning = input.update(dt);
        shipOrbit(input.azimuth, input.polar, camera.quaternion);
        root.localToWorld(camera.position.copy(eye));
        const left = Math.log(lensGoal / lens);
        const closing = Math.abs(left) > 1e-3;
        lens = closing ? lens * Math.exp(left * (1 - Math.exp(-dt * 11))) : lensGoal;
        camera.zoom = lens;
        root.getWorldPosition(offset);
        const range = Math.max(length * 1e-3, clearance ?? camera.position.distanceTo(offset));
        camera.near = modelNear(Math.min(range, length)) * 0.6;
        camera.clearViewOffset();
        // The closer the lens, the finer a drag turns it.
        const turn = (2 * LOOK_TURN) / (surface.clientHeight * camera.projectionMatrix.elements[5]);
        input.turnRate = { x: turn, y: turn };
        return turning || closing;
      }
      if (mode === 'fly' && root === subject) {
        const turning = input.update(dt);
        shipOrbit(input.azimuth, input.polar, camera.quaternion);
        const fast = held.has('ShiftLeft') || held.has('ShiftRight') ? 4 : 1;
        const axis = (plus: string, minus: string, also = '', less = '') =>
          Number(held.has(plus) || held.has(also)) - Number(held.has(minus) || held.has(less));
        want
          .set(axis('KeyD', 'KeyA'), axis('KeyE', 'KeyQ', 'KeyR', 'KeyF'), axis('KeyS', 'KeyW'))
          .multiplyScalar(flySpeed(clearance, length) * fast);
        glide.lerp(want, 1 - Math.exp(-step / 0.11));
        const moving = glide.lengthSq() > (length * 1e-6) ** 2;
        if (moving) shift(glide.x * step, glide.y * step, glide.z * step);
        else glide.setScalar(0);
        root.localToWorld(camera.position.copy(eye));
        camera.zoom = 1;
        root.getWorldPosition(offset);
        const range = Math.max(length * 1e-3, clearance ?? camera.position.distanceTo(offset));
        camera.near = Math.max(length * 1e-5, modelNear(Math.min(range, length)) * 0.6);
        camera.clearViewOffset();
        // Look ahead again a few times a second while anything changes.
        if ((moving || turning) && (probed += step) > 0.2) {
          probed = 0;
          probe();
        }
        return turning || moving || held.size > 0;
      }
      input.maxDistance = battle ? Math.max(1.35, 20 / unit) : Math.max(12, 1.35 * portrait);
      // During catapult travel the focus moves along the carrier. Keep
      // the pilot's pan relative to that point until the fighter takes over.
      local.sub(center);
      if (aperture) center.copy(aperture);
      else center.setScalar(0);
      local.add(center);
      if (root !== subject || followed !== battleId) {
        // A lens flown by hand belongs to the subject it was flown about.
        if (mode === 'fly' && subject) {
          mode = 'orbit';
          input.onZoom = undefined;
          letGo();
        }
        caught = false;
        if (!subject) reset();
        else {
          local.copy(center);
          // Keep the chosen bearing across subjects. Fit a new contact
          // after a macro close-up, but never jump on rail release.
          if (followed !== battleId) input.setDistance(home);
        }
        subject = root;
        followed = battleId;
      }
      const moving = input.update(dt);
      shipOrbit(input.azimuth, input.polar, camera.quaternion);
      back.set(0, 0, 1).applyQuaternion(camera.quaternion);
      root.localToWorld(pivot.copy(local));
      root.getWorldPosition(offset);
      offset.subVectors(pivot, offset);
      // Once the camera reaches the ship's bounding sphere, continue
      // optically. Keep exactly the same scale at the pivot through the
      // changeover, including when orbiting a fitting on the far side.
      const span = aperture ? 236 * root.scale.x : length;
      const radius = input.distance * unit;
      const distance = Math.max(radius, span * 0.56 - offset.dot(back));
      camera.position.copy(pivot).addScaledVector(back, distance);
      camera.zoom = distance / radius;
      camera.near = modelNear(distance);
      camera.clearViewOffset();
      return moving;
    },
    dispose() {
      surface.removeEventListener('click', focus);
      surface.removeEventListener('keydown', key, keys);
      surface.removeEventListener('keyup', key, keys);
      surface.removeEventListener('blur', letGo);
      letGo();
      input.dispose();
    },
  };
}
