import { Group, MathUtils, Mesh, type BufferGeometry, type Vector3 } from 'three';
import { TAU } from '../../lib/astro/constants';
import { lagrangePoint } from '../../lib/flight/lagrange';
import { designFor, facilityKey } from '../../lib/flight/ship-stations';
import { classMetres } from '../../lib/fitting/class-frames';
import { displayDesign, registry } from '../../lib/flight/registry';
import { shipModel } from '../../lib/flight/ship-model';
import { FIELD_MARK } from '../../lib/flight/chart-field';
import { roll } from '../../lib/uncharted/types';
import { petrelMetres } from '../aurora/airframes';
import { petrelGeometry } from '../aurora/petrel';
import { amber, carbon, green, ice, navy, pearl, silver, steel, white } from '../classes/kit';
import { magpieCollar, magpieMetresPerUnit } from '../classes/magpie';
import { armContacts, armSpacing, dockPose, workboatMetresPerUnit } from '../docking';
import { hullGeometry } from '../hull-material';
import { kestrelGeometry, miteGeometry } from '../mining-vessels';
import type { Arm, Berth } from '../../lib/flight/ship-docking';
import type { StationPier } from '../orbital-station';
import { stock, taken } from '../shelf';
import type { Port } from '../ship-ports';
import { StationKit, type P } from '../station-kit';
import type { VisitorBerth } from '../../lib/uncharted/visitors';
import { companyPaint } from './company-paint';
import { companyCraft, companyParts } from './company-craft';
import { companyLook, leaverTold } from './company-look';
import { roads, seenOffAt } from './company-places';
import { pierSign } from './pier-sign';
import { portHands, torches, torchesAt } from './port-hands';
import { pointTraffic, trafficParts } from './point-traffic';
import { hostOf } from './port-host';
import { pierLook, type PierLook } from './windfall-look';
import { makeWren } from './wren';
import { baseParts, navyBases } from './navy-bases/scene';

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

// Who can lie at the pier, and with how much on board.
const berthed = {
  trader: { hull: 'Magpie', paint: '#efa631', load: registry.Magpie.hold },
  lighter: { hull: 'Magpie', paint: '#ee6244', load: 0.75 * registry.Magpie.hold },
  courier: { hull: 'Courier', paint: registry.Courier.paint, load: 4 },
  cutter: { hull: 'Cutter', paint: registry.Cutter.paint, load: 0 },
} as const satisfies Record<VisitorBerth, { hull: 'Magpie' | 'Courier' | 'Cutter'; paint: string; load: number }>;

const painted = (hull: 'Magpie' | 'Courier' | 'Cutter', accent: string, load: number) =>
  hullGeometry(shipModel(displayDesign(hull, load), accent, 'flight'));
// What flies around the pier.
const boats = { petrel: () => petrelGeometry(0.42), mite: miteGeometry, kestrel: kestrelGeometry };

export function smallShipPier(keel: number, halfBeam: number): StationPier {
  return {
    setback: head - armContacts['arm-a'][1],
    *parts(port) {
      stock('Pier', () => pierGeometry(keel, halfBeam));
      yield;
      const here = port && pierLook()?.(facilityKey(port));
      for (const berth of Object.keys(berthed) as VisitorBerth[]) {
        const { hull, paint, load } = berthed[berth];
        for (const accent of new Set([paint, here?.[berth] ?? paint])) {
          stock('Pier/' + hull + accent + load, () => painted(hull, accent, load));
          yield;
        }
      }
      for (const [name, build] of Object.entries(boats)) {
        stock('Pier/' + name, build);
        yield;
      }
      if (port) {
        yield* trafficParts(port);
        yield* baseParts(port);
        yield* companyParts(companyLook()?.at(port.id) ?? []);
      }
    },
    make(material) {
      const root = new Group();
      root.name = 'Small ship berths';
      const dock = new Mesh(
        taken('Pier', () => pierGeometry(keel, halfBeam)),
        material,
      );
      const ships = new Group();
      // At a balance point there is more about: see point-rounds.ts.
      const passing = pointTraffic();
      // Beside eight of the worlds the Navy has a base: see docs/navy/bases.md.
      const base = navyBases(material.uniforms.sun as { value: Vector3 }, material.uniforms.clock as { value: number });
      const paint = companyPaint();
      // Our own ships take an arm that nobody lies at, or stand off ahead of her.
      const ours = companyCraft(paint), hands = portHands(paint), sign = pierSign(material);
      root.add(dock, ships, passing.root, base.root, ours.root, hands.root);
      let oursAt = '', oursSeen = 0, lit: BufferGeometry | undefined, sparks: P[] = [];
      // Every coat of paint is a shape of its own. One is made when a ship
      // that wears it first docks, and kept for the next.
      const coats = new Map<string, BufferGeometry>();
      function coat(hull: 'Magpie' | 'Courier' | 'Cutter', accent: string, load: number) {
        const key = hull + accent + load;
        let geometry = coats.get(key);
        if (!geometry) coats.set(key, (geometry = taken('Pier/' + key, () => painted(hull, accent, load))));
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

      const call = ({ hull, paint, load }: (typeof berthed)[VisitorBerth]) => visitor(hull, paint, load);
      const trader = call(berthed.trader);
      const lighter = call(berthed.lighter);
      const courier = call(berthed.courier);
      // Lock the courier's port nacelle to the rail, and the cutter's nose to its socket.
      courier.position.set(express[0], express[1] - 24.7, express[2]);
      const cutter = call(berthed.cutter);
      cutter.rotation.z = Math.PI / 2;
      cutter.position.set(watch[0], watch[1] - cutter.geometry.boundingBox!.max.x * cutter.scale.x, watch[2] + 1);

      const moored: Record<VisitorBerth, { ship: Mesh; hull: 'Magpie' | 'Courier' | 'Cutter'; load: number }> = {
        trader: { ship: trader, ...berthed.trader },
        lighter: { ship: lighter, ...berthed.lighter },
        courier: { ship: courier, ...berthed.courier },
        cutter: { ship: cutter, ...berthed.cutter },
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
          ship.visible = guests[berth] = !!paint;
          if (paint) ship.geometry = coat(hull, paint, load);
        }
      }
      const guests: Record<VisitorBerth, boolean> = { trader: true, lighter: true, courier: true, cutter: true };
      /** The ships of the company at this station. Whoever takes an arm keeps it: a guest who comes later finds it taken. */
      function company(port: Port, berth: string | undefined, elapsed: number, traders: readonly Arm[], lighters: readonly Arm[]) {
        const look = companyLook(), key = facilityKey(port), now = performance.now(), dt = oursSeen ? (now - oursSeen) / 1000 : 0;
        oursSeen = now;
        if (key !== oursAt) {
          ours.clear();
          hands.clear();
        }
        oursAt = key;
        if (berth) ours.yield(berth as Arm);
        // Without a clock nothing is to move, and the game says what time it is.
        const clock = elapsed || (look?.now ?? 0);
        ours.update(look?.at(port.id) ?? [], roads[lagrangePoint(port.id) ? 'way' : 'port'], clock, dt, !elapsed, (arm) =>
          arm !== berth && !(guests.trader && traders.includes(arm)) && !(guests.lighter && lighters.includes(arm)));
        const tell = elapsed && berth ? leaverTold() : undefined;
        // Inside a yard she lies another way round, and sees nothing of it.
        if (tell && ours.gaze && !dockPose(port, berth as Berth, halfBeam).angle)
          for (const { ship, place, rest, shape, out } of ours.craft.values())
            if (out > 0 && !ship.house && seenOffAt(place) && ship.left !== undefined && clock >= ship.left) {
              const she = dockPose(port, berth as Berth, halfBeam);
              tell({ ship, at: [rest.x + (shape.aft + shape.fore) / 2 - she.x, rest.y - she.y, rest.z - she.z], long: shape.fore - shape.aft, gaze: ours.gaze, out, seconds: ours.leaving });
            }
        // The torches burn on the station itself, which hangs the pier on.
        const station = (root.parent as Mesh | null)?.geometry;
        if (station && station !== lit && station.getAttribute('position')) {
          lit = station;
          sparks = torches(station, torchesAt(port));
        }
        hands.update({ craft: ours, seconds: ours.seconds, clock, dt, still: !elapsed, calls: look && look.calls(port.id), sparks });
        trader.visible = guests.trader && !traders.some(ours.has);
        lighter.visible = guests.lighter && !lighters.some(ours.has);
      }

      const shuttle = taken('Pier/petrel', boats.petrel);
      const tug = taken('Pier/mite', boats.mite);
      const cutterBoat = taken('Pier/kestrel', boats.kestrel);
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
      // These two lanes belong to the ships of point-rounds.ts at a balance point.
      const workboats = lanes.slice(-2);
      let site: Port | undefined;
      let offset = 0;
      return {
        root,
        update(port, berth, elapsed) {
          ships.visible = elapsed !== undefined;
          passing.update(port, elapsed);
          base.update(designFor(port) === 'buoy' ? '' : port.id, elapsed);
          sign.update(root, hostOf(port), ours.seconds, !elapsed);
          ours.root.visible = hands.root.visible = elapsed !== undefined;
          for (const { path } of workboats) path.visible = !lagrangePoint(port.id);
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
          company(port, berth, elapsed, [(berth === 'arm-b' || berth === 'arm-d' ? (outer ? 'arm-c' : 'arm-a') : outer ? 'arm-d' : 'arm-b')], outer ? ['arm-a', 'arm-b'] : ['arm-c', 'arm-d']);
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
        spots: (camera, width, height) => ours.spots(camera, width, height, (ship) => FIELD_MARK + 'line/' + ship),
        dispose() {
          ours.dispose();
          hands.dispose();
          sign.dispose();
          passing.dispose();
          base.dispose();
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
