import { Group, InstancedMesh, Mesh, Raycaster, Vector3, type Box3, type BufferGeometry, type PerspectiveCamera, type Scene, type Texture } from 'three';
import { lampsOf } from '../any-ship';
import { auroraMaterial } from '../aurora/mesh';
import { burning } from '../black-ship/fire';
import type { Inspection } from '../encyclopedia-view';
import { nothing, type Offer } from '../exhibit';
import { backdrop } from '../exforce/backdrop';
import type { Pose } from '../exforce/model';
import { clutter } from '../finish/clutter';
import { handheld } from '../finish/daylight';
import { hollows, type Hollows } from '../finish/hollows';
import { yardstick, yardstickNames } from '../library-hulls';
import { keepOf } from './bay-room';
import { lightsOf, scar } from './damage';
import { docks, firstGuest, takesOf } from './docks';
import { dressing } from './dressing';
import { jump } from './jump';
import { others, sunlit } from './others';
import { lookOf, type Display, type ShownLook, type ShownShip } from './shown';
import { besideHer, thinAir } from './yardstick';

// A ship on the stage: her hull in the look that the reader picked, and all
// that moves, fires, docks or burns with it. ../ship-stage.ts has the camera,
// the light and the stars.

export type Asked = Pick<
  Inspection,
  'detail' | 'shot' | 'spin' | 'seconds' | 'close' | 'awake' | 'look' | 'beside' | 'approach'
>;
/** What the camera must know about one frame. */
type Frame = {
  stand: Pose;
  /** Another key is another choice of the reader, and the camera goes there. */
  key: string;
  /** It does not fly there. It is there. */
  cut: boolean;
  /** Everything that throws a shadow. */
  room: Box3;
  /** Whether the next frame will look different. */
  lively: boolean;
};
/** One shape of hers, and where it keeps the light out. */
type Shape = { mesh: BufferGeometry; map: Hollows };

/** Where to stand to see a whole ship, off her quarter. */
function whole(box: Box3): Pose {
  return [0, 0, box.getCenter(new Vector3()).z, 0.63, 0.98, 1.22 * box.getSize(new Vector3()).length()];
}

export function performer(
  ship: ShownShip,
  scene: Scene,
  camera: PerspectiveCamera,
  dot: Texture,
  tell: (news: Partial<Offer>) => void,
  wake: () => void,
) {
  const { metres, skin } = ship,
    paint = skin.uniforms,
    plain = auroraMaterial(),
    root = new Group(),
    company = others(metres, dot),
    lamps = lampsOf(ship.lamps.places, ship.lamps.color, dot),
    air = ship.sleeps ? thinAir() : undefined,
    world = ship.world ? backdrop(ship.world) : undefined,
    entrance = ship.jumps ? jump(dot, ship.lamps.color) : undefined;
  let dead = false;
  root.name = ship.name;
  scene.add(root);
  if (world) scene.add(world);
  if (entrance) scene.add(entrance.flash);

  const body = new Mesh(ship.shape(), skin);
  body.name = ship.name;
  root.add(body);
  if (ship.parts) root.add(ship.parts.root);
  // Before anything stands on her or moves about her.
  const own = shaped(body.geometry, hollows(root, skin)),
    kept = keepOf(ship.bays ?? [], metres),
    extras = ship.clutter && clutter(own.mesh, own.map, metres, ship.clutter, skin, handheld() ? 700 : undefined, kept),
    life = ship.life?.(wake);
  if (extras) root.add(extras);
  if (life) root.add(life.root);
  // Under her air a world lies in soft light. What stands on her would glare in the bare sun.
  if (air) root.add(air);
  sunlit(root);
  root.add(lamps.root);

  // ---- Her shapes. A look without one keeps her own.
  const shapes = new Map<ShownLook, Shape>(),
    coming = new Map<ShownLook, Promise<void>>();
  function shaped(mesh: BufferGeometry, map: Hollows): Shape {
    mesh.computeBoundingBox();
    return { mesh, map };
  }
  async function make(look: ShownLook, shape: NonNullable<ShownLook['shape']>) {
    try {
      const mesh = await shape();
      if (dead) return mesh.dispose();
      if (look.unlit) lightsOf(mesh)(false);
      shapes.set(look, shaped(mesh, hollows(new Mesh(mesh, skin), skin)));
      wake();
    } catch (error) {
      // She stays in the picture as she is.
      console.error(error);
    }
  }
  /** Gets the shape of a look, once, when somebody first asks for it. */
  function fetch(look: ShownLook, shape: NonNullable<ShownLook['shape']>) {
    let found = coming.get(look);
    if (!found) coming.set(look, (found = make(look, shape)));
    return found;
  }

  // ---- Her looks.
  let worn: ShownLook | undefined,
    lights: ReturnType<typeof lightsOf> | undefined,
    dress: ReturnType<typeof dressing> | undefined;
  const crowds = new Map<ShownLook, Group>();
  /** Shows her in a look. Until another shape has loaded, she stays as she was, and this says no. */
  function wear(look: ShownLook | undefined) {
    if (look?.shape && !shapes.has(look)) {
      void fetch(look, look.shape);
      return false;
    }
    const { mesh, map } = (look && shapes.get(look)) ?? own,
      hers = mesh === own.mesh;
    worn = look;
    body.geometry = mesh;
    body.updateMorphTargets();
    skin.shade(map);
    company.shade(map);
    if (extras) extras.visible = hers;
    if (life) life.root.visible = hers;
    if (ship.parts) ship.parts.root.visible = !look?.bare;
    if (skin.live) skin.live.power.value = look?.dark ? 0 : 1;
    if (look?.unlit && hers) (lights ??= lightsOf(own.mesh))(false);
    else lights?.(true);
    paint.wounded.value = !!look?.wounds;
    if (look?.wounds) scar(new Mesh(own.mesh, skin), skin, look.wounds, look.heat);
    dress?.root.removeFromParent();
    dress?.dispose();
    dress = dressing({ ...look, moving: look?.moving ?? ship.moving }, metres, mesh, skin, plain);
    root.add(dress.root);
    if (look?.company && !crowds.has(look)) crowds.set(look, gather(look.company));
    for (const [other, crowd] of crowds) crowd.visible = other === look;
    return true;
  }
  function gather(rows: NonNullable<ShownLook['company']>) {
    const crowd = new Group();
    root.add(crowd);
    for (const row of rows)
      company.row(row).then(
        (ships) => {
          if (ships) crowd.add(ships);
          wake();
        },
        (error: unknown) => console.error(error),
      );
    return crowd;
  }

  let jumped = false;
  const quay = docks(
    ship,
    company,
    async (look) => {
      if (look?.shape) await fetch(look, look.shape);
      if (!dead && look !== worn) wear(look);
    },
    tell,
    () => (jumped = true),
    wake,
    (from, to) => {
      root.updateWorldMatrix(true, true);
      const [a, b] = [from, to].map((p) => root.localToWorld(p.clone())),
        way = b.clone().sub(a);
      const line = new Raycaster(a, way.clone().normalize(), 0, way.length());
      return !line.intersectObjects(ship.parts ? [body, ship.parts.root] : [body]).length;
    },
  );
  root.add(quay.root);
  const guns = ship.guns(own.mesh),
    guest = firstGuest(ship);
  wear(undefined);
  void quay.fill(undefined);

  // ---- What is made when the reader first asks for it.
  let range: Display | undefined,
    yard: ReturnType<typeof besideHer> | undefined,
    fire: ReturnType<typeof burning> | undefined;
  function fireOn() {
    if (range || !guns) return;
    range = guns.display(dot, plain);
    root.add(range.root);
    tell({ seconds: range.seconds });
  }
  function measure() {
    if (yard) return;
    const { min, max } = own.mesh.boundingBox!;
    yard = besideHer(metres, (max.y - min.y) / 2, wake);
    scene.add(yard.root);
  }
  function ignite() {
    if (fire) return;
    fire = burning(skin, dot);
    scene.add(fire.root);
  }

  const offer: Offer = {
    ...nothing,
    shots: ['Whole ship', ...ship.views.map(({ label }) => label)],
    views: [
      { detail: 'Hull', label: 'Hull' },
      ...(guns ? [{ detail: 'Weapons' as const, label: 'Weapons' }] : []),
      ...(guest ? [{ detail: 'Docking' as const, label: 'Docking' }] : []),
      { detail: 'Scale', label: 'Scale' },
    ],
    looks: ship.looks.map(({ id, label, text, pose, apart }) => ({ id, label, text, posed: !!pose, apart })),
    weapon: guns?.label ?? '',
    scale: yardstickNames[yardstick(metres)] + ' shown alongside at the same scale.',
    sleeps: ship.sleeps,
    hides: ship.hides,
    guest,
    takes: takesOf(ship),
  };

  let clock = 0,
    tumbling = 0,
    sunk = 0;
  return {
    offer,
    world,
    /** `pixel` is the size of one a unit away from the camera. */
    update(asked: Asked, dt: number, pixel: number, reduced: boolean): Frame {
      const { detail, shot, awake } = asked,
        hull = detail === 'Hull',
        firing = detail === 'Weapons',
        wanted = hull ? lookOf(ship, asked.look) : undefined,
        visitor = detail === 'Docking' ? asked.beside || guest : '';
      if (visitor) {
        // While a guest comes in, the dock picks the look.
        void quay.welcome(visitor);
        quay.bringIn(asked.approach);
      } else if ((wanted !== worn && wear(wanted)) || quay.busy()) void quay.fill(worn);

      // A ship that hides starts lit, so that a reader sees her first. What a
      // battle did to her she shows lit, and a wreck does not hum.
      const hides = ship.hides && hull && !worn?.wounds,
        quiet = hides ? 1 - awake : 0,
        hums = hides && body.geometry === own.mesh;
      if (!reduced) clock += dt;
      if (body.morphTargetInfluences) body.morphTargetInfluences[0] = 1 - awake;
      if (skin.live) skin.live.time.value = clock;
      company.tick(clock);
      dress?.turn(clock);
      if (ship.hides) {
        paint.quiet.value = quiet;
        paint.veil.value = hums ? 1 : 0;
        if (hums && !reduced) paint.hum.value += dt;
        company.hide(quiet, paint.hum.value);
        if (quiet !== sunk) ship.parts?.sink((sunk = quiet));
      }
      const lives = !!life && hull && !reduced,
        tumbles = !!worn?.tumbles && hull && !shot && !reduced,
        turned = tumbles ? tumbling + dt : 0;
      if (lives) life.update(dt);
      if (turned !== tumbling) {
        tumbling = turned;
        root.rotation.set(0.07 * tumbling, 0.045 * tumbling, 0);
        skin.follow(root);
      }
      if (worn?.burns) ignite();
      else fire?.restart();
      if (fire) {
        fire.root.visible = !!worn?.burns;
        if (worn?.burns) fire.update(dt, 1 / pixel, reduced);
      }

      const here = entrance?.update(dt, reduced) ?? 1;
      root.visible = here > 0;
      lamps.dim(here * (1 - quiet));
      lamps.root.visible = !worn?.dark && !worn?.bare && (!ship.sleeps || awake > 0.5);
      if (firing) fireOn();
      range?.update(firing ? asked.seconds : -1, pixel, reduced);
      if (detail === 'Scale') measure();
      if (yard) {
        yard.root.visible = detail === 'Scale';
        if (yard.root.visible) yard.shine(camera);
      }

      const box = body.geometry.boundingBox!,
        cut = jumped;
      jumped = false;
      return {
        stand:
          (visitor && quay.pier()) ||
          (firing && (asked.close ? range?.near : range?.far)) ||
          (detail === 'Scale' && yard?.pose) ||
          (hull && shot && ship.views[shot - 1]?.pose) ||
          wanted?.pose ||
          whole(box),
        key: [detail, hull && [shot, asked.look], firing && asked.close, visitor].join(),
        cut,
        room: worn?.room ?? box,
        lively:
          lives ||
          tumbles ||
          !!entrance?.busy() ||
          (!reduced && (hums || !!worn?.burns || !!ship.fades || !!dress?.lively)),
      };
    },
    dispose() {
      dead = true;
      for (const thing of [range, fire, yard, life, dress, quay, company, ship.parts, entrance, lamps]) thing?.dispose();
      for (const { mesh, map } of [own, ...shapes.values()]) {
        mesh.dispose();
        map.map.dispose();
      }
      extras?.traverse((o) => {
        if (!(o instanceof InstancedMesh)) return;
        o.geometry.dispose();
        o.dispose();
      });
      for (const thing of [air, world]) {
        thing?.geometry.dispose();
        thing?.material.dispose();
      }
      plain.dispose();
      skin.dispose();
    },
  };
}
