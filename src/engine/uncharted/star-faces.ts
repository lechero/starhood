import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, AmbientLight, LatheGeometry, LineBasicMaterial, LineLoop, Mesh,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4, type Object3D, type WebGLRenderer,
} from 'three';
import { AU_KM } from '~/lib/astro/constants';
import { equatorBasis, fromBasis, spinAxis } from '~/lib/astro/frames';
import { orbitPosition, type Vec3 } from '~/lib/astro/kepler';
import { farAt, farBody, farProbes, moonsOf } from '~/lib/uncharted/star-places';
import { nearStar } from '~/lib/uncharted/star-data';
import type { BeyondPose } from '../beyond';
import { planet } from '../ship-worlds';

// The window in a card: the thing itself from close by. A world has its rings
// and its moons, a star its own colour and its size beside something we know,
// a probe is the machine that flies out there.

interface Face {
  root: Object3D;
  /** How far the eye stands, in radii, and how high. */
  eye: number;
  turn(pose: BeyondPose, clock: number, camera: PerspectiveCamera): void;
  dispose(): void;
}
const waves = `
  float grain(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float drift(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(grain(i),grain(i+vec3(1,0,0)),f.x),mix(grain(i+vec3(0,1,0)),grain(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(grain(i+vec3(0,0,1)),grain(i+vec3(1,0,1)),f.x),mix(grain(i+vec3(0,1,1)),grain(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

/** A sun of its own colour, that boils slowly. */
function glowing(color: string, radius: number, calm: number, lit = 1) {
  const group = new Group(), tone = new Color(color), mean = (tone.r + tone.g + tone.b) / 3;
  // Its real colour is pale. Here it is a little stronger, as on the picture behind the card.
  tone.setRGB(...([tone.r, tone.g, tone.b].map((c) => Math.max(0, Math.min(1, mean + (c - mean) * 1.6))) as [number, number, number]));
  const uniforms = { tone: { value: tone }, time: { value: 0 }, calm: { value: calm }, lit: { value: lit } };
  const ball = new Mesh(new SphereGeometry(radius, 64, 40), new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 n,p,eye; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; p=normalize(position); eye=-v.xyz; gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec3 n,p,eye; uniform vec3 tone; uniform float time,calm,lit; ${waves}
      void main(){
        float limb=max(0.,dot(normalize(n),normalize(eye)));
        float cells=drift(p*26.+time*.06)*.6+drift(p*61.-time*.1)*.4, spots=smoothstep(.34,.2,drift(p*3.4+vec3(0.,time*.01,7.)));
        vec3 c=tone*(.62+.5*pow(limb,.55))*(1.-calm*.34+calm*.62*cells); c*=1.-.62*spots*calm;
        c=mix(c,vec3(1.),.28*limb*lit);
        gl_FragColor=vec4(c*lit,1.);
        #include <colorspace_fragment>
      }`,
  }));
  const halo = new Mesh(new PlaneGeometry(radius * 7, radius * 7), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 q; void main(){ q=(uv-.5)*7.; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy; gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec2 q; uniform vec3 tone; uniform float time,lit; ${waves}
      void main(){ float d=length(q), a=atan(q.y,q.x); float rays=.72+.5*drift(vec3(cos(a)*2.6,sin(a)*2.6,d*.7-time*.05));
        gl_FragColor=vec4(tone,lit*rays*.5*exp(-(d-.94)*1.9)*smoothstep(.9,1.,d)*smoothstep(3.5,1.6,d));
        #include <colorspace_fragment>
      }`,
  }));
  group.add(halo, ball);
  return { group, uniforms };
}
const sweep = (root: Object3D) => root.traverse((part) => {
  const { geometry, material } = part as Mesh;
  geometry?.dispose();
  for (const m of Array.isArray(material) ? material : material ? [material] : []) m.dispose();
});

function starFace(id: string): Face {
  const star = nearStar(id), root = new Group(), list: ReturnType<typeof glowing>[] = [];
  if (!star) {
    // Our own, with Earth beside it to scale: it would fit in a hundred and nine times.
    const sun = glowing('#ffe2ae', 1, 1);
    const earth = new Mesh(new SphereGeometry(1 / 109, 12, 8), new MeshStandardMaterial({ color: '#8fc4ff', emissive: '#8fc4ff', emissiveIntensity: 1 }));
    earth.position.set(1.34, 0.2, 0);
    root.add(sun.group, earth);
    list.push(sun);
  } else {
    const calm = star.ember || (star.tempK ?? 0) > 7000 ? 0.1 : star.dark ? 0.75 : 1, body = glowing(star.dark ? '#c0573a' : star.color, 0.78, calm, star.dark ? 0.72 : 1);
    list.push(body);
    root.add(body.group);
    // Beside it something we know, to the same scale: the Sun, Jupiter for one that never lit, and Earth for one burnt out.
    const own = star.radius ?? 0.15, known = star.ember ? 0.00916 : star.dark || own < 0.02 ? 0.1028 : 1, r = Math.min(40, (0.78 * known) / own);
    const arc = new LineLoop(new BufferGeometry().setFromPoints(Array.from({ length: 360 }, (_, i) => new Vector3(Math.cos(i / 57.2958) * r, Math.sin(i / 57.2958) * r, 0))),
      new LineBasicMaterial({ color: known === 1 ? '#ffe2ae' : known < 0.05 ? '#8fc4ff' : '#f3c99a', transparent: true, opacity: 0.5, depthWrite: false }));
    arc.position.set(0.78 + 0.42 + r, 0, -0.2);
    root.add(arc);
    body.group.position.x = -0.28;
    arc.position.x -= 0.28;
  }
  return {
    root, eye: 5.1,
    turn(_, clock, camera) {
      camera.position.set(0, 0, 5.1);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0, 0);
      for (const { group, uniforms } of list) { uniforms.time.value = clock; group.children[1].rotation.set(0.25, clock * 0.02, 0); }
    },
    dispose: () => sweep(root),
  };
}

function worldFace(id: string, wake: () => void): Face {
  const far = farBody(id)!, { body } = far, root = new Group(), globe = planet(body, wake);
  root.add(globe.pole);
  const axis = spinAxis(body.poleRaDec, body.rotationHours), basis = equatorBasis(axis), moons = moonsOf(id).slice(0, 7);
  // A moon stands where it is on the day, and closer in than it is: most of them would be far outside the window.
  const reachOf = (km: number) => { const r = km / body.radiusKm, edge = body.rings ? body.rings.outerKm / body.radiusKm : 1.1; return edge + 0.34 + 0.62 * Math.log(1 + Math.max(0, r - edge) * 0.55); };
  const lit = new ShaderMaterial({
    uniforms: { sun: { value: new Vector3() } },
    vertexShader: 'varying vec3 n,c; attribute vec3 tone; void main(){ n=normalize(mat3(modelMatrix)*normal); c=tone; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 n,c; uniform vec3 sun; void main(){ gl_FragColor=vec4(c*(.05+1.1*max(0.,dot(normalize(n),sun))),1.);
      #include <colorspace_fragment>
    }`,
  });
  let wide = body.rings ? body.rings.outerKm / body.radiusKm : 1;
  const hung = moons.map((moon) => {
    const far_ = reachOf(moon.orbit!.a * AU_KM), size = Math.max(0.035, Math.min(0.3, (moon.radiusKm / body.radiusKm) * 1.4)), geometry = new SphereGeometry(size, 24, 16), color = new Color(moon.color);
    geometry.setAttribute('tone', new BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3).map((_, i) => color.toArray()[i % 3]), 3));
    const ball = new Mesh(geometry, lit);
    wide = Math.max(wide, far_);
    root.add(ball);
    const path: Vec3[] = Array.from({ length: 97 }, (_, i) => orbitPosition(moon.orbit!, 2_461_406.5 + (i / 97) * (360 / moon.orbit!.n))).map((p) => { if (moon.orbit!.plane === 'parent-equator') fromBasis(basis, p); return p; });
    const rail = new LineLoop(new BufferGeometry().setFromPoints(path.map((p) => new Vector3(...p).setLength(far_))), new LineBasicMaterial({ color: '#8fb4e0', transparent: true, opacity: 0.2, depthWrite: false }));
    root.add(rail);
    return { moon, ball, far: far_ };
  });
  const eye = Math.max(3.2, wide * 2.65), sun = new Vector3();
  return {
    root, eye,
    turn(pose, clock, camera) {
      const at = farAt(far, pose.jd), km: Vec3 = [at[0] * AU_KM, at[1] * AU_KM, at[2] * AU_KM];
      sun.set(...at).negate().normalize();
      // From the day side, a little above the plane, and slowly round.
      const side = Math.atan2(sun.y, sun.x) + 0.72 + (pose.still ? 0 : 0.1 * Math.sin(clock * 0.11)), high = id === 'uranus' ? 0.2 : 0.34;
      camera.position.set(Math.cos(side) * Math.cos(high), Math.sin(side) * Math.cos(high), Math.sin(high)).multiplyScalar(eye);
      camera.up.set(0, 0, 1);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      lit.uniforms.sun.value.copy(sun);
      globe.rotate(pose.jd + clock * 0.0016, true, km, [0, 0, 0], camera, 0, 0, 0.35);
      for (const { moon, ball, far: r } of hung) {
        const p = orbitPosition(moon.orbit!, pose.jd);
        if (moon.orbit!.plane === 'parent-equator') fromBasis(basis, p);
        ball.position.set(...p).setLength(r);
      }
    },
    dispose() {
      globe.dispose();
      root.remove(globe.pole);
      sweep(root);
    },
  };
}

function cometFace(): Face {
  const root = new Group(), uniforms = { time: { value: 0 } };
  const veil = new Mesh(new PlaneGeometry(9, 5), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float time; ${waves}
      void main(){
        vec2 p=q-vec2(-2.1,.0); float d=length(p), along=max(0.,p.x), fan=p.y/(.16+along*.2);
        float streams=.45+.9*drift(vec3(along*.9-time*.35,p.y*7./(.5+along),time*.06));
        vec3 dust=vec3(1.,.86,.62)*exp(-pow(fan+along*.09,2.)*1.3)*exp(-along*.42)*smoothstep(0.,.5,along)*.5*streams;
        float ray=(p.y+.16*along)/(.05+along*.05);
        vec3 gas=vec3(.35,.7,1.)*exp(-ray*ray)*exp(-along*.3)*smoothstep(0.,.3,along)*.62*(.5+.8*drift(vec3(along*2.-time*.9,ray*2.,3.)));
        vec3 head=vec3(.66,1.,.9)*(.9*exp(-d*3.2)+1.6*exp(-d*d*90.));
        gl_FragColor=vec4((dust+gas+head)*smoothstep(4.4,3.2,abs(q.x))*smoothstep(2.5,1.7,abs(q.y)),1.);
        #include <colorspace_fragment>
      }`,
  }));
  veil.rotation.z = 0.2;
  root.add(veil);
  return {
    root, eye: 6.6,
    turn(_, clock, camera) { uniforms.time.value = clock; camera.position.set(0, 0, 6.6); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); },
    dispose: () => sweep(root),
  };
}

/** One of the old probes: a dish, a box of instruments, its booms, and the small furnace that keeps it warm. */
function probeFace(id: string): Face {
  const root = new Group(), craft = new Group(), old = id.startsWith('voyager'), flat = id === 'new-horizons', own = id === 'own-probe';
  const paint = (color: string, metal = 0.2, rough = 0.6, glow = 0) => new MeshStandardMaterial({ color, metalness: metal, roughness: rough, side: DoubleSide, emissive: color, emissiveIntensity: glow });
  const white = paint('#e9ecef'), gold = paint('#d9a441', 0.85, 0.36), dark = paint('#3b4048', 0.5, 0.5), steel = paint('#a9b2bd', 0.75, 0.35);
  const put = (geometry: BufferGeometry, material: MeshStandardMaterial, x: number, y: number, z: number, turn: [number, number, number] = [0, 0, 0]) => {
    const part = new Mesh(geometry, material);
    part.position.set(x, y, z);
    part.rotation.set(...turn);
    craft.add(part);
    return part;
  };
  const rod = (from: Vec3, to: Vec3, thick: number, material = steel) => {
    const a = new Vector3(...from), b = new Vector3(...to), part = new Mesh(new CylinderGeometry(thick, thick, a.distanceTo(b), 6), material);
    part.position.copy(a).add(b).multiplyScalar(0.5);
    part.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.sub(a).normalize());
    craft.add(part);
  };
  const dish = (r: number, y: number) => {
    put(new LatheGeometry(Array.from({ length: 15 }, (_, i) => new Vector2((r * i) / 14, 0.3 * r * (i / 14) ** 2)), 40), white, 0, y, 0);
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; rod([Math.cos(a) * r * 0.9, y + 0.25 * r, Math.sin(a) * r * 0.9], [0, y + 0.62 * r, 0], 0.012); }
    put(new CylinderGeometry(0.16 * r, 0.1 * r, 0.1 * r, 20), dark, 0, y + 0.62 * r, 0);
  };
  if (own) {
    // A sail of our own sheet, a hand’s width of instruments in the middle, and threads between them.
    const sail = put(new PlaneGeometry(3.4, 3.4, 12, 12), paint('#ffe6b0', 0.95, 0.16, 0.12), 0, 0, 0), at = sail.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i); at.setZ(i, 0.1 * (x * x + y * y) + 0.025 * Math.sin(x * 9) * Math.sin(y * 9)); }
    sail.geometry.computeVertexNormals();
    put(new BoxGeometry(0.16, 0.16, 0.1), dark, 0, 0, 1.15);
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) rod([x * 1.66, y * 1.66, 0.56], [x * 0.07, y * 0.07, 1.12], 0.006, white);
    for (const [x, y] of [[1, 1], [1, -1]]) rod([x * 1.7, y * 1.7, 0.57], [-x * 1.7, -y * 1.7, 0.57], 0.01, steel);
  } else if (flat) {
    put(new CylinderGeometry(0.85, 0.85, 0.36, 3, 1), gold, 0, 0, 0, [0, 0.3, 0]);
    dish(0.86, 0.24);
    rod([0.5, -0.02, 0], [1.05, -0.05, 0], 0.05);
    put(new CylinderGeometry(0.14, 0.14, 0.72, 12), dark, 1.42, -0.06, 0, [0, 0, Math.PI / 2]);
    for (let i = 0; i < 6; i++) put(new BoxGeometry(0.7, 0.34, 0.012), dark, 1.42, -0.06, 0, [(i * Math.PI) / 6, 0, 0]);
  } else {
    dish(1.06, 0.2);
    put(new CylinderGeometry(0.46, 0.46, 0.3, 10), old ? dark : gold, 0, -0.02, 0);
    for (let i = 0; i < 10; i++) { const a = ((i + 0.5) * Math.PI) / 5; put(new BoxGeometry(0.2, 0.2, 0.02), i % 3 ? steel : gold, Math.cos(a) * 0.45, -0.02, Math.sin(a) * 0.45, [0, Math.PI / 2 - a, 0]); }
    // The record.
    if (old) put(new CylinderGeometry(0.17, 0.17, 0.02, 32), paint('#ffcf5a', 0.95, 0.2, 0.18), 0.1, -0.02, 0.47, [Math.PI / 2, 0, 0]);
    rod([0.4, -0.1, 0], [1.5, -0.34, 0.1], 0.02);
    for (let i = 0; i < 3; i++) put(new CylinderGeometry(0.1, 0.1, 0.3, 12), dark, 1.3 + i * 0.32, -0.3 - i * 0.07, 0.08, [0, 0, Math.PI / 2 - 0.21]);
    rod([-0.4, -0.06, 0], [-1.6, 0.06, 0], 0.024);
    put(new BoxGeometry(0.34, 0.26, 0.28), steel, -1.62, 0.08, 0);
    put(new CylinderGeometry(0.1, 0.1, 0.44, 16), dark, -1.62, -0.06, 0.2, [Math.PI / 2, 0, 0]);
    rod([0, -0.1, -0.4], [0.5, -0.2, -3.2], 0.014);
    if (old) { rod([0, -0.1, 0.4], [-1.5, -1.5, 1.2], 0.008); rod([0, -0.1, 0.4], [1.3, -1.5, 1.2], 0.008); }
  }
  const sun = new DirectionalLight('#fff3dc', 2.6);
  sun.position.set(2.4, 3.4, 3);
  root.add(craft, sun, new AmbientLight('#7f9cc8', 0.5));
  const eye = own ? 7.4 : 6.4;
  return {
    root, eye,
    turn(pose, clock, camera) {
      craft.rotation.set(own ? 0.5 : 0.62, pose.still ? 0.6 : 0.6 + clock * 0.07, own ? 0.1 : 0.16);
      camera.position.set(0, 0, eye);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0, 0);
    },
    dispose: () => sweep(root),
  };
}

export function starFaces() {
  const scene = new Scene(), camera = new PerspectiveCamera(32, 1, 0.1, 200);
  // A scatter of far stars, so the window is a window.
  const specks = new Float32Array(140 * 3);
  for (let i = 0; i < 140; i++) {
    const a = i * 2.399963, z = 1 - (2 * (i + 0.5)) / 140, flat = Math.sqrt(1 - z * z);
    specks.set([Math.cos(a) * flat * 90, Math.sin(a) * flat * 90, z * 90], i * 3);
  }
  const sky = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(specks, 3)), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying float a; void main(){ a=.25+.5*fract(position.x*3.7); gl_PointSize=2.+1.5*fract(position.y*5.3); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.8,.88,1.,a*smoothstep(1.,.2,length(gl_PointCoord-.5)*2.)); }',
  }));
  scene.add(sky);
  let shown: { id: string; face: Face } | undefined;
  const was = new Vector4(), cut = new Vector4();
  function make(id: string): Face {
    const far = farBody(id);
    if (far) return far.kind === 'comet' ? cometFace() : worldFace(id, () => {});
    if (id === 'own-probe' || farProbes.some((p) => p.id === id)) return probeFace(id);
    return starFace(id);
  }
  return {
    draw(renderer: WebGLRenderer, el: HTMLElement, id: string, pose: BeyondPose, clock: number) {
      const box = el.getBoundingClientRect(), base = renderer.domElement.getBoundingClientRect();
      if (box.width < 8 || box.height < 8) return;
      if (shown?.id !== id) {
        if (shown) { scene.remove(shown.face.root); shown.face.dispose(); }
        shown = { id, face: make(id) };
        scene.add(shown.face.root);
      }
      camera.aspect = box.width / box.height;
      // A tall window sees as much across as a wide one sees up and down.
      camera.zoom = Math.min(1, camera.aspect / 1.2);
      camera.updateProjectionMatrix();
      shown.face.turn(pose, clock, camera);
      renderer.getViewport(was);
      const tested = renderer.getScissorTest(), clears = renderer.autoClear;
      renderer.getScissor(cut);
      const x = box.left - base.left, y = base.bottom - box.bottom;
      renderer.setViewport(x, y, box.width, box.height);
      renderer.setScissor(x, y, box.width, box.height);
      renderer.setScissorTest(true);
      renderer.autoClear = true;
      renderer.render(scene, camera);
      renderer.autoClear = clears;
      renderer.setScissorTest(tested);
      renderer.setScissor(cut);
      renderer.setViewport(was);
    },
    dispose() {
      shown?.face.dispose();
      sky.geometry.dispose();
      (sky.material as ShaderMaterial).dispose();
    },
  };
}
