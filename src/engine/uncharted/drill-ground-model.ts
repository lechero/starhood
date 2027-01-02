import { BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, LinearFilter, Mesh, NearestFilter, RGBAFormat, ShaderMaterial, Vector2, Vector3, Vector4, CylinderGeometry, Group } from 'three';
import { layerAt, layerKinds, type Column } from '~/lib/uncharted/drill-ground';
import { oreInk } from '~/lib/uncharted/rock-look';
import { roll } from '~/lib/uncharted/types';

// A block of ground cut open down to the hole, a hundred units deep whatever it
// is in metres. The layers are not geometry: a strip of pixels says what lies
// at which depth, and the shader draws that on every cut face, so the block has
// the same few corners for a claim of two layers and for one of twenty.

/** Half the block across, its front and its back. The hole goes down at 0, 0. */
export const BLOCK = { half: 36, front: -12, back: 22, deep: 100 };
const HOLE = 1.5;
/** Most lenses of ore in one seam, and most pockets beside one hole. */
const LENSES = 5, POCKETS = 3, FINE = 1024;
/** Where a pocket lies on the front of the block. */
export const POCKET_X = 21;
/** How far to the side the cut has opened at some distance in front of the hole, and the other way about. */
const open = (y: number) => HOLE + 11 * (Math.max(0, -y) / 12) ** 2.2;
export const faceAt = (x: number) => (Math.abs(x) <= HOLE ? 0 : Math.max(BLOCK.front, -12 * ((Math.abs(x) - HOLE) / 11) ** (1 / 2.2)));

const bump = (x: number, y: number) => {
  const far = Math.min(1, Math.max(0, Math.hypot(x, y) / 9 - 1));
  return far * (0.75 * Math.sin(x * 0.31 + 1.3) * Math.cos(y * 0.37) + 0.42 * Math.sin(x * 0.83 + y * 0.6) + 0.2 * Math.sin(x * 1.9 - y * 1.4));
};
function block() {
  const xyz: number[] = [], index: number[] = [];
  const point = (x: number, y: number, z: number) => xyz.push(x, y, z) / 3 - 1;
  const quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, b, d, c);
  // Columns across the front, close together where the cut bends.
  const xs: number[] = [];
  for (let x = -BLOCK.half; x < -13; x += 1.7) xs.push(x);
  for (let i = 0; i <= 22; i++) xs.push(-12.5 + ((12.5 - HOLE) * i) / 22);
  for (let i = 1; i < 8; i++) xs.push(-HOLE * Math.cos((Math.PI * i) / 8));
  for (const x of [...xs].reverse()) if (x < -1e-6) xs.push(-x);
  const front = xs.map((x) => (Math.abs(x) < HOLE ? Math.sqrt(HOLE * HOLE - x * x) : faceAt(x))), rows = 15;
  const top = xs.map((x, i) => Array.from({ length: rows + 1 }, (_, j) => { const y = front[i] + ((BLOCK.back - front[i]) * j) / rows; return point(x, y, bump(x, y)); }));
  for (let i = 1; i < xs.length; i++) for (let j = 1; j <= rows; j++) quad(top[i - 1][j - 1], top[i][j - 1], top[i - 1][j], top[i][j]);
  const wall = (line: [number, number][]) => {
    let last: [number, number] | undefined;
    for (const [x, y] of line) {
      const now: [number, number] = [point(x, y, bump(x, y)), point(x, y, -BLOCK.deep)];
      if (last) quad(last[1], now[1], last[0], now[0]);
      last = now;
    }
  };
  wall(xs.map((x, i) => [x, front[i]]));
  const side = Array.from({ length: rows + 1 }, (_, j) => BLOCK.front + ((BLOCK.back - BLOCK.front) * j) / rows);
  wall(side.map((y) => [BLOCK.half, y]));
  wall(side.map((y): [number, number] => [-BLOCK.half, y]).reverse());
  wall([...xs].reverse().map((x) => [x, BLOCK.back]));
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  g.setIndex(index);
  return g;
}
/** What lies at which depth: the kind, a shade of its own for every layer, and how near the next one is. */
function strip(column: Column) {
  const data = new Uint8Array(FINE * 4);
  for (let i = 0; i < FINE; i++) {
    const depth = ((i + 0.5) / FINE) * column.deep, layer = layerAt(column, depth), n = column.layers.indexOf(layer);
    const near = Math.min(layer.from ? depth - layer.from : 9e9, layer.to - depth) * (BLOCK.deep / column.deep);
    data.set([layerKinds.indexOf(layer.kind) * 50, 255 * roll('shade', n, column.reserve), Math.min(255, near * 100), 255], i * 4);
  }
  const map = new DataTexture(data, FINE, 1, RGBAFormat);
  map.minFilter = map.magFilter = NearestFilter;
  map.needsUpdate = true;
  const soft = map.clone();
  soft.minFilter = soft.magFilter = LinearFilter;
  soft.needsUpdate = true;
  return { map, soft };
}

const vertexShader = `
  varying vec3 vP,vE;
  void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vE=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const fragmentShader = `
  varying vec3 vP,vE;
  uniform sampler2D map,soft; uniform vec3 tint,ore,deepOre,heatInk; uniform vec2 lens[${LENSES}],under; uniform vec4 pocket[${POCKETS}]; uniform vec3 pocketInk[${POCKETS}];
  uniform float known,worked,heat,headZ,time,plug; uniform vec2 headAt;
  float hash(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
  float noise(vec3 p){
    vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 d=vec2(1.,0.);
    return mix(mix(mix(hash(i),hash(i+d.xyy),f.x),mix(hash(i+d.yxy),hash(i+d.xxy),f.x),f.y),
      mix(mix(hash(i+d.yyx),hash(i+d.xyx),f.x),mix(hash(i+d.yxx),hash(i+1.),f.x),f.y),f.z);
  }
  float fbm(vec3 p){ return .55*noise(p)+.3*noise(p*2.1+3.)+.15*noise(p*4.3+7.); }
  // Stones: how near the edge of one this is, and which one.
  vec2 stones(vec3 p){
    vec3 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
      vec3 g=vec3(x,y,z),c=i+g; vec3 o=vec3(hash(c),hash(c+17.),hash(c+31.)); float d=length(g+o-f);
      if(d<a){b=a;a=d;id=hash(c+5.);}else if(d<b)b=d;
    }
    return vec2(b-a,id);
  }
  vec3 ground(int kind,float shade,float d,vec3 p,out float bright){
    bright=0.;
    if(kind==0){ vec2 s=stones(p*.62); float g=smoothstep(.02,.16,s.x); return tint*(.5+.25*shade)*vec3(1.1,1.,.86)*mix(.3,.72+.55*s.y,g); }
    if(kind==1){ float l=noise(vec3(p.xy*.07,d*1.25)),m=fbm(p*.42); return tint*(.62+.2*shade)*(.58+.4*l+.42*m); }
    if(kind==2){ float l=noise(vec3(p.xy*.05,d*4.2)),m=noise(vec3(p.xy*.5,d*3.)); bright=pow(noise(vec3(p.xy*.55,d*3.4)+11.),12.)*2.2; return mix(tint*.3,vec3(.3,.36,.43),.62)*(.34+1.05*l*l+.34*m); }
    if(kind==3){ vec3 k=p+2.6*vec3(noise(p*.5),noise(p*.5+5.),noise(p*.5+9.)); float c=abs(noise(k*vec3(.3,.3,.13))-.5),e=abs(noise(k*vec3(.8,.8,.4)+9.)-.5); bright=.2*smoothstep(.016,0.,c)+.07*smoothstep(.02,0.,e); return vec3(.26,.47,.6)*(.55+.3*shade+.5*fbm(p*.2)); }
    vec2 s=stones(p*vec3(1.1,1.1,1.1)); bright=step(.86,s.y)*smoothstep(.1,.5,s.x)*.5; return vec3(.018,.02,.028)*(1.+2.*s.y);
  }
  void main(){
    vec3 n=normalize(cross(dFdx(vP),dFdy(vP))), e=normalize(vE); if(dot(n,e)<0.)n=-n;
    float r=length(vP.xy), down=-vP.z, deepIn=smoothstep(0.,7.,down);
    float wave=((noise(vec3(vP.xy*.055,down*.02)+4.)-.5)*8.*smoothstep(3.,20.,r)+(noise(vP*.33)-.5)*1.1*smoothstep(1.6,6.,r))*deepIn;
    float d=clamp(down+wave,0.05,99.9);
    vec4 what=texture2D(map,vec2(d*.01,.5)); int kind=int(floor(what.r*255./50.+.5)); float near=texture2D(soft,vec2(d*.01,.5)).b*2.55;
    float bright; vec3 c=ground(kind,what.g,d,vP,bright);
    // The line between two layers, dark under a lit edge.
    if(down>.8)c*=.5+.5*smoothstep(0.,.34,near);
    // Ore: threads through the ground, bright where nobody has dug.
    vec3 own=vec3(0.); float seam=0.,far=0.;
    for(int i=0;i<${LENSES};i++){ if(lens[i].y<=0.)continue; float s=smoothstep(lens[i].x-.8,lens[i].x+.5,d)*smoothstep(lens[i].y+.8,lens[i].y-.5,d); seam=max(seam,s); }
    far=smoothstep(under.x-1.,under.x+1.,d)*smoothstep(under.y+1.,under.y-1.,d);
    if(seam+far>.01){
      vec3 q=vec3(vP.x*.16,vP.y*.16,d*.5); float warp=noise(q*.9+2.)*2.4, t=abs(noise(q+warp)-.5), u=abs(noise(q*2.3+warp+5.)-.5);
      float thread=max(smoothstep(.075,.015,t),.7*smoothstep(.06,.01,u)), fleck=step(.8,noise(vP*1.9))*.5;
      float gone=1.-.84*smoothstep(worked+.4,worked-.4,d)*step(d,worked+2.);
      float m=max(thread,fleck)*seam*gone; own=ore; c=mix(c,ore*ore*.9+ore*.08,m*.92); bright+=m*.24*(.7+.6*noise(vP*3.));
      float k=max(thread,fleck)*far; c=mix(c,deepOre*deepOre*.9+deepOre*.08,k*.92); own=mix(own,deepOre,far); bright+=k*.24;
    }
    for(int i=0;i<${POCKETS};i++){
      vec4 o=pocket[i]; if(o.z<=0.)continue;
      vec2 q=(vec2(vP.x,vP.z)-o.xy)/vec2(o.z,o.z*.62); float l=length(q)+(noise(vP*.45+float(i)*7.)-.5)*.5;
      if(l<1.&&vP.y<-7.){
        float full=smoothstep(-.06,.06,(o.w*2.1-1.05)-q.y-.1*sin(vP.x*1.4)); vec2 s=stones(vP*.85+float(i));
        vec3 lump=pocketInk[i]*(.16+.75*s.y*s.y+.3*smoothstep(.06,.3,s.x)); c=mix(vec3(.012,.014,.018),lump,full); own=pocketInk[i]; bright=full*step(.8,s.y)*.5;
      }
      c+=pocketInk[i]*.55*smoothstep(.12,0.,abs(l-1.02))*step(vP.y,-7.);
    }
    // Light: a warm lamp from the upper left, a cool one behind, and the grain stands out against it.
    vec3 to=normalize(vec3(-.45,-.78,.52)); float lit=max(0.,dot(n,to)), back=max(0.,dot(n,normalize(vec3(.9,-.25,.1))));
    float grain=noise(vP*1.15)-noise(vP*1.15+to*.55);
    vec3 up=vec3(0.);
    if(n.z>.6&&down<2.){ vec2 s=stones(vP*.5); c=tint*(.62+.3*fbm(vP*.3)+.22*s.y*smoothstep(.0,.2,s.x)); c*=mix(.34,1.,smoothstep(1.5,9.,r)); bright=0.; }
    c=c*(vec3(1.,.95,.86)*lit*1.5+vec3(.5,.7,1.)*back*.34+.2)*(1.+grain*1.15)+own*bright+vec3(1.)*bright*(own==vec3(0.)?1.:.18);
    // Into the cut it gets dark, and the head lights what is round it.
    c*=mix(.42,1.,smoothstep(1.2,8.,r));
    float glow=exp(-dot(vec3(vP.xy-headAt,vP.z-headZ),vec3(vP.xy-headAt,vP.z-headZ))*.022); c+=(c*2.6+.05*heatInk)*heatInk*glow*heat;
    // What nobody knows: no colour, and the lines a draughtsman puts there.
    float line=known+(noise(vec3(vP.xy*.2,1.))-.5)*1.6, lost=smoothstep(line-.25,line+.25,down);
    float w=fwidth(vP.x+vP.z)*.9, hatch=smoothstep(w*.34+.02,.02,abs(fract((vP.x+vP.y*.6+vP.z)*.19)-.5)*1.);
    vec3 blank=vec3(.0095,.0115,.016)*(.8+.5*noise(vP*.2))+vec3(.034,.042,.055)*hatch*smoothstep(62.,0.,down-line)*(.35+.65*max(lit,back));
    c=mix(c,blank,lost);
    c+=vec3(1.,.7,.3)*.5*smoothstep(.22,0.,abs(down-line))*step(.38,fract((vP.x+vP.y)*.33+.1))*(1.-plug);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

export function makeGround(column: Column, ink: string) {
  const unit = BLOCK.deep / column.deep, { map, soft } = strip(column), root = new Group(), geometry = block();
  const pad = <T,>(all: T[], n: number, none: () => T) => Array.from({ length: n }, (_, i) => all[i] ?? none());
  const uniforms = {
    map: { value: map }, soft: { value: soft }, tint: { value: new Color(ink).multiplyScalar(0.95) }, ore: { value: new Color(oreInk(column.ore)) }, deepOre: { value: new Color(oreInk(column.under.ore)) },
    heatInk: { value: new Color(0xffa650) }, known: { value: 0 }, worked: { value: 0 }, heat: { value: 0 }, headZ: { value: 0 }, headAt: { value: new Vector2() }, time: { value: 0 }, plug: { value: 0 },
    lens: { value: pad(column.lenses.slice(0, LENSES).map((l) => new Vector2(l.from * unit, l.to * unit)), LENSES, () => new Vector2()) },
    under: { value: new Vector2(column.under.from * unit, column.under.to * unit) },
    pocket: { value: pad(column.pockets.slice(0, POCKETS).map((p) => new Vector4(p.side * POCKET_X, -p.depth * unit, 0, 1)), POCKETS, () => new Vector4()) },
    pocketInk: { value: pad(column.pockets.slice(0, POCKETS).map((p) => new Color(oreInk(p.ore))), POCKETS, () => new Color()) },
  };
  const paint = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: DoubleSide }), mesh = new Mesh(geometry, paint);
  // The ground that is still in the hole, under the head.
  const core = new CylinderGeometry(HOLE * 0.99, HOLE * 0.99, 1, 18).rotateX(Math.PI / 2).translate(0, 0, -0.5), filled = new Mesh(core, paint);
  mesh.frustumCulled = false;
  root.add(mesh, filled);
  return {
    root, unit,
    /** How deep the hole goes, how far down the ground is known, and how much is left in every pocket somebody knows of. All but the pockets in metres. */
    set(hole: number, known: number, worked: number, pockets: (number | undefined)[]) {
      const z = Math.min(BLOCK.deep - 0.5, hole * unit);
      filled.position.z = -z;
      filled.scale.z = BLOCK.deep - z;
      uniforms.known.value = known * unit;
      uniforms.worked.value = worked * unit;
      pockets.slice(0, POCKETS).forEach((left, i) => uniforms.pocket.value[i].set(column.pockets[i].side * POCKET_X, -column.pockets[i].depth * unit, left === undefined ? 0 : pocketWide(column.pockets[i].pods), left ?? 0));
    },
    /** The light of the head on the ground round it. */
    glow(at: Vector3, heat: number, ink: Color) {
      uniforms.headAt.value.set(at.x, at.y);
      uniforms.headZ.value = at.z;
      uniforms.heat.value = heat;
      uniforms.heatInk.value.copy(ink);
    },
    dispose() {
      root.removeFromParent();
      geometry.dispose();
      core.dispose();
      paint.dispose();
      map.dispose();
      soft.dispose();
    },
  };
}
export const pocketWide = (pods: number) => 4.4 + 0.3 * pods;
