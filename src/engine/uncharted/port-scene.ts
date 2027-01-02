import {
  AdditiveBlending,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Material,
  type WebGLRenderer,
} from 'three';
import { classMetres } from '../../lib/fitting/class-frames';
import { displayDesign, registry, type Class } from '../../lib/flight/registry';
import { shipModel } from '../../lib/flight/ship-model';
import { facilitiesFor, designFor, portWorlds, type Design, type Port } from '../../lib/flight/ship-stations';
import type { TownId } from '../../lib/uncharted/types';
import { voyageSol } from '../../lib/flight/lagrange';
import { hullGeometry, hullMaterial } from '../hull-material';
import { makeStation } from '../orbital-station';
import { Parts, disposeModel, type XYZ } from '../outposts/parts';
import { planet } from '../ship-worlds';
import { createSky } from '../sky';
import { makeGlowTexture } from '../textures';
import { makeEarthRing } from './earth-ring';
import { RING_RADIUS } from './ring-place';
import windfallHull from './windfall';
import { showWindfall } from './windfall-look';

// The arrival picture of a port: the station she lies at, from outside, with
// Windfall at the arm and the world behind. The station is one the flight
// side builds, the ships are the class hulls, the world is the globe of the
// main view. All of it at true size: Windfall is 140 m, and a wheel is more
// than a kilometre across.
//
// Two scenes are drawn, one over the other. The far one is the sky and the
// worlds, in kilometres. The near one is the station and the ships, in the
// station's own frame: metres, the berth at the origin, the docking arm
// running out along +Y, and Windfall's bow along +X with her back to +Z.

/** Where the class hulls and the globes take their light from, as the camera sees it. */
const KEY = new Vector3(0.62, 0.74, 0.26).normalize();

interface Caller {
  hull: Class;
  load?: number;
  at: XYZ;
  /** Turned about Z, then pitched about her own beam. Radians. */
  turn?: number;
  pitch?: number;
}
export interface Globe {
  id: string;
  /** Where its middle is in the picture: degrees right of the middle and above it. */
  right: number;
  up: number;
  /** How far away, in its own radii. */
  away: number;
  /** The place on it that faces the camera: latitude and east longitude, and north turned by this much. */
  face: [lat: number, lon: number];
  roll?: number;
  /** Where the sun stands for it, as the camera sees it. Left out: where the hulls take their light from. */
  sun?: XYZ;
}
interface Spec {
  /** The hull kit of the station, as the flight side names it. */
  design: Design;
  twin?: boolean;
  camera: { at: XYZ; look: XYZ; fov: number; roll?: number };
  worlds: Globe[];
  callers?: Caller[];
  /** Welding at these places. */
  sparks?: XYZ[];
  /** A dark moon under the yard: its middle in metres and its size. */
  moon?: { at: XYZ; radius: number };
  /** Pods on her racks, of thirty-two. */
  pods?: number;
  stars?: number;
  /** The colour of the sky, where the port rides in one. */
  sky?: number;
  /** A raft of gas cells over the station, or a row of mirrors beside it. */
  extra?: 'cells' | 'mirrors';
  /**
   * The Ring goes by behind the station, round the first of the worlds: how far
   * on that side of the berth, how far over it, how far along to its great tower,
   * in metres, and how much its plane is turned from the picture's own level.
   */
  ring?: { behind: number; over: number; tower: number; roll: number };
}

const specs: Record<TownId, Spec> = {
  highport: {
    design: 'habitat',
    twin: true,
    camera: { at: [300, -270, -50], look: [-135, 300, 175], fov: 49 },
    worlds: [{ id: 'earth', right: -15, up: -19, away: 2.15, face: [14, -42], roll: 0.5 }],
    callers: [
      // Liners lie nose in at the rim, and the navy keeps a cutter off the pier.
      { hull: 'Liner', at: [636, 956, 636], pitch: (3 * Math.PI) / 4 },
      { hull: 'Liner', at: [-636, 956, 636], pitch: Math.PI / 4 },
      { hull: 'Cutter', at: [-330, 620, -60], turn: 0.5, pitch: -0.1 },
    ],
    pods: 14,
    ring: { behind: 6800, over: 2700, tower: -1200, roll: 0.06 },
  },
  shackleton: {
    design: 'foundry',
    twin: true,
    camera: { at: [600, -500, 450], look: [-800, 1800, -50], fov: 50 },
    worlds: [
      { id: 'moon', right: -17, up: -29, away: 1.9, face: [-62, 20] },
      { id: 'earth', right: -27, up: 12, away: 60, face: [10, 40], roll: 0.4 },
    ],
    callers: [
      { hull: 'Tanker', at: [620, 1150, -420], turn: Math.PI / 2, load: 1 },
      { hull: 'Tanker', at: [300, 1500, 640], turn: Math.PI / 2, load: 1 },
    ],
    // Where the plating of each hull on the ways has reached, and at the head of each slip.
    sparks: [
      [694, 2927, 110],
      [-694, 2244, 110],
      [694, 1720, 260],
      [-694, 1720, 260],
      [694, 2100, -180],
    ],
    pods: 6,
  },
  'phobos-yard': {
    design: 'shipyard',
    twin: true,
    camera: { at: [420, -420, 330], look: [-400, 800, -150], fov: 50 },
    worlds: [{ id: 'mars', right: -11, up: 7, away: 2.77, face: [-12, -72], roll: -0.3 }],
    moon: { at: [0, 1400, -780], radius: 11_270 },
    callers: [{ hull: 'Frigate', at: [760, 900, 520], turn: Math.PI / 2 }],
    sparks: [
      [694, 2927, 110],
      [-694, 2244, 110],
    ],
    pods: 18,
  },
  occator: {
    design: 'terminal',
    twin: true,
    camera: { at: [330, -300, 180], look: [-230, 400, -40], fov: 50 },
    // The bright spot of Occator crater is at 20° north: turned to stand in the left of the disc, clear of her.
    worlds: [{ id: 'ceres', right: -12, up: -33, away: 1.9, face: [-1.5, 72] }],
    callers: [
      // Small ships in a row under the hall, bows up to it.
      { hull: 'Courier', at: [200, 560, -330], pitch: -Math.PI / 2 },
      { hull: 'Prospector', at: [200, 780, -360], pitch: -Math.PI / 2 },
      { hull: 'Courier', at: [200, 1000, -330], pitch: -Math.PI / 2 },
      { hull: 'Magpie', at: [200, 1200, -310], pitch: -Math.PI / 2 },
      { hull: 'Prospector', at: [200, 1420, -360], pitch: -Math.PI / 2 },
      { hull: 'Courier', at: [200, 1640, -330], pitch: -Math.PI / 2 },
    ],
    pods: 10,
  },
  ishtar: {
    // The co-op's stills and tanks hang under a raft of gas cells, over the clouds.
    design: 'depot',
    camera: { at: [540, -540, 400], look: [-190, 580, 230], fov: 51 },
    worlds: [{ id: 'venus', right: -5, up: -73, away: 1.07, face: [20, 30] }],
    callers: [{ hull: 'Tanker', at: [-520, 1500, -260], turn: 0.4, load: 1 }],
    sky: 0xe9cf96,
    extra: 'cells',
    pods: 8,
  },
  terminator: {
    // A repair cradle and a tank farm in the shade of its mirrors, over the line between day and night.
    design: 'drydock',
    camera: { at: [520, -560, 300], look: [-200, 600, 60], fov: 50 },
    worlds: [{ id: 'mercury', right: -13, up: -24, away: 1.9, face: [8, 30], sun: [0.92, 0.3, -0.24] }],
    callers: [{ hull: 'Hauler', at: [420, 1250, 420], turn: Math.PI / 2, load: 1 }],
    extra: 'mirrors',
    pods: 16,
  },
  rheasilvia: {
    design: 'mining',
    twin: true,
    camera: { at: [300, -270, -50], look: [-135, 300, 175], fov: 49 },
    worlds: [{ id: 'vesta', right: -15, up: -20, away: 2, face: [-62, 30] }],
    callers: [
      { hull: 'Hauler', at: [636, 956, 636], pitch: (3 * Math.PI) / 4, load: 1 },
      { hull: 'Hauler', at: [-330, 700, -90], turn: 0.5, load: 1 },
      { hull: 'Prospector', at: [-636, 956, 636], pitch: Math.PI / 4 },
    ],
    pods: 20,
  },
  'psyche-deep': {
    design: 'logistics',
    // Seen from under the hall, with the metal world overhead.
    camera: { at: [300, -330, -220], look: [-200, 400, 80], fov: 50 },
    worlds: [{ id: 'psyche', right: -17, up: 21, away: 2.7, face: [0, 0] }],
    callers: [
      { hull: 'Cutter', at: [-380, 760, 260], turn: 0.6 },
      { hull: 'Hauler', at: [200, 900, -340], pitch: -Math.PI / 2, load: 1 },
    ],
    pods: 5,
  },
  'pallas-freehold': {
    // Nobody built it: a relay that was left, and the hulls that have tied up to it since.
    design: 'relay',
    camera: { at: [360, -340, 150], look: [-230, 440, 60], fov: 52 },
    worlds: [{ id: 'pallas', right: -13, up: -27, away: 2.1, face: [20, 10] }],
    callers: [
      { hull: 'Cutter', at: [-150, 520, 150], turn: 2.2, pitch: 0.3 },
      { hull: 'Prospector', at: [260, 700, -160], turn: -0.8, pitch: -0.4 },
      { hull: 'Courier', at: [-260, 900, -40], turn: 1.2 },
      { hull: 'Cutter', at: [120, 1100, 240], turn: 0.3, pitch: 0.8 },
      { hull: 'Hauler', at: [-480, 1300, 300], turn: -0.5, pitch: 0.2 },
    ],
    pods: 3,
  },
  // The five beyond the belt. Each is its own station, and the giant it goes round with stands behind it.
  callisto: {
    design: 'icehall',
    camera: { at: [640, -760, -180], look: [-260, 1250, 330], fov: 52 },
    worlds: [
      { id: 'callisto', right: -9, up: -42, away: 1.75, face: [16, -52] },
      { id: 'jupiter', right: -25, up: 13, away: 12, face: [-16, 40], roll: 0.1 },
      { id: 'ganymede', right: -6, up: 21, away: 120, face: [0, 0] },
    ],
    callers: [{ hull: 'Tanker', at: [720, 1500, -420], turn: 2.7, load: 1 }, { hull: 'Cutter', at: [-520, 620, -120], turn: 0.5 }],
    pods: 20,
  },
  titan: {
    design: 'ferryhead',
    camera: { at: [1300, -600, 500], look: [-250, 1500, 60], fov: 50 },
    worlds: [
      { id: 'titan', right: -10, up: -47, away: 1.55, face: [6, 20], sun: [0.5, 0.45, -0.7] },
      { id: 'saturn', right: -24, up: 15, away: 12, face: [16, 0], roll: 0.34 },
    ],
    callers: [{ hull: 'Tanker', at: [840, 1800, 380], turn: 2.9, load: 1 }],
    pods: 22,
  },
  titania: {
    design: 'pumpmast',
    camera: { at: [1700, -700, 420], look: [-300, 2200, 200], fov: 50 },
    worlds: [
      { id: 'titania', right: -12, up: -44, away: 1.7, face: [-20, -12] },
      { id: 'uranus', right: -24, up: 12, away: 9.5, face: [24, 0], roll: 1.5 },
    ],
    callers: [{ hull: 'Hauler', at: [-620, 1500, -200], turn: 0.8, load: 1 }],
    pods: 16,
  },
  triton: {
    design: 'longdock',
    camera: { at: [1500, -500, 620], look: [-240, 2150, 30], fov: 54 },
    worlds: [
      { id: 'triton', right: -8, up: -38, away: 1.9, face: [-38, 30] },
      { id: 'neptune', right: -27, up: 13, away: 9, face: [-20, 20], roll: 0.5 },
    ],
    callers: [{ hull: 'Cutter', at: [900, 1400, 560], turn: 2.1 }],
    sparks: [[210, 4420, 100], [150, 3370, 0]],
    pods: 12,
  },
  pluto: {
    design: 'lamphouse',
    camera: { at: [1000, -460, 430], look: [-250, 1650, 120], fov: 48 },
    worlds: [
      { id: 'pluto', right: -10, up: -26, away: 2.3, face: [14, 176] },
      { id: 'charon', right: -24, up: 13, away: 17, face: [50, 20] },
    ],
    pods: 9,
    stars: 0.95,
  },
};

/**
 * A world in the sky of a picture, where a camera sees it, with the place asked
 * for turned to that camera. It belongs in a scene of kilometres whose camera
 * stands at the origin and looks the same way.
 */
export function skyGlobe(globe: Globe, view: PerspectiveCamera, wake: () => void) {
  const body = voyageSol.bodies.find((b) => b.id === globe.id)!;
  const world = planet(body, wake);
  const rad = Math.PI / 180,
    // In the camera's own frame: right, up, and away along -Z.
    toward = new Vector3(
      Math.sin(globe.right * rad) * Math.cos(globe.up * rad),
      Math.sin(globe.up * rad),
      -Math.cos(globe.right * rad) * Math.cos(globe.up * rad),
    ).applyQuaternion(view.quaternion);
  world.pole.scale.setScalar(body.radiusKm);
  world.pole.position.copy(toward).multiplyScalar(globe.away * body.radiusKm);
  // The place that is to face the camera, on the globe as it is mapped: +X is the middle of the map.
  const [lat, lon] = globe.face.map((degrees) => degrees * rad),
    place = new Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
  const facing = new Quaternion().setFromUnitVectors(place, toward.clone().negate());
  // North as near to the top of the picture as that leaves it, then turned as asked.
  const north = new Vector3(0, 1, 0).applyQuaternion(facing),
    top = new Vector3(0, 1, 0).applyQuaternion(view.quaternion),
    back = toward.clone().negate();
  const flat = (v: Vector3) => v.addScaledVector(back, -v.dot(back)).normalize();
  flat(north);
  flat(top);
  const twist = Math.atan2(new Vector3().crossVectors(north, top).dot(back), north.dot(top)) + (globe.roll ?? 0);
  const turned = new Quaternion().setFromAxisAngle(back, twist).multiply(facing);
  world.pole.quaternion.copy(turned);
  // Ceres has its bright spot: the salt on the floor of Occator crater, at 20° north. The map is too coarse to show it.
  const marks: Mesh[] = [];
  if (globe.id === 'ceres') {
    const at = 19.8 * rad,
      east = 61 * rad,
      out = new Vector3(Math.cos(at) * Math.cos(east), Math.sin(at), -Math.cos(at) * Math.sin(east));
    for (const [size, strength, lift, aside] of [
      [0.085, 0.22, 1.012, 0.012],
      [0.034, 0.95, 1.013, 0],
      [0.016, 0.8, 1.013, 0.07],
    ]) {
      const mark = new Mesh(
        new CircleGeometry(size, 28),
        new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: strength, depthWrite: false, side: DoubleSide }),
      );
      const spot = out.clone().applyAxisAngle(new Vector3(0, 1, 0), -aside);
      mark.position.copy(spot).multiplyScalar(lift);
      mark.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), spot);
      mark.renderOrder = 5;
      world.pole.add(mark);
      marks.push(mark);
    }
  }
  const from = new Vector3();
  return {
    pole: world.pole,
    /** Light it for a frame: `sunward` is where the sun stands, in the scene. */
    light(distant: PerspectiveCamera, sunward: Vector3) {
      from.copy(sunward).negate();
      // The globe asks where it is from the sun, and where Earth is: here Earth stands behind the camera.
      world.rotate(2451545, true, from.toArray(), from.clone().add(back).toArray(), distant, 0);
      world.pole.children[0].rotation.y = 0;
      world.pole.quaternion.copy(turned);
    },
    dispose() {
      for (const mark of marks) {
        mark.removeFromParent();
        mark.geometry.dispose();
        (mark.material as Material).dispose();
      }
      world.dispose();
    },
  };
}

/** Any station of the flight side that is built from this kit. Its name and colour are given anew. */
function stationOf(design: Design, name: string, color: number): Port {
  for (const world of portWorlds)
    for (const port of facilitiesFor(world)) if (designFor(port) === design) return { ...port, name, color };
  throw new Error('No station is a ' + design);
}

/** A class hull at her true length, her middle at the origin. */
export function classHull(hull: Class, load: number, material: Material) {
  const model = shipModel(displayDesign(hull, load), registry[hull].paint, 'display');
  let aft = Infinity,
    fore = -Infinity;
  for (let i = 0; i < model.vertices.length; i += 3) {
    aft = Math.min(aft, model.vertices[i]);
    fore = Math.max(fore, model.vertices[i]);
  }
  const mesh = new Mesh(hullGeometry(model), material),
    scale = classMetres[hull] / (fore - aft);
  mesh.scale.setScalar(scale);
  mesh.position.x = (-(fore + aft) / 2) * scale;
  const root = new Group();
  root.add(mesh);
  return { root, geometry: mesh.geometry };
}

/** How high the ground of the dark moon stands at a place, in metres from its top: it falls away as a ball does. */
function moonHeight(x: number, y: number, radius: number) {
  const out = Math.hypot(x, y),
    fall = radius - Math.sqrt(Math.max(0, radius * radius - Math.min(out, radius * 0.98) ** 2));
  const k = 1 / 1000;
  const lump =
    420 * Math.sin(0.31 * x * k + 1.7) * Math.cos(0.27 * y * k) +
    190 * Math.sin(0.83 * y * k + 0.4 * x * k) +
    46 * Math.sin(2.1 * x * k + 0.9) * Math.sin(1.7 * y * k) +
    14 * Math.sin(6.3 * x * k) * Math.sin(5.1 * y * k + 1.3);
  // Craters: a bowl and a low rim, a few sizes, set down by rule.
  let pits = 0;
  for (let i = 0; i < 26; i++) {
    const cx = 9000 * Math.sin(i * 12.9898 + 4.1),
      cy = 9000 * Math.sin(i * 78.233 + 1.3),
      wide = 260 + 900 * Math.abs(Math.sin(i * 39.425)),
      d = Math.hypot(x - cx, y - cy) / wide;
    if (d < 1.6) pits += wide * (d < 1 ? -0.16 * (1 - d * d) : 0.05 * (1.6 - d));
  }
  // Level where the yard stands.
  const yard = Math.max(0, 1 - out / 1500) ** 0.7;
  return -fall + (lump + pits) * (1 - yard);
}

/** The ground of a dark moon under the yard, out to its own horizon, lit like the globes. */
function darkMoon(sun: Vector3, radius: number) {
  const rings = 150,
    spokes = 220,
    reach = radius * 0.9;
  const xyz: number[] = [],
    index: number[] = [];
  for (let r = 0; r <= rings; r++) {
    // Fine under the yard, coarse at the horizon.
    const out = reach * (r / rings) ** 1.7;
    for (let a = 0; a < spokes; a++) {
      const angle = (a / spokes) * Math.PI * 2,
        x = out * Math.cos(angle),
        y = out * Math.sin(angle);
      xyz.push(x, y, moonHeight(x, y, radius));
    }
  }
  for (let r = 0; r < rings; r++)
    for (let a = 0; a < spokes; a++) {
      const i = r * spokes + a,
        j = r * spokes + ((a + 1) % spokes);
      index.push(i, i + spokes, j, j, i + spokes, j + spokes);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = new ShaderMaterial({
    uniforms: { sun: { value: sun } },
    vertexShader: `
      varying vec3 n, at;
      void main(){ n=normalMatrix*normal; at=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec3 n, at;
      uniform vec3 sun;
      float hash(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec3 N=normalize(n);
        float mu=max(0.,dot(N,sun));
        float grain=.74+.3*noise(at.xy/38.)+.22*noise(at.xy/410.)-.14*noise(at.xy/7.);
        vec3 c=vec3(.205,.18,.16)*grain;
        gl_FragColor=vec4(c*(.025+1.05*pow(mu,.85)),1.);
        #include <colorspace_fragment>
      }`,
  });
  return new Mesh(geometry, material);
}

/** Sheds, tanks and lamps on the ground under a yard, and the legs that hold the yard to it. Metres about the yard's own middle. */
function yardTown(ground: (x: number, y: number) => number) {
  const p = new Parts();
  let seed = 41;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const walls = [0xb9c2cf, 0x98a4b4, 0xc9cdd2, 0xc47a4e, 0x8794a6, 0xd9d2c4],
    lamps = [0xffd9a0, 0xffe9c8, 0xff9a5c, 0x9fe8ff];
  // Blocks of warehouses between roads: long sheds in the middle, small ones at the edge.
  for (let row = -5; row <= 5; row++)
    for (let col = -6; col <= 6; col++) {
      const far = Math.hypot(col / 6, row / 5);
      if (!col || far > 1.08 || random() < 0.12 + 0.3 * far) continue;
      const long = random() < 0.3,
        wide = long ? 250 + 90 * random() : 90 + 80 * random(),
        deep = 60 + 34 * random(),
        high = 26 + 30 * random();
      const bx = col * 210 + (random() - 0.5) * 40 + (long ? 60 * Math.sign(col) : 0),
        by = row * 150 + (random() - 0.5) * 30,
        bz = ground(bx, by),
        tone = walls[Math.floor(random() * walls.length)];
      p.box(bx, by, bz + high / 2 - 8, wide, deep, high + 16, tone);
      // A ridge along the roof, a lit door on the road side and a strip under the eaves.
      p.box(bx, by, bz + high + 3, wide * 0.96, deep * 0.42, 7, 0xdfe5ec);
      for (const side of [-1, 1]) {
        p.box(bx + side * (wide / 2 + 0.7), by, bz + 10, 1.4, deep * 0.36, 18, lamps[Math.floor(random() * 2)], 0, true);
        p.box(bx, by + side * (deep / 2 + 0.7), bz + high - 6, wide * 0.84, 1.4, 3, lamps[Math.floor(random() * lamps.length)], 0, true);
      }
      if (random() < 0.35) p.sphere(bx + wide * 0.3, by, bz + high + 16, 4, 4, 4, 0xff5a3a, true);
      // Tanks beside every third shed.
      if (random() < 0.3)
        for (let i = 0; i < 3; i++) {
          const tx = bx - wide / 2 + 20 + i * 34,
            ty = by + deep / 2 + 26;
          p.disc(tx, ty, bz + 16, 14, 44, 0xe6ebf1);
          p.sphere(tx, ty, bz + 38, 14, 14, 8, 0xc9d3de);
        }
    }
  // The road up the middle, lit, and the cross roads.
  for (let i = -11; i <= 11; i++) {
    const by = i * 72;
    p.box(0, by, ground(0, by) + 1, 56, 73, 2.4, 0x3a424f);
    p.box(0, by, ground(0, by) + 2.6, 3.4, 34, 0.9, 0xffb070, 0, true);
    for (const side of [-1, 1]) p.sphere(side * 31, by, ground(0, by) + 15, 2.6, 2.6, 2.6, 0xffe9c8, true);
  }
  // Two legs up to the hub of the yard, and a lift between them.
  for (const side of [-1, 1]) {
    const fx = side * 330,
      fy = -130,
      head: XYZ = [side * 150, -240, 630];
    p.beam([fx, fy, ground(fx, fy)], head, 17, 0x8794a6);
    p.beam([fx, fy + 280, ground(fx, fy + 280)], head, 10, 0x6f7c8e);
    p.box(fx, fy, ground(fx, fy) + 12, 90, 90, 40, 0x59677a);
    for (let i = 1; i < 6; i++) p.sphere(fx + ((head[0] - fx) * i) / 6, fy + ((head[1] - fy) * i) / 6, ground(fx, fy) + (630 * i) / 6, 6, 6, 6, 0xff9a5c, true);
  }
  return p.build('Yard town');
}

/** A raft of gas cells in their nets, and the lines that hold the station under it. */
function gasCells() {
  const p = new Parts();
  const skin = [0xe9dcb4, 0xdccb9a, 0xf2e7c4];
  let n = 0;
  for (let row = -1; row <= 1; row++)
    for (let col = -1; col <= 1; col++) {
      if (Math.abs(row) + Math.abs(col) === 2 && row < 0) continue;
      const x = col * 330 + (row ? 165 : 0),
        y = 1200 + row * 300,
        z = 590 + 40 * ((n * 7) % 3);
      p.sphere(x, y, z, 175, 175, 135, skin[n++ % 3]);
      for (const high of [-50, 0, 50]) p.ring(x, y, z + high, Math.sqrt(1 - (high / 135) ** 2) * 176, 2.2, 0x8a7a52);
      p.sphere(x, y, z - 140, 9, 9, 9, 0xffb347, true);
      // Lines down to the frame.
      for (const side of [-1, 1]) p.beam([x + side * 120, y, z - 95], [x * 0.3, 1200 + row * 90, 170], 2, 0x6f6444);
    }
  // The frame the cells are lashed to.
  p.box(0, 1200, 170, 760, 26, 20, 0x8794a6);
  p.box(0, 1200, 170, 26, 760, 20, 0x8794a6);
  for (const [x, y] of [
    [-380, 1200],
    [380, 1200],
    [0, 820],
    [0, 1580],
  ])
    p.sphere(x, y, 184, 7, 7, 7, 0xffe9c8, true);
  return p.build('Gas cells');
}

/** A row of mirrors beyond the works, turned to throw the sun on the furnaces: the yard lies in their shade. */
function mirrors() {
  const p = new Parts();
  for (let i = 0; i < 6; i++) {
    const x = -760 + i * 310,
      y = 2100 + (i % 2) * 40,
      z = 330 + (i % 3) * 26;
    p.box(x, y, z, 290, 14, 520, 0x39424f);
    p.box(x, y - 8, z, 276, 3, 506, 0xffe2a0, 0, true);
    for (const across of [-92, 0, 92]) p.box(x + across, y - 9.6, z, 2.4, 1, 506, 0xc9983c, 0, true);
    for (const up of [-170, 0, 170]) p.box(x, y - 9.6, z + up, 276, 1, 2.4, 0xc9983c, 0, true);
    p.beam([x, y + 8, z - 180], [x * 0.3, 1300, 60], 6, 0x6f7c8e);
    p.sphere(x, y - 10, z + 268, 6, 6, 6, 0xff9a5c, true);
  }
  p.beam([-230, 1300, 60], [240, 1300, 60], 10, 0x8794a6);
  return p.build('Mirrors');
}

export function portScene(town: TownId, name: string, ink: string, wake: () => void, stand?: Spec['camera']) {
  const spec = stand ? { ...specs[town], camera: stand } : specs[town];
  const far = new Scene(),
    near = new Scene();
  const view = new PerspectiveCamera(spec.camera.fov, 16 / 9, 2, 60_000),
    distant = new PerspectiveCamera(spec.camera.fov, 16 / 9, spec.ring ? 0.3 : 5, 4e6);
  view.up.set(0, 0, 1);
  view.position.set(...spec.camera.at);
  view.lookAt(...spec.camera.look);
  if (spec.camera.roll) view.rotateZ(spec.camera.roll);
  view.updateMatrixWorld();
  distant.quaternion.copy(view.quaternion);
  distant.updateMatrixWorld();

  // The sun stands where the class hulls take their light from.
  const sunward = KEY.clone().applyQuaternion(view.quaternion);

  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, 1);
  sky.setOpacity(spec.sky === undefined ? (spec.stars ?? 0.7) : 0);
  sky.group.scale.setScalar(20_000);
  if (spec.sky === undefined) far.add(sky.group);

  let drawRing: ((height: number) => void) | undefined;
  const globes = spec.worlds.map((globe) => ({
    ...skyGlobe(globe, view, wake),
    sun: globe.sun ? new Vector3(...globe.sun).normalize().applyQuaternion(view.quaternion) : sunward,
  }));
  for (const globe of globes) far.add(globe.pole);
  if (spec.sky !== undefined) far.background = new Color(spec.sky);

  // It stands in the far scene, behind everything at the berth, where the world hides the far side of it.
  const ring = spec.ring && makeEarthRing();
  if (ring && spec.ring) {
    const middle = globes[0].pole.position,
      inward = middle.clone().normalize(),
      back = inward.clone().negate();
    const up = new Vector3(0, 1, 0).applyQuaternion(view.quaternion);
    const pole = up.addScaledVector(back, -up.dot(back)).normalize().applyAxisAngle(back, spec.ring.roll),
      along = new Vector3().crossVectors(inward, pole);
    const { behind, over, tower } = spec.ring;
    const from = inward.clone().multiplyScalar(behind).addScaledVector(along, tower).addScaledVector(pole, over);
    far.add(ring.root);
    const km = RING_RADIUS / 1000;
    drawRing = (height) =>
      ring.show({
        place: { from: from.toArray(), inward: inward.toArray(), along: along.toArray(), pole: pole.toArray(), joint: 0, yard: false },
        ship: view.position.clone().multiplyScalar(-0.001),
        scale: 0.001,
        depth: km,
        earthKm: km,
        origin: sunward.clone().negate(),
        focal: height / 2 / Math.tan((spec.camera.fov * Math.PI) / 360),
        opacity: 1,
        dt: 0,
      });
  }

  const station = makeStation({ twinArms: !!spec.twin });
  station.show(stationOf(spec.design, name, parseInt(ink.slice(1), 16)));
  station.sunlight.copy(KEY);
  near.add(station.mesh);

  showWindfall({ pods: spec.pods ?? 12, cradles: ['one', 'lark'] });
  const she = windfallHull.make(dot);
  she.chart(false);
  she.bells?.(0);
  she.ship.scale.setScalar(windfallHull.metres / 236);
  she.ship.position.set(0, 21 - windfallHull.halfBeam, 0);
  near.add(she.ship);

  const paint = hullMaterial(),
    made: BufferGeometry[] = [];
  for (const caller of spec.callers ?? []) {
    const { root, geometry } = classHull(caller.hull, caller.load ?? 0.5, paint);
    root.position.set(...caller.at);
    root.setRotationFromEuler(new Euler(0, caller.pitch ?? 0, caller.turn ?? 0, 'ZYX'));
    made.push(geometry);
    near.add(root);
  }

  const glow = new SpriteMaterial({
    map: dot,
    color: new Color(0xffd9a0),
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  let seed = 7;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (const at of spec.sparks ?? []) {
    // One hot point and a spray falling away from it.
    for (let i = 0; i < 26; i++) {
      const spark = new Sprite(glow),
        reach = i ? 150 * random() ** 1.6 : 0;
      spark.position.set(
        at[0] + (random() - 0.5) * reach,
        at[1] + (random() - 0.5) * reach,
        at[2] + (random() - 0.5) * reach - reach * 0.4,
      );
      spark.scale.setScalar(i ? 12 + 26 * random() : 210);
      near.add(spark);
    }
  }

  let rock: Mesh | undefined, town3d: Group | undefined, extra: Group | undefined;
  if (spec.extra) {
    extra = spec.extra === 'cells' ? gasCells() : mirrors();
    near.add(extra);
  }
  if (spec.extra && !spec.moon) {
    near.add(new HemisphereLight(0xfff3d6, 0x4a3a22, 1.5));
    const day = new DirectionalLight(0xfff0dc, 3);
    day.position.copy(sunward);
    near.add(day);
  }
  if (spec.moon) {
    // The ground comes up to the place named, and the yard's sheds stand on it.
    const { at, radius } = spec.moon;
    rock = darkMoon(new Vector3(), radius);
    rock.position.set(...at);
    town3d = yardTown((x, y) => moonHeight(x, y, radius));
    town3d.position.set(...at);
    near.add(rock, town3d);
    near.add(new HemisphereLight(0xcfd8ea, 0x2a1c14, 0.7));
    const day = new DirectionalLight(0xfff0dc, 3);
    day.position.copy(sunward);
    near.add(day);
  }

  return {
    render(renderer: WebGLRenderer) {
      for (const globe of globes) globe.light(distant, globe.sun);
      if (rock) (rock.material as ShaderMaterial).uniforms.sun.value.copy(KEY);
      drawRing?.(renderer.domElement.height);
      renderer.autoClear = false;
      renderer.clear();
      renderer.render(far, distant);
      renderer.clearDepth();
      renderer.render(near, view);
      renderer.autoClear = true;
    },
    dispose() {
      for (const globe of globes) globe.dispose();
      ring?.dispose();
      sky.dispose();
      dot.dispose();
      station.dispose();
      she.dispose();
      paint.dispose();
      glow.dispose();
      for (const geometry of made) geometry.dispose();
      if (rock) {
        rock.geometry.dispose();
        (rock.material as Material).dispose();
      }
      if (town3d) disposeModel(town3d);
      if (extra) disposeModel(extra);
    },
  };
}
