import { PerspectiveCamera, Vector3 } from 'three';
import type { Layout, Overlay, View } from '~/lib/game/layout';
import type { Patrol, Mode } from '~/lib/game/patrol';
import { launchTime, type Point } from '~/lib/game/combat';
import { OrbitInput } from './camera';
import { ramp } from './aurora/sortie';
import { CameraTravel } from './ship-zoom';

const heading = -2.22,
  polar = 1.04;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// The deck faces +X and port is +Y. Map north is up, east is right.
export function inFormation(p: Point, out = new Vector3()) {
  return out.set((50 - p.y) * 10, (50 - p.x) * 10, p.z * 10);
}

export function marker(camera: PerspectiveCamera, box: Layout, point: Vector3, radius: number) {
  const pos = point.clone().applyMatrix4(camera.matrixWorldInverse);
  const r = (radius * box.h * camera.projectionMatrix.elements[5]) / (-2 * pos.z);
  pos.applyMatrix4(camera.projectionMatrix);
  const x = ((1 + pos.x) * box.w) / 2,
    y = ((1 - pos.y) * box.h) / 2;
  return { x, y, r, visible: pos.z > -1 && pos.z < 1 && x > 0 && x < box.w && y > 0 && y < box.h };
}

// Allow enough room for projected planet radii and labels, even if a long
// horizontal route is turned vertically. Depth shrinks the near-side margin.
function fitChart(box: Layout, a: number, b: number, focal: number) {
  const { w, h, y, narrow } = box;
  const across = w * 0.44,
    above = h * (narrow ? 0.25 : 0.31),
    below = h * (narrow ? 0.24 : 0.28);
  let fit = 1;
  for (const point of box.map) {
    const east = point.x - w / 2,
      south = point.y - y;
    const x = -east * Math.cos(a) + south * Math.sin(a);
    const depth = -east * Math.sin(a) - south * Math.cos(a);
    const py = depth * Math.cos(b);
    const height = py > 0 ? below : above;
    const near = Math.max(0, (depth * Math.sin(b)) / focal);
    fit = Math.min(
      fit,
      across / (Math.abs(x) + point.r + near * across),
      height / (Math.abs(py) + point.r + near * height),
    );
  }
  return fit;
}

export function gameCamera(surface: HTMLElement, zoom: (step: number) => void) {
  const camera = new PerspectiveCamera(32, 1, 1, 100000);
  const input = new OrbitInput(surface, () => {});
  input.zoomFrequency = 12;
  input.setAngles(heading, polar);
  input.setDistance(1);
  // One trackpad flick mustn't cross both overview stops.
  let wheel = 0,
    stepped = false;
  input.onZoom = (delta, fresh, discrete) => {
    if (fresh || wheel * delta < 0) {
      wheel = 0;
      stepped = false;
    }
    wheel += delta;
    if (discrete || (!stepped && Math.abs(wheel) >= 0.045)) {
      stepped = true;
      zoom(-Math.sign(delta));
    }
  };

  const travel = new CameraTravel();
  const focus = new Vector3(),
    lead = new Vector3(),
    carrier = new Vector3();
  const attack = new Vector3(),
    lookAhead = new Vector3();
  let mode: Mode = 'Flight',
    magnification = 1,
    follow = 0;
  let bearing = heading,
    tilt = polar;
  function reset(still: boolean) {
    const overview = mode !== 'Flight';
    input.minPolar = overview ? -1.14 : 0.04;
    input.maxPolar = overview ? 1.14 : Math.PI - 0.04;
    const a = overview ? -Math.PI : bearing;
    const b = overview ? 0 : tilt;
    if (still) input.setAngles(a, b);
    else input.turnTo(a, b);
  }
  function frame(p: Patrol, view: View, tracking: boolean, box: Layout, t: number, dt: number, still: boolean) {
    if (view.mode !== mode) {
      if (mode === 'Flight') {
        bearing = input.azimuth;
        tilt = input.polar;
      }
      mode = view.mode;
      reset(still);
    }
    const { w, h, size, y, narrow } = box;
    const motion = travel.update(
      mode === 'Flight' ? 'ship' : mode === 'Tactical' ? 'tactical' : 'navigation',
      dt,
      still,
    );
    const overview = motion.tactical,
      nav = motion.navigation,
      flight = 1 - overview;
    if (view.mode === 'Flight' && magnification !== view.zoom) {
      magnification = view.zoom;
      if (still) input.setDistance(1 / view.zoom);
      else input.zoomTo(1 / view.zoom);
    }
    input.update(dt);
    const a = input.azimuth + flight * 0.024 * Math.sin(t * 0.3);
    const b = input.polar + flight * 0.013 * Math.sin(t * 0.52);
    const ca = Math.cos(a),
      sa = Math.sin(a),
      cb = Math.cos(b),
      sb = Math.sin(b);
    const approach = ramp(p.progress, 0.78, 1);
    const width = Math.min(w * (narrow ? 0.84 : 0.53), h * (narrow ? 0.6 : 0.94));
    const wide = Math.min(w * 0.244, h * 0.28);
    const scale = 1 / input.distance;
    const framing = scale < 1 ? mix(wide, width, 2 * scale - 1) : width * scale;
    const eagle = p.wing[0];
    const trackingWing =
      tracking && eagle && view.mode === 'Flight'
        ? ramp(eagle.age / launchTime, 0.18, 0.82) * (1 - ramp(p.recall, 0, 1.1))
        : 0;
    follow += (trackingWing - follow) * (still ? 1 : 1 - Math.exp(-dt * 6));
    // At wide zoom, frame the fighter and its prey together. Zoom in to
    // isolate the airframe. During launch keep the bow in the close shots.
    if (eagle) inFormation(eagle, lead);
    const enemy = eagle && p.contacts[eagle.target];
    if (enemy?.health) inFormation(enemy, attack).sub(lead).clampLength(0, 210).multiplyScalar(0.42);
    else attack.setScalar(0);
    lookAhead.lerp(attack, still ? 1 : 1 - Math.exp(-dt * 4));
    const bow = ramp(scale, 1, 2) * flight * flight;
    focus
      .set(80 * bow, 0, 8 * bow)
      .lerp(lead, follow)
      .addScaledVector(lookAhead, follow * (1 - ramp(scale, 0.5, 1.25)));
    const shipSpan = mix(framing * (1 - 0.23 * approach), width * (0.24 + scale * 1.5), follow);
    const span = mix(mix(shipSpan, size * 0.236, overview), size * 0.078, nav);
    camera.fov = mix(mix(24, 32, ramp(scale, 0.5, 1)), 15, overview);
    const focal = h / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const distance = (236 * focal) / span;
    camera.position.set(distance * ca * sb, distance * sa * sb, distance * cb).add(focus);
    // Explicit up vector allows crossing the pole without a 180° flip.
    camera.up.set(-ca * cb, -sa * cb, sb);
    camera.lookAt(focus);
    const offset = flight * (1 - follow) * ramp(scale, 0.5, 1);
    camera.setViewOffset(w, h, width * (0.18 * approach - 0.08) * offset, h / 2 - y + width * 0.02 * offset, w, h);
    camera.updateMatrixWorld();

    // Navigation expands from the ship into a compressed model of the route.
    // Keep Aurora in orbit just clear of the globe at each endpoint.
    const units = 236 / span;
    const expansion = ramp(nav, 0.12, 1);
    const mapScale = expansion ? units * expansion * fitChart(box, a, b, focal) : 0;
    const chart = box.map.map(({ x, y: py, r }) => ({
      position: new Vector3((y - py) * mapScale, (w / 2 - x) * mapScale, 0),
      radius: r * mapScale,
    }));
    const from = chart[p.save.home],
      to = chart[p.target];
    const path = to.position.clone().sub(from.position);
    const course = Math.atan2(path.y, path.x);
    const separation = path.length();
    const start = Math.min(separation * 0.38, from.radius + size * 0.064 * units * expansion);
    const end = Math.min(separation * 0.38, to.radius + size * 0.064 * units * expansion);
    carrier.copy(from.position).addScaledVector(path.normalize(), mix(start, separation - end, p.progress));
    // Lift the miniature above any intervening globe on the chosen lane.
    carrier.z = expansion * units * size * 0.14;
    const ship = marker(camera, box, carrier, 118);
    const overlay: Overlay = {
      ship,
      navigation: expansion,
      map: chart.map((point) => marker(camera, box, point.position, point.radius)),
      contacts: p.contacts.map((c) => marker(camera, box, inFormation(c).add(carrier), 38)),
      dial: {
        left: ship.x + 'px',
        top: ship.y + 'px',
        width: 1000 / units + 'px',
        opacity: ramp(overview - nav, 0.5, 1),
        transform: `translate(-50%,-50%) perspective(${focal}px) rotateX(${b}rad) rotateZ(${a + Math.PI}rad)`,
      },
    };
    return { overlay, chart, carrier, course, overview, nav, flight, approach, a, b };
  }
  return {
    camera,
    frame,
    reset(still: boolean) {
      bearing = heading;
      tilt = polar;
      reset(still);
    },
    dispose() {
      input.dispose();
    },
  };
}
