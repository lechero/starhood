import type { BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { BlackShipHull } from '../black-ship-fleet';
import type { HullSpec } from '../new-species/spec';

// The size table says how long, wide and high a ship is. A builder lays plates,
// spines and masts over her lines, so her box can end a few percent off. This
// takes her to the printed size, across and up. Her length is always right.
export type Trim = readonly [across: number, up: number];
export const trims: Partial<Record<BlackShipHull, Trim>> = {
  'tbs-aquilon': [1.004, 1.024],
  'tbs-asteroid-station': [1.021, 1.007],
  'tbs-beak': [0.988, 1.008],
  'tbs-cayston-corvette': [1.02, 0.958],
  'tbs-civil-fighter': [0.999, 0.983],
  'tbs-compost-hauler': [1, 0.98],
  'tbs-corvette-escort': [0.985, 1.002],
  'tbs-d22': [1.014, 1.005],
  'tbs-dragonfly': [1.024, 0.994],
  'tbs-drazzan-cruiser': [1.024, 1.058],
  'tbs-drazzan-destroyer': [1.013, 0.952],
  'tbs-drazzan-gunship': [0.985, 0.991],
  'tbs-drazzan-pod': [0.982, 0.996],
  'tbs-drazzan-shuttle': [1.012, 0.993],
  'tbs-exalted-virtue': [0.99, 0.998],
  'tbs-harrier': [0.997, 1.026],
  'tbs-impaler': [0.993, 0.98],
  'tbs-mauler': [1.003, 0.958],
  'tbs-mauler-iv': [1.001, 1.026],
  'tbs-mining-drone': [1.031, 1.011],
  'tbs-navy-cruiser': [1.001, 1.036],
  'tbs-navy-frigate': [1, 0.977],
  'tbs-needle': [1, 0.985],
  'tbs-orbital-pod': [1.015, 1.013],
  'tbs-passenger-shuttle': [1.008, 0.999],
  'tbs-patrol-gunship': [1.001, 1.011],
  'tbs-pirate-destroyer': [1.019, 0.983],
  'tbs-pirate-fighter': [0.984, 0.978],
  'tbs-pirate-gunship': [0.971, 0.992],
  'tbs-pirate-heavy-freighter': [1, 0.986],
  'tbs-pirate-light-freighter': [0.999, 0.963],
  'tbs-raptor-2': [1.002, 1.02],
  'tbs-regent': [0.996, 0.984],
  'tbs-revenant': [0.973, 0.992],
  'tbs-rightful-path': [0.988, 0.986],
  'tbs-royal-favor': [1, 0.987],
  'tbs-shadow': [0.99, 0.997],
  'tbs-tug': [1.009, 1.002],
  'tbs-volantis-dock': [0.995, 1.009],
  'tbs-waste-container': [0.984, 0.954],
  'tbs-ykanti-freighter': [1.004, 1.021],
  'tbs-ykanti-frigate': [1.003, 0.989],
};

/** The shape at the size of the table. It changes the one it is given. */
export function trimMesh(hull: BlackShipHull, shape: BufferGeometry): BufferGeometry {
  const trim = trims[hull];
  return trim ? shape.scale(1, ...trim) : shape;
}

const unit = (v: Vec3): Vec3 => {
  const d = Math.hypot(...v);
  return [v[0] / d, v[1] / d, v[2] / d];
};
/** Her mounts, bays, engines, views and outline, moved with the plating under them. */
export function trimSpec(hull: BlackShipHull, spec: HullSpec): HullSpec {
  const trim = trims[hull];
  if (!trim) return spec;
  const [across, up] = trim;
  const place = ([x, y, z]: Vec3): Vec3 => [x, y * across, z * up];
  // How far a metre along this way reaches once she is trimmed.
  const stretch = (way: Vec3) => Math.hypot(...place(unit(way)));
  return {
    ...spec,
    ...(spec.bays && {
      bays: spec.bays.map((bay) => {
        const { out, ahead, room } = bay,
          [long, tall] = [stretch(ahead), stretch(out)];
        const across: Vec3 = [
          out[1] * ahead[2] - out[2] * ahead[1],
          out[2] * ahead[0] - out[0] * ahead[2],
          out[0] * ahead[1] - out[1] * ahead[0],
        ];
        return {
          ...bay,
          at: place(bay.at),
          ...(bay.lane && { lane: bay.lane.map(place) }),
          room: {
            ...room,
            fore: room.fore * long,
            aft: room.aft * long,
            half: room.half * stretch(across),
            clear: room.clear * tall,
            ...(room.height && { height: room.height * tall }),
          },
        };
      }),
    }),
    drives: spec.drives.map(([y, z, ...rest]) => [y * across, z * up, ...rest]),
    outline: spec.outline.map(([half, crown, keel]) => [half * across, crown * up, keel * up]),
    views: spec.views.map(({ label, pose: [x, y, z, ...rest] }) => ({ label, pose: [...place([x, y, z]), ...rest] })),
    mounts: spec.mounts.map((row) => ({
      ...row,
      at: place(row.at),
      ...(row.step && { step: place(row.step) }),
      ...(row.facing && { facing: unit(place(row.facing)) }),
      // What stands square on the plating tilts the other way when the plating is stretched.
      ...(row.up && { up: unit([row.up[0], row.up[1] / across, row.up[2] / up]) }),
    })),
  };
}
