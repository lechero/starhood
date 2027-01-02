import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, Mesh, MeshStandardMaterial } from 'three';
import { TAU } from '~/lib/astro/constants';
import { PAD, VAST, type RockForm, type V3 } from '~/lib/uncharted/rock-form';
import { rockInks } from '~/lib/uncharted/rock-look';
import type { Rock } from '~/lib/uncharted/rocks';
import { echoShader, type EchoUniforms } from './landers';
import { scanShader, type ScanUniforms } from './scouts';

// The ground of a rock: one lump of stone that knows where the scouts throw
// their light and where a drone strikes it. The main view and the prospecting
// desk both stand on it.

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * The directions a large rock is measured in, as rings round its top. On kilometres of ground an even ball would have one
 * corner for the whole base, so each ring is as far from the last as its own corners are from each other: metres by the rig, and hundreds of them on the far side.
 */
function rings(metres: number, detail: number): { way: V3[]; index: number[] } {
  const round = Math.round(detail * 3.1), step = TAU / round, way: V3[] = [[0, 0, 1]], index: number[] = [];
  const angles: number[] = [];
  for (let a = 5 / (metres / 2); a < Math.PI - 0.03; a += Math.min(a * step, 0.034 * (54 / detail))) angles.push(a);
  angles.forEach((a, n) => {
    for (let i = 0; i < round; i++) {
      const t = (i + (n % 2) / 2) * step;
      way.push([Math.cos(t) * Math.sin(a), Math.sin(t) * Math.sin(a), Math.cos(a)]);
      const at = 1 + n * round + i, next = 1 + n * round + ((i + 1) % round);
      if (!n) index.push(0, at, next);
      else if (n % 2) index.push(at - round, at, next - round, next - round, at, next);
      else index.push(at - round, at, next, at - round, next, next - round);
    }
  });
  const last = way.length, from = last - round;
  way.push([0, 0, -1]);
  for (let i = 0; i < round; i++) index.push(from + i, last, from + ((i + 1) % round));
  return { way, index };
}

export function groundMesh(rock: Rock, form: RockForm, detail: number, scan: ScanUniforms, echo: EchoUniforms) {
  const index: number[] = [], known = new Map<string, number>(), xyz: number[] = [], rgb: number[] = [];
  const base = new Color(rockInks[rock.cls].rock), edge = new Color(rockInks[rock.cls].edge), tone = new Color();
  const put = (p: V3) => {
    xyz.push(...p);
    // Ground that was worked is paler: dust off the drill.
    const worn = 1 - ease(clamp((Math.hypot(p[0], p[1]) - PAD * 0.7) / (PAD * 0.8), 0, 1));
    tone.copy(base).lerp(edge, p[2] > 0 ? 0.18 * worn : 0);
    rgb.push(tone.r, tone.g, tone.b);
  };
  if (rock.metres >= VAST) {
    const net = rings(rock.metres, detail);
    for (const way of net.way) put(form.at(...way));
    for (const at of net.index) index.push(at);
  }
  // Else one ball of triangles, its corners shared, and closer together on top where people work.
  const ball = new IcosahedronGeometry(1, rock.metres >= VAST ? 0 : detail).attributes.position;
  if (rock.metres < VAST)
  for (let i = 0; i < ball.count; i++) {
    const d: V3 = [ball.getX(i), ball.getY(i), ball.getZ(i)];
    const key = d.map((v) => Math.round(v * 1e4)).join();
    let at = known.get(key);
    if (at === undefined) {
      known.set(key, (at = xyz.length / 3));
      const polar = Math.acos(clamp(d[2], -1, 1)), close = Math.PI * (polar / Math.PI) ** 1.4, flat = Math.hypot(d[0], d[1]) || 1;
      put(form.at((d[0] / flat) * Math.sin(close), (d[1] / flat) * Math.sin(close), Math.cos(close)));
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
/** What only a rock of kilometres has: forms from a third of its width down to a house, bowls in three sizes, and frost that lies where the sun does not come. */
function landscape(rock: Pick<Rock, 'cls' | 'metres'>) {
  const L = (share: number) => (rock.metres * share).toFixed(1), glsl = (hex: string) => 'vec3(' + new Color(hex).toArray().map((v) => v.toFixed(4)).join() + ')';
  // How much of the ground lies under frost, and how much is dark crust.
  const [frost, crust] = { R: [0.16, 0.3], F: [0.55, 0.16], K: [0.34, 0.5] }[rock.cls as 'R' | 'F' | 'K'] ?? [0.05, 0.2];
  const ice = { R: '#ffd9c8', F: '#ffffff', K: '#cdf4ff' }[rock.cls as 'R' | 'F' | 'K'] ?? '#dfe8ee', dark = { R: '#3a1210', F: '#51657a', K: '#121114' }[rock.cls as 'R' | 'F' | 'K'] ?? '#22262a';
  return {
    head: `
        uniform mat3 normalMatrix;
        // A bowl with a rim in every cell of a grid, none of which reaches out of its own: which way it rises, and how high it is.
        // The slope is worked out, not taken from the next pixel, or the edges would be stairs.
        vec4 bowl(vec3 at,float turn){
          float s=sin(turn), k=cos(turn);
          mat3 m=mat3(.6,0.,-.8, 0.,1.,0., .8,0.,.6)*mat3(1.,0.,0., 0.,.8,.6, 0.,-.6,.8)*mat3(k,s,0., -s,k,0., 0.,0.,1.);
          vec3 p=m*at+turn*3.; vec3 i=floor(p); float a=rHash(i+.5), b=rHash(i+9.3), c=rHash(i+27.1), r=.2+.2*a*c, on=step(.3,b);
          vec3 o=p-i-.5-(vec3(a,b,c)-.5)*.16; float l=max(length(o),1e-4), d=l/r, rim=.16*exp(-26.*(d-1.04)*(d-1.04));
          float in1=1.-smoothstep(.96,1.02,d);
          return on*vec4((in1*1.1*d-52.*(d-1.04)*rim)*((o/l)*m), r*(.55*min(0.,d*d-1.)+rim));
        }`,
    // From far off what is smaller than a pixel would only flicker.
    fade: `float away=length(vViewPosition);
        #define seen(L) (1.-smoothstep(L*130.,L*420.,away))
        broad=mix(.5,broad,seen(36.)); mid=mix(.5,mid,seen(9.)); fine=mix(.5,fine,seen(1.8)); grit=mix(.5,grit,seen(.43));
        float land=rNoise(vRock/${L(0.31)}+3.), hills=rNoise(vRock/${L(0.09)}+11.), knolls=mix(.5,rNoise(vRock/${L(0.027)}+5.),seen(${L(0.027)})), lumps=mix(.5,rNoise(vRock/${L(0.008)}),seen(${L(0.008)}));
        vec4 pits=bowl(vRock/${L(0.16)},.7), small=bowl(vRock/${L(0.055)},1.9)*seen(${L(0.055)}), least=bowl(vRock/${L(0.017)},2.6)*seen(${L(0.017)});`,
    color: `{
          float sunk=clamp(-(pits.w*5.+small.w*6.),0.,1.);
          float ice=smoothstep(${(1 - frost).toFixed(2)},${(1.12 - frost * 0.7).toFixed(2)},.42*hills+.34*knolls+.24*land+.3*sunk+.1*lumps+${(0.12 * frost).toFixed(3)});
          float crust=smoothstep(${(0.72 - 0.3 * crust).toFixed(2)},${(0.9 - 0.3 * crust).toFixed(2)},.6*land+.4*knolls);
          diffuseColor.rgb*=.62+.5*hills+.42*knolls+.22*lumps;
          diffuseColor.rgb=mix(diffuseColor.rgb,${glsl(dark)}*(.7+.6*knolls),crust*.7);
          diffuseColor.rgb=mix(diffuseColor.rgb,${glsl(ice)}*(.72+.22*lumps+.1*fine),ice*.86);
        }`,
    height: `h=h*seen(9.)+${L(0.0042)}*hills+${L(0.0022)}*knolls+${L(0.0009)}*lumps;`,
    slope: 'normal=normalize(normal-normalMatrix*(pits.xyz*.62+small.xyz*.6+least.xyz*.6));',
  };
}
/** Rock with grit, pits and veins down to a hand’s breadth, so the corners of the mesh never show. */
function stone(rock: Pick<Rock, 'cls' | 'metres'>, scan: ScanUniforms, echo: EchoUniforms) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: rock.cls === 'M' ? 0.62 : 0.96, metalness: rock.cls === 'M' ? 0.34 : 0.02 });
  const vein = { C: '0.10', S: '0.16', M: '0.22', V: '0.30', D: '0.12', A: '0.26', R: '0.20', F: '0.08', K: '0.34' }[rock.cls];
  const wide = rock.metres >= VAST ? landscape(rock) : undefined;
  if (wide) material.customProgramCacheKey = () => 'landscape ' + rock.cls + rock.metres;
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
        float rPit(vec3 p){ float n=rNoise(p); return smoothstep(.62,.82,n); }${wide?.head ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float broad=rNoise(vRock*.028+7.), mid=rNoise(vRock*.11), fine=rNoise(vRock*.55), grit=rNoise(vRock*2.3);
        ${wide?.fade ?? ''}
        float seam=smoothstep(.06,.0,abs(rNoise(vRock*.034+31.)-.5));
        diffuseColor.rgb*=.5+.72*broad+.3*mid+.26*fine+.2*grit;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.9+.02,seam*${vein}*2.${wide ? '*seen(6.)' : ''});
        ${wide?.color ?? ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + scanShader.light + echoShader.light)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float far=length(vViewPosition);
          float h=3.4*mid-1.7*rPit(vRock*.07+3.)+(.62*fine-.34*rPit(vRock*.31))*(1.-smoothstep(260.,900.,far))+.11*grit*(1.-smoothstep(70.,260.,far));
          ${wide?.height ?? ''}
          vec3 sx=-dFdx(vViewPosition), sy=-dFdy(vViewPosition);
          vec3 r1=cross(sy,normal), r2=cross(normal,sx);
          float det=dot(sx,r1);
          vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
          normal=normalize(abs(det)*normal-g);
          ${wide?.slope ?? ''}
        }`);
  };
  return material;
}
