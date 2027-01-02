import {
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Camera,
  type WebGLRenderer,
} from 'three';
import type { Port } from '../../../lib/flight/ship-stations';
import { navyBaseAt } from '../../../lib/world/navy-bases';
import { stock, taken } from '../../shelf';
import { paneLights } from '../../station-kit';
import { follow, route, type Route, type Sight } from '../navy-routes';
import { flames } from '../navy-ships';
import { baseModels, baseShapes, type Shape } from './index';
import type { Squad } from './kit';

// A base of the Navy beside the station at a berth. It hangs on the station, in
// metres, and borrows its sun and its clock. Its paint follows the same codes as
// the harbor at Norfolk: see `coat`, `blink` and `weld` in navy-ships.ts.

/** Makes the base of a world ahead of the view that shows it, one shape at a time. */
export function* baseParts({ id }: Port) {
  const { still, squads } = baseShapes(id);
  for (const [name, build] of [...still, ...squads]) {
    stock(name, build);
    yield;
  }
}

export function baseMaterial(sun: { value: Vector3 }, clock: { value: number }) {
  return new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    uniforms: { sun, clock, pixel: { value: 0.001 } },
    vertexShader: `
      attribute float glow;
      attribute vec2 cell;
      #ifdef USE_INSTANCING
        attribute float burn;
      #endif
      uniform float pixel;
      varying vec3 paint, N, eye, local;
      varying vec2 grid;
      varying float emissive;
      void main(){
        // How long a metre is in the scene, and how many metres off she is.
        float metre=length(modelMatrix[0].xyz);
        float engine=-1.;
        vec3 p=position, way=normal;
        mat4 stand=modelViewMatrix;
        #ifdef USE_INSTANCING
          if(abs(glow-${flames.glow})<.004)p.x=mix(${flames.from.toFixed(1)},p.x,burn);
          if(abs(glow-${flames.light.toFixed(2)})<.02)engine=burn;
          stand=modelViewMatrix*instanceMatrix;
        #endif
        vec4 spot=stand*vec4(p,1.);
        float off=length(spot.xyz)/metre;
        // Every coat of paint is lifted by more than the view can tell two depths apart.
        float coats=glow>0.&&glow<.01?floor(glow*1000.+.5):0.;
        // A lamp never gets much smaller than a dot.
        float glare=(glow>2.8&&glow<5.)||engine>0.?min(8.,.8*pixel*off)*(engine>0.?.6+.8*engine:1.):0.;
        #ifdef USE_INSTANCING
          if(engine==0.)p=vec3(${flames.from.toFixed(1)},0.,3.2);
        #endif
        spot=stand*vec4(p+normal*(coats*1.1e-7*off*off+glare),1.);
        local=position; paint=color; emissive=glow; grid=cell;
        eye=-spot.xyz;
        N=mat3(stand)*way;
        gl_Position=projectionMatrix*spot;
      }`,
    fragmentShader: `
      uniform vec3 sun;
      uniform float clock;
      varying vec3 paint, N, eye, local;
      varying vec2 grid;
      varying float emissive;
      ${paneLights}
      void main(){
        vec3 n=normalize(N), v=normalize(eye);
        if(dot(n,v)<0.)n=-n;
        float key=max(0.,dot(n,sun)), fill=max(0.,dot(n,normalize(vec3(-.25,.72,.6))));
        float highlight=pow(max(0.,dot(n,normalize(sun+v))),28.);
        vec3 light=vec3(.1,.135,.2)+vec3(1.06,.96,.84)*key+vec3(.33,.43,.56)*fill;
        vec3 base=paint, lamps=paint*max(emissive,0.);
        float panel=1., gloss=.4;
        vec3 axis=abs(normalize(cross(dFdx(local),dFdy(local))));
        vec2 face=axis.y>.64?local.xz:axis.z>.64?local.xy:local.yz;
        if(emissive<0.)lamps=panes(grid,-emissive,base,panel);
        else if(emissive>2.95){
          // A lamp that flashes in its turn, or somebody who welds for a while and then looks at it.
          float p=emissive<3.95?fract(clock*.7+(emissive-3.)/.9):hash(vec2(floor(clock*7.),floor(emissive*100.)));
          float flash=emissive<3.95?smoothstep(0.,.06,p)*(1.-smoothstep(.12,.45,p)):step(.45,p)*p*step(.45,fract(clock*.09+emissive*7.));
          lamps=paint*(.3+2.7*flash);
        }else if(emissive==0.){
          bool cells=paint.r<.04&&paint.b>.16&&paint.g<.11;
          vec2 tile=face/(cells?vec2(12.,16.):vec2(34.,15.));
          if(!cells)tile.x+=floor(tile.y)*.37;
          vec2 seam=abs(fract(tile+.5)-.5), px=max(fwidth(tile),vec2(1e-4));
          vec2 lines=1.-smoothstep(vec2(0.),px+(cells?.05:.012),seam);
          float seen=1.-smoothstep(.2,.8,max(px.x,px.y)), noise=hash(floor(tile));
          panel=mix(cells?.72:.95,cells?.55+.34*noise:mix(.89,1.,noise),seen)*(1.-(cells?.5:.26)*max(lines.x,lines.y)*seen);
          if(cells)gloss=.7;
        }else if(abs(emissive-.032)<.0015){
          // Ice has no plates, and lets some of the light through.
          light+=vec3(.05,.085,.1)+vec3(.07,.13,.16)*max(0.,dot(-n,sun));
          gloss=.9; lamps*=0.;
        }
        vec3 c=base*light*panel+lamps+vec3(.48,.62,.75)*(highlight*gloss+.13*pow(max(0.,1.-abs(dot(n,v))),3.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

const buffer = new Vector2();
/** How long a view may build in one picture, in milliseconds, when nothing was made ahead of it. */
const PATIENCE = 5;

interface Flight {
  squad: Squad;
  way: Route;
  mesh?: InstancedMesh;
  burn?: InstancedBufferAttribute;
}
export function navyBases(sun: { value: Vector3 }, clock: { value: number }, patience = PATIENCE) {
  const root = new Group(),
    stand = new Group();
  root.name = 'Base of the Navy';
  root.add(stand);
  const paint = baseMaterial(sun, clock);
  // A pixel is as wide as the picture that is being drawn says it is.
  function look(renderer: WebGLRenderer, _: unknown, camera: Camera) {
    const tall = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(buffer).y;
    paint.uniforms.pixel.value = 2 / (camera.projectionMatrix.elements[5] * tall);
    paint.uniformsNeedUpdate = true;
  }
  let here = '',
    leveled = 0,
    flights: Flight[] = [],
    /** What has still to be made, and what to do with it. */
    waiting: [Shape, (shape: ReturnType<Shape[1]>) => void][] = [];
  function clear() {
    for (const thing of stand.children as Mesh[]) {
      thing.geometry.dispose();
      if (thing instanceof InstancedMesh) thing.dispose();
    }
    stand.clear();
    [flights, waiting] = [[], []];
  }
  function show(world: string) {
    clear();
    const sheet = navyBaseAt(world);
    root.visible = !!sheet;
    if (!sheet) return;
    const { at, turn, squads, level = 0 } = baseModels[sheet.id],
      shapes = baseShapes(world);
    stand.name = sheet.name;
    stand.position.set(...at);
    stand.rotation.z = turn;
    leveled = level;
    root.rotation.y = 0;
    flights = squads.map((squad) => ({ squad, way: route(squad.plan) }));
    waiting = [
      ...shapes.still.map((shape): (typeof waiting)[number] => [
        shape,
        (geometry) => {
          const mesh = new Mesh(geometry, paint);
          mesh.onBeforeRender = look;
          stand.add(mesh);
        },
      ]),
      ...shapes.squads.map((shape, i): (typeof waiting)[number] => [
        shape,
        (geometry) => {
          const flight = flights[i],
            n = flight.squad.flyers.length,
            mesh = new InstancedMesh(geometry, paint, n);
          flight.burn = new InstancedBufferAttribute(new Float32Array(n), 1).setUsage(DynamicDrawUsage);
          geometry.setAttribute('burn', flight.burn);
          mesh.instanceMatrix.setUsage(DynamicDrawUsage);
          mesh.name = flight.squad.name;
          // They are all over the place, and a few hundred triangles each.
          mesh.frustumCulled = false;
          mesh.onBeforeRender = look;
          flight.mesh = mesh;
          stand.add(mesh);
        },
      ]),
    ];
  }

  const sight: Sight = { at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 },
    aside = new Vector3(),
    size = new Vector3(),
    place = new Matrix4();
  return {
    root,
    /** What stands there, without what flies round it. */
    stand,
    /** The base of this world, if it has one. Without a clock its small craft are not drawn, and at 0 they stand still. */
    update(world: string, clock?: number) {
      if (world !== here) show((here = world));
      const station = root.parent?.parent;
      // How far the bow of whoever lies there points up, which is how far the station leans.
      if (leveled && station)
        root.rotation.y =
          leveled * Math.asin(Math.max(-1, Math.min(1, aside.set(1, 0, 0).applyQuaternion(station.quaternion).z)));
      const from = performance.now();
      while (waiting.length && performance.now() - from < patience) {
        const [[name, build], use] = waiting.shift()!;
        use(taken(name, build));
      }
      for (const { squad, way, mesh, burn } of flights) {
        if (!mesh || !burn) continue;
        mesh.visible = clock !== undefined;
        if (clock === undefined) continue;
        squad.flyers.forEach(([behind, abeam, up], i) => {
          follow(way, clock - behind, sight);
          sight.at.add(aside.set(0, abeam, up).applyQuaternion(sight.turn));
          mesh.setMatrixAt(i, place.compose(sight.at, sight.turn, size.setScalar(Math.max(1e-3, sight.size))));
          burn.setX(i, sight.burn);
        });
        mesh.instanceMatrix.needsUpdate = burn.needsUpdate = true;
      }
    },
    dispose() {
      clear();
      paint.dispose();
    },
  };
}
