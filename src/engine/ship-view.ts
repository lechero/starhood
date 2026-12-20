import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  RepeatWrapping,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';
import { sol } from '../data/sol';
import { AU_KM, J2000, TAU } from '../lib/astro/constants';
import { spinAxis } from '../lib/astro/frames';
import type { Body } from '../lib/astro/types';
import { Attitude } from '../lib/flight/attitude';
import type { Course } from '../lib/flight/navigation';
import { orient } from '../lib/flight/simulation';
import { PD_RANGE } from '../lib/flight/defense';
import { PULSE_RANGE, QUIET_RANGE } from '../lib/flight/sensors';
import {
  dialRadius,
  drawTactical,
  HULL_RANGE,
  markerSize,
  scopeContext,
  smooth,
  tacticalProjection,
  toward,
  vega,
} from './ship-tactical';
import {
  drawSolar,
  SHIP_MAX,
  solarFrame,
  SOLAR_FIT,
  SOLAR_MAX,
  SOLAR_MIN,
  zoomCamera,
  type ShipCamera,
} from './ship-solar';
import { mixScale } from './map-scale';
import { OrbitInput } from './camera';
import { mapHit, rendezvousRange, type MapHit } from './ship-rendezvous';
import { eclipticGrid, flipJets } from './ship-effects';
import { overheadPose, shipOrbit, TransitCamera } from './ship-transit';
import { lunarSurface } from './globe';
import { makeShip } from './hull';
import { createSky } from './sky';
import { makeCloudTexture, makeCorona, makeGlowTexture, makeRingTexture, makeSurfaceTexture } from './textures';
import type { ShipStatus } from './ship-session';

const vertexShader = `
  varying vec2 tex;
  varying vec3 n, eye;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.);
    n = normalMatrix * normal;
    eye = -p.xyz;
    tex = uv;
    gl_Position = projectionMatrix * p;
  }`;

function planet(body: Body, wake: () => void, distant: boolean) {
  const earth = body.id === 'earth';
  let chartOnly = distant && !earth && body.id !== 'moon';
  let surface = earth
    ? new TextureLoader().load('/bluemarble-2048.png', wake)
    : body.id === 'moon'
      ? new CanvasTexture(lunarSurface())
      : makeSurfaceTexture(body, chartOnly ? 128 : undefined);
  surface.colorSpace = SRGBColorSpace;
  const clouds = earth ? makeCloudTexture() : null;
  if (clouds) clouds.wrapS = clouds.wrapT = RepeatWrapping;
  const geometry = new SphereGeometry(1, 128, 80);
  const material = new ShaderMaterial({
    uniforms: { surface: { value: surface }, clouds: { value: clouds }, earth: { value: earth } },
    vertexShader,
    fragmentShader: `
      varying vec2 tex;
      varying vec3 n, eye;
      uniform sampler2D surface, clouds;
      uniform bool earth;
      void main() {
        vec3 N = normalize(n);
        float edge = 1. - max(0., dot(N, normalize(eye)));
        float light = smoothstep(-.24, .82, dot(N, normalize(vec3(.8, .72, .24))));
        vec3 c = texture2D(surface, tex).rgb;
        if (earth) {
          float cloud = texture2D(clouds, tex*vec2(2.,3.)).a;
          cloud *= .48 + texture2D(clouds, tex*vec2(9.,13.)).a;
          cloud += .22 * texture2D(clouds, tex*vec2(24.,31.)).a;
          c = mix(c*vec3(.85,1.1,1.4) + vec3(.003,.023,.08), vec3(.9,.95,1.), cloud);
          c += vec3(.018,.19,.72)*pow(edge, 2.) + vec3(.65,.94,1.)*pow(edge, 8.);
        }
        gl_FragColor = vec4(c*(.04+1.12*light)+vec3(.001,.003,.008),1.);
        #include <colorspace_fragment>
      }`,
  });
  const sphere = new Mesh(geometry, material);
  const pole = new Group();
  pole.quaternion.setFromUnitVectors(
    new Vector3(0, 1, 0),
    new Vector3(...spinAxis(body.poleRaDec, body.rotationHours)),
  );
  pole.add(sphere);
  const air = earth
    ? new ShaderMaterial({
        vertexShader,
        transparent: true,
        depthWrite: false,
        side: BackSide,
        blending: AdditiveBlending,
        fragmentShader: `
      varying vec3 n, eye;
      void main() {
        float a = clamp(-dot(normalize(n), normalize(eye)) * 2.7, 0., 1.);
        gl_FragColor = vec4(.21,.6,1., .94*pow(a, 7.));
      }`,
      })
    : null;
  if (air) {
    const atmosphere = new Mesh(geometry, air);
    atmosphere.scale.setScalar(1.075);
    pole.add(atmosphere);
  }
  const rings =
    body.rings &&
    new Mesh(
      new RingGeometry(body.rings.innerKm / body.radiusKm, body.rings.outerKm / body.radiusKm, 160),
      new MeshBasicMaterial({
        map: makeRingTexture(body.color),
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
  if (rings) {
    const { uv } = rings.geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, i < uv.count / 2 ? 0 : 1);
    rings.rotation.x = Math.PI / 2;
    pole.add(rings);
  }
  return {
    pole,
    rotate(jd: number, closeUp: boolean) {
      // Build full surface detail only when a chart marker becomes a nearby world.
      if (chartOnly && closeUp) {
        surface.dispose();
        surface = makeSurfaceTexture(body);
        material.uniforms.surface.value = surface;
        chartOnly = false;
      }
      sphere.rotation.y = TAU * ((((jd - J2000) * 24) / (body.rotationHours ?? 24)) % 1);
    },
    dispose() {
      surface.dispose();
      clouds?.dispose();
      material.dispose();
      geometry.dispose();
      air?.dispose();
      rings?.geometry.dispose();
      rings?.material.map?.dispose();
      rings?.material.dispose();
    },
  };
}

// Use the explorer's emissive globe and corona at chart resolution.
function makeSun() {
  const surface = makeSurfaceTexture(
    sol.bodies.find((body) => body.id === 'sun')!,
    128,
  );
  surface.colorSpace = SRGBColorSpace;
  const sun = new Mesh(new SphereGeometry(1, 48, 32), new MeshBasicMaterial({ map: surface }));
  const glow = new Sprite(
    new SpriteMaterial({
      map: makeCorona(256),
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  glow.scale.setScalar(12);
  sun.add(glow);
  return {
    sun,
    dispose() {
      surface.dispose();
      sun.material.dispose();
      sun.geometry.dispose();
      glow.material.map?.dispose();
      glow.material.dispose();
    },
  };
}

/** Keep the camera near the mesh. Project each body along its actual bearing
 * from the ship with radius/distance preserved, even at interplanetary range. */
export function shipView(
  canvas: HTMLCanvasElement,
  frame: HTMLElement,
  beacon: HTMLElement,
  scope: HTMLCanvasElement,
  readout: HTMLElement,
  wake: () => void,
  changeCamera: (mode: ShipCamera) => void,
  select: (id: string) => void,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const pixelRatio = Math.min(2, window.devicePixelRatio);
  renderer.setPixelRatio(pixelRatio);
  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 1, 0.02, 100);
  const input = new OrbitInput(canvas, wake);
  input.minPolar = 0;
  // Save each view's controls before handing the input to the other view.
  // Tactical uses kilometres to the outer dial and looks down from +Z.
  let mode: ShipCamera = 'ship';
  let transition = 0;
  let cinemaTransition = 0;
  let solarTransition = 0;
  let linearMix = 0;
  let linearScale = false;
  let heading = 0;
  const defaultCinema = { azimuth: 0, polar: Math.PI / 2, distance: 1 };
  const defaultDial = { azimuth: 0, polar: 1, distance: PULSE_RANGE };
  const close = { azimuth: 0, polar: 0, distance: 1 };
  const cinema = { ...defaultCinema };
  const wide = { ...defaultDial };
  // Remember the last dial setting for both a shortcut and a continuous zoom.
  let returnRange = PULSE_RANGE;
  let fitted: Course | undefined;
  let overview = PULSE_RANGE;
  function zoomToShip() {
    if (mode === 'tactical') input.zoomTo(HULL_RANGE);
  }
  const poses = { ship: close, cinematic: cinema, tactical: wide, solar: wide };
  let solarDistance = SOLAR_FIT;
  function switchCamera(next: ShipCamera, zoom = false) {
    if (mode === next) return;
    const pose = poses[next];
    const previous = poses[mode];
    previous.azimuth = input.azimuth;
    previous.polar = input.polar;
    if (mode === 'solar') solarDistance = input.distance;
    else previous.distance = input.distance;
    // A zoom crosses scale boundaries in the current ecliptic frame. A tab
    // selection or a Cinematic toggle can still restore a saved manual orbit.
    if (zoom && mode === 'tactical' && next === 'ship') {
      close.azimuth = wide.azimuth;
      close.polar = 0;
      close.distance = 1;
    }
    if (next === 'tactical' && mode !== 'solar') {
      if (zoom) wide.azimuth = input.azimuth;
      wide.distance = returnRange;
    }
    // Refit on entry without changing the outgoing chart during a reversal.
    if (next === 'solar' && solarTransition === 0) solarDistance = SOLAR_FIT;
    mode = next;
    input.minDistance = next === 'solar' ? SOLAR_MIN : next === 'tactical' ? HULL_RANGE : 0.65;
    input.maxDistance = next === 'solar' ? SOLAR_MAX : next === 'tactical' ? 1e12 : SHIP_MAX;
    input.zoomSpeed = next === 'tactical' ? 2 : 1;
    input.setAngles(pose.azimuth, pose.polar);
    input.setDistance(next === 'solar' ? solarDistance : pose.distance);
  }
  input.minDistance = 0.65;
  input.maxDistance = SHIP_MAX;
  function recenterShip() {
    // Choose a three-quarter view once. Subsequent heading changes leave
    // the camera fixed in the ecliptic until the pilot moves it.
    input.setAngles(heading - 0.38, 0.92);
    input.setDistance(1);
  }
  function reset() {
    if (mode === 'cinematic') {
      input.setAngles(0, Math.PI / 2);
      input.zoomTo(1);
    } else if (mode !== 'ship') {
      input.setAngles(0, 1);
      input.zoomTo(mode === 'solar' ? SOLAR_FIT : overview);
    } else recenterShip();
    wake();
  }
  const dot = makeGlowTexture(0.05);
  const sky = createSky(dot, pixelRatio);
  sky.setOpacity(1);
  scene.add(sky.group);
  const { ship, plumes } = makeShip(vega, '#ffac50', 'display');
  const grid = eclipticGrid();
  scene.add(grid);
  ship.scale.setScalar(1 / 360);
  scene.add(ship);
  const light = new SpriteMaterial({
    map: dot,
    color: 0x54dfff,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const lamps = plumes.children.map((jet) => {
    const lamp = new Sprite(light);
    lamp.position.set(-120, jet.position.y, 0);
    ship.add(lamp);
    return lamp;
  });
  const maneuverJets = flipJets(ship, light);
  const bodies = new Map<string, ReturnType<typeof planet>>();
  let star: ReturnType<typeof makeSun> | undefined;
  const attitude = new Attitude(0);
  const director = new TransitCamera();
  const shotStart = new Quaternion();
  let tracking: Course | undefined;
  let cue = 1;
  const navPoint = new Vector3();
  const north = new Vector3(0, 0, 1);
  const delta = new Vector3();
  const origin = new Vector3();
  const horizon = new Quaternion();
  const zenith = new Quaternion();
  const turn = new Quaternion();
  const to = new Vector3();
  const from = new Vector3();
  const observer = new ResizeObserver(wake);
  observer.observe(canvas);
  observer.observe(frame);
  // Measure only the controls that overlap the map. Canvas coordinates
  // are CSS pixels relative to the centre, just like the tap targets.
  function solarOverlays() {
    const box = scope.getBoundingClientRect();
    const controls = frame.parentElement!.querySelectorAll('.sd-id, .sd-radii, .sd-zoom, .sd-modes, .sd-open');
    return Array.from(controls, (control) => {
      const rect = control.getBoundingClientRect();
      return {
        x: rect.left - box.left + (rect.width - box.width) / 2,
        y: rect.top - box.top + (rect.height - box.height) / 2,
        w: rect.width,
        h: rect.height,
      };
    }).filter(({ x, y, w, h }) => w && h && Math.abs(x) < (w + box.width) / 2 && Math.abs(y) < (h + box.height) / 2);
  }
  let hits: MapHit[] = [];
  function hitAt(event: MouseEvent) {
    if (!hits.length) return;
    const box = scope.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2,
      y = event.clientY - box.top - box.height / 2;
    if (mode === 'tactical') return mapHit(hits, x, y);
    return hits.find((p) => Math.abs(p.x - x) <= p.w / 2 && Math.abs(p.y - y) <= p.h / 2);
  }
  function pick(event: MouseEvent) {
    if (mode === 'tactical') {
      const box = scope.getBoundingClientRect();
      const distance = Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
      if (distance <= Math.max(22, box.width * 0.015)) {
        zoomToShip();
        return;
      }
    }
    const hit = hitAt(event);
    if (hit) select(hit.id);
  }
  function hover(event: PointerEvent) {
    canvas.style.cursor = !event.buttons && hitAt(event) ? 'pointer' : '';
  }
  canvas.addEventListener('click', pick);
  canvas.addEventListener('pointermove', hover);
  let first = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  return {
    reset,
    resetFlight() {
      switchCamera('ship');
      first = true;
      transition = cinemaTransition = solarTransition = linearMix = 0;
      linearScale = false;
      fitted = undefined;
      overview = PULSE_RANGE;
      returnRange = PULSE_RANGE;
      Object.assign(wide, defaultDial);
      Object.assign(cinema, defaultCinema);
      wake();
    },
    zoomToShip,
    zoom(factor: number) {
      // One step between the planet overview and the full belt, in either direction.
      const step = SOLAR_MAX / SOLAR_FIT;
      if (mode === 'solar') input.zoomBy(factor > 1 ? step : 1 / step);
      else input.zoomBy(mode === 'tactical' ? factor ** 3 : factor);
    },
    fitRange(km = overview) {
      if (mode === 'tactical') input.zoomTo(km);
    },
    render(
      s: ShipStatus,
      dt: number,
      cameraMode: ShipCamera,
      layers: {
        linear: boolean;
        orbits: boolean;
        labels: boolean;
        belt: boolean;
        grid: boolean;
        stars: boolean;
        rendezvous: boolean;
      },
    ) {
      const { linear, orbits, labels } = layers;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return false;
      if (canvas.width !== Math.floor(w * pixelRatio) || canvas.height !== Math.floor(h * pixelRatio))
        renderer.setSize(w, h, false);
      heading = s.heading;
      if (first) recenterShip();
      switchCamera(cameraMode);
      const course = layers.rendezvous && s.planning ? (s.course ?? undefined) : undefined;
      if (cameraMode === 'tactical' && (linearScale !== linear || fitted !== course)) {
        linearScale = linear;
        fitted = course;
        overview = course ? rendezvousRange(course, linear) : linear ? QUIET_RANGE : PULSE_RANGE;
        input.zoomTo(overview);
      }
      const next = zoomCamera(cameraMode, input.requestedDistance, Math.max(PULSE_RANGE, overview));
      if (next !== cameraMode) {
        switchCamera(next, true);
        changeCamera(next);
      }
      const overhead = next === 'tactical' || next === 'solar';
      const moving = input.update(reduced.matches ? 10 : dt);
      if (next === 'tactical' && Math.round(input.requestedDistance) >= PD_RANGE) returnRange = input.requestedDistance;
      const fw = frame.clientWidth,
        fh = frame.clientHeight;
      if (!fw || !fh) return false;
      const goal = overhead ? 1 : 0;
      const cinemaGoal = next === 'cinematic' ? 1 : 0;
      cinemaTransition = toward(cinemaTransition, cinemaGoal, reduced.matches ? 1 : dt / 0.85);
      const film = smooth(cinemaTransition);
      const solarGoal = next === 'solar' ? 1 : 0;
      const scaleGoal = linear ? 1 : 0;
      transition = toward(transition, goal, reduced.matches ? 1 : dt / 0.95);
      if (!solarGoal || transition > 0.4)
        solarTransition = toward(solarTransition, solarGoal, reduced.matches ? 1 : dt / 1.1);
      linearMix = toward(linearMix, scaleGoal, reduced.matches ? 1 : dt / 0.4);
      const blend = smooth(transition);
      const solarMix = smooth(solarTransition);
      const orbit = next === 'ship' ? input : close;
      const rig = next === 'cinematic' ? input : cinema;
      const dial = tacticalProjection(
        dialRadius(scope.clientWidth, scope.clientHeight),
        next === 'tactical' ? input.distance : wide.distance,
        overhead ? input.azimuth : wide.azimuth,
        smooth(linearMix),
      );
      const reach = next === 'solar' ? input.distance : solarDistance;
      const solar = solarMix > 0 ? solarFrame(s, scope.clientWidth, scope.clientHeight, reach, dial.angle) : null;
      const { polar, distance } = orbit;
      const flight = s.planning && !s.preview ? s.route[s.legIndex]?.course : s.course;
      // Move from the last displayed shot into a preview or back to orbit.
      // Finish the handoff during the lead-in, before the turn starts.
      if (tracking !== (flight ?? undefined)) {
        tracking = flight ?? undefined;
        if (!first && film === 1 && blend === 0) {
          shotStart.copy(camera.quaternion);
          cue = 0;
        }
      }
      cue = toward(cue, 1, reduced.matches || film < 1 ? 1 : dt / 0.7);
      const handoff = smooth(cue);
      const fit = Math.max(1.1, (1.04 * h) / fw, (0.95 * h) / fh);
      let r = distance * fit;
      // The ordinary Ship camera stays where the pilot put it. Only Cinematic
      // follows the physical bank and pitch through a burn or flip.
      overheadPose(heading, ship.quaternion);
      if (film > 0 && flight) {
        orient(attitude, flight, s.state.elapsed);
        ship.quaternion.slerp(attitude.orientation, film * (1 - blend));
      }
      maneuverJets(flight, s.state.elapsed, 1 - blend);
      origin.fromArray(s.state.position);
      first = false;
      shipOrbit(orbit.azimuth, polar, camera.quaternion);
      if (film > 0) {
        let framing = 1.1;
        if (flight) framing = director.frame(flight, s.state.elapsed, camera.quaternion, reduced.matches);
        else shipOrbit(heading - 1.12, 1.12, director.orientation);
        director.adjust(rig.azimuth, rig.polar);
        if (cue < 1) director.orientation.slerp(shotStart, 1 - handoff);
        camera.quaternion.slerp(director.orientation, film);
        const shotFit = Math.max(0.96, (1.08 * h) / fw, (0.85 * h) / fh);
        r = mixScale(r, framing * shotFit * rig.distance, film);
      }
      camera.setViewOffset(
        w,
        h,
        w / 2 - frame.offsetLeft - frame.clientWidth / 2 - blend * solarMix * (solar?.ship.x ?? 0),
        h / 2 -
          frame.offsetTop -
          fh / 2 -
          blend * (scope.offsetTop + (scope.clientHeight - fh) / 2 + solarMix * (solar?.ship.y ?? 0)),
        w,
        h,
      );
      const focal = (h * camera.projectionMatrix.elements[5]) / 2;
      if (blend > 0) {
        // Rotate along the shortest arc and dolly out logarithmically.
        zenith.setFromAxisAngle(north, dial.angle);
        if (blend === 1) camera.quaternion.copy(zenith);
        else camera.quaternion.slerp(zenith, blend);
        const shipSize = dial.shipSize;
        const height = (focal * (236 / 360)) / (solar ? mixScale(shipSize, solar.size, solarMix) : shipSize);
        r = mixScale(r, height, blend);
      }
      camera.position.set(0, 0, r).applyQuaternion(camera.quaternion);
      sky.group.position.copy(camera.position);
      sky.setOpacity((layers.stars ? 1 - 0.48 * blend : blend * 0.52) + 0.32 * blend * solarMix);
      grid.visible = layers.grid && blend < 1;
      grid.material.uniforms.opacity.value = 0.76 * (1 - blend);
      camera.updateMatrixWorld();
      const fade = smooth(Math.max(0, (transition - 0.68) / 0.32));
      scope.style.opacity = String(fade);
      beacon.style.opacity = String(1 - smooth(Math.min(1, transition * 2)));
      hits = [];
      if (fade > 0) {
        const ctx = scopeContext(scope, pixelRatio);
        ctx.save();
        if (solarMix < 0.4) {
          ctx.globalAlpha = 1 - solarMix / 0.4;
          const markers = drawTactical(ctx, dial, s, layers.rendezvous);
          if (next === 'tactical' && blend === 1 && solarMix === 0) hits = markers;
        }
        if (solar && solarMix > 0.75) {
          ctx.globalAlpha = 4 * solarMix - 3;
          const markers = drawSolar(ctx, solar, s, orbits, labels, layers.belt, solarOverlays());
          if (solarMix === 1 && s.planning && !s.preview)
            hits = markers.filter(({ id }) => {
              const option = s.options[id];
              return id !== s.reference && option && 'course' in option;
            });
        }
        ctx.restore();
      }
      if (overhead) {
        const scale =
          next === 'solar'
            ? (reach / AU_KM).toFixed(2) + ' AU'
            : dial.reach >= AU_KM * 0.1
              ? (dial.reach / AU_KM).toFixed(2) + ' AU'
              : Math.round(dial.reach).toLocaleString('en-US') + ' km';
        if (readout.textContent !== scale) readout.textContent = scale;
      }

      // Project the bearing, including targets behind us. Keep the off-screen
      // pointer inside the unobstructed part of the window as the camera turns.
      const target = s.bodies.find(({ body }) => body.id === s.target)!;
      const v = navPoint.fromArray(target.position).sub(origin).transformDirection(camera.matrixWorldInverse);
      const dx = (v.x * focal) / Math.max(1e-6, -v.z),
        dy = (-v.y * focal) / Math.max(1e-6, -v.z);
      const edge = Math.max(Math.abs(dx) / (fw * 0.38), Math.abs(dy) / (fh * 0.32), 1);
      const px = fw / 2 + dx / edge,
        py = fh / 2 + dy / edge;
      beacon.style.left = Math.max(58, Math.min(fw - 58, px)) + 'px';
      beacon.style.top = Math.max(px < 270 ? 135 : 52, Math.min(fh - 92, py)) + 'px';
      beacon.style.setProperty('--bearing', Math.atan2(dy, dx) + 'rad');
      beacon.toggleAttribute('data-edge', edge > 1);
      // Spread the first generation of distant textures across the early
      // frames of the pullback, while the markers are still subpixel.
      let prepared = false;
      if (solar && blend > 0) {
        if (!star) {
          star = makeSun();
          scene.add(star.sun);
          prepared = true;
        }
        const { sun } = star;
        sun.visible = true;
        sun.position
          .set(-solar.ship.x / focal, solar.ship.y / focal, -1)
          .applyQuaternion(camera.quaternion)
          .multiplyScalar(28)
          .add(camera.position);
        sun.scale.setScalar((28 * solar.sunSize * solarMix * blend) / focal);
      } else if (star) star.sun.visible = false;
      for (const { body, position } of s.bodies) {
        delta.fromArray(position).sub(origin);
        const radius = body.radiusKm / delta.length();
        let world = bodies.get(body.id);
        const marker = solar?.planets.find((p) => p.body.id === body.id);
        const distant = radius < 0.0006;
        if (!marker && distant && (blend === 0 || delta.length() > dial.reach * 1.1)) {
          if (world) world.pole.visible = false;
          continue;
        }
        if (!world) {
          if (prepared && marker && distant && solarMix < 0.12) continue;
          world = planet(body, wake, distant);
          prepared = true;
          bodies.set(body.id, world);
          scene.add(world.pole);
        }
        world.pole.visible = true;
        let size = 28 * radius;
        from.copy(delta).normalize();
        if (blend > 0) {
          const p = dial.project(delta.toArray());
          // Place the original sphere behind Vega at its projected bearing.
          // Keep the entire planet clear of the camera as the view rotates.
          const depth = 28;
          // A single camera projects both charts. Solar coordinates are
          // relative to the ship because the view offset already moves it.
          const cap = Math.min(1, (dial.radius * 1.25) / Math.max(1, p.r));
          const x = p.x * cap * (1 - solarMix) + (marker && solar ? marker.x - solar.ship.x : 0) * solarMix;
          const y = p.y * cap * (1 - solarMix) + (marker && solar ? marker.y - solar.ship.y : 0) * solarMix;
          to.set(x / focal, -y / focal, -1).applyQuaternion(camera.quaternion);
          const length = to.length();
          const scale = (markerSize(body.radiusKm, p, dial.radius) * depth) / focal;
          // Avoid stacking a full-size planet marker on Vega at broad linear scales.
          const visible =
            p.r < dial.inner
              ? smooth(p.r / dial.inner)
              : 1 - smooth(Math.max(0, Math.min(1, (p.r / dial.radius - 1) * 10)));
          const solarSize = marker?.visible ? (marker.size * depth) / focal : 0;
          size += (scale * visible * (1 - solarMix) + solarSize * solarMix - size) * blend;
          turn.setFromUnitVectors(from, to.normalize());
          from.applyQuaternion(horizon.identity().slerp(turn, blend));
          from.multiplyScalar(1 + (Math.min(length, 1.55) - 1) * blend);
        }
        world.pole.position.copy(camera.position).addScaledVector(from, 28);
        world.pole.scale.setScalar(size);
        world.pole.visible = size > 1e-5;
        world.rotate(s.jd, !distant && blend < 1);
      }
      plumes.visible = s.burn > 0;
      for (const jet of plumes.children) {
        const length = (36 + 32 * s.burn) * (1 + 0.045 * Math.sin(s.state.elapsed)) * (1 + 0.3 * film);
        jet.scale.set(length, 7, 7);
        jet.position.x = -117 - length / 2;
      }
      for (const lamp of lamps) lamp.scale.setScalar(plumes.visible ? 76 : 45);
      renderer.render(scene, camera);
      return (
        moving ||
        transition !== goal ||
        cinemaTransition !== cinemaGoal ||
        cue !== 1 ||
        solarTransition !== solarGoal ||
        linearMix !== scaleGoal
      );
    },
    dispose() {
      canvas.removeEventListener('click', pick);
      canvas.removeEventListener('pointermove', hover);
      observer.disconnect();
      star?.dispose();
      grid.material.dispose();
      grid.geometry.dispose();
      input.dispose();
      sky.dispose();
      dot.dispose();
      light.dispose();
      for (const lamp of lamps) lamp.removeFromParent();
      ship.traverse((part) => {
        if (part instanceof Mesh) {
          part.geometry.dispose();
          part.material.dispose();
        }
      });
      for (const world of bodies.values()) world.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
