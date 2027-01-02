import {
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PointLight,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { partById } from '../../../lib/fitting/components';
import { HullBuilder } from '../../aurora/mesh';
import { craftModules, type Module } from '../../fitting/parts/craft-bays';
import { missile } from '../../fitting/parts/launchers';
import { ember, type Pen } from '../../fitting/shapes';
import { leafMatrix } from '../bay-kit';
import type { CraftPose, WeaponBay } from '../types';
import { actionOf, inBattle, moveAt, type Action, type Skyline } from './actions';
import { leafGeometry, leafPose, leavesOf } from './doors';
import { bayEffects } from './effects';
import { bayFrame, roomOf } from './frame';
import { skylineOf } from './skyline';
import { bayPose } from './poses';
import { barGeometry, carriageGeometry, railAt, rimGeometry, roomGeometry } from './room';
import { bayAt, calmBay, FIRE } from './timeline';
import { footAt, legsAt, ramsAt } from './trapeze';

// The bays of one craft, as they move. The hull is built with `openBays`, and
// this stands in the holes: doors for every bay, and behind the one that is
// looked at a room, a trapeze, a module and what it does. All of it is placed
// from one number, the seconds of timeline.ts. Nothing remembers a frame.

/** Which bay is looked at, what is in it, and the moment. */
export type BayShow = { bay: string; module?: string; seconds: number };

const penOf = (b: HullBuilder, steps: number): Pen => ({ b, detail: 'near', near: true, steps });
const shape = (draw: ((pen: Pen) => void) | undefined, steps: number) => {
  if (!draw) return undefined;
  const b = new HullBuilder();
  draw(penOf(b, steps));
  return b.geometry();
};
const xAxis = new Vector3(1, 0, 0);

/**
 * Meters of a bay to a real one on this craft. A module keeps its true size, also in a roomy bay. In a bay that is
 * smaller than the one it was made for it is drawn smaller, because nothing may go through a wall or a neighbor.
 */
export const trueMeters = (bay: WeaponBay, plan: { metres: number; mesh: number }) =>
  Math.min(MOST_REAL, plan.mesh / plan.metres / roomOf(bay).grain);
const MOST_REAL = 1.03;

/** What is in a bay: the pieces of a module, one of each for every station. */
function moduleRig(id: string, bay: WeaponBay, real: number, skin: Material, hull?: Skyline, range = true) {
  const module: Module | undefined = craftModules[id],
    part = partById(id);
  if (!module || !part) return undefined;
  const { length: l } = part,
    steps = bay.size === 'XS' ? 12 : 16,
    { lanes } = roomOf(bay),
    move = module.move?.(l),
    { load } = module;
  const shapes: BufferGeometry[] = [];
  const keep = <T extends BufferGeometry | undefined>(geometry: T) => {
    if (geometry) shapes.push(geometry);
    return geometry;
  };
  const frame = keep(shape((pen) => module.frame(pen, l), steps))!,
    piece = keep(shape(move && ((pen) => move.draw(pen, l)), steps)),
    round = keep(shape(load && ((pen) => load.draw(pen, l)), steps)),
    hostile = keep(shape(id === 'bay-decoy' ? (pen) => missile(pen, [-1.6, 1.6], 0, 0, 0.15, ember) : undefined, 8)),
    carriage = keep(carriageGeometry(bay.size, l * real * 0.84));
  const seats = load?.seats(l) ?? [];
  const shown = actionOf(id, bay.size, lanes, real, hull),
    action: Action = range ? shown : inBattle(shown),
    effects = bayEffects(id, action, { own: round, hostile: hostile ?? frame }, skin);

  const root = new Group();
  const stands = lanes.map((lane) => {
    const stand = new Group(),
      body = new Group();
    stand.position.y = lane;
    body.scale.setScalar(real);
    const moving = piece && new Mesh(piece, skin);
    body.add(new Mesh(frame, skin));
    if (moving) body.add(moving);
    stand.add(new Mesh(carriage, skin), body);
    root.add(stand);
    const loads = round && seats.length ? new InstancedMesh(round, skin, seats.length) : undefined;
    if (loads) {
      loads.instanceMatrix.setUsage(DynamicDrawUsage);
      loads.frustumCulled = false;
      body.add(loads);
    }
    return { stand, moving, loads };
  });
  const place = new Matrix4(),
    turned = new Matrix4();
  return {
    root,
    action,
    effects,
    /** Foot of the module out of the skin, and the seconds since the order to fire. */
    update(foot: number, fired: number, calm: boolean) {
      const way = moveAt(id, fired);
      stands.forEach(({ stand, moving, loads }, lane) => {
        stand.position.z = foot;
        if (move && moving) {
          const [x, y, z] = move.at;
          moving.position.set(move.how === 'slide' ? x + way : x, y, z);
          if (move.how === 'turn') moving.rotation[move.axis] = way;
          moving.updateMatrix();
          turned.copy(moving.matrix);
        }
        if (!loads) return;
        let live = 0;
        seats.forEach((seat, i) => {
          if (action.rounds.some((r) => r.seat === i && r.lane === lane && fired >= r.start)) return;
          place.makeTranslation(...seat);
          if (load?.rides && moving) place.premultiply(turned);
          loads.setMatrixAt(live++, place);
        });
        loads.count = live;
        loads.visible = live > 0;
        loads.instanceMatrix.needsUpdate = true;
      });
      effects.update(fired, calm);
    },
    dispose() {
      root.removeFromParent();
      effects.dispose();
      for (const { loads } of stands) loads?.dispose();
      for (const geometry of shapes) geometry.dispose();
    },
  };
}

/** The doors of one bay, and the room behind them once somebody looks in. */
function bayUnit(bay: WeaponBay, scale: number, real: number, skin: Material, hull?: BufferGeometry, range = true) {
  const room = roomOf(bay),
    leaves = leavesOf(bay.doors);
  const root = new Group(),
    inside = new Group();
  root.name = bay.name;
  root.matrixAutoUpdate = false;
  root.matrix.copy(bayFrame(bay, scale));
  const leaf = leafGeometry(bay),
    rim = rimGeometry(bay),
    doors = new InstancedMesh(leaf, skin, leaves.length);
  doors.instanceMatrix.setUsage(DynamicDrawUsage);
  doors.frustumCulled = false;
  root.add(doors, new Mesh(rim, skin), inside);
  inside.visible = false;

  let ahead: Skyline | undefined;
  const sky = () => (ahead ??= hull && skylineOf(hull, bay, scale)),
    poses = new Map<boolean, CraftPose>();
  let built: { room: BufferGeometry; bar: BufferGeometry; bars: InstancedMesh } | undefined;
  const loaded = new Map<string, NonNullable<ReturnType<typeof moduleRig>>>();
  const place = new Matrix4(),
    at = new Vector3(),
    way = new Vector3(),
    turn = new Quaternion(),
    size = new Vector3();
  const hang = (open: number) => {
    leaves.forEach((each, i) => doors.setMatrixAt(i, leafMatrix(leafPose(bay.doors, room, each, open))));
    doors.instanceMatrix.needsUpdate = true;
  };
  hang(0);

  const LEGS = 8;
  function build() {
    const walls = roomGeometry(bay),
      bar = barGeometry(),
      bars = new InstancedMesh(bar, skin, room.lanes.length * LEGS + 8);
    bars.instanceMatrix.setUsage(DynamicDrawUsage);
    bars.frustumCulled = false;
    inside.add(new Mesh(walls, skin), bars);
    return { room: walls, bar, bars };
  }
  function rod(
    bars: InstancedMesh,
    i: number,
    [x, y, z]: readonly number[],
    [u, v, w]: readonly number[],
    thick: number,
  ) {
    way.set(u - x, v - y, w - z);
    const long = way.length();
    place.compose(
      at.set(x, y, z),
      turn.setFromUnitVectors(xAxis, way.divideScalar(long)),
      size.set(long, thick, thick),
    );
    bars.setMatrixAt(i, place);
  }
  let shown: string | undefined;
  return {
    root,
    /** The flames of this moment, in the space of the bay. */
    spark: () => (shown === undefined ? undefined : loaded.get(shown)?.effects.spark),
    /** Where the camera stands for it, with the whole shot in view or the room. */
    pose(fires: boolean) {
      const pose = poses.get(fires) ?? bayPose(bay, scale, fires, sky());
      poses.set(fires, pose);
      return pose;
    },
    /** Nothing but shut doors. */
    shut() {
      hang(0);
      inside.visible = false;
      for (const { effects } of loaded.values()) effects.root.visible = false;
    },
    update(id: string | undefined, seconds: number, reduced: boolean) {
      let rig = id ? loaded.get(id) : undefined;
      if (id && !rig && (rig = moduleRig(id, bay, real, skin, sky(), range))) {
        loaded.set(id, rig);
        inside.add(rig.root);
        root.add(rig.effects.root);
      }
      if (shown !== id) {
        for (const [key, each] of loaded) each.root.visible = key === id;
        shown = id;
      }
      const moment = reduced ? calmBay(seconds, FIRE + (rig?.action.still ?? 1)) : seconds,
        { doors: open, out, fired } = bayAt(moment);
      hang(open);
      inside.visible = open > 0;
      const foot = footAt(room, out);
      if (open > 0) {
        built ??= build();
        const { bars } = built;
        let n = 0;
        for (const lane of room.lanes)
          for (const side of [-1, 1])
            for (const [i, { from, to }] of legsAt(room, out).entries()) {
              // The two legs of a pair pass each other side by side.
              const y = lane + side * (railAt(bay.size) + (i % 2 ? 0.014 : -0.014));
              rod(bars, n++, [from[0], y, from[1] + 0.07], [to[0], y, to[1] + 0.02], 0.016);
            }
        for (const { x, from, to } of ramsAt(bay.doors, room, open)) rod(bars, n++, [x, ...from], [x, ...to], 0.018);
        bars.count = n;
        bars.instanceMatrix.needsUpdate = true;
      }
      for (const [key, each] of loaded) each.effects.root.visible = key === id && moment > 0;
      rig?.update(foot, fired, reduced);
    },
    dispose() {
      root.removeFromParent();
      for (const rig of loaded.values()) rig.dispose();
      for (const geometry of [leaf, rim, built?.room, built?.bar]) geometry?.dispose();
      doors.dispose();
      built?.bars.dispose();
    },
  };
}

/** How much the flames light the hull, and the most that they may: a flare must not wash her out. */
const LAMP = 9,
  MOST = 5;

/**
 * All bays of a craft. `scale` turns units of her builder into those of the picture. The paint stays the caller's, and
 * so does her hull, in that scale and with its bays open: the shots go round what stands in their way. On the `range`
 * there are targets to shoot at. Over a battle there are not.
 */
export function bayRig(
  plan: { bays: readonly WeaponBay[]; metres: number; mesh: number },
  scale: number,
  skin: Material,
  hull?: BufferGeometry,
  { range = true } = {},
) {
  const root = new Group();
  root.name = 'Weapons bays';
  const units = new Map(
    plan.bays.map((bay) => [bay.id, bayUnit(bay, scale, trueMeters(bay, plan), skin, hull, range)]),
  );
  for (const unit of units.values()) root.add(unit.root);
  // One lamp for the flames, there from the start: a lamp that comes later makes every paint compile again.
  const lamp = new PointLight(0xffffff, 0),
    size = new Vector3();
  root.add(lamp);
  return {
    root,
    pose: (bay: string, fires: boolean) => units.get(bay)?.pose(fires),
    update({ bay, module, seconds }: BayShow, reduced = false) {
      for (const [id, unit] of units)
        if (id === bay) unit.update(module, seconds, reduced);
        else unit.shut();
      const unit = units.get(bay),
        spark = unit?.spark();
      if (!unit || !spark) return void (lamp.intensity = 0);
      lamp.position.copy(spark.at).applyMatrix4(unit.root.matrix);
      lamp.color.copy(spark.color);
      // Brightness falls with the square of a distance in the units of the scene, which may be kilometers.
      unit.root.updateWorldMatrix(true, false);
      lamp.intensity = LAMP * Math.min(MOST, spark.power) * size.setFromMatrixScale(unit.root.matrixWorld).x ** 2;
    },
    dispose() {
      root.removeFromParent();
      for (const unit of units.values()) unit.dispose();
    },
  };
}
