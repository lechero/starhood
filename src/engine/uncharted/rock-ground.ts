import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, Mesh, MeshStandardMaterial } from 'three';
import { PAD, type RockForm, type V3 } from '~/lib/uncharted/rock-form';
import { rockInks } from '~/lib/uncharted/rock-look';
import type { Rock } from '~/lib/uncharted/rocks';
import { echoShader, type EchoUniforms } from './landers';
import { scanShader, type ScanUniforms } from './scouts';

// The ground of a rock: one lump of stone that knows where the scouts throw
// their light and where a drone strikes it. The main view and the prospecting
// desk both stand on it.

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const ease = (t: number) => t * t * (3 - 2 * t);

export function groundMesh(rock: Rock, form: RockForm, detail: number, scan: ScanUniforms, echo: EchoUniforms) {
  // One ball of triangles, its corners shared, and closer together on top where people work.
  const ball = new IcosahedronGeometry(1, detail).attributes.position;
  const index: number[] = [], known = new Map<string, number>(), xyz: number[] = [], rgb: number[] = [];
  const base = new Color(rockInks[rock.cls].rock), edge = new Color(rockInks[rock.cls].edge), tone = new Color();
  for (let i = 0; i < ball.count; i++) {
    const d: V3 = [ball.getX(i), ball.getY(i), ball.getZ(i)];
    const key = d.map((v) => Math.round(v * 1e4)).join();
    let at = known.get(key);
    if (at === undefined) {
      known.set(key, (at = xyz.length / 3));
      const polar = Math.acos(clamp(d[2], -1, 1)), close = Math.PI * (polar / Math.PI) ** 1.4, flat = Math.hypot(d[0], d[1]) || 1;
      const p = form.at((d[0] / flat) * Math.sin(close), (d[1] / flat) * Math.sin(close), Math.cos(close));
      xyz.push(...p);
      // Ground that was worked is paler: dust off the drill.
      const worn = 1 - ease(clamp((Math.hypot(p[0], p[1]) - PAD * 0.7) / (PAD * 0.8), 0, 1));
      tone.copy(base).lerp(edge, p[2] > 0 ? 0.18 * worn : 0);
      rgb.push(tone.r, tone.g, tone.b);
    }
    index.push(at);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(rgb), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new Mesh(geometry, stone(rock, scan, echo));
}
/** Rock with grit, pits and veins down to a hand’s breadth, so the corners of the mesh never show. */
function stone(rock: Pick<Rock, 'cls'>, scan: ScanUniforms, echo: EchoUniforms) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: rock.cls === 'M' ? 0.62 : 0.96, metalness: rock.cls === 'M' ? 0.34 : 0.02 });
  const vein = { C: '0.10', S: '0.16', M: '0.22', V: '0.30', D: '0.12', A: '0.26', R: '0.20', F: '0.08', K: '0.34' }[rock.cls];
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, scan, echo);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRock;' + scanShader.vertexHead)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = position;' + scanShader.vertex);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRock;
        ${scanShader.head}
        ${echoShader.head}
        float rHash(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
        float rNoise(vec3 p){
          vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 d=vec2(1.,0.);
          return mix(mix(mix(rHash(i),rHash(i+d.xyy),f.x),mix(rHash(i+d.yxy),rHash(i+d.xxy),f.x),f.y),
            mix(mix(rHash(i+d.yyx),rHash(i+d.xyx),f.x),mix(rHash(i+d.yxx),rHash(i+1.),f.x),f.y),f.z);
        }
        float rPit(vec3 p){ float n=rNoise(p); return smoothstep(.62,.82,n); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float broad=rNoise(vRock*.028+7.), mid=rNoise(vRock*.11), fine=rNoise(vRock*.55), grit=rNoise(vRock*2.3);
        float seam=smoothstep(.06,.0,abs(rNoise(vRock*.034+31.)-.5));
        diffuseColor.rgb*=.5+.72*broad+.3*mid+.26*fine+.2*grit;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.9+.02,seam*${vein}*2.);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + scanShader.light + echoShader.light)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float far=length(vViewPosition);
          float h=3.4*mid-1.7*rPit(vRock*.07+3.)+(.62*fine-.34*rPit(vRock*.31))*(1.-smoothstep(260.,900.,far))+.11*grit*(1.-smoothstep(70.,260.,far));
          vec3 sx=-dFdx(vViewPosition), sy=-dFdy(vViewPosition);
          vec3 r1=cross(sy,normal), r2=cross(normal,sx);
          float det=dot(sx,r1);
          vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
          normal=normalize(abs(det)*normal-g);
        }`);
  };
  return material;
}
