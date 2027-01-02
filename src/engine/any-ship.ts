import {
  AdditiveBlending,
  Group,
  Mesh,
  Sprite,
  SpriteMaterial,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { classLengths } from '../data/starhood/classes';
import { displayDesign, registry } from '../lib/flight/registry';
import { shipModel } from '../lib/flight/ship-model';
import { navy, type NavyId } from '../lib/world/navy';
import { spaceNavy, type SpaceNavyId } from '../lib/world/space-navy';
import { petrelMetres } from './aurora/airframes';
import { explorerGeometry } from './aurora/fittings';
import { auroraMaterial } from './aurora/mesh';
import { registryPaint } from './aurora/paint';
import { makePetrel } from './aurora/petrel';
import { metresPerUnit } from './aurora/shell';
import { makeCapital } from './capital-model';
import { workboatMetresPerUnit } from './docking';
import type { Specimen } from './encyclopedia-entry';
import type { ShipSource } from './company';
import { finishOf, type HullFinish } from './exforce/finish';
import { loadHull } from './exforce/load';
import { parked } from './exforce/model';
import { finishMaterial } from './finish/finish';
import { mountParts } from './fitting/mount';
import { hullGeometry } from './hull-material';
import { libraryHull } from './library-hulls';
import { isJungShip } from './jung-fleet';
import { jungCoat } from './station-view';
import { kestrelGeometry, mammothGeometry, miteGeometry } from './mining-vessels';
import { spaceNavyGeometry } from './space-navy/hulls';
import { navyGeometry } from './uncharted/navy-ships';

// Any ship of any universe, ready to stand beside another or to dock with her.
// Every fleet builds its hulls in its own way. Here they all come out alike:
// one mesh with her bow along +X, in units of which 400 are `metres` long.
export type AnyShip = {
  mesh: BufferGeometry;
  skin: Material & Partial<Pick<HullFinish, 'follow' | 'live' | 'shade'>>;
  metres: number;
  /** Her shape in flight, for a small craft that folds up in a bay. */
  flying?: () => BufferGeometry;
  /** A set of her guns in their mounts, in the units of the mesh. Each ship of a row takes one of her own. */
  guns?: () => Object3D;
  /** A light in every drive. */
  lamps?: Object3D;
  /** For one that can go dark: how far she is, from 0 to 1, and the clock of her skin in seconds. */
  hide?: (quiet: number, hum: number) => void;
  dispose(): void;
};
export type Lamp = readonly [y: number, z: number, size: number, x: number, alone?: boolean];

export function lampsOf(places: readonly Lamp[], color: number, dot: Texture) {
  const glow = new SpriteMaterial({ map: dot, color, blending: AdditiveBlending, depthWrite: false, toneMapped: false }),
    root = new Group();
  for (const [y, z, size, x, alone] of places)
    for (const side of y && !alone ? [1, -1] : [1]) {
      const lamp = new Sprite(glow);
      lamp.position.set(x, y * side, z);
      lamp.scale.setScalar(size);
      root.add(lamp);
    }
  return {
    root,
    /** 1 is all their light and 0 is none. */
    dim(light: number) {
      glow.opacity = light;
    },
    dispose: () => glow.dispose(),
  };
}

/** All the meshes of a small model as one. */
function baked(root: Object3D) {
  root.updateMatrixWorld(true);
  const pieces: BufferGeometry[] = [];
  root.traverse((o) => {
    if (o instanceof Mesh && o.visible) pieces.push((o.geometry as BufferGeometry).clone().applyMatrix4(o.matrixWorld));
  });
  const whole = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return whole;
}

function ours(model: Specimen): { mesh: BufferGeometry; metres: number } | undefined {
  if (model === 'petrel') {
    const petrel = makePetrel(auroraMaterial());
    petrel.rig(0, 0);
    return { mesh: baked(petrel.root), metres: 400 * petrelMetres };
  }
  // The Navy's are in metres already.
  if (model in navy) return { mesh: navyGeometry(model as NavyId), metres: 400 };
  if (model in spaceNavy) return { mesh: spaceNavyGeometry(model as SpaceNavyId), metres: 400 };
  const mesh =
    model === 'Cutter'
      ? kestrelGeometry()
      : model === 'Hauler'
        ? mammothGeometry()
        : model === 'Tug'
          ? miteGeometry()
          : undefined;
  return mesh && { mesh, metres: 400 * workboatMetresPerUnit };
}

/**
 * `grain` is the number of units that go to a meter in the space her finish
 * follows, for the scale of the plating. Left out, that is her own mesh.
 */
export async function anyShip(source: ShipSource, dot: Texture, grain?: number): Promise<AnyShip | undefined> {
  if ('exforce' in source) {
    const { hull, metres } = source.exforce,
      model = await loadHull(hull),
      skin = finishOf(model, metres, grain),
      lamps = lampsOf(
        model.drives.map(([y, z, size, x = -201, alone]) => [y, z, size, x, alone]),
        model.glow,
        dot,
      );
    let out: BufferGeometry | undefined;
    const mesh = parked(model);
    return {
      mesh,
      skin,
      metres,
      flying: model.parked ? () => (out ??= model.geometry()) : undefined,
      lamps: lamps.root,
      dispose() {
        for (const g of [mesh, out]) g?.dispose();
        skin.dispose();
        lamps.dispose();
      },
    };
  }
  if ('hull' in source) {
    const hull = libraryHull(source.hull);
    if (!hull) return undefined;
    const { ship, spec, metres, hides } = hull,
      mesh = (await hull.load()).geometry(),
      skin = finishMaterial({ metres, unit: grain, ...hull.coat, hides }),
      sets: ReturnType<typeof mountParts>[] = [],
      lamps = lampsOf(
        spec.drives.map(([y, z, size, x = spec.lips]) => [y, z, size, x]),
        spec.plume,
        dot,
      );
    return {
      mesh,
      skin,
      metres,
      guns() {
        const parts = mountParts(ship.frame, ship.standard, skin);
        sets.push(parts);
        return parts.root;
      },
      lamps: lamps.root,
      hide: hides
        ? (quiet, hum) => {
            skin.uniforms.quiet.value = quiet;
            skin.uniforms.veil.value = 1;
            skin.uniforms.hum.value = hum;
            lamps.dim(1 - quiet);
            for (const parts of sets) parts.sink(quiet);
          }
        : undefined,
      dispose() {
        mesh.dispose();
        for (const parts of sets) parts.dispose();
        skin.dispose();
        lamps.dispose();
      },
    };
  }
  if ('capital' in source) {
    let skin: Material | undefined;
    const coat = isJungShip(source.capital.hull) ? jungCoat : {},
      model = makeCapital(
        source.capital,
        dot,
        (metres, unit) => (skin = finishMaterial({ metres, unit: grain ?? unit, ...coat })),
      ),
      body = model.root.children[0] as Mesh<BufferGeometry, Material> | undefined;
    // A base of many parts is no ship to moor beside another.
    if (!body?.isMesh || model.root.children.length !== 1) {
      model.dispose();
      skin?.dispose();
      return undefined;
    }
    const lamps = new Group();
    if (body.children.length) lamps.add(...body.children);
    return {
      mesh: body.geometry,
      skin: body.material,
      metres: 400 * model.metresPerModelUnit,
      lamps,
      dispose() {
        // The model frees what is still aboard.
        if (lamps.children.length) body.add(...lamps.children);
        model.dispose();
        skin?.dispose();
      },
    };
  }
  if ('sol' in source) {
    // A class of the registry, as her own page draws her, at the length her page states.
    const spec = registry[source.sol],
      mesh = hullGeometry(shipModel(displayDesign(source.sol, spec.hold), spec.paint, 'display'));
    mesh.computeBoundingBox();
    const { min, max } = mesh.boundingBox!,
      long = classLengths[source.sol] ?? 200,
      skin = finishMaterial({ metres: long, unit: (max.x - min.x) / long });
    return {
      mesh,
      skin,
      metres: (400 * long) / (max.x - min.x),
      dispose() {
        mesh.dispose();
        skin.dispose();
      },
    };
  }
  if (source.model === 'aurora') {
    const paint = registryPaint(),
      skin = auroraMaterial(paint),
      mesh = explorerGeometry();
    return {
      mesh,
      skin,
      metres: 400 * metresPerUnit,
      dispose() {
        mesh.dispose();
        skin.dispose();
        paint.dispose();
      },
    };
  }
  const small = ours(source.model);
  if (!small) return undefined;
  small.mesh.computeBoundingBox();
  const { min, max } = small.mesh.boundingBox!,
    skin = finishMaterial({ metres: ((max.x - min.x) * small.metres) / 400, unit: grain ?? 400 / small.metres });
  return {
    ...small,
    skin,
    dispose() {
      small.mesh.dispose();
      skin.dispose();
    },
  };
}
