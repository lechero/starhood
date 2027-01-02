import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  NoToneMapping,
  PerspectiveCamera,
  PointLight,
  Scene,
  SpotLight,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
  type WebGLRenderer,
} from 'three';
import { powers } from '../../../data/starhood/powers';
import { placeName, towns } from '../../../lib/uncharted/towns';
import type { NearTownId, PlaceId } from '../../../lib/uncharted/types';
import { hullMaterial } from '../../hull-material';
import { Parts, disposeModel } from '../../outposts/parts';
import { createSky } from '../../sky';
import { makeGlowTexture } from '../../textures';
import { classHull, skyGlobe } from '../port-scene';
import windfallHull from '../windfall';
import { showWindfall } from '../windfall-look';
import { DEPTH, EYE, Stage, emblemPlate, hex, shade } from './kit';
import { looks } from './looks';
import { buildSet } from './sets';

// A room of a port town, as a picture is taken of it. Three scenes are drawn,
// one over the other: the sky and the world in kilometres, then what stands
// outside the window in metres (a ship at the pier, a hull on the slip), then
// the room itself, whose wall hides all of that but for the window.

const deg = 180 / Math.PI;

/** A pier outside a harbour office: the arm, its lamps, and further off a second arm. */
function pier(out: Parts, ink: number) {
  const arm = 0x8794a6,
    lamp = 0xffe9c8;
  // The arm she lies at runs under her from the left, with a collar at her lock.
  out.beam([-170, 300, -30], [20, 418, -6], 4, arm);
  out.beam([-170, 300, -44], [20, 418, -20], 2.4, shade(arm, 0.7));
  for (let i = 0; i <= 8; i++) {
    const x = -170 + (i * 190) / 8,
      y = 300 + (i * 118) / 8,
      z = -30 + (i * 24) / 8;
    out.beam([x, y, z], [x, y, z - 14], 1.2, shade(arm, 0.8));
    out.sphere(x, y - 3, z + 5.5, 1.7, 1.7, 1.7, i % 3 ? lamp : ink, true);
  }
  out.box(20, 418, -6, 20, 20, 10, 0x59677a);
  out.box(20, 407, -6, 23, 2, 2.4, ink, 0, true);
  // A deck of the station below, to give the eye a ground.
  out.box(-40, 640, -118, 900, 520, 10, 0x39424f);
  for (let i = -5; i <= 5; i++) {
    out.box(i * 80, 500, -112, 2, 220, 1.2, 0x77808c);
    out.sphere(i * 80, 392, -109, 2.4, 2.4, 2.4, i % 2 ? lamp : 0xff9a5c, true);
  }
  // The second arm, far off.
  out.beam([330, 900, -110], [330, 900, 60], 7, arm);
  out.beam([150, 900, 60], [520, 900, 60], 6, arm);
  for (let i = 0; i < 6; i++) out.sphere(160 + i * 70, 892, 70, 3, 3, 3, lamp, true);
}

/** The slip outside a yard's gallery: hoops round the hull, rails along it, lamps and a gantry. */
function slip(out: Parts, long: number, ink: number) {
  const frame = 0xb08a3a,
    half = long / 2 + 30,
    wide = 44,
    high = 36;
  for (let x = -half; x <= half; x += 38) {
    for (const side of [-1, 1]) {
      out.beam([x, side * wide, -high], [x, side * wide, high], 2, frame);
      out.beam([x, -wide, side * high], [x, wide, side * high], 2, frame);
      out.sphere(x, -wide - 2, side * high, 2.4, 2.4, 2.4, side > 0 ? 0xffe9c8 : ink, true);
    }
    out.beam([x, -wide, -high], [x + 38, -wide, high], 0.9, shade(frame, 0.7));
  }
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) out.beam([-half, sy * wide, sz * high], [half + 38, sy * wide, sz * high], 2.4, frame);
  // The gantry on its rails, with the cab lit.
  out.box(long * 0.12, 0, high + 7, 26, wide * 2 + 12, 9, 0xf5a524);
  out.box(long * 0.12, -wide - 4, high + 1, 14, 8, 10, 0x39424f);
  out.box(long * 0.12, -wide - 8.2, high + 2, 10, 0.6, 4, 0xffe9c8, 0, true);
  out.beam([long * 0.12, -10, high + 3], [long * 0.12, -10, 20], 0.8, 0x2b3038);
  // The floor of the dock, far below.
  out.box(0, 60, -high - 60, long + 400, 420, 8, 0x2b333e);
  for (let i = -4; i <= 4; i++) out.box((i * (long + 300)) / 9, -100, -high - 55, 3, 60, 1, 0xf5c518, 0, true);
}

export function roomScene(id: NearTownId, place: PlaceId, wake: () => void) {
  const town = towns[id],
    look = looks[id],
    ink = hex(town.ink);
  const stage = new Stage();
  const built = buildSet(stage, { town, look, place, title: placeName(town, place), ink });
  // The owner's emblem, high on the wall at the keeper's end.
  stage.hang(emblemPlate(powers[look.owner].emblem, town.ink), -5.62, 3.42, 0.96, 0.96, false, 0.06);
  stage.p.box(-5.62, DEPTH - 0.03, 3.42, 1.08, 0.05, 1.08, shade(ink, 0.5));
  const body = stage.p.build('Room');
  const room = new Scene();
  room.add(body, stage.room);

  const view = new PerspectiveCamera(EYE.fov, 16 / 9, 0.3, 80);
  view.up.set(0, 0, 1);
  view.position.set(...EYE.at);
  view.lookAt(...EYE.look);
  view.updateMatrixWorld();
  const beyond = new PerspectiveCamera(EYE.fov, 16 / 9, 4, 30_000),
    distant = new PerspectiveCamera(EYE.fov, 16 / 9, 5, 4e6);
  beyond.position.copy(view.position);
  for (const camera of [beyond, distant]) {
    camera.quaternion.copy(view.quaternion);
    camera.updateMatrixWorld();
  }

  // The world, with its edge where the port wants it in the glass.
  const win = built.window,
    ahead = DEPTH - EYE.at[1],
    right = Math.atan2(win.x, ahead) * deg,
    up = Math.atan2(win.z - EYE.at[2], Math.hypot(win.x, ahead)) * deg,
    spread = Math.asin(1 / look.away) * deg;
  const far = new Scene();
  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, 1);
  sky.setOpacity(look.haze === undefined ? 0.75 : 0);
  sky.group.scale.setScalar(20_000);
  far.add(sky.group);
  if (look.haze !== undefined) far.background = new Color(look.haze);
  const globe = skyGlobe({ id: look.world, right: right + look.aside, up: up + look.limb - spread, away: look.away, face: look.face }, view, wake);
  far.add(globe.pole);
  const sunward = new Vector3(...look.sun).normalize().applyQuaternion(view.quaternion);

  // What stands outside the window.
  const outside = built.outside === 'world' ? undefined : new Scene();
  const paint = hullMaterial(),
    glow = new SpriteMaterial({ map: dot, color: new Color(0xffd9a0), blending: AdditiveBlending, depthWrite: false, transparent: true }),
    made: BufferGeometry[] = [];
  let she: ReturnType<typeof windfallHull.make> | undefined;
  const scenery = new Parts();
  if (outside) {
    // Where the middle of the window looks, so many metres out.
    const through = (metres: number, aside = 0, above = 0) =>
      new Vector3(EYE.at[0] + (win.x / ahead) * metres + aside, EYE.at[1] + metres, EYE.at[2] + ((win.z - EYE.at[2]) / ahead) * metres + above);
    if (built.outside === 'pier') {
      pier(scenery, ink);
      showWindfall({ pods: 12, cradles: ['one', 'lark'] });
      she = windfallHull.make(dot);
      she.chart(false);
      she.bells?.(0);
      she.ship.scale.setScalar(windfallHull.metres / 236);
      she.ship.position.copy(through(400, 10, -4));
      she.ship.rotation.z = 0.42;
      outside.add(she.ship);
      const other = classHull(look.slip === 'Cutter' ? 'Hauler' : 'Liner', 0.5, paint);
      other.root.position.set(330, 880, 96);
      other.root.rotation.z = Math.PI / 2 + 0.2;
      made.push(other.geometry);
      outside.add(other.root);
    } else {
      const hull = classHull(look.slip, 0.2, paint),
        at = through(360, 8, 4);
      hull.root.position.copy(at);
      hull.root.rotation.z = 0.16;
      made.push(hull.geometry);
      outside.add(hull.root);
      const length = lengthOf(hull.root.children[0] as Mesh);
      slip(scenery, length, ink);
      // Welding where the plating has reached.
      const roll = (() => {
        let seed = 11;
        return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
      })();
      for (const along of [-0.22, 0.31]) {
        for (let i = 0; i < 18; i++) {
          const spark = new Sprite(glow),
            reach = i ? 34 * roll() ** 1.6 : 0;
          spark.position.set(at.x + along * length + (roll() - 0.5) * reach, at.y - 30 + (roll() - 0.5) * reach * 0.4, at.z + 14 - reach * 0.7 + (roll() - 0.5) * reach * 0.5);
          spark.scale.setScalar(i ? 2 + 4 * roll() : 30);
          outside.add(spark);
        }
      }
    }
    const things = scenery.build('Outside');
    if (built.outside === 'slip') {
      things.position.copy(through(360, 8, 4));
      things.rotation.z = 0.16;
    }
    outside.add(things);
    outside.add(new HemisphereLight(0xcfd8ea, 0x1a1c24, 1.1));
    const day = new DirectionalLight(0xfff0dc, 3.2);
    day.position.copy(sunward);
    outside.add(day);
  }

  // The light of the room: the lamps overhead in the port's own colour, and a fill of its second colour.
  room.add(new HemisphereLight(new Color(look.key).lerp(new Color(look.fill), 0.3), new Color(look.fill).lerp(new Color(0xffffff), 0.25).multiplyScalar(0.45), 3.4));
  const lamps: SpotLight[] = [];
  for (const [x, y, tx, ty, power, shadow] of [
    [3.2, 1, 3.4, 4.9, 300, 1],
    [-2.4, -0.4, -2.2, 3.6, 250, 1],
    [0.4, 2.8, 0.4, 5.6, 140, 0],
  ]) {
    const lamp = new SpotLight(look.key, power, 0, 0.8, 0.9, 2);
    // They stand above the ceiling, and their shadows begin under it.
    lamp.position.set(x, y, 6.6);
    lamp.target.position.set(tx, ty, 0.6);
    if (shadow) {
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(2048, 2048);
      lamp.shadow.bias = -0.0004;
      lamp.shadow.normalBias = 0.02;
      lamp.shadow.camera.near = 2.5;
      lamp.shadow.camera.far = 18;
    }
    room.add(lamp, lamp.target);
    lamps.push(lamp);
  }
  // A little of the port's second colour from in front, so nothing that faces the camera is black.
  const front = new PointLight(new Color(look.fill).lerp(new Color(look.key), 0.4), 38, 0, 2);
  front.position.set(1.2, -2.6, 2.3);
  room.add(front);

  let triangles = 0;
  room.traverse((thing) => {
    if (thing instanceof Mesh) triangles += ((thing.geometry as BufferGeometry).index?.count ?? thing.geometry.attributes.position.count) / 3;
  });

  return {
    /** How much is drawn in the room itself. */
    triangles,
    render(renderer: WebGLRenderer) {
      globe.light(distant, sunward);
      const shadows = renderer.shadowMap.enabled;
      renderer.shadowMap.enabled = true;
      renderer.autoClear = false;
      renderer.toneMapping = NoToneMapping;
      renderer.clear();
      renderer.render(far, distant);
      renderer.clearDepth();
      if (outside) {
        renderer.render(outside, beyond);
        renderer.clearDepth();
      }
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.toneMappingExposure = look.level;
      renderer.render(room, view);
      renderer.toneMapping = NoToneMapping;
      renderer.toneMappingExposure = 1;
      renderer.shadowMap.enabled = shadows;
      renderer.autoClear = true;
    },
    dispose() {
      for (const lamp of lamps) lamp.dispose();
      stage.dispose();
      disposeModel(body);
      globe.dispose();
      sky.dispose();
      dot.dispose();
      paint.dispose();
      glow.dispose();
      she?.dispose();
      for (const geometry of made) geometry.dispose();
      outside?.traverse((thing) => {
        if (thing instanceof Mesh && thing.name.startsWith('Outside')) {
          thing.geometry.dispose();
          thing.material.dispose();
        }
      });
    },
  };
}

/** How long a class hull is, in metres, as she stands. */
function lengthOf(mesh: Mesh) {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox!;
  return (box.max.x - box.min.x) * mesh.scale.x;
}
