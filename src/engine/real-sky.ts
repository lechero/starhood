import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, LinearFilter, LineSegments, Matrix3, Mesh, OrthographicCamera, PlaneGeometry,
  Points, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { skyFigures } from '../data/bright-sky';
import { GALACTIC_AXES, galacticLonLat } from '../lib/astro/galaxy';
import { raDecToEcliptic } from '../lib/astro/frames';
import { handheld } from './turns';

// The sky as it is from anywhere near the Sun. The bright stars stand where
// the catalogue has them, and the Milky Way lies along the real plane of the
// Galaxy: wide and warm towards its heart in Sagittarius, split by the dust
// of the Great Rift, thin and blue on the other side, with the two Clouds of
// Magellan below it. The faint stars are drawn by chance, thicker near the
// plane. The figures of the constellations are there to be called up.

const TAU = Math.PI * 2;
const noise = `
  float grain(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float drift(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(grain(i),grain(i+vec3(1,0,0)),f.x),mix(grain(i+vec3(0,1,0)),grain(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(grain(i+vec3(0,0,1)),grain(i+vec3(1,0,1)),f.x),mix(grain(i+vec3(0,1,1)),grain(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float cloud(vec3 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*drift(p); p=p*2.03+11.7; a*=.52; } return s; }`;
/** One look at the Milky Way by galactic longitude and latitude, painted once by the graphics card. */
const painter = `
  varying vec2 at; ${noise}
  const float D=57.29578;
  float hill(float x,float w){ return exp(-x*x/(w*w)); }
  float round180(float d){ return mod(d+180.,360.)-180.; }
  // A patch of light of its own: where, how wide, how long.
  float patch_(vec2 lb,float l,float b,float w,float h){ vec2 d=vec2(round180(lb.x-l)*cos(b/D),lb.y-b); return exp(-(d.x*d.x/(w*w)+d.y*d.y/(h*h))); }
  void main(){
    float l=(at.x-.5)*360., b=(at.y-.5)*180.;
    vec3 way=vec3(cos(b/D)*cos(l/D),cos(b/D)*sin(l/D),sin(b/D));
    float a=cloud(way*4.3), fine=cloud(way*17.+a*1.5), dot_=cloud(way*58.+3.);
    float warp=(a-.5)*4.6, heart=hill(l,52.);
    float y=b+warp*.45+1.1*sin(l/D*2.+.6);
    // The disc, and where the arms are seen end on.
    float wide=2.5+4.6*heart;
    float disc=.5*exp(-abs(y)/(wide*1.35))+.62*hill(y,wide*.72);
    float along=.24+.86*heart+.3*hill(round180(l-285.),16.)+.26*hill(round180(l-78.),13.)+.2*hill(round180(l-28.),9.)+.16*hill(round180(l-330.),10.)+.08*hill(round180(l-125.),18.);
    // Star clouds, and the grain of more stars than anybody can count.
    float knots=(.5+1.1*pow(fine,1.4))*(.62+.76*dot_);
    float light=disc*along*knots;
    float bulge=.86*exp(-pow(pow(abs(l)/12.,2.)+pow((b+1.6)/7.5,2.),.72))*(.7+.6*dot_);
    vec3 cool=vec3(.66,.8,1.), warm=vec3(1.,.88,.72);
    vec3 c=light*mix(cool,warm,clamp(heart*1.1,0.,1.))+bulge*vec3(1.,.83,.62);
    // The dust lies in front of it: thin, torn into threads, and thick towards the heart.
    float rift=b-.9-2.7*hill(round180(l-38.),30.)+warp*.5;
    float lane=exp(-rift*rift/(2.*pow(1.1+1.7*heart,2.)));
    float thread=1.-abs(2.*cloud(way*9.+a*2.6+31.)-1.), wisp=1.-abs(2.*cloud(way*27.+fine*2.+8.)-1.);
    float torn=smoothstep(.62,.95,thread)*.8+smoothstep(.66,.96,wisp)*.5;
    float tau=lane*torn*(1.+3.1*hill(l-18.,62.)+.9*hill(round180(l-300.),40.));
    tau+=1.5*patch_(vec2(l,b),303.,-.5,2.6,2.3)+1.*patch_(vec2(l,b),353.,17.,5.,3.)*torn+.7*patch_(vec2(l,b),172.,-15.,9.,5.)*torn;
    c*=exp(-tau*vec3(.9,1.06,1.24));
    // Clouds of glowing gas, and our two neighbours.
    vec2 lb=vec2(l,b);
    c+=vec3(1.,.38,.42)*(.42*patch_(lb,287.6,-.7,1.5,1.)+.2*patch_(lb,85.,-.8,1.5,1.3)+.26*patch_(lb,6.1,-1.3,.9,.7)+.26*patch_(lb,209.,-19.4,.8,.8)+.13*patch_(lb,206.4,-2.,1.3,1.2)+.13*patch_(lb,160.,-12.,1.6,.8)+.12*patch_(lb,353.,.8,1.4,1.));
    float mottle=.5+1.*cloud(way*19.);
    c+=vec3(.78,.86,1.)*((.4*patch_(lb,280.5,-32.9,1.1,2.1)+.3*patch_(lb,280.,-33.,2.9,2.3)*torn)+.26*patch_(lb,302.8,-44.3,.8,1.3))*mottle;
    c+=vec3(1.,.92,.8)*.3*patch_(lb,121.2,-21.6,1.1,.5);
    gl_FragColor=vec4(sqrt(clamp(c*.62,0.,1.)),1.);
  }`;

/** The colour of a star by its B − V. */
function tint(bv: number, out: Color) {
  const t = Math.max(-0.3, Math.min(1.9, bv));
  if (t < 0.4) return out.setRGB(0.66 + 0.5 * Math.max(0, t + 0.3), 0.78 + 0.3 * Math.max(0, t + 0.3), 1);
  return out.setRGB(1, 1 - 0.28 * ((t - 0.4) / 1.5) ** 0.9, 1 - 0.62 * ((t - 0.4) / 1.5) ** 0.8);
}

export function createRealSky(pixelRatio: number) {
  const light = handheld(), group = new Group();
  let seed = 793;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;

  // ── The Milky Way ──
  const target = new WebGLRenderTarget(light ? 1536 : 2048, light ? 768 : 1024, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  const [X, Y, Z] = GALACTIC_AXES;
  const dome = new Mesh(new SphereGeometry(80, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false,
    uniforms: { map: { value: target.texture }, lit: { value: 1 }, galactic: { value: new Matrix3().set(...X, ...Y, ...Z) } },
    vertexShader: 'varying vec3 way; void main(){ way=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec3 way; uniform sampler2D map; uniform float lit; uniform mat3 galactic;
      void main(){
        vec3 g=galactic*normalize(way);
        float turn=abs(g.x)+abs(g.y)<1e-5?0.:atan(g.y,g.x);
        // The seam lies behind us, away from the heart. Ask for the top level there, or a line shows.
        vec3 c=texture2DLodEXT(map,vec2(turn/6.2831853+.5,asin(clamp(g.z,-1.,1.))/3.14159265+.5),0.).rgb;
        c=c*c*.27;
        float dust=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        c=(c+vec3(.0021,.0027,.0052))*lit;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(dust-.5)/255.;
      }`.replace('texture2DLodEXT', 'textureLod'),
  }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  let painted = false;
  dome.onBeforeRender = (renderer) => {
    if (painted) return;
    painted = true;
    paint(renderer as WebGLRenderer);
  };
  function paint(renderer: WebGLRenderer) {
    const scene = new Scene(), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const material = new ShaderMaterial({
      depthTest: false, depthWrite: false, fragmentShader: painter,
      vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }',
    });
    const sheet = new Mesh(new PlaneGeometry(2, 2), material);
    sheet.frustumCulled = false;
    scene.add(sheet);
    const was = renderer.getRenderTarget(), clears = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, flat);
    renderer.setRenderTarget(was);
    renderer.autoClear = clears;
    sheet.geometry.dispose();
    material.dispose();
  }
  group.add(dome);

  // ── The stars ──
  const faint = light ? 5200 : 11_000, bright = skyFigures.flatMap((f) => f.stars.filter((s) => s.mag < 9).map((s) => ({ ...s, figure: f.name })));
  const seen = new Set<string>();
  const real = bright.filter((s) => { const key = s.raDeg.toFixed(2) + s.decDeg.toFixed(2); return seen.has(key) ? false : !!seen.add(key); });
  const count = faint + real.length;
  const at = new Float32Array(count * 3), ink = new Float32Array(count * 4), color = new Color();
  for (let i = 0; i < faint; i++) {
    // Half of them anywhere, half of them along the Milky Way and most towards its heart.
    const plane = i % 2 === 0;
    const l = plane && random() < 0.5 ? (random() + random() + random() - 1.5) * 90 : random() * 360;
    const b = plane ? (random() + random() + random() - 1.5) * 17 : (Math.asin(random() * 2 - 1) * 360) / TAU;
    const p = galacticLonLat(l, b);
    at.set([p[0] * 60, p[1] * 60, p[2] * 60], i * 3);
    tint(random() ** 1.4 * 1.9 - 0.25, color);
    const power = random() ** 2.6;
    ink.set([color.r, color.g, color.b, 5.2 - power * 1.7 + (random() < 0.5 ? 0.5 : 0)], i * 4);
  }
  real.forEach((star, i) => {
    const p = raDecToEcliptic(star.raDeg, star.decDeg);
    at.set([p[0] * 60, p[1] * 60, p[2] * 60], (faint + i) * 3);
    tint(star.bv, color);
    ink.set([color.r, color.g, color.b, star.mag], (faint + i) * 4);
  });
  const sown = new BufferGeometry();
  sown.setAttribute('position', new BufferAttribute(at, 3));
  sown.setAttribute('ink', new BufferAttribute(ink, 4));
  const stars = new Points(sown, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { px: { value: pixelRatio }, lit: { value: 1 } },
    vertexShader: `
      attribute vec4 ink; uniform float px,lit; varying vec4 c; varying float big;
      void main(){
        float power=pow(2.512,-ink.w*.52);
        big=clamp((2.2-ink.w)/3.,0.,1.);
        float size=1.25+4.6*power+6.*big;
        c=vec4(ink.rgb,lit*min(1.,.16+1.25*pow(2.512,-(ink.w-2.4)*.62)));
        gl_PointSize=px*size;
        // At the very back, so that whatever stands in front of a star hides it.
        gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;
      }`,
    fragmentShader: `
      varying vec4 c; varying float big;
      void main(){
        float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;
        float core=smoothstep(mix(1.,.42,big),mix(.1,.12,big),d), halo=big*pow(1.-d,3.)*.5;
        gl_FragColor=vec4(mix(c.rgb,vec3(1.),core*big*.55),c.a*min(1.,core+halo));
        #include <colorspace_fragment>
      }`,
  }));
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  group.add(stars);

  // ── The figures, and their names ──
  const named = skyFigures.filter((f) => f.links.length);
  const ends: number[] = [];
  const spots = named.map((f) => {
    const places = f.stars.map((s) => new Vector3(...raDecToEcliptic(s.raDeg, s.decDeg)));
    for (const [a, b] of f.links) {
      // Each line stops a little short of its stars, as on a good chart.
      const A = places[a], B = places[b], gap = Math.min(0.35, 0.011 / Math.max(0.011, A.distanceTo(B)));
      ends.push(...A.clone().lerp(B, gap).setLength(58).toArray(), ...B.clone().lerp(A, gap).setLength(58).toArray());
    }
    return places.reduce((sum, p) => sum.add(p), new Vector3()).setLength(58);
  });
  const sticks = new BufferGeometry();
  sticks.setAttribute('position', new BufferAttribute(new Float32Array(ends), 3));
  const drawn = { value: 0 };
  const lines = new LineSegments(sticks, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { drawn },
    vertexShader: 'void main(){ gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww; }',
    fragmentShader: `uniform float drawn; void main(){ gl_FragColor=vec4(.42,.62,.95,.5*drawn);
      #include <colorspace_fragment>
    }`,
  }));
  lines.frustumCulled = false;
  lines.visible = false;
  lines.renderOrder = -8;
  const page = document.createElement('canvas'), rows = Math.ceil(named.length / 2);
  page.width = 1024;
  page.height = 1024;
  const pen = page.getContext('2d')!, step = 1024 / rows;
  pen.font = '600 21px system-ui, sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#fff';
  const quad = new Float32Array(named.length * 6 * 3), corner = new Float32Array(named.length * 6 * 4);
  named.forEach((f, i) => {
    const column = i % 2, row = i >> 1;
    pen.fillText(f.name.toUpperCase().split('').join('\u200a'), 256 + column * 512, (row + 0.5) * step);
    [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => {
      quad.set(spots[i].toArray(), (i * 6 + k) * 3);
      corner.set([x, y, (column + (x + 1) / 2) / 2, 1 - ((row + (1 - y) / 2) * step) / 1024], (i * 6 + k) * 4);
    });
  });
  const plates = new BufferGeometry();
  plates.setAttribute('position', new BufferAttribute(quad, 3));
  plates.setAttribute('corner', new BufferAttribute(corner, 4));
  const print = new CanvasTexture(page), window_ = new Vector2(1, 1);
  const names = new Mesh(plates, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { drawn, print: { value: print }, size: { value: window_ }, half_: { value: new Vector2(128, step / 4) } },
    vertexShader: `
      attribute vec4 corner; uniform vec2 size,half_; varying vec2 uv_;
      void main(){ uv_=corner.zw; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=vec4(p.xy+corner.xy*half_*2./size*p.w,p.ww); }`,
    fragmentShader: `uniform sampler2D print; uniform float drawn; varying vec2 uv_;
      void main(){ gl_FragColor=vec4(.56,.72,1.,texture2D(print,uv_).a*.62*drawn);
        #include <colorspace_fragment>
      }`,
  }));
  names.frustumCulled = false;
  names.visible = false;
  names.renderOrder = -8;
  names.onBeforeRender = (renderer) => void renderer.getSize(window_);
  group.add(lines, names);

  let shown = 0, hold = 0;
  return {
    group,
    setOpacity(value: number) {
      // Behind a chart the band steps back further than the stars do: there is writing on top of it.
      dome.material.uniforms.lit.value = 0.12 + 0.88 * value ** 3;
      stars.material.uniforms.lit.value = value;
    },
    /** Draw the figures while the sky is being turned by hand, and let them go a moment later. True while they change. */
    trace(dt: number, turning: boolean, still: boolean): boolean {
      hold = turning ? 1.6 : Math.max(0, hold - dt);
      const goal = hold > 0 ? 1 : 0;
      shown = still ? goal : shown + Math.sign(goal - shown) * Math.min(Math.abs(goal - shown), dt / (goal ? 0.5 : 1.1));
      drawn.value = shown * shown * (3 - 2 * shown);
      lines.visible = names.visible = shown > 0;
      return hold > 0 || shown > 0;
    },
    dispose() {
      target.dispose();
      print.dispose();
      for (const part of [dome, stars, lines, names]) {
        part.geometry.dispose();
        part.material.dispose();
      }
    },
  };
}
export type RealSky = ReturnType<typeof createRealSky>;
