import { launchTubes, lift, liftTop } from './aurora/airframes';
import { Vector3, type PerspectiveCamera, type Group } from 'three';
import { ramp } from './aurora/flight-physics';
import { metresPerUnit } from './aurora/profile';
import { modelNear } from './camera';
import { SHIP_MAX } from './ship-zoom';
import { ADMIRAL_THEATER } from './admiral-zoom';
import { mixScale } from './map-scale';
import type { BattleLayer } from './vessel-battle-view';

export type LocalLens = { nearKm: number; edge: number; close: number };

export const sceneUnitsPerMetre = 1 / (360 * metresPerUnit);
export const formationBlend = (km: number) => ramp(km, 32, 96);
// The Admiral camera keeps the same metre frame out to the edge of the Fleet
// view. Only a range shortcut reaches the dial.
export const theaterBlend = (km: number, edge = ADMIRAL_THEATER) => ramp(km, edge, 3 * edge);

// Minimum length in CSS pixels. Magnify the hull independently of the
// camera so contacts, station geometry and range rings keep receding.
export function admiralHullSize(span: number) {
  return Math.max(56, Math.min(84, span * 0.14));
}

export function hullMagnification(pixels: number, minimum: number) {
  if (pixels <= 0 || pixels >= minimum * 1.25) return 1;
  // Match the slopes of true size and the chart silhouette at each end.
  const t = Math.max(0, (pixels / minimum - 0.75) * 2);
  return (minimum * (1 + t * t * 0.25)) / pixels;
}

// The first Tactical stop touches the edge of the Ship lens, even with
// a large dock in frame. Ease into true slant range over the first stops.
export function localDolly(km: number, shipEdge: number, perKm: number, nearKm = 1) {
  const edge = nearKm < 1 ? shipEdge : Math.max(perKm, shipEdge);
  const end = Math.max(4, 1 + edge / perKm);
  if (km >= end) return km * perKm;
  return mixScale(edge, end * perKm, Math.log(Math.max(1, km / nearKm)) / Math.log(end / nearKm));
}

// Relative magnification for the close-up on a launched craft or a live
// battle contact. Aurora and single fleet models use the standard hull lens.
function railFocus(unit: BattleLayer['focus']) {
  if (unit.deck?.stage === 'Lift down') return 0;
  return unit.lane === undefined && !unit.deck?.fighter ? 1 : ramp(unit.age, unit.ignition - 1.6, unit.ignition + 0.35);
}
// A craft on the rail or the lift is framed as a 66 m detail of the carrier.
export function focusLength(unit: BattleLayer['focus']) {
  return 66 + (unit.length - 66) * railFocus(unit);
}

// In the carrier's metre frame, track the open muzzle until the Eagle
// clears the plating, and the lift while a recovered craft rides it down.
// Both flight and spectator cameras use this handoff.
export function railPivot(unit: BattleLayer['focus'], relative: Vector3) {
  const follow = railFocus(unit);
  if (follow >= 1) return false;
  const side = unit.deck?.side ?? -1;
  const down = unit.deck?.stage === 'Lift down';
  const tube = launchTubes[unit.lane ?? Number(unit.deck?.second)];
  const approach = (1 - follow) * metresPerUnit;
  relative.multiplyScalar(follow);
  relative.x += (down ? lift.x : tube.x) * approach;
  relative.y += side * (down ? lift.y : tube.y) * approach;
  relative.z += (down ? liftTop : tube.z + 1) * approach;
  return true;
}

export function contactFit(battle?: BattleLayer, escortLength?: number) {
  if (battle && (battle.game.intercept || battle.focus !== battle.game.flag)) {
    const focus = battle.focus;
    const length = focusLength(focus);
    return (length / (236 * metresPerUnit)) * (focus.kind === 'Ship' ? 1.12 : 1.55);
  }
  return escortLength ? (escortLength * 1.55) / (236 * metresPerUnit) : 0;
}

// The flight scene shows what is round a hull. The rest of the fight is on
// the chart, so it never opens the view past the theater.
const nearby = (game: BattleLayer['game'], focus: BattleLayer['focus']) =>
  game.contacts.filter(
    ({ position }) => Math.hypot(...position.map((x, i) => x - focus.position[i])) < ADMIRAL_THEATER * 1000,
  );

// Place the long axis along the longer screen dimension and reserve
// clearance for labels. Refit in half-kilometre increments to avoid jitter.
export function engagementRange({ game, focus }: BattleLayer, width: number, height: number, locked = false) {
  if (locked) {
    // At any camera bearing, fit the farthest hull around the selected
    // contact, even when it is on the outside of the formation.
    const [x, y, z] = focus.position;
    let reach = 0;
    for (const unit of nearby(game, focus)) {
      const [a, b, c] = unit.position;
      reach = Math.max(reach, Math.hypot(a - x, b - y, c - z) + unit.length / 2);
    }
    const short = Math.min(width, height);
    const fit = Math.ceil((reach * short) / Math.max(1, short - 82) / 500) / 2;
    return Math.min(ADMIRAL_THEATER, Math.max(4, fit));
  }
  let left = Infinity,
    right = -Infinity,
    top = -Infinity,
    bottom = Infinity;
  for (const {
    position: [x, y],
    length,
  } of nearby(game, focus)) {
    left = Math.min(left, x - length / 2);
    right = Math.max(right, x + length / 2);
    top = Math.max(top, y + length / 2);
    bottom = Math.min(bottom, y - length / 2);
  }
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  const radius =
    Math.max(((right - left) * short) / Math.max(1, long - 112), ((top - bottom) * short) / Math.max(1, short - 82)) /
    2000;
  return Math.min(32, Math.max(4, Math.ceil(radius * 2) / 2));
}

// One local rig for the bridge, the formation and the battle. Keep the
// existing hull and berth composition at Ship scale. At tactical scale
// Admiral holds the selected contact. Vessel frames the formation.
export function vesselFraming() {
  const pivot = new Vector3(),
    centre = new Vector3(),
    relative = new Vector3();
  const min = new Vector3(),
    max = new Vector3();
  const previous = new Vector3(),
    start = new Vector3();
  let selected: BattleLayer['focus'] | Vector3 | undefined;
  let holding = false;
  let transition = 1;
  let previousDistance = 1,
    startDistance = 1;
  return function frame(
    camera: PerspectiveCamera,
    ship: Group,
    options: {
      dt: number;
      radius: number;
      shipEdge: number;
      zoom: number;
      fit: number;
      km: number;
      proximity: number;
      blend: number;
      focal: number;
      span: number;
      battle?: BattleLayer;
      mapCentre?: Vector3;
      escort?: { position: Vector3; length: number };
      // A single pick translates the pivot at the old metres per pixel.
      // An explicit close-up fits the selected model to the hull lens.
      heldDistance?: number;
      heldLens?: LocalLens;
      hullLength?: number;
      locked?: boolean;
      chartDistance?: number;
      trueScale?: boolean;
    },
  ) {
    const { battle, dt, radius, shipEdge, zoom, fit, km, proximity, blend, focal, span } = options;
    const focus = options.mapCentre ?? battle?.focus ?? options.escort?.position;
    const modelFit = contactFit(battle, options.escort?.length);
    const pull = proximity * ramp(km, 1, 4);
    const hullScale = options.hullLength ? (236 * metresPerUnit) / options.hullLength : 1;
    let close = radius;
    let edge = shipEdge;
    // The base camera may be offset to frame Aurora with a station.
    if (options.locked) pivot.set(0, 0, 0);
    else pivot.set(0, 0, -radius).applyQuaternion(camera.quaternion).add(camera.position);
    // Continue fine zoom from the lens in use when a contact was picked.
    // Fitting the newly selected model here could turn zooming out on a
    // missile into a large zoom *in* from the previous ship's distance.
    if (options.heldLens) {
      close = options.heldLens.close * hullScale * zoom;
      edge = options.heldLens.edge * hullScale;
    } else if (modelFit) {
      close = fit * zoom * modelFit;
      edge = (close * SHIP_MAX) / zoom;
    }
    if (options.escort) {
      pivot
        .copy(options.escort.position)
        .applyQuaternion(ship.quaternion)
        .multiplyScalar(1 / 360);
    }
    if (battle) {
      const { game, focus } = battle;
      if (options.mapCentre || focus !== game.flag) {
        if (options.mapCentre) pivot.copy(options.mapCentre);
        else pivot.fromArray(focus.position);
        pivot.sub(relative.fromArray(game.flag.position));
        if (!options.mapCentre) railPivot(focus, pivot);
        pivot.applyQuaternion(ship.quaternion).multiplyScalar(sceneUnitsPerMetre);
      }
      if (pull > 0 && !options.locked) {
        min.setScalar(Infinity);
        max.setScalar(-Infinity);
        for (const unit of game.contacts) {
          min.min(relative.fromArray(unit.position).addScalar(-unit.length / 2));
          max.max(relative.fromArray(unit.position).addScalar(unit.length / 2));
        }
        centre
          .addVectors(min, max)
          .multiplyScalar(0.5)
          .sub(relative.fromArray(game.flag.position))
          .applyQuaternion(ship.quaternion)
          .multiplyScalar(sceneUnitsPerMetre);
        pivot.lerp(centre, pull);
      }
    }
    const perKm = (2 * focal * 1000 * sceneUnitsPerMetre * hullScale) / span;
    const nearKm = options.heldLens?.nearKm ?? (options.locked ? Math.min(1, modelFit || 1) : 1);
    let distance = mixScale(close, localDolly(km, edge, perKm, nearKm), proximity);
    if (options.locked && options.chartDistance && !battle) {
      // A physical hull would otherwise shrink to a pixel before growing
      // back to its chart silhouette. Stop the dolly at the readable size.
      // The flagship keeps true camera scale. Its hull alone is magnified.
      distance = mixScale(
        options.trueScale ? distance : Math.min(distance, options.chartDistance),
        options.chartDistance,
        blend,
      );
    }
    // Fleet models are normalised to Aurora's span. Undo that normalisation
    // when carrying a physical camera distance between two different hulls.
    const held = options.heldDistance !== undefined || !!options.heldLens;
    if (options.heldDistance !== undefined) distance = options.heldDistance * hullScale;
    if (selected !== focus || holding !== held) {
      holding = held;
      start.copy(previous);
      startDistance = held ? distance : previousDistance;
      transition = selected || (battle && focus !== battle.game.flag) || options.escort ? 0 : 1;
      selected = focus;
    }
    transition = options.mapCentre ? 1 : Math.min(1, transition + dt / 0.56);
    const t = ramp(transition, 0, 1);
    previous.copy(start).lerp(pivot, t);
    previousDistance = mixScale(startDistance, distance, t);
    // Scale the entire foreground together to keep the planets and sky
    // behind it. The ratio of any two local meshes remains unchanged.
    const compression = Math.min(1, 1.15 / previousDistance);
    const pinned = options.locked && (options.escort || (battle && focus !== battle.game.flag));
    const weight = options.locked && (!battle || pinned) ? 1 : 1 - blend;
    const scale = pinned ? compression * (1 - blend) : 1 + (compression - 1) * weight;
    ship.scale.multiplyScalar(scale);
    relative
      .set(0, 0, previousDistance * compression)
      .applyQuaternion(camera.quaternion)
      .addScaledVector(previous, pinned ? scale : compression);
    camera.position.lerp(relative, weight);
    camera.near = Math.min(camera.near, Math.max(0.00002, modelNear(previousDistance * compression)));
    camera.updateProjectionMatrix();
    return {
      pivot: previous,
      distance: previousDistance / hullScale,
      lens: { nearKm, edge: edge / hullScale, close: close / (zoom * hullScale) },
      scale,
      depth: previousDistance * compression,
      moving: transition < 1,
      overview: pull,
    };
  };
}
