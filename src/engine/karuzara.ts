import { Group, Mesh, type BufferGeometry, type Material } from 'three';
import { auroraMaterial, HullBuilder, ice } from './aurora/mesh';
import { metresPerUnit, sides } from './aurora/shell';
import { explorerGeometry } from './aurora/fittings';
import { interceptorGeometry } from './aurora/interceptors';
import { frigateGeometry } from './frigates';
import { karuzaraRock, stoneMaterial } from './karuzara-rock';
import { modelMetres, type Detail, type FieldTest } from './capitals';
import { jumpArray } from './karuzara-field';
import { kitMaterial } from './station-kit';
import {
  antennaArray,
  conduits,
  flightLine,
  galleries,
  hangarSupports,
  portal,
  yard,
} from './karuzara-works';

const unit = modelMetres.karuzara / 400; // metres per rock unit
export const slips = [-11.4, -3.8, 3.8, 11.4];
const floor = -4.5;
// The separate fighter gallery connects to the starboard side of the
// repair floor. Dimensions here also use 150 metres per unit.
const bay = [21.6, -7.2, -1.45] as const;

// Relative to the center of the flight line. Brake clear of the last
// guide ring before the half-turn, then fly the inbound leg nose first.
export function falconPose(seconds: number) {
  const t = seconds % 18;
  const ease = (v: number) => {
    const u = Math.max(0, Math.min(v, 1));
    return u * u * (3 - 2 * u);
  };
  const leg = t < 8 ? t : 16 - t;
  const run = ease((leg - 1) / 6);
  const heading = -Math.PI / 2 + Math.PI * (ease((t - 7) / 2) + ease((t - 16) / 2));
  return { y: 1.52 - 9.16 * run, z: 0.095 + 0.125 * ease(leg / 1.82), heading, thrust: Math.sin(Math.PI * run) };
}

export function karuzara() {
  // Ships keep the hull material. Everything built into the rock shares
  // one material that also lights its window bands.
  const stone = stoneMaterial(),
    skin = auroraMaterial(),
    works = kitMaterial();
  const root = new Group();
  const shell = karuzaraRock();
  const add = (name: string, geometry: BufferGeometry, material: Material = works) => {
    const m = new Mesh(geometry, material);
    m.name = name;
    root.add(m);
    return m;
  };
  const field = jumpArray(root, shell.sites, works);
  const crown = add('Upper crust', shell.crown, stone);
  add('Mined shell', shell.keel, stone);
  const lip = add('Section through the mine', shell.lip, stone);
  lip.visible = false;
  add('Approach collars', portal());
  const mast = add('Antenna array', antennaArray());
  const mains = add('Crown power mains', conduits(shell.grid, true));
  add('Keel power mains', conduits(shell.grid, false));
  add('Excavation galleries', galleries());
  add('Repair slips', yard(slips, floor));
  // Hulls in the works are independent display examples, never the active ship.
  // The frigates are small here, so they are built at half detail.
  const hulls = [frigateGeometry('vigil', 0.5), explorerGeometry(), frigateGeometry('wayfarer', 0.5)];
  const plating = kitMaterial(3, 0.55);
  for (const [i, g] of hulls.entries()) {
    const m = add(['Picket berth', 'Explorer berth', 'Tender berth'][i], g, i === 1 ? skin : plating);
    g.computeBoundingBox();
    const length = g.boundingBox!.max.x - g.boundingBox!.min.x;
    const metres = [modelMetres.vigil, metresPerUnit * length, modelMetres.wayfarer][i];
    const scale = metres / (length * unit);
    m.scale.setScalar(scale);
    m.rotation.z = -Math.PI / 2;
    // Each keel rests just clear of the saddles, whose tops are at floor + 0.71.
    m.position.set(slips[i], 0, floor + 0.75 - g.boundingBox!.min.z * scale);
  }
  const terminal = add('Falcon hangar', flightLine());
  terminal.position.set(...bay);
  add('Hangar supports', hangarSupports(bay, floor));
  // The rows stand deep in the rock, so they are built coarser than the
  // Falcon on duty, which flies out past the camera.
  const falcon = interceptorGeometry('falcon', 0.4),
    lead = interceptorGeometry('falcon');
  falcon.computeBoundingBox();
  const scale = modelMetres.falcon / (unit * (falcon.boundingBox!.max.x - falcon.boundingBox!.min.x));
  function craft(x: number, y: number, angle: number, airframe = falcon) {
    const f = add('Falcon', airframe, skin);
    f.rotation.z = angle;
    f.position.set(bay[0] + x, bay[1] + y, bay[2] + 0.16);
    f.scale.setScalar(scale);
    return f;
  }
  for (const s of sides)
    for (let j = 0; j < 9; j++) for (const r of [0.97, 1.41]) craft(s * r, -2.56 + j * 0.64, s > 0 ? Math.PI : 0);
  const duty = craft(0, 1.52, -Math.PI / 2, lead);
  duty.name = 'Duty Falcon';
  const jets = new HullBuilder();
  for (const s of sides)
    jets.lathe(
      0,
      s * 3.92,
      0,
      [
        [0.68, 0],
        [0.5, -1.7],
        [0.02, -4.5],
      ],
      ice,
      2,
      'x',
      12,
    );
  const plumes = new Mesh(jets.geometry(), skin);
  plumes.name = 'Twin exhaust';
  plumes.position.x = -8.77;
  duty.add(plumes);
  let t = 0;
  return {
    root,
    duty,
    dispose: field.dispose,
    update(detail: Detail, dt: number, reduced: boolean, test: FieldTest) {
      const cut = detail === 'Section' || detail === 'Battery' || detail === 'Bays';
      crown.visible = mast.visible = mains.visible = !cut;
      lip.visible = cut;
      const pulsing = field.update(cut, detail === 'Hull' ? test : 'idle', dt, reduced);
      const flying = detail === 'Bays' && !reduced;
      t = flying ? (t + dt) % 18 : 0;
      const { y, z, heading, thrust } = falconPose(t);
      duty.position.set(bay[0], bay[1] + y, bay[2] + z);
      duty.rotation.z = heading;
      plumes.visible = thrust > 0.02;
      plumes.scale.x = thrust;
      return flying || pulsing;
    },
  };
}
