import { Vector3, type PerspectiveCamera, type Group } from 'three';
import { ramp } from './aurora/flight-physics';
import { metresPerUnit } from './aurora/profile';
import { SHIP_MAX } from './ship-zoom';
import { mixScale } from './map-scale';
import type { BattleLayer } from './vessel-battle-view';

export const sceneUnitsPerMetre = 1 / (360 * metresPerUnit);
export const formationBlend = (km: number) => ramp(km, 32, 96);

// The first Tactical stop touches the edge of the Ship lens, even with
// a large dock in frame. Ease into true slant range over the first stops.
export function localDolly(km: number, shipEdge: number, perKm: number) {
  const edge = Math.max(perKm, shipEdge);
  const end = Math.max(4, 1 + edge / perKm);
  if (km >= end) return km * perKm;
  return mixScale(edge, end * perKm, Math.log(Math.max(1, km)) / Math.log(end));
}

// Place the long axis along the longer screen dimension and reserve
// clearance for labels. Refit in half-kilometre increments to avoid jitter.
export function engagementRange({ game }: BattleLayer, width: number, height: number) {
  let left = Infinity,
    right = -Infinity,
    top = -Infinity,
    bottom = Infinity;
  for (const {
    position: [x, y],
    length,
  } of game.units) {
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
// pull back about the selected contact, then centre the formation.
export function vesselFraming() {
  const pivot = new Vector3(),
    centre = new Vector3(),
    relative = new Vector3();
  const min = new Vector3(),
    max = new Vector3();
  const previous = new Vector3(),
    start = new Vector3();
  let selected: BattleLayer['focus'] | undefined;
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
      hullLength?: number;
    },
  ) {
    const { battle, dt, radius, shipEdge, zoom, fit, km, proximity, blend, focal, span } = options;
    const focus = battle?.focus;
    const pull = proximity * ramp(km, 1, 4);
    let close = radius;
    let edge = shipEdge;
    // The base camera may be offset to frame Aurora with a station.
    pivot.set(0, 0, -radius).applyQuaternion(camera.quaternion).add(camera.position);
    if (battle) {
      const { game, focus } = battle;
      if (focus !== game.flag) {
        close = ((fit * zoom * focus.length) / game.flag.length) * (focus.kind === 'Ship' ? 1.12 : 1.55);
        edge = (close * SHIP_MAX) / zoom;
        pivot
          .fromArray(focus.position)
          .sub(relative.fromArray(game.flag.position))
          .applyQuaternion(ship.quaternion)
          .multiplyScalar(sceneUnitsPerMetre);
      }
      if (pull > 0) {
        min.setScalar(Infinity);
        max.setScalar(-Infinity);
        for (const unit of game.units) {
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
    const hullScale = options.hullLength ? (236 * metresPerUnit) / options.hullLength : 1;
    const perKm = (2 * focal * 1000 * sceneUnitsPerMetre * hullScale) / span;
    const distance = mixScale(close, localDolly(km, edge, perKm), proximity);
    if (selected !== focus) {
      start.copy(previous);
      startDistance = previousDistance;
      transition = selected || (battle && focus !== battle.game.flag) ? 0 : 1;
      selected = focus;
    }
    transition = Math.min(1, transition + dt / 0.56);
    const t = ramp(transition, 0, 1);
    previous.copy(start).lerp(pivot, t);
    previousDistance = mixScale(startDistance, distance, t);
    // Scale the entire foreground together to keep the planets and sky
    // behind it. The ratio of any two local meshes remains unchanged.
    const compression = Math.min(1, 1.15 / previousDistance);
    const weight = 1 - blend;
    const scale = 1 + (compression - 1) * weight;
    ship.scale.multiplyScalar(scale);
    relative.set(0, 0, previousDistance).applyQuaternion(camera.quaternion).add(previous).multiplyScalar(compression);
    camera.position.lerp(relative, weight);
    camera.near = Math.min(camera.near, Math.max(0.00002, previousDistance * compression * 0.003));
    camera.updateProjectionMatrix();
    return { scale, moving: transition < 1, overview: pull };
  };
}
