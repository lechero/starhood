import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  Points,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { facilityKey, type Port } from '../../lib/flight/ship-stations';
import { hullClasses } from '../../lib/uncharted/old-hulls';
import { pointShips } from '../../lib/world/point-ships';
import { hullMaterial } from '../hull-material';
import { oldHullGeometry } from '../old-hulls';
import { pointShip, type PointHull } from '../point-ships';
import { stock, taken } from '../shelf';
import { follow, type Sight } from './navy-routes';
import { pointRounds, type Flyer, type Round } from './point-rounds';

// The ships that fly round a way station, with their flames and lamps. Where
// each is follows from the clock: see point-rounds.ts.

type Model = Omit<PointHull, 'geometry'> & { geometry: BufferGeometry; long: number };
const shelf = (ship: Flyer['ship']) => 'Traffic/' + ship;
// What a shape is made with besides the shape. It is small, so it is kept for good.
const bells = new Map<Flyer['ship'], PointHull['bells']>();
function shape(ship: Flyer['ship']) {
  if (ship === 'tow') {
    // Somebody's old hauler, with her lamps out. She is drawn along Y, so she is turned to go along X.
    const geometry = oldHullGeometry('mule', { sheeted: true, sound: 40, seed: 5 }, 0.7);
    geometry
      .rotateZ(-Math.PI / 2)
      .center()
      .computeBoundingBox();
    const { max, min } = geometry.boundingBox!,
      size = hullClasses.mule.metres / (max.x - min.x);
    bells.set(ship, []);
    return geometry.scale(size, size, size);
  }
  const hull = pointShip(ship, 'flight');
  bells.set(ship, hull.bells);
  return hull.geometry;
}
const lengthOf = (ship: Flyer['ship']) => (ship === 'tow' ? hullClasses.mule : pointShips[ship]).metres;
const crew = (rounds: Round[]) => rounds.flatMap(({ flyers }) => flyers.map(({ ship }) => ship));

/** Makes the shapes of the traffic at a station ahead of the view, one at a time. */
export function* trafficParts(port: Port) {
  for (const ship of new Set(crew(pointRounds(port)))) {
    stock(shelf(ship), () => shape(ship));
    yield;
  }
}

// A flame lies along -x from 0 to -1, one wide at its root, and is brightest there.
export const flameMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying float gone;
      varying vec3 N,eye;
      void main(){
        gone=-position.x;
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        N=normalMatrix*mat3(instanceMatrix)*vec3(0.,normal.yz);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      varying float gone;
      varying vec3 N,eye;
      void main(){
        #include <logdepthbuf_fragment>
        float body=pow(abs(dot(normalize(N),normalize(eye))),1.6);
        float hot=pow(1.-gone,2.2);
        gl_FragColor=vec4(mix(vec3(.16,.42,1.),vec3(.86,.95,1.),hot*body)*hot*body*1.5,1.);
        #include <colorspace_fragment>
      }`,
  });
// Lamps keep their size on the screen, so that a ship far off is still a light that moves.
export const lampMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexColors: true,
    uniforms: { ratio: { value: Math.min(2, globalThis.devicePixelRatio ?? 1) } },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute float size;
      uniform float ratio;
      varying vec3 ink;
      void main(){
        ink=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=size*ratio;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      varying vec3 ink;
      void main(){
        #include <logdepthbuf_fragment>
        float d=length(gl_PointCoord-.5)*2.;
        float glow=pow(max(0.,1.-d),2.4)+1.4*(1.-smoothstep(.12,.3,d));
        gl_FragColor=vec4(ink*glow,1.);
        #include <colorspace_fragment>
      }`,
  });

/** The Watch flashes blue, whoever trades shows an amber light, and a hull in tow shows one red lamp. */
const inks = {
  watch: new Color('#7fb0ff'),
  trade: new Color('#ffc27a'),
  raider: new Color('#ff6a5c'),
  tow: new Color('#ff5448'),
};

export function pointTraffic() {
  const root = new Group();
  root.name = 'Ships about the station';
  const paint = hullMaterial(),
    fire = flameMaterial(),
    light = lampMaterial();
  const cone = new CylinderGeometry(0, 1, 1, 14, 1, true).translate(0, 0.5, 0).rotateZ(Math.PI / 2) as BufferGeometry;
  const models = new Map<Flyer['ship'], Model>();
  const model = (ship: Flyer['ship']) => {
    let made = models.get(ship);
    if (!made) {
      const geometry = taken(shelf(ship), () => shape(ship));
      models.set(ship, (made = { geometry, bells: bells.get(ship)!, long: lengthOf(ship) }));
    }
    return made;
  };
  interface Craft extends Flyer {
    mesh: Mesh;
    round: Round;
    made: Model;
    ink: Color;
    beat: number;
  }
  let craft: Craft[] = [],
    flames: InstancedMesh | undefined,
    lamps: Points | undefined,
    key = '';
  const clear = () => {
    flames?.dispose();
    lamps?.geometry.dispose();
    root.clear();
    craft = [];
    flames = lamps = undefined;
  };
  function show(port: Port) {
    clear();
    const rounds = pointRounds(port);
    craft = rounds.flatMap((round, i) =>
      round.flyers.map((flyer, j): Craft => {
        const made = model(flyer.ship),
          mesh = new Mesh(made.geometry, paint);
        mesh.name = flyer.ship === 'tow' ? 'Old hull in tow' : pointShips[flyer.ship].name;
        root.add(mesh);
        const ink = inks[flyer.ship === 'tow' ? 'tow' : pointShips[flyer.ship].fleet];
        return { ...flyer, mesh, round, made, ink, beat: i * 0.37 + j * 0.13 };
      }),
    );
    if (!craft.length) return;
    flames = new InstancedMesh(
      cone,
      fire,
      Math.max(
        1,
        craft.reduce((sum, { made }) => sum + made.bells.length, 0),
      ),
    );
    flames.instanceMatrix.setUsage(DynamicDrawUsage);
    flames.frustumCulled = false;
    const spots = new BufferGeometry();
    for (const [name, size] of [
      ['position', 3],
      ['color', 3],
      ['size', 1],
    ] as const)
      spots.setAttribute(
        name,
        new BufferAttribute(new Float32Array(craft.length * size), size).setUsage(DynamicDrawUsage),
      );
    lamps = new Points(spots, light);
    lamps.frustumCulled = false;
    root.add(flames, lamps);
  }

  const sight: Sight = { at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 };
  const aside = new Vector3(),
    place = new Vector3(),
    size = new Vector3(),
    blaze = new Matrix4(),
    still = new Quaternion();
  return {
    root,
    /** Put everyone where they are. Without a clock nobody is drawn. */
    update(port: Port, clock?: number) {
      root.visible = clock !== undefined;
      if (clock === undefined) return;
      const here = facilityKey(port);
      if (here !== key) {
        key = here;
        show(port);
      }
      if (!flames || !lamps) return;
      const { position, color, size: wide } = lamps.geometry.attributes as Record<string, BufferAttribute>;
      let n = 0;
      craft.forEach(({ mesh, round, made, behind, port: abeam, up, ink, beat, ship }, i) => {
        follow(round.way, clock + round.from - behind, sight);
        mesh.position.copy(sight.at).add(aside.set(0, abeam, up).applyQuaternion(sight.turn));
        mesh.quaternion.copy(sight.turn);
        mesh.updateMatrix();
        for (const [x, y, z, r] of made.bells) {
          // She never quite goes out, and a small ship leaves a longer streak for her size than a large one.
          const long = Math.max(r * 7, made.long * 0.55) * (0.12 + sight.burn);
          blaze.compose(place.set(x, y, z), still, size.set(long, r * 0.86, r * 0.86)).premultiply(mesh.matrix);
          flames!.setMatrixAt(n++, blaze);
        }
        // A double flash for the Watch, a slow beat for everyone else.
        const t = (((clock / 1.6 + beat) % 1) + 1) % 1,
          watch = ship !== 'tow' && pointShips[ship].fleet === 'watch',
          on = watch ? (t < 0.09 || (t > 0.18 && t < 0.27) ? 1 : 0.16) : t < 0.2 ? 0.9 : 0.34;
        aside
          .set(-made.long * 0.1, 0, made.long * 0.13)
          .applyQuaternion(sight.turn)
          .add(mesh.position);
        position.setXYZ(i, aside.x, aside.y, aside.z);
        color.setXYZ(i, ink.r * on, ink.g * on, ink.b * on);
        wide.setX(i, watch ? 15 : 12);
      });
      flames.count = n;
      (flames.instanceMatrix as InstancedBufferAttribute).needsUpdate = true;
      for (const one of [position, color, wide]) one.needsUpdate = true;
    },
    dispose() {
      clear();
      for (const { geometry } of models.values()) geometry.dispose();
      for (const thing of [cone, paint, fire, light]) thing.dispose();
    },
  };
}
