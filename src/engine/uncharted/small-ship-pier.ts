import { Group, MathUtils, Mesh, type BufferGeometry, type Vector3 } from 'three';
import { TAU } from '../../lib/astro/constants';
import { facilityKey } from '../../lib/flight/ship-stations';
import { classMetres } from '../../lib/fitting/class-frames';
import { displayDesign, registry } from '../../lib/flight/registry';
import { shipModel } from '../../lib/flight/ship-model';
import { roll } from '../../lib/uncharted/types';
import { petrelMetres } from '../aurora/airframes';
import { petrelGeometry } from '../aurora/petrel';
import { amber, carbon, green, ice, navy, pearl, silver, steel, white } from '../classes/kit';
import { magpieCollar, magpieMetresPerUnit } from '../classes/magpie';
import { armContacts, armSpacing, workboatMetresPerUnit } from '../docking';
import { hullGeometry, hullMaterial } from '../hull-material';
import { kestrelGeometry, miteGeometry } from '../mining-vessels';
import type { StationPier } from '../orbital-station';
import type { Port } from '../ship-ports';
import { StationKit, type P } from '../station-kit';
import type { VisitorBerth } from '../../lib/uncharted/visitors';
import { pierLook, type PierLook } from './windfall-look';
import { makeWren } from './wren';

// Each heavy transfer arm feeds three smaller berths. A and B keep their
// original contact planes so a booked approach and the Wren pads still line up.
const head = 225;
const shuttlePeriod = 94;
const banks = [
  { inner: armContacts['arm-a'], outer: armContacts['arm-c'] },
  { inner: armContacts['arm-b'], outer: armContacts['arm-d'] },
];
const express: P = [-195, 86, 38];
const watch: P = [-195, 115, 38 - armSpacing];
const orange = 0xff8024;

function pierGeometry(keel: number, halfBeam: number) {
  const k = new StationKit(.72);

  function finger([x, y, z]: P, bank: number, magpie: boolean) {
    // An open girder either side of the transfer hub, with a sealed walkway
    // inside it and a diagonal stay back to the shoulder of the boom.
    if (x) {
      const joint: P = [x, head, z];
      k.truss([0, head, bank], joint, 14, silver, { bays: 9, rod: 1.2 });
      k.tube([0, head, bank], joint, 4.3, navy);
      k.tube([0, head + 91, bank], joint, 2.2, steel);
      k.pod(...joint, 30, 35, 29, navy, { round: .65 });
      k.pod(...joint, 31, 12, 30, orange);
      k.ball(x, head + 20, z, 2.1, amber, 2);
      // A lit gallery runs the length of the truss, with a service car partway along.
      for (let i = 1; i < 9; i++) {
        const t = i / 9;
        k.box(t * x, head - 7, bank + (z - bank) * t + 7, 5, 2.3, 2.3, ice, 0, 1.8);
      }
      const t = x < 0 ? .66 : .33;
      const car: P = [x * t, head, bank + (z - bank) * t];
      k.pod(...car, 38, 21, 24, steel, { along: 'x', round: .65 });
      k.pod(...car, 25, 22, 25, pearl, { along: 'x', round: .7 });
      k.box(car[0], head - 11, car[2], 20, 1, 4, navy);
      for (const side of [-1, 1]) k.box(car[0] + side * 5, head - 11.6, car[2], 8, .6, 2, amber, 0, 1.3);
    }
    const length = head - y;
    k.lathe([x, y, z], 'y', [
      [0, 0], [3.7, 0], [4.3, .7], [4.3, 3, green, 1.4], [4.3, 4, carbon, 0],
      [3, 5], [3, 12, silver], [5, 14], [5, 28, navy], [6.8, 30],
      [6.8, 36, ice, 1.5], [6.8, 38, steel, 0], [7, 39], [7, length - 40, pearl],
      [10.5, length - 36], [10.5, length - 27, orange], [11, length - 26],
      [11, length - 19, navy], [12, length - 17], [12, length],
    ], pearl);
    // Twin hydraulic rams with lit capture shoes and bands on the guide rails.
    for (const side of [-1, 1]) {
      const a = x + side * 8.5;
      k.tube([a, y + 18, z], [a, head - 26, z], 1.45, silver);
      k.pod(a, y + 26, z, 4.8, 28, 7.5, white);
      k.pod(a, y + 13, z, 5.3, 6, 8, orange);
      k.box(a, y + 22, z + 3.8, 2.4, 8, .25, ice, 0, 2);
      k.tube([x + side * 4, y + 6, z], [a, y + 14, z], 1.6, steel);
    }
    for (let d = 48; d < length - 39; d += 21) {
      k.pod(x, y + d, z, 21, 3, 16, navy, { round: .9 });
      k.box(x, y + d, z + 8, 8, 1.3, .25, amber, 0, 1.4);
    }
    if (!magpie) return;
    // The clamp bears on the pod rail. A separate pressure tube reaches the
    // cabin's actual port hatch, forward and a little above that rail.
    const [dx, dy, dz] = magpieCollar;
    const hx = x + keel + dx * magpieMetresPerUnit,
      hy = y - halfBeam + dy * magpieMetresPerUnit,
      hz = z + dz * magpieMetresPerUnit;
    k.pipe([[x, y + 60, z], [hx - 6, y + 42, hz], [hx, y + 35, hz], [hx, hy, hz]], 2.15, pearl);
    k.collar([hx, hy + 2, hz], 'y', 2.15, 1.8, .7, navy);
    k.collar([hx, hy + 5, hz], 'y', 2.15, .55, .25, ice, 1.6);
  }

  for (const { inner, outer } of banks) {
    const z = inner[2];
    k.lathe([0, head, z], 'y', [
      [10, -22], [15, -22], [21, -17], [21, -13, ice, 1.6], [21, -11, navy, 0],
      [24, -9], [24, 6, orange], [24, 10, steel], [20, 14], [0, 14],
    ], pearl);
    finger(inner, z, true);
    finger(z === 0 ? express : watch, z, false);
    finger(outer, z, true);
  }
  return k.geometry();
}

// The lighter works both levels. She clears the clamp sideways before
// descending, brakes, then slides onto the opposite rail without turning.
function lighterAt(time: number, out: Vector3) {
  const t = (time % 160) / 160;
  const leg = t < .65 ? (t - .32) / .33 : (1 - t) / .28;
  const drop = MathUtils.smoothstep(leg, .18, .82);
  const outboard = MathUtils.smoothstep(Math.min(leg, 1 - leg), 0, .37);
  out.set(0, -208 * outboard, -armSpacing * drop);
}

export function smallShipPier(keel: number, halfBeam: number): StationPier {
  return {
    setback: head - armContacts['arm-a'][1],
    make(material) {
      const root = new Group();
      root.name = 'Small ship berths';
      const dock = new Mesh(pierGeometry(keel, halfBeam), material);
      const ships = new Group();
      root.add(dock, ships);
      const paint = hullMaterial();
      // Every coat of paint is a shape of its own. One is made when a ship
      // that wears it first docks, and kept for the next.
      const coats = new Map<string, BufferGeometry>();
      function coat(hull: 'Magpie' | 'Courier' | 'Cutter', accent: string, load: number) {
        const key = hull + accent + load;
        let geometry = coats.get(key);
        if (!geometry) coats.set(key, (geometry = hullGeometry(shipModel(displayDesign(hull, load), accent, 'flight'))));
        return geometry;
      }
      function visitor(hull: 'Magpie' | 'Courier' | 'Cutter', accent: string, load: number) {
        const geometry = coat(hull, accent, load);
        const mesh = new Mesh(geometry, paint);
        mesh.name = hull;
        geometry.computeBoundingBox();
        const { max, min } = geometry.boundingBox!;
        mesh.scale.setScalar(hull === 'Magpie' ? magpieMetresPerUnit : classMetres[hull] / (max.x - min.x));
        ships.add(mesh);
        return mesh;
      }

      const trader = visitor('Magpie', '#efa631', 1);
      const lighter = visitor('Magpie', '#ee6244', .75);
      const courier = visitor('Courier', registry.Courier.paint, 4);
      // Lock the courier's port nacelle to the rail, and the cutter's nose to its socket.
      courier.position.set(express[0], express[1] - 24.7, express[2]);
      const cutter = visitor('Cutter', registry.Cutter.paint, 0);
      cutter.rotation.z = Math.PI / 2;
      cutter.position.set(watch[0], watch[1] - cutter.geometry.boundingBox!.max.x * cutter.scale.x, watch[2] + 1);

      const moored: Record<VisitorBerth, { ship: Mesh; hull: 'Magpie' | 'Courier' | 'Cutter'; load: number }> = {
        trader: { ship: trader, hull: 'Magpie', load: 1 }, lighter: { ship: lighter, hull: 'Magpie', load: .75 },
        courier: { ship: courier, hull: 'Courier', load: 4 }, cutter: { ship: cutter, hull: 'Cutter', load: 0 },
      };
      let told: PierLook | undefined, toldAt = '';
      /** The ships that lie here by the timetable, in their own paint. */
      function moor(port: Port) {
        const look = pierLook(), key = facilityKey(port);
        if (!look || (look === told && key === toldAt)) return;
        [told, toldAt] = [look, key];
        const here = look(key);
        for (const berth of Object.keys(moored) as VisitorBerth[]) {
          const { ship, hull, load } = moored[berth], paint = here[berth];
          ship.visible = !!paint;
          if (paint) ship.geometry = coat(hull, paint, load);
        }
      }

      const shuttle = petrelGeometry(.42);
      const tug = miteGeometry();
      const cutterBoat = kestrelGeometry();
      const wren = makeWren(paint);
      wren.load('two');

      // Each lane has its own plane and period. The outside lane crosses
      // between decks well beyond the tips of the arms.
      function lane(name: string, boat: Mesh | Group, count: number, width: number, depth: number, seconds: number, z: number) {
        const path = new Group();
        path.position.set(0, 126, z);
        ships.add(path);
        const craft = Array.from({ length: count }, () => {
          const hull = boat.clone();
          hull.name = name;
          path.add(hull);
          return hull;
        });
        return { path, craft, width, depth, seconds };
      }
      const petrel = new Mesh(shuttle, paint);
      petrel.scale.setScalar(petrelMetres);
      const mite = new Mesh(tug, paint);
      const kestrel = new Mesh(cutterBoat, paint);
      mite.scale.setScalar(workboatMetresPerUnit);
      kestrel.scale.setScalar(workboatMetresPerUnit);
      const outerLane = lane('Kestrel', kestrel, 3, 560, 390, -176, 0);
      outerLane.path.position.set(720, -212, -60);
      outerLane.path.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'ZYX');
      const lanes = [
        lane('Port shuttle', petrel, 3, 455, 140, shuttlePeriod, 168),
        lane('Freight Wren', wren.root, 3, 520, 196, -118, -206),
        lane('Yard tug', mite, 2, 685, 360, 206, -636),
        outerLane,
      ];
      let site: Port | undefined;
      let offset = 0;
      return {
        root,
        update(port, berth, elapsed) {
          ships.visible = elapsed !== undefined;
          if (elapsed === undefined) return;
          moor(port);
          if (site?.id !== port.id || site.slot !== port.slot) {
            site = port;
            offset = shuttlePeriod * roll('pier', port.id, port.slot ?? 'yard');
          }
          const time = elapsed + offset;
          // Keep the entire pair of approaches clear of moving traffic. A
          // trader has the opposite level and the lighter works the other pair.
          const outer = berth === 'arm-c' || berth === 'arm-d';
          const opposite = banks[berth === 'arm-b' || berth === 'arm-d' ? 0 : 1];
          const [x, y, z] = outer ? opposite.outer : opposite.inner;
          trader.position.set(x + keel, y - halfBeam, z);
          const [fx, fy, fz] = outer ? banks[0].inner : banks[0].outer;
          lighterAt(time, lighter.position);
          lighter.position.x += fx + keel;
          lighter.position.y += fy - halfBeam;
          lighter.position.z += fz;
          for (const { craft, seconds, width, depth } of lanes) {
            craft.forEach((boat, i) => {
              const angle = TAU * (time / seconds + i / craft.length);
              const x = Math.cos(angle), y = Math.sin(angle);
              boat.position.set(width * x, depth * y, 0);
              boat.rotation.z = Math.atan2(depth * x, -width * y) + (seconds < 0 ? Math.PI : 0);
            });
          }
        },
        dispose() {
          dock.geometry.dispose();
          for (const geometry of coats.values()) geometry.dispose();
          shuttle.dispose();
          tug.dispose();
          cutterBoat.dispose();
          wren.dispose();
          paint.dispose();
        },
      };
    },
  };
}
