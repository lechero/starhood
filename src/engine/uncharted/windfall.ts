import { Group, Mesh, type BufferGeometry, type Object3D, type ShaderMaterial } from 'three';
import { magpieCradles, magpieMetresPerUnit } from '../classes/magpie';
import { hullGeometry, hullMaterial } from '../hull-material';
import type { PlayerHull, PlayerHullSpec } from '../player-hull';
import { powerUniforms } from '../aurora/power-lights';
import { displayDesign, registry } from '../../lib/flight/registry';
import { shipModel } from '../../lib/flight/ship-model';
import { makeWren } from './wren';
import { windfallLook, windfallLookVersion } from './windfall-look';

// Windfall on the main view: the Magpie class hull, set in the 236-unit keel
// frame the view flies Aurora in, with her pods on the racks and her Wrens
// in the cradles. She carries no flight deck, no drill battery and no
// shield, so those answers are empty.

const PODS = 20;
const paint = registry.Magpie.paint;
const mesh = (pods: number, detail: 'display' | 'symbol') => shipModel(displayDesign('Magpie', pods / PODS), paint, detail);

/** Her hull from stern to bow and across, in the units of her own frame. */
function extent() {
  const { vertices } = mesh(0, 'display');
  let aft = Infinity,
    fore = -Infinity,
    beam = 0;
  for (let i = 0; i < vertices.length; i += 3) {
    aft = Math.min(aft, vertices[i]);
    fore = Math.max(fore, vertices[i]);
    // The docking arm meets her amidships, on the pod racks.
    if (Math.abs(vertices[i]) < 14) beam = Math.max(beam, Math.abs(vertices[i + 1]));
  }
  return { aft, fore, beam };
}
const size = extent();
/** Keel units to one unit of her frame: her length is laid on the frame's 236. */
const fit = 236 / (size.fore - size.aft);
const metres = (size.fore - size.aft) * magpieMetresPerUnit;

function make(): PlayerHull {
  const material = hullMaterial();
  // The view lights a power grid on the hull it flies. Hers has no such lamps: the values go nowhere.
  Object.assign(material.uniforms, powerUniforms());
  const ship = new Group();
  // Her own frame inside the keel frame: scaled to it, stern on the drive lamps.
  const frame = new Group();
  frame.scale.setScalar(fit);
  frame.position.x = -118 - size.aft * fit;
  ship.add(frame);

  const shapes = new Map<string, BufferGeometry>();
  const shape = (pods: number, detail: 'display' | 'symbol') => {
    const model = mesh(pods, detail);
    const key = detail + '/' + model.vertices.length + '/' + Math.round((8 * pods) / PODS);
    let made = shapes.get(key);
    if (!made) shapes.set(key, (made = hullGeometry(model)));
    return made;
  };
  const hull = new Mesh(shape(0, 'display'), material);
  hull.name = 'Windfall · MG-0417';
  const symbol = new Mesh(shape(0, 'symbol'), material);
  symbol.visible = false;
  frame.add(hull, symbol);

  // A Wren to each cradle, in metres about her own middle.
  const boats = new Group();
  boats.name = 'Cradles';
  const wrens = magpieCradles.map((at) => {
    const wren = makeWren(material);
    wren.root.scale.setScalar(1 / magpieMetresPerUnit);
    wren.root.position.set(...at);
    wren.root.visible = false;
    boats.add(wren.root);
    return wren;
  });
  frame.add(boats);

  let shown = -1;
  function dressed() {
    if (shown === windfallLookVersion()) return;
    shown = windfallLookVersion();
    const look = windfallLook();
    hull.geometry = shape(look.pods, 'display');
    symbol.geometry = shape(look.pods, 'symbol');
    wrens.forEach((wren, i) => {
      const state = look.cradles[i];
      wren.root.visible = !!state && state !== 'away';
      if (state && state !== 'away') wren.load(state);
    });
  }
  dressed();

  const nothing = new Group();
  nothing.visible = false;
  return {
    ship,
    hull: hull as unknown as { material: ShaderMaterial } as PlayerHull['hull'],
    engines: mesh(0, 'display').engines.map((y) => y * fit),
    craft: { root: boats, tracked: [], update: () => {} } as unknown as PlayerHull['craft'],
    drill: { battery: nothing, update: () => {} },
    shields: { root: nothing, update: () => false } as unknown as PlayerHull['shields'],
    damage: { hide: () => {}, update: () => false },
    chart(small: boolean, magnification = 1, keepHull = false): Object3D {
      dressed();
      boats.visible = !small;
      symbol.visible = small && !keepHull;
      hull.visible = !symbol.visible;
      hull.scale.setScalar(magnification);
      boats.scale.setScalar(magnification);
      return symbol.visible ? symbol : hull;
    },
    dress: () => {},
    dispose() {
      for (const made of shapes.values()) made.dispose();
      for (const wren of wrens) wren.dispose();
      material.dispose();
    },
  };
}

/** Windfall, for the deck to fly in place of Aurora. */
export const windfallHull: PlayerHullSpec = {
  metres,
  halfBeam: size.beam * magpieMetresPerUnit,
  make,
};
export default windfallHull;
