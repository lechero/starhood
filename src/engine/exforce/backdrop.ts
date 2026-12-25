import { Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';

// A world to fly over, drawn from noise alone. Each people has its own: the
// books name few planets and describe fewer, so every one of these is ours.
type World = { deep: number; land: number; cloud: number; haze: number; bands: number; cover: number };
const worlds: Record<string, World> = {
  human: { deep: 0x0b2c55, land: 0x4c5a34, cloud: 0xf4f8ff, haze: 0x5aa2ff, bands: 0, cover: 0.5 },
  kristang: { deep: 0x2a1c10, land: 0x6b3f20, cloud: 0xd9a878, haze: 0xff7a48, bands: 0, cover: 0.3 },
  ruhar: { deep: 0x123f63, land: 0x5f7a45, cloud: 0xffffff, haze: 0x7ec8ff, bands: 0, cover: 0.58 },
  thuranin: { deep: 0x29312f, land: 0x6e7c78, cloud: 0xc9d8d3, haze: 0x9fd6c6, bands: 0, cover: 0.2 },
  bosphuraq: { deep: 0x3a220c, land: 0xa8713a, cloud: 0xffe2b5, haze: 0xffb560, bands: 1, cover: 0.4 },
  wurgalan: { deep: 0x1a1240, land: 0x4b2f73, cloud: 0xcbb5f0, haze: 0x9a74ff, bands: 0, cover: 0.62 },
  jeraptha: { deep: 0x06262a, land: 0x1f6b52, cloud: 0xd6fff0, haze: 0x4fe6a6, bands: 0, cover: 0.46 },
  maxolhx: { deep: 0x080c18, land: 0x26304a, cloud: 0x8fa8d8, haze: 0x5d86ff, bands: 0, cover: 0.24 },
  rindhalu: { deep: 0x152c2b, land: 0x3f6b58, cloud: 0xdcf7dd, haze: 0x9ff0bd, bands: 1, cover: 0.5 },
  elder: { deep: 0x140b22, land: 0x44305f, cloud: 0xe9d8ff, haze: 0xb58cff, bands: 1, cover: 0.42 },
};

export function backdrop(people: string) {
  const look = worlds[people] ?? worlds.human;
  const material = new ShaderMaterial({
    uniforms: {
      deep: { value: new Color(look.deep) },
      land: { value: new Color(look.land) },
      cloud: { value: new Color(look.cloud) },
      haze: { value: new Color(look.haze) },
      bands: { value: look.bands },
      cover: { value: look.cover },
    },
    vertexShader: `
      varying vec3 n,eye,at;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;eye=-p.xyz;at=normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 n,eye,at;
      uniform vec3 deep,land,cloud,haze;
      uniform float bands,cover;
      float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float noise(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(
          mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      float cloudy(vec3 p){
        float v=0.,a=.5;
        for(int i=0;i<6;i++){v+=a*noise(p);p=p.yzx*2.07+3.1;a*=.52;}
        return v;
      }
      void main(){
        vec3 N=normalize(n),V=normalize(eye),L=normalize(vec3(.3,.83,.36));
        vec3 q=at;
        vec3 wide=vec3(q.x*3.4,q.y*3.4,q.z*mix(3.4,15.,bands));
        float warp=cloudy(wide*1.3+7.);
        float ground=cloudy(wide+warp*.9);
        vec3 surface=mix(deep,land,smoothstep(.44,.62,ground));
        surface*=.72+.5*cloudy(q*26.);
        float veil=smoothstep(.62-cover*.32,.86-cover*.2,cloudy(wide*1.7+vec3(warp*1.6)+19.));
        surface=mix(surface,cloud,veil*.86);
        float day=smoothstep(-.12,.5,dot(N,L));
        float edge=pow(1.-max(0.,dot(N,V)),2.6);
        vec3 rgb=surface*day*.62+haze*edge*(.12+.8*day)*.85;
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  });
  return new Mesh(new SphereGeometry(1, 96, 64), material);
}
