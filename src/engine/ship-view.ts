import {
  AdditiveBlending,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from 'three';
import { AU_KM } from '../lib/astro/constants';
import { planet, makeSun } from './ship-worlds';
import type { Course } from '../lib/flight/navigation';
import { PULSE_RANGE, QUIET_RANGE } from '../lib/flight/sensors';
import {
  dialRadius,
  drawTactical,
  HULL_RANGE,
  markerSize,
  localWorld,
  scopeContext,
  smooth,
  tacticalProjection,
  toward,
} from './ship-tactical';
import { drawSolar, solarFrame, type ShipCamera } from './ship-solar';
import {
  ZoomGesture,
  zoomRange,
  zoomStops,
  LOCAL_RING,
  LOCAL_SYSTEM,
  NAV_MIN,
  NAV_MAX,
  SHIP_MAX,
  SOLAR_FIT,
  SOLAR_MIN,
} from './ship-zoom';
import { drawLocal, localFrame } from './ship-local';
import { mixScale } from './map-scale';
import { bearingDial, drawNavigation } from './ship-navigation';
import { OrbitInput } from './camera';
import { mapHit, rendezvousRange, type MapHit } from './ship-rendezvous';
import { eclipticGrid, maneuverJets } from './ship-effects';
import { CameraHandoff, flipShot, hullPose, shipOrbit, TransitCamera } from './ship-transit';
import { makeStation } from './orbital-station';
import type { InteriorFrame } from './aurora/interior/view';
import { flightCamera, type Watch } from './aurora/flight-camera';
import type { Flights } from './aurora/sortie';
import { makeAurora } from './aurora';
import { metresPerUnit } from './aurora/shell';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';
import type { DeckStatus } from './ship-ports';

// Both charts use the same camera offset, ship mesh and textured worlds.
// Move coincident markers apart continuously as we leave the local frame.
function blendCharts(local: ReturnType<typeof localFrame>, solar: ReturnType<typeof solarFrame>, t: number) {
  const mix = (a: number, b: number) => a + (b - a) * t;
  const ship = { x: mix(local.ship.x, solar.ship.x), y: mix(local.ship.y, solar.ship.y) };
  const planets = solar.planets.map((p) => {
    const start = local.planets.find((q) => q.body === p.body && q.visible);
    return { ...p, x: mix(start?.x ?? p.x, p.x), y: mix(start?.y ?? p.y, p.y), size: mix(start?.size ?? 0, p.size) };
  });
  for (const p of local.planets) {
    if (p.visible && !solar.planets.some((q) => q.body === p.body))
      planets.push({ ...p, size: p.size * (1 - t), color: p.body.color, au: 0 });
  }
  return { ship, planets, size: mix(local.size, solar.size) };
}

export type TacticalPerspective = 'free' | 'top' | 'angled' | 'chase';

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
  reportPerspective: (angle: TacticalPerspective) => void,
  reportZoomHint: (hint: string) => void,
  leaveSurface: () => void,
  board: (bays: boolean) => void,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const pixelRatio = Math.min(2, window.devicePixelRatio);
  renderer.setPixelRatio(pixelRatio);
  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 1, 0.02, 100);
  const input = new OrbitInput(canvas, wake);
  input.minPolar = 0;
  // Ship, Navigation and Tactical share a free orbit. Only the units of zoom change.
  let mode: ShipCamera = 'ship';
  const handoff = new CameraHandoff();
  let level = 0;
  let cinemaTransition = 0;
  let linearMix = 0;
  let linearScale = false;
  let heading = 0;
  let dockAzimuth = 0,
    dockPolar = 0,
    dockFit = 0;
  let autoFrame = true;
  let inspectingBays = false;
  const deckCenter = new Vector3();
  let lastAzimuth = 0,
    lastPolar = 0;
  const defaultCinema = { azimuth: 0, polar: Math.PI / 2, distance: 1 };
  const close = { azimuth: 0, polar: 0, distance: 1 };
  const cinema = { ...defaultCinema };
  let navigationDistance = 1;
  let tacticalDistance = PULSE_RANGE;
  let solarDistance = SOLAR_FIT;
  let localDistance = LOCAL_RING;
  // Inspection stays in the same scene. Keep the ecliptic chart bearing
  // separate so orbiting a globe doesn't rotate the map on return.
  let surfaceId = '';
  let surfaceMix = 0;
  let chartAzimuth = 0;
  function restoreChart() {
    if (!surfaceId) return;
    surfaceId = '';
    input.minDistance = LOCAL_RING;
    input.maxDistance = LOCAL_SYSTEM;
    input.setAngles(chartAzimuth, 0);
    input.setDistance(LOCAL_RING);
  }
  let fitted: Course | undefined;
  let overview = PULSE_RANGE;
  let perspective: TacticalPerspective = 'free';
  let rotation = 0;
  let chaseYaw = 0;
  function setPerspective(value: TacticalPerspective) {
    perspective = value;
    reportPerspective(value);
    rotation = input.rotationGeneration;
    if (value === 'top') input.turnTo(input.azimuth, 0);
    if (value === 'angled') input.turnTo(input.azimuth, 0.82);
    if (value === 'chase') {
      chaseYaw = heading;
      input.turnTo(heading - Math.PI / 2, 1.08);
    }
    wake();
  }
  const zoomControl = new ZoomGesture();
  function requestZoom(delta: number, fresh: boolean, discrete: boolean) {
    const scale = surfaceId ? 'surface' : mode;
    const gain = scale === 'tactical' ? 2.15 : scale === 'local' ? 0.65 : 0.78;
    const bounds = zoomRange(scale, overview);
    const target = zoomControl.request(
      bounds,
      input.requestedDistance,
      delta,
      fresh,
      gain,
      discrete ? zoomStops(scale, overview) : undefined,
    );
    const to =
      delta > 0 && target === bounds.max ? bounds.far : delta < 0 && target === bounds.min ? bounds.near : null;
    const names = {
      board: 'Decks',
      ship: 'Ship',
      navigation: 'Navigation',
      tactical: 'Tactical',
      local: surfaceId ? 'Stations' : 'Local',
      solar: 'Inner Solar',
    };
    reportZoomHint(to ? (delta > 0 ? 'Zoom out for ' : 'Zoom in for ') + names[to] : '');
    input.zoomTo(target);
  }
  input.onZoom = requestZoom;

  function switchCamera(next: ShipCamera, zoom = false) {
    if (mode === next) return;
    if (!zoom) zoomControl.reset();
    restoreChart();
    if (!first && (mode === 'cinematic' || next === 'cinematic')) handoff.begin(camera.quaternion, 0.78);
    const saved = mode === 'cinematic' ? cinema : close;
    saved.azimuth = input.azimuth;
    if (mode !== 'solar' && mode !== 'local') saved.polar = input.polar;
    if (mode === 'ship' || mode === 'cinematic') saved.distance = input.distance;
    if (mode === 'navigation') navigationDistance = input.distance;
    if (mode === 'tactical') tacticalDistance = input.distance;
    if (mode === 'local') localDistance = input.distance;
    if (mode === 'solar') solarDistance = input.distance;
    if (mode === 'tactical') setPerspective('free');
    if (next === 'ship' && mode !== 'cinematic') {
      autoFrame = false;
      close.distance = zoom ? SHIP_MAX : 1;
    }
    if (next === 'navigation') navigationDistance = zoom ? (mode === 'tactical' ? NAV_MAX : NAV_MIN) : 1;
    if (next === 'tactical') {
      tacticalDistance = zoom ? (mode === 'navigation' ? HULL_RANGE : zoomRange('tactical', overview).max) : overview;
    }
    if (next === 'local') localDistance = zoom && mode === 'solar' ? LOCAL_SYSTEM : LOCAL_RING;
    if (next === 'solar') solarDistance = zoom ? SOLAR_MIN : SOLAR_FIT;
    const pose = next === 'cinematic' ? cinema : close;
    inspectingBays = false;
    mode = next;
    const distance = {
      ship: pose.distance,
      cinematic: pose.distance,
      navigation: navigationDistance,
      tactical: tacticalDistance,
      local: localDistance,
      solar: solarDistance,
    }[next];
    const { min, max } = zoomRange(next, overview);
    input.minDistance = min;
    input.maxDistance = max;
    input.setAngles(pose.azimuth, next === 'solar' || next === 'local' ? 0 : pose.polar);
    input.setDistance(distance);
  }
  input.minDistance = 0.5;
  input.maxDistance = SHIP_MAX;
  function recenterShip() {
    // Choose a three-quarter view once. Subsequent heading changes leave
    // the camera fixed in the ecliptic until the pilot moves it.
    autoFrame = true;
    if (first) inspectingBays = false;
    lastAzimuth = dockFit > 0 ? dockAzimuth : heading - 0.62;
    lastPolar = dockFit > 0 ? dockPolar : 0.92;
    input.setAngles(lastAzimuth, lastPolar);
    if (first) input.setDistance(1);
    else input.zoomTo(1);
  }
  function reset() {
    zoomControl.reset();
    reportZoomHint('');
    if (surfaceId) {
      restoreChart();
      wake();
      return;
    }
    if (mode === 'ship' || mode === 'cinematic') handoff.begin(camera.quaternion, 0.5);
    if (mode === 'cinematic') {
      input.setAngles(0, Math.PI / 2);
      input.zoomTo(1);
    } else if (mode === 'navigation') {
      input.turnTo(dockFit ? dockAzimuth : heading - 0.75, 0.83);
      input.zoomTo(1);
    } else if (mode !== 'ship') {
      if (mode === 'tactical') setPerspective('top');
      input.turnTo(0, 0);
      input.zoomTo(mode === 'solar' ? SOLAR_FIT : mode === 'local' ? LOCAL_RING : overview);
    } else recenterShip();
    wake();
  }
  const dot = makeGlowTexture(0.05);
  const sky = createSky(dot, pixelRatio);
  sky.setOpacity(1);
  scene.add(sky.group);
  const aurora = makeAurora(dot);
  const { ship, engines, craft, drill } = aurora;
  const station = makeStation();
  const berthing = new Quaternion(),
    portView = new Quaternion();
  const grid = eclipticGrid();
  scene.add(station.mesh);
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
  const lamps = engines.map((y) => {
    const lamp = new Sprite(light);
    lamp.position.set(-120.5, y, 0);
    ship.add(lamp);
    return lamp;
  });
  const jets = maneuverJets(ship, engines);
  const bodies = new Map<string, ReturnType<typeof planet>>();
  let star: ReturnType<typeof makeSun> | undefined;
  const director = new TransitCamera();
  const arrivalView = new Quaternion();
  let tracking: Course | undefined;

  const navPoint = new Vector3();
  const delta = new Vector3();
  const origin = new Vector3();
  const horizon = new Quaternion();
  const turn = new Quaternion();
  const to = new Vector3();
  const from = new Vector3();
  const observer = new ResizeObserver(wake);
  observer.observe(canvas);
  observer.observe(frame);
  // Measure only the controls that overlap the map. Canvas coordinates
  // are CSS pixels relative to the centre, just like the tap targets.
  function chartOverlays() {
    const box = scope.getBoundingClientRect();
    const controls = frame.parentElement!.querySelectorAll(
      '.sd-id, .sd-radii, .sd-zoom, .sd-modes, .sd-open, .sn-heading, .sn-orbit, .sn-contact, .sd-time, .sd-tactical-key, .sd-rendezvous',
    );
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
    if (mode === 'tactical' || mode === 'navigation' || mode === 'local') return mapHit(hits, x, y);
    return hits.find((p) => Math.abs(p.x - x) <= p.w / 2 && Math.abs(p.y - y) <= p.h / 2);
  }
  function pick(event: MouseEvent) {
    if (mode === 'tactical') {
      const box = scope.getBoundingClientRect();
      const distance = Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
      if (distance <= Math.max(22, box.width * 0.015)) {
        switchCamera('navigation');
        changeCamera('navigation');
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
    salvo() {
      drill.start();
      wake();
    },
    inspectDeck() {
      if (mode !== 'ship') return;
      autoFrame = false;
      inspectingBays = true;
      input.turnTo(heading - 0.22, 0.42);
      input.zoomTo(0.52);
    },
    resetFlight() {
      drill.battery.visible = false;
      switchCamera('ship');
      first = true;
      handoff.begin(camera.quaternion, 0);
      level = cinemaTransition = linearMix = surfaceMix = 0;
      navigationDistance = 1;
      linearScale = false;
      fitted = undefined;
      overview = PULSE_RANGE;
      tacticalDistance = PULSE_RANGE;
      setPerspective('free');
      Object.assign(cinema, defaultCinema);
      wake();
    },
    setPerspective,
    zoom(factor: number) {
      requestZoom(Math.log(factor), true, true);
    },
    localScale(wide: boolean) {
      zoomControl.reset();
      reportZoomHint('');
      restoreChart();
      if (mode === 'local') input.zoomTo(wide ? LOCAL_SYSTEM : LOCAL_RING);
    },
    fitRange(km = overview) {
      zoomControl.reset();
      reportZoomHint('');
      if (mode === 'tactical') input.zoomTo(km);
    },
    render(
      s: DeckStatus,
      dt: number,
      cameraMode: ShipCamera,
      layers: {
        host: string;
        surface: boolean;
        linear: boolean;
        orbits: boolean;
        labels: boolean;
        belt: boolean;
        distantPorts: boolean;
        grid: boolean;
        stars: boolean;
        rendezvous: boolean;
        flights: Flights;
        watch?: Watch;
        interior?: InteriorFrame;
      },
    ) {
      const { linear, orbits, labels, watch } = layers;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return false;
      if (canvas.width !== Math.floor(w * pixelRatio) || canvas.height !== Math.floor(h * pixelRatio))
        renderer.setSize(w, h, false);
      if (layers.interior) return layers.interior(renderer, dt, reduced.matches);
      heading = s.heading;
      const berth = s.local;
      const previousFit = dockFit;
      dockFit = s.motion.dockFit;
      if (berth) {
        const [x, y, z] = berth.towardBody;
        dockAzimuth = Math.atan2(y, x) - 2.1;
        dockPolar = Math.min(1.04, Math.max(0.76, 0.84 + Math.atan2(z, Math.hypot(x, y)) * 0.36));
        shipOrbit(dockAzimuth, dockPolar, portView);
        hullPose(s.motion.berthYaw, s.motion.berthPitch, berthing);
      }
      if (first) recenterShip();
      switchCamera(cameraMode);
      const course = layers.rendezvous && s.planning ? (s.course ?? undefined) : undefined;
      if (cameraMode === 'tactical' && (linearScale !== linear || fitted !== course)) {
        linearScale = linear;
        fitted = course;
        overview = course ? rendezvousRange(course, linear) : linear ? QUIET_RANGE : PULSE_RANGE;
        zoomControl.reset();
        input.maxDistance = zoomRange('tactical', overview).max;
        input.zoomTo(overview);
      }
      const crossing = zoomControl.take(input.distance, input.requestedDistance);
      const handoffMode = crossing && zoomRange(surfaceId ? 'surface' : mode, overview)[crossing];
      if (handoffMode === 'board') {
        input.setDistance(inspectingBays ? 0.52 : 0.76);
        board(inspectingBays);
        return true;
      }
      const exitSurface = !!surfaceId && handoffMode === 'local';
      if (surfaceId && (!layers.surface || exitSurface)) {
        if (exitSurface) leaveSurface();
        reportZoomHint('');
        restoreChart();
      }
      const next = handoffMode ?? cameraMode;
      if (next !== cameraMode) {
        switchCamera(next, true);
        changeCamera(next);
      }
      if (next === 'tactical') {
        if (rotation !== input.rotationGeneration) setPerspective('free');
        if (perspective === 'chase' && chaseYaw !== heading) {
          chaseYaw = heading;
          input.turnTo(heading - Math.PI / 2, 1.08);
        }
      }
      const moving = input.update(reduced.matches ? 10 : dt);
      // A manual tilt or a Tactical handoff owns the camera until Recenter.
      if (next === 'ship' && autoFrame) {
        if (Math.abs(input.azimuth - lastAzimuth) > 1e-5 || Math.abs(input.polar - lastPolar) > 1e-5) autoFrame = false;
        else if (dockFit > 0 && dockFit >= previousFit) {
          const angle = Math.atan2(Math.sin(dockAzimuth - lastAzimuth), Math.cos(dockAzimuth - lastAzimuth));
          const f = previousFit === 1 ? 1 : (dockFit - previousFit) / (1 - previousFit);
          lastAzimuth += angle * f;
          lastPolar += (dockPolar - lastPolar) * f;
          input.setAngles(lastAzimuth, lastPolar);
        }
      }
      const fw = frame.clientWidth,
        fh = frame.clientHeight;
      if (!fw || !fh) return false;
      // One reversible path, even when a tab or a quick pinch changes
      // the destination before the previous transition has finished.
      const goal = { ship: 0, cinematic: 0, navigation: 1, tactical: 2, local: 3, solar: 4 }[next];
      level = toward(level, goal, reduced.matches ? 4 : dt / 0.58);
      const navMix = smooth(Math.min(1, level));
      const transition = Math.max(0, Math.min(1, level - 1));
      const blend = smooth(transition);
      const chartMix = smooth(Math.min(1, Math.max(0, level - 2)));
      const systemMix = smooth(Math.max(0, level - 3));
      const cinemaGoal = next === 'cinematic' ? 1 : 0;
      cinemaTransition = toward(cinemaTransition, cinemaGoal, reduced.matches ? 1 : dt / 0.85);
      const film = smooth(cinemaTransition);
      const scaleGoal = linear ? 1 : 0;
      linearMix = toward(linearMix, scaleGoal, reduced.matches ? 1 : dt / 0.4);
      const orbit = next === 'cinematic' ? close : input;
      const polar = (next === 'solar' || next === 'local' ? close.polar : orbit.polar) * (1 - chartMix);
      const rig = next === 'cinematic' ? input : cinema;
      const dial = tacticalProjection(
        dialRadius(scope.clientWidth, scope.clientHeight),
        next === 'tactical' ? input.distance : tacticalDistance,
        orbit.azimuth,
        smooth(linearMix),
        polar,
      );
      const reach = next === 'solar' ? input.distance : solarDistance;
      const local =
        chartMix > 0 && systemMix < 1
          ? localFrame(
              s,
              scope.clientWidth,
              scope.clientHeight,
              surfaceId ? LOCAL_RING : next === 'local' ? input.distance : localDistance,
              dial.angle,
              layers.host,
            )
          : null;
      const inspect = next === 'local' && level === 3 && local && layers.surface && !exitSurface ? local : null;
      if (inspect && surfaceId !== inspect.id) {
        if (!surfaceId) chartAzimuth = input.azimuth;
        reportZoomHint('');
        surfaceId = inspect.id;
        const [x, y] = inspect.ring.position;
        // Look from the day side, offset to show relief at the terminator.
        input.setAngles(Math.atan2(-y, -x) + 0.68, 1.22);
        const bounds = zoomRange('surface');
        input.minDistance = bounds.min;
        input.maxDistance = bounds.max;
        input.setDistance(1);
      }
      surfaceMix = toward(surfaceMix, inspect ? 1 : 0, reduced.matches ? 1 : dt / 0.48);
      const detail = smooth(surfaceMix) * chartMix * (1 - systemMix);
      const solar =
        systemMix > 0 ? solarFrame(s, scope.clientWidth, scope.clientHeight, reach, dial.angle, layers.belt) : null;
      const chartFrame = local && solar ? blendCharts(local, solar, systemMix) : (local ?? solar);
      const distance = next === 'ship' ? input.distance : close.distance;
      const flight = s.planning && !s.preview ? s.route[s.legIndex]?.course : s.course;
      if (tracking !== (flight ?? undefined)) {
        tracking = flight ?? undefined;
        if (!first && next === 'cinematic' && film === 1 && blend === 0) handoff.begin(camera.quaternion, 0.7);
      }
      const fit = Math.max(0.84, (0.88 * h) / fw, (0.76 * h) / fh);
      let r = distance * fit;
      // The camera never changes the ship's attitude. Only the solar
      // overview flattens the hull into a heading symbol.
      const capture = dockFit * (1 - blend);
      hullPose(heading, s.motion.pitch * (1 - chartMix), ship.quaternion);
      craft.update(layers.flights, 1 - navMix);
      const firing = drill.update(dt, dockFit > 0, reduced.matches);
      drill.battery.visible = firing && navMix < 0.5;
      const exhaustLength = (42 + 36 * s.burn) * (1 + 0.3 * film);
      jets.fire(s.motion, 1 - 0.38 * blend, exhaustLength, reduced.matches);
      for (const lamp of lamps) lamp.scale.setScalar(13 + 36 * s.motion.drive);
      origin.fromArray(s.state.position);
      first = false;
      shipOrbit(orbit.azimuth, polar + input.polar * detail, camera.quaternion);
      ship.visible = detail < 1;
      ship.scale.setScalar(Math.max(0.001, 1 - detail) / 360);
      if (film > 0) {
        let framing = 1.1;
        if (flight) {
          // Aim at the predicted berth during braking. A pilot's saved orbit
          // has no influence on the cinematic approach.
          shipOrbit(flipShot(flight).capture - 1.96, 1.03, arrivalView);
          framing = director.frame(flight, s.state.elapsed, arrivalView, reduced.matches);
        } else shipOrbit(heading - 1.12, 1.12, director.orientation);
        if (dockFit) director.orientation.slerp(portView, dockFit);
        director.adjust(rig.azimuth, rig.polar);
        if (next === 'cinematic') camera.quaternion.copy(director.orientation);
        const shotFit = Math.max(0.96, (1.08 * h) / fw, (0.85 * h) / fh);
        r = mixScale(r, framing * shotFit * rig.distance, film);
      }
      // Frame the port and Aurora together. Both stay in the same
      // physical coordinate system through the last metres of capture.
      const approach = berth ? Math.sqrt(Math.min(1, berth.range)) : 0;
      const portrait = smooth(Math.max(0, Math.min(1, (1.12 - fw / h) * 1.8)));
      const fitStation = fit * (1 + (0.14 + 0.13 * portrait) * approach);
      const zoom = distance * (1 - film) + rig.distance * film;
      const compose = capture * (film + (1 - film) * smooth(Math.min(1, polar / 0.9)));
      r = mixScale(r, fitStation * zoom, compose);
      const shiftX = (1 - navMix) * compose * Math.min(fw * (0.06 + 0.05 * portrait * approach), h * 0.085);
      const shiftY = (1 - navMix) * compose * Math.min(fh * 0.038, fw * 0.05);
      camera.near = watch ? 0.001 : 0.02;
      camera.setViewOffset(
        w,
        h,
        w / 2 - frame.offsetLeft - fw / 2 - shiftX - blend * chartMix * (1 - detail) * (chartFrame?.ship.x ?? 0),
        h / 2 -
          frame.offsetTop -
          fh / 2 -
          shiftY -
          blend *
            (scope.offsetTop + (scope.clientHeight - fh) / 2 + chartMix * (1 - detail) * (chartFrame?.ship.y ?? 0)),
        w,
        h,
      );
      const focal = (h * camera.projectionMatrix.elements[5]) / 2;
      if (navMix > 0) {
        const dialSize = bearingDial(scope.clientWidth, scope.clientHeight, orbit.azimuth, polar).radius;
        const size = Math.max(0.78 * dial.radius, dialSize * (0.87 - 0.08 * dockFit));
        const zoom = next === 'navigation' ? input.distance : navigationDistance;
        r = mixScale(r, (focal * (236 / 360) * zoom) / size, navMix);
      }
      if (blend > 0) {
        const shipSize = dial.shipSize;
        const height = (focal * (236 / 360)) / (chartFrame ? mixScale(shipSize, chartFrame.size, chartMix) : shipSize);
        r = mixScale(r, height, blend);
      }
      aurora.chart((focal * (236 / 360)) / r < 108);
      const turning = handoff.apply(camera.quaternion, dt, reduced.matches);
      camera.position.set(0, 0, r).applyQuaternion(camera.quaternion);
      // Slide the orbit pivot to B deck for inspection. Dolly back to
      // the centre of mass as the pilot zooms out or recentres.
      if (inspectingBays && input.distance >= 0.96 && input.requestedDistance >= 0.96) inspectingBays = false;
      if (inspectingBays) {
        const amount = smooth(Math.max(0, Math.min(1, (0.96 - distance) / 0.44)));
        // Allow for the longer distance to the stern from this pivot,
        // including the near clipping plane when looking straight ahead.
        camera.position.setLength(Math.max(r, (130 + 43 * amount) / 360));
        deckCenter.set(42, 0, 7).applyQuaternion(ship.quaternion);
        camera.position.addScaledVector(deckCenter, amount / 360);
      }
      let trackingCraft = false;
      if (watch)
        trackingCraft = flightCamera(
          camera,
          ship.quaternion,
          watch,
          layers.flights[watch.craft],
          w,
          h,
          reduced.matches ? 10 : dt,
        );
      sky.group.position.copy(camera.position);
      sky.setOpacity((layers.stars ? 1 - 0.48 * blend : blend * 0.52) + 0.32 * blend * chartMix);
      grid.visible = layers.grid && blend < 1;
      grid.material.uniforms.opacity.value = 0.76 * (1 - blend);
      camera.updateMatrixWorld();
      station.mesh.visible = !!berth && chartMix < 0.8;
      if (berth && station.mesh.visible) {
        station.show(berth.port);
        station.sunlight.copy(origin).negate().transformDirection(camera.matrixWorldInverse);
        station.mesh.quaternion.copy(berthing);
        // Keep the last metres at hull scale, then compress the approach
        // lane like the distant body meshes so it stays inside the far plane.
        const metres = berth.range * 1000;
        const gap = metres / (1 + metres / 3600);
        const scale =
          ((1 - smooth(Math.min(1, chartMix / 0.8))) * (1 - smooth(Math.min(1, berth.range / 3000)))) /
          (1 + metres / 3600);
        station.mesh.scale.setScalar(scale / (360 * metresPerUnit));
        // Outside the docking sequence use the live station bearing.
        // Steer the final visual approach along the capture arm.
        const direction = station.mesh.position.set(0, 1, 0).applyQuaternion(berthing);
        if (berth.range > 1) {
          turn.setFromUnitVectors(direction, to.fromArray(berth.offset).normalize());
          direction.applyQuaternion(horizon.identity().slerp(turn, smooth(Math.min(1, (berth.range - 1) / 8))));
        }
        // The end of the capture arm starts 22 m from its origin.
        direction.multiplyScalar((22 + (gap - 22 * scale) / metresPerUnit) / 360);
      }
      // Crossfade the bearing dial and the scope on one canvas. Only a
      // fully settled chart owns its tap targets.
      const instrument = smooth(Math.max(0, (navMix - 0.35) / 0.65));
      const fade = smooth(Math.min(1, Math.max(0, (transition - 0.16) / 0.68)));
      scope.style.opacity = String(instrument * (1 - detail));
      beacon.style.opacity = String(1 - smooth(Math.min(1, transition * 2)));
      hits = [];
      if (instrument > 0 && detail < 1) {
        const ctx = scopeContext(scope, pixelRatio);
        const overlays = chartOverlays();
        ctx.save();
        if (fade < 1) {
          ctx.globalAlpha = 1 - fade;
          const markers = drawNavigation(ctx, s, orbit.azimuth, polar, overlays, labels);
          if (next === 'navigation' && level === 1) hits = markers;
        }
        if (fade > 0 && chartMix < 1) {
          ctx.globalAlpha = fade * (1 - chartMix);
          const markers = drawTactical(ctx, dial, s, layers.rendezvous, overlays, layers.distantPorts);
          if (next === 'tactical' && level === 2) hits = markers;
        }
        if (local) {
          ctx.globalAlpha = chartMix * (1 - systemMix);
          const markers = drawLocal(ctx, local, s);
          if (next === 'local' && level === 3 && !detail) hits = markers;
        }
        if (solar) {
          ctx.globalAlpha = systemMix;
          const markers = drawSolar(ctx, solar, s, orbits, labels, layers.belt, overlays);
          if (next === 'solar' && systemMix === 1 && s.planning && !s.preview)
            hits = markers.filter(({ id }) => {
              const option = s.options[id];
              return id !== s.reference && option && 'course' in option;
            });
        }
        ctx.restore();
      }
      if (next === 'tactical' || next === 'local' || next === 'solar') {
        const scale =
          next === 'local' && local
            ? Math.round(inspect ? local.ring.host.radiusKm : local.reach).toLocaleString('en-US') + ' km'
            : next === 'solar'
              ? (reach / AU_KM).toFixed(2) + ' AU'
              : dial.reach >= AU_KM * 0.1
                ? (dial.reach / AU_KM).toFixed(2) + ' AU'
                : Math.round(dial.reach).toLocaleString('en-US') + ' km';
        if (readout.textContent !== scale) readout.textContent = scale;
      }

      // Project the bearing, including targets behind us. Keep the off-screen
      // pointer inside the unobstructed part of the window as the camera turns.
      const target = s.bodies.find(({ body }) => body.id === s.target)!;
      const v = navPoint
        .fromArray(s.destination?.position ?? target.position)
        .sub(origin)
        .transformDirection(camera.matrixWorldInverse);
      const dx = shiftX + (v.x * focal) / Math.max(1e-6, -v.z),
        dy = shiftY - (v.y * focal) / Math.max(1e-6, -v.z);
      const edge = Math.max(Math.abs(dx) / (fw * 0.38), Math.abs(dy) / (fh * 0.32), 1);
      const px = fw / 2 + dx / edge,
        py = fh / 2 + dy / edge;
      beacon.style.left = Math.max(58, Math.min(fw - 58, px)) + 'px';
      // On narrow screens the hull occupies almost the entire width.
      // Keep off-screen bearings above or below the flight deck.
      const clearHull = edge > 1 && (fw < fh * 1.55 || distance < 0.9);
      const below = inspectingBays ? 0 : smooth(Math.max(0, Math.min(1, (py / fh - 0.51) / 0.22)));
      const offset = clearHull ? fh * (0.12 + 0.7 * below) : py;
      beacon.style.top = Math.max(px < 270 && fw >= fh ? 135 : 52, Math.min(fh - 92, offset)) + 'px';
      beacon.style.setProperty('--bearing', Math.atan2(dy, dx) + 'rad');
      beacon.toggleAttribute('data-edge', edge > 1);
      // Spread the first generation of distant textures across the early
      // frames of the pullback, while the markers are still subpixel.
      let prepared = false;
      if (chartFrame && solar && blend > 0) {
        if (!star) {
          star = makeSun(wake);
          scene.add(star.sun);
          prepared = true;
        }
        const { sun } = star;
        sun.visible = true;
        sun.position
          .set(-chartFrame.ship.x / focal, chartFrame.ship.y / focal, -1)
          .applyQuaternion(camera.quaternion)
          .multiplyScalar(28)
          .add(camera.position);
        sun.scale.setScalar((28 * solar.sunSize * systemMix * blend) / focal);
      } else if (star) star.sun.visible = false;
      const earthPosition = s.bodies.find((site) => site.body.id === 'earth')!.position;
      for (const { body, position } of s.bodies) {
        delta.fromArray(position).sub(origin);
        const radius = body.radiusKm / delta.length();
        let world = bodies.get(body.id);
        const marker = chartFrame?.planets.find((p) => p.body.id === body.id);
        const distant = radius < 0.0006;
        if (!marker && distant && (blend === 0 || delta.length() > dial.reach * 1.1)) {
          world?.hide();
          continue;
        }
        if (!world) {
          if (prepared && marker && distant && chartMix < 0.12) continue;
          world = planet(body, wake);
          prepared = true;
          bodies.set(body.id, world);
          scene.add(world.pole);
        }
        world.pole.visible = true;
        let size = 28 * radius;
        from.copy(delta).normalize();
        // Nearby planets remain part of the flight scene. Their small
        // reticle on the instrument represents range, not apparent size.
        const backdrop = localWorld(radius) * blend * (1 - chartMix);
        const chart = blend - backdrop;
        if (chart > 0) {
          const p = dial.project(delta.toArray());
          // Place the original sphere behind Aurora at its projected bearing.
          // Keep the entire planet clear of the camera as the view rotates.
          const depth = 28;
          // A single camera projects both charts. Solar coordinates are
          // relative to the ship because the view offset already moves it.
          const cap = Math.min(1, (dial.radius * 1.25) / Math.max(1, p.r));
          const x =
            p.x * cap * (1 - chartMix) +
            (marker && chartFrame ? marker.x - chartFrame.ship.x * (1 - detail) : 0) * chartMix;
          const y =
            p.y * cap * (1 - chartMix) +
            (marker && chartFrame ? marker.y - chartFrame.ship.y * (1 - detail) : 0) * chartMix;
          to.set(x / focal, -y / focal, -1).applyQuaternion(camera.quaternion);
          const length = to.length();
          const scale = (markerSize(body.radiusKm, p, dial.radius) * depth) / focal;
          // Avoid stacking a full-size planet marker on Aurora at broad linear scales.
          const visible =
            smooth(Math.min(1, Math.hypot(p.x, p.y) / dial.inner)) *
            (1 - smooth(Math.max(0, Math.min(1, (p.r / dial.radius - 0.96) / 0.04))));
          const solarSize = marker?.visible ? (marker.size * depth) / focal : 0;
          size += (scale * visible * (1 - chartMix) + solarSize * chartMix - size) * chart;
          turn.setFromUnitVectors(from, to.normalize());
          from.applyQuaternion(horizon.identity().slerp(turn, chart));
          from.multiplyScalar(1 + (Math.min(length, 1.55) - 1) * chart);
        }
        if (detail && local) {
          if (local.id === body.id) {
            // Correct for the apparent radius of a sphere in perspective.
            const extent = Math.max(
              body.rings ? body.rings.outerKm / body.radiusKm : 1,
              body.id === 'psyche' ? 1.25 : 1,
            );
            const pixels = (0.9 * local.radius) / ((surfaceId ? input.distance : 1) * extent);
            const target = (28 * pixels) / Math.hypot(pixels, focal);
            size += (target - size) * detail;
          } else size *= 1 - detail;
        }
        world.pole.position.copy(camera.position).addScaledVector(from, 28);
        world.pole.scale.setScalar(size);
        world.pole.visible = size > 1e-5;
        const resolved = !!marker?.visible && (marker.size > 48 || (detail > 0 && body.id === local?.id));
        world.rotate(
          s.jd,
          resolved || (!distant && chart < 1 && radius > 0.025),
          position,
          earthPosition,
          camera,
          chart * (1 - detail),
          backdrop,
        );
      }
      renderer.render(scene, camera);
      return (
        trackingCraft ||
        firing ||
        moving ||
        level !== goal ||
        surfaceMix !== (inspect ? 1 : 0) ||
        cinemaTransition !== cinemaGoal ||
        turning ||
        linearMix !== scaleGoal
      );
    },
    dispose() {
      canvas.removeEventListener('click', pick);
      canvas.removeEventListener('pointermove', hover);
      observer.disconnect();
      star?.dispose();
      station.dispose();
      jets.dispose();
      aurora.dispose();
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
