import {
  Color,
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  PerspectiveCamera,
  Scene,
  Shape,
  ShaderMaterial,
  ShapeUtils,
  Vector2,
} from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { lineWeight, type Emblem } from '~/data/encyclopedia/emblem';
import type { InteriorFrame } from './aurora/interior/view';
import { modelNear, OrbitInput } from './camera';
import type { Inspection } from './encyclopedia-view';
import { shipOrbit } from './ship-transit';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';

// Struck metal with enamel in the hollows.
const metal = (color: Color, enamel: boolean) =>
  new ShaderMaterial({
    uniforms: { tone: { value: color }, enamel: { value: enamel ? 1 : 0 } },
    vertexShader: `
      varying vec3 N,eye,at;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal;eye=-p.xyz;at=position;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 N,eye,at;
      uniform vec3 tone;
      uniform float enamel;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        vec3 n=normalize(N),v=normalize(eye);
        if(dot(n,v)<0.)n=-n;
        // Brushed across, so the light draws out into streaks.
        float brush=hash(vec2(floor(at.y*22.),1.))-.5;
        n=normalize(n+vec3(0.,brush*.05*(1.-enamel),0.));
        vec3 key=normalize(vec3(.5,.72,.5)),fill=normalize(vec3(-.8,-.2,.55));
        vec3 r=reflect(-v,n);
        float room=smoothstep(-.35,.95,r.y)*.55+.45*smoothstep(.1,.9,r.x*.7+r.z*.5);
        vec3 light=vec3(.16,.2,.28)+vec3(.86,.8,.72)*max(0.,dot(n,key))+vec3(.14,.2,.32)*max(0.,dot(n,fill));
        vec3 rgb=tone*light*mix(1.,.8,enamel)+tone*room*mix(.42,.1,enamel);
        rgb+=vec3(1.,.95,.86)*(.75*pow(max(0.,dot(r,key)),mix(34.,120.,enamel)));
        rgb+=mix(vec3(.5,.7,1.),tone,.5)*.4*pow(1.-max(0.,dot(n,v)),3.);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  });

/** The outline of a line of one weight, with round ends. A closed line has a hole in it. */
function ribbon(points: Vector2[], half: number): Shape {
  const line = points.filter((p, i) => !i || p.distanceTo(points[i - 1]) > 0.01),
    closed = line.length > 2 && line[0].distanceTo(line[line.length - 1]) < 0.02;
  if (closed) line.pop();
  const n = line.length,
    at = (i: number) => line[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  const heading = (from: Vector2, to: Vector2) => to.clone().sub(from).normalize();
  const side = (sign: number) =>
    line.map((p, i) => {
      const before = heading(at(i - 1), p),
        after = heading(p, at(i + 1)),
        way = before.clone().add(after).normalize(),
        // At a corner the edge runs further out, and never further than two weights.
        reach = half / Math.max(0.5, way.dot(after.lengthSq() ? after : before));
      return new Vector2(p.x - sign * way.y * reach, p.y + sign * way.x * reach);
    });
  if (closed) {
    // Which side is the outer one depends on the way the line was drawn.
    const size = (edge: Vector2[]) => Math.abs(ShapeUtils.area(edge)),
      [outer, inner] = [side(1), side(-1)].sort((a, b) => size(b) - size(a)),
      shape = new Shape(outer);
    shape.holes.push(new Path(inner));
    return shape;
  }
  const cap = (end: Vector2, from: Vector2) => {
    const start = Math.atan2(from.y - end.y, from.x - end.x);
    return Array.from({ length: 7 }, (_, i) => {
      const a = start - ((i + 1) * Math.PI) / 8;
      return new Vector2(end.x + half * Math.cos(a), end.y + half * Math.sin(a));
    });
  };
  const [left, right] = [side(1), side(-1).reverse()];
  return new Shape([...left, ...cap(line[n - 1], left[n - 1]), ...right, ...cap(line[0], right[n - 1])]);
}

// A company, a navy or a clan has no body to show, so its sign stands on the
// stage as a badge as thick as a coin, struck from the same shapes as the icon.
export function emblemView(
  canvas: HTMLCanvasElement,
  emblem: Emblem,
  tint: number,
  read: () => Pick<Inspection, 'shot' | 'spin'>,
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(32, 1, 0.01, 200),
    input = new OrbitInput(canvas, wake);
  input.minDistance = 0.35;
  input.maxDistance = 2.4;
  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.setOpacity(0.7);
  const badge = new Group();
  const color = new Color(tint);
  const looks = {
    full: { from: 0, deep: 5, material: metal(color.clone(), false) },
    half: { from: 0.6, deep: 3, material: metal(color.clone().multiplyScalar(0.34), true) },
    cut: { from: 1, deep: 4.3, material: metal(new Color(0x15293f), true) },
  };
  const loader = new SVGLoader();
  for (const [i, [path, shade = 'full']] of emblem.entries()) {
    const { from, deep, material } = looks[shade === 'line' ? 'full' : shade];
    const drawn = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`);
    const shapes = drawn.paths.flatMap((p) =>
      shade === 'line'
        ? p.subPaths.map((line) => ribbon(line.getPoints(24), lineWeight / 2))
        : SVGLoader.createShapes(p),
    );
    for (const shape of shapes) {
      const solid = new ExtrudeGeometry(shape, {
        // A later shape lies on the earlier ones, as it does in the icon.
        depth: deep + i * 0.12,
        bevelEnabled: true,
        bevelThickness: 0.45,
        bevelSize: 0.28,
        bevelOffset: -0.28,
        bevelSegments: 3,
        curveSegments: 20,
      });
      // The drawing runs down the page. Stand it up, front to the reader, and
      // give the back the same face the right way round.
      solid.translate(-32, -32, from);
      const front = new Mesh(solid, material);
      front.scale.set(1, -1, 1);
      const back = front.clone();
      back.rotation.y = Math.PI;
      badge.add(front, back);
    }
  }
  badge.scale.setScalar(1 / 32);
  // The drawing's plane is x, y. Up on this stage is z, and the front looks at
  // the camera's first stand.
  badge.rotation.x = Math.PI / 2;
  scene.add(sky.group, badge);
  let preset = -1,
    turn = 0;
  const reset = () => {
    preset = -1;
    turn = 0;
    wake();
  };
  const render: InteriorFrame = (renderer, dt, reduced) => {
    const { shot, spin } = read();
    if (!canvas.clientWidth || !canvas.clientHeight) return false;
    if (shot !== preset) {
      const [azimuth, polar] = shot === 1 ? [0, Math.PI / 2] : [0.42, 1.36];
      if (preset < 0 || reduced) input.setAngles(azimuth, polar);
      else {
        input.setAngles(input.azimuth + turn, input.polar);
        input.turnTo(azimuth, polar);
      }
      turn = 0;
      input.setDistance(1);
      preset = shot;
    }
    const turning = input.update(reduced ? 10 : dt);
    if (spin) turn += dt * 0.35;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    const distance = 5.2 * Math.max(1, 1 / camera.aspect) * input.distance;
    camera.near = modelNear(distance);
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + turn, input.polar, camera.quaternion);
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    renderer.render(scene, camera);
    return turning || spin;
  };
  return {
    render,
    reset,
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      input.dispose();
      badge.traverse((node) => {
        if (node instanceof Mesh) node.geometry.dispose();
      });
      for (const { material } of Object.values(looks)) material.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
