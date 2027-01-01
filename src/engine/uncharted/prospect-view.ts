import {
  AdditiveBlending, Color, DataTexture, DirectionalLight, DoubleSide, Group, HemisphereLight, LinearFilter, Mesh, PerspectiveCamera, PlaneGeometry,
  RedFormat, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer, type MeshStandardMaterial,
} from 'three';
import { groundUnder, rockForm, type RockForm, type V3 } from '~/lib/uncharted/rock-form';
import { oreInk } from '~/lib/uncharted/rock-look';
import { groundOf } from '~/lib/uncharted/rock-veins';
import type { GroundMap } from '~/lib/uncharted/soundings';
import { OrbitInput } from '../camera';
import { shipOrbit } from '../ship-transit';
import { makeGlowTexture } from '../textures';
import { handheld } from '../turns';
import { echoShader, groundUp, LANDERS, makeLanders } from './landers';
import { clamp, ease, groundMesh } from './rock-ground';
import { makeScouts } from './scouts';
import { makeProbe, makeVein } from './vein-model';

// The rock on the prospecting desk, in metres: its ground with the signs on it,
// or a shell of glass with what the drones heard inside. It has a canvas of its
// own, since the desk lies over the whole deck. The signs are buttons of the
// page; this only says where they go.

export interface ProspectPicture {
  map: GroundMap;
  /** Through the ground, or only on it. */
  inside: boolean;
  /** The sign somebody asked to see. A new one each time, so asking twice turns back to it. */
  look?: { n: number };
  /** The drones that stand on it now, and how far through their time they are. */
  drones?: { spots: number[]; share: number };
}
const FOV = 34,
  ICE = new Color(0x7fdcff),
  SHIP = new Vector3(-0.5, -0.82, 0.28).normalize();

/** The dark behind it all, a little lighter where the rock hangs. */
function backdrop() {
  const wall = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { wide: { value: 1 } },
    vertexShader: 'varying vec2 q; void main(){ q=uv-.5; gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `
      varying vec2 q; uniform float wide;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec2 p=q*vec2(wide,1.); float d=length(p-vec2(0.,.03));
        vec3 c=mix(vec3(.026,.027,.031),vec3(.0045,.005,.006),smoothstep(0.,.78,d));
        vec2 cell=floor(p*70.); float s=hash(cell); vec2 o=fract(p*70.)-.5-.6*(vec2(hash(cell+3.),hash(cell+7.))-.5);
        c+=vec3(.55,.75,1.)*step(.972,s)*smoothstep(.09,0.,length(o))*(.1+.7*hash(cell+11.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  wall.frustumCulled = false;
  wall.renderOrder = -2;
  return wall;
}
/** The table it hangs over: rings and a line that goes round. */
function table(size: number) {
  const disc = new Mesh(new PlaneGeometry(2 * size, 2 * size), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 q; void main(){ q=(uv-.5)*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec2 q; uniform float time;
      void main(){
        float r=length(q); if(r>1.)discard;
        float a=atan(q.y,q.x), w=fwidth(r)*1.2;
        float rings=smoothstep(w,0.,abs(fract(r*5.)-.5)/5.)*.34, rim=smoothstep(w*1.3,0.,abs(r-.965));
        float ticks=step(.94,r)*step(r,.965)*smoothstep(.09,.05,abs(fract(a/6.28318*72.)-.5));
        float cross_=(smoothstep(w,0.,abs(q.x))+smoothstep(w,0.,abs(q.y)))*.16*smoothstep(1.,.5,r);
        float sweep=pow(1.-fract((a-time*.5)/6.28318),9.)*.17*smoothstep(1.,.2,r);
        float v=(rings+cross_)*smoothstep(1.05,.35,r)+rim*.3+ticks*.45+sweep;
        gl_FragColor=vec4(vec3(.506,.491,.45)*v,1.);
        #include <colorspace_fragment>
      }`,
  }));
  return disc;
}

/** How far out the ground is in every direction, as a small picture a shader can read: what is drawn inside the rock ends at it. */
function groundChart(form: Pick<RockForm, 'half' | 'at'>, most: number) {
  const wide = 96, high = 48, data = new Uint8Array(wide * high);
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) {
      const a = ((i + 0.5) / wide - 0.5) * 2 * Math.PI, z = ((j + 0.5) / high) * 2 - 1, flat = Math.sqrt(1 - z * z);
      data[j * wide + i] = Math.min(255, (groundUnder(form, Math.cos(a) * flat, Math.sin(a) * flat, z) / most) * 255);
    }
  const chart = new DataTexture(data, wide, high, RedFormat);
  chart.wrapS = RepeatWrapping;
  chart.minFilter = chart.magFilter = LinearFilter;
  chart.needsUpdate = true;
  return chart;
}
/** The side to look from so that most of these places are seen, the heavier ones first. */
export function bestSide(places: { way: V3; weight: number }[]) {
  let best = { azimuth: -0.42, polar: 1.24 }, most = -Infinity;
  for (let i = 0; i < 36; i++)
    for (const polar of [0.95, 1.2, 1.45, 1.7]) {
      const azimuth = (i * 2 * Math.PI) / 36, x = Math.sin(azimuth) * Math.sin(polar), y = -Math.cos(azimuth) * Math.sin(polar), z = Math.cos(polar);
      // What faces the camera squarely counts no more than what is well in sight, and a place on the rim hardly counts.
      const seen = places.reduce((sum, { way, weight }) => sum + weight * clamp((way[0] * x + way[1] * y + way[2] * z) * 2.2 - 0.3, 0, 1), 0) - Math.abs(polar - 1.2) * 0.1;
      if (seen > most) [best, most] = [{ azimuth, polar }, seen];
    }
  return best;
}

export function prospectView(canvas: HTMLCanvasElement, el: HTMLElement, marks: Map<string, HTMLElement>, read: () => ProspectPicture | undefined) {
  const light = handheld(), reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 10_000), wall = backdrop();
  const key = new DirectionalLight(0xfff0da, 3.7), rim = new DirectionalLight(0x7fc4ff, 2.1), fill = new HemisphereLight(0x9fc8ff, 0x28303c, 0.62);
  scene.add(wall, key, rim, fill);
  const dot = makeGlowTexture(0.05);
  const input = new OrbitInput(el, () => {});
  input.minDistance = 0.42;
  input.maxDistance = 1.5;
  input.minPolar = 0.25;
  input.maxPolar = 2.45;
  input.setAngles(-0.42, 1.24);
  let site: ReturnType<typeof build> | undefined, clock = 0, last = 0, open = 0, looked: ProspectPicture['look'], flown: string | undefined, touched = input.rotationGeneration, idle = 0, running = true, frame = 0;
  const v = new Vector3(), w = new Vector3();

  function build(map: GroundMap) {
    const { rock } = map, form = rockForm(rock), root = new Group(), ways = groundOf(rock).signs.map((s) => s.way);
    const size = Math.max(...form.half), scouts = makeScouts(form, dot), landers = makeLanders(form, ways, dot, Math.max(1, size / 30));
    const ground = groundMesh(rock, form, light ? 30 : 46, scouts.scan, landers.echo), gone = { value: 0 }, broken = { value: 0 };
    // The ground wears away from the thinnest places on, with a bright edge where it goes.
    const stone = ground.material as MeshStandardMaterial, before = stone.onBeforeCompile;
    stone.onBeforeCompile = (shader, by) => {
      before.call(stone, shader, by);
      shader.uniforms.gone = gone;
      shader.fragmentShader = shader.fragmentShader.replace('varying vec3 vRock;', 'varying vec3 vRock; uniform float gone;').replace('#include <emissivemap_fragment>', `
        float wear=.12+.76*(.62*rNoise(vRock*${(9 / size).toFixed(5)}+5.)+.38*rNoise(vRock*${(38 / size).toFixed(5)}));
        if(gone>.999||wear<gone)discard;
        totalEmissiveRadiance+=vec3(.25,.85,1.)*1.6*smoothstep(.05,0.,wear-gone)*step(.001,gone);
        #include <emissivemap_fragment>`);
    };
    stone.customProgramCacheKey = () => 'desk ' + rock.id;
    const shell = new Mesh(ground.geometry, new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
      uniforms: { ...landers.echo, gone, broken, ice: { value: ICE }, band: { value: size / 9 }, lump: { value: 5.5 / size } },
      vertexShader: `
        varying vec3 vScan,vN,vEye;
        void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vScan=position; vN=normalMatrix*normal; vEye=-p.xyz; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `
        uniform vec3 ice; uniform float gone,broken,band,lump; varying vec3 vN,vEye;
        ${echoShader.head.replace('uniform vec3', 'varying vec3 vScan; uniform vec3')}
        vec3 cell(vec3 p){ return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453); }
        // How far to the nearest gap between two blocks, for a pile of rubble.
        float gap(vec3 p){
          vec3 i=floor(p),f=fract(p); float a=9.,b=9.;
          for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
            vec3 g=vec3(x,y,z); float d=length(g+cell(i+g)-f); if(d<a){b=a;a=d;}else if(d<b)b=d;
          }
          return b-a;
        }
        void main(){
          if(gone<.01)discard;
          float facing=abs(dot(normalize(vN),normalize(vEye))), rim=pow(1.-facing,2.6), h=vScan.z/band, w=fwidth(h);
          float line=smoothstep(w*1.5,0.,abs(fract(h)-.5))*.2, near=gl_FrontFacing?1.:.36;
          vec3 c=ice*(.007+.3*rim+line*(.2+.5*rim))*near;
          if(broken>0.)c+=vec3(1.,.55,.3)*broken*near*.4*smoothstep(.1,0.,gap(vScan*lump));
          c+=vec3(1.,.66,.24)*echoes(vScan,reach*.02)*near*.5;
          gl_FragColor=vec4(c*smoothstep(0.,.9,gone),1.);
          #include <colorspace_fragment>
        }`,
    }));
    const floor = table(size * 1.7);
    floor.position.z = -form.half[2] * 1.12;
    // Three domes of sound that run down into the rock from where a drone strikes it.
    const dome = new SphereGeometry(1, 40, 20, 0, 2 * Math.PI, Math.PI / 2, Math.PI / 2);
    const most = size * 1.6, chart = groundChart(form, most);
    const waves = Array.from({ length: LANDERS * 2 }, () => {
      const mesh = new Mesh(dome, new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { show: { value: 0 }, chart: { value: chart }, most: { value: most } },
        vertexShader: 'varying vec3 vN,vEye,vAt; varying float deep; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); deep=-position.y; vAt=(modelMatrix*vec4(position,1.)).xyz; vN=normalMatrix*normal; vEye=-p.xyz; gl_Position=projectionMatrix*p; }',
        fragmentShader: `
          varying vec3 vN,vEye,vAt; varying float deep; uniform float show,most; uniform sampler2D chart;
          void main(){
            float f=1.-abs(dot(normalize(vN),normalize(vEye))), out_=length(vAt);
            float ground=texture2D(chart,vec2(atan(vAt.y,vAt.x)/6.28318+.5,vAt.z/out_*.5+.5)).r*most;
            gl_FragColor=vec4(vec3(1.,.64,.22)*(pow(f,3.)*.36+.022)*show*smoothstep(0.,.3,deep)*smoothstep(ground,ground*.9,out_),1.);
            #include <colorspace_fragment>
          }`,
      }));
      mesh.visible = false;
      root.add(mesh);
      return mesh;
    });
    root.add(ground, shell, floor, scouts.root, landers.root);
    scene.add(root);
    const posts = ways.map((way) => ({ at: new Vector3(...form.at(...way)), up: groundUp(form, way), out: new Vector3(...way) }));
    return {
      id: rock.id, form, size, root, ground, shell, floor, scouts, landers, waves, posts, gone, broken, born: clock,
      veins: new Map<number, ReturnType<typeof makeVein> & { born: number; sign?: number }>(),
      probes: new Map<number, ReturnType<typeof makeProbe>>(),
      dispose() {
        for (const vein of this.veins.values()) vein.dispose();
        for (const probe of this.probes.values()) probe.dispose();
        landers.dispose();
        scouts.dispose();
        scouts.root.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); o.material.dispose(); } });
        ground.geometry.dispose();
        stone.dispose();
        shell.material.dispose();
        floor.geometry.dispose();
        floor.material.dispose();
        dome.dispose();
        chart.dispose();
        for (const wave of waves) wave.material.dispose();
        root.removeFromParent();
      },
    };
  }
  /** What the drones have heard up to now, drawn into the rock. */
  function hear(s: NonNullable<typeof site>, map: GroundMap) {
    const veins = groundOf(map.rock).veins;
    for (const { id, sign } of map.veins) {
      if (s.veins.has(id)) continue;
      const model = makeVein(s.form, veins[id], s.landers.echo);
      s.root.add(model.root);
      // What was known when we came is there almost at once. What is heard while we look is drawn slowly.
      s.veins.set(id, { ...model, sign, born: clock + (clock - s.born < 0.5 ? 0.2 : 0.9) });
    }
    for (const spot of map.spots) {
      if (s.probes.has(spot.n) || (spot.state !== 'vein' && spot.state !== 'nothing')) continue;
      const { at } = s.posts[spot.n], deep = spot.vein ? spot.vein.depth : map.rock.metres * 0.13;
      const probe = makeProbe(at, v.copy(at).addScaledVector(w.copy(at).normalize(), -deep), spot.vein ? oreInk(spot.vein.ore) : '#4d6a80', s.size * 0.0045);
      s.root.add(probe.mesh);
      s.probes.set(spot.n, probe);
    }
  }

  function draw(now: number) {
    frame = running ? requestAnimationFrame(draw) : 0;
    const picture = read(), { width, height } = el.getBoundingClientRect(), dt = Math.min(0.1, last ? (now - last) / 1000 : 0), still = reduced.matches;
    last = now;
    if (!picture || width < 2 || height < 2) return;
    clock += dt;
    const { map } = picture;
    if (site?.id !== map.rock.id) {
      site?.dispose();
      site = build(map);
      const side = bestSide(map.spots.map((spot) => ({ way: spot.way, weight: spot.vein ? 4 : spot.state === 'nothing' ? 0.1 : spot.strength })));
      input.setAngles(side.azimuth, side.polar);
      input.setDistance(still ? 1 : 1.35);
      input.zoomTo(1);
      open = picture.inside ? 1 : 0;
      idle = 0;
      flown = picture.drones?.spots.join();
    }
    const s = site;
    hear(s, map);
    const scale = Math.min(renderer.getPixelRatio(), 2);
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) renderer.setSize(width, height, false);

    // ── Ground or glass ──
    open = still ? Number(picture.inside) : clamp(open + (picture.inside ? dt : -dt) / 1.1, 0, 1);
    s.gone.value = ease(open);
    s.ground.visible = open < 1;
    s.shell.visible = open > 0;
    s.broken.value += ((map.body === 'rubble' ? 1 : 0) - s.broken.value) * (still ? 1 : Math.min(1, dt * 2));
    s.scouts.fly(clock - s.born + 3, SHIP, still);
    s.scouts.root.visible = open < 0.05;
    s.scouts.scan.scouting.value *= 1 - open;
    for (const vein of s.veins.values()) {
      vein.root.visible = open > 0;
      vein.set(still ? 1 : ease(clamp((clock - vein.born) / 1.7, 0, 1)), clock, picture.look !== undefined && vein.sign === picture.look.n);
    }
    for (const probe of s.probes.values()) probe.mesh.visible = open > 0.3;
    s.landers.stand(picture.drones?.spots, clock, SHIP, still, (picture.drones?.share ?? 0) > 0.05 && clock - s.born < 0.5);
    s.floor.material.uniforms.time.value = still ? 0 : clock;
    const { echo } = s.landers;
    s.waves.forEach((wave, i) => {
      const n = Math.floor(i / 2), beat = echo.postBlow.value[n] - (i % 2) * 0.16;
      wave.visible = open > 0.2 && echo.postOn.value[n] > 0 && beat > 0;
      if (!wave.visible) return;
      const spots = picture.drones?.spots, up = spots && s.posts[spots[n]]?.up;
      wave.position.copy(echo.postAt.value[n]);
      if (up) wave.quaternion.setFromUnitVectors(w.set(0, 1, 0), up);
      wave.scale.setScalar(Math.max(0.01, beat * s.size * 1.35));
      wave.material.uniforms.show.value = echo.postOn.value[n] * (1 - beat) ** 1.6 * open * (i % 2 ? 0.5 : 1);
    });

    // ── The camera: to what somebody asked for, and slowly round while nobody does anything ──
    if (picture.look !== looked) {
      looked = picture.look;
      const post = looked && s.posts[looked.n];
      if (post) {
        input.turnTo(Math.atan2(post.out.x, -post.out.y) + 0.22, clamp(Math.acos(clamp(post.out.z, -1, 1)), 0.7, 1.85));
        idle = -9;
      }
    }
    // Drones that are sent while we look are seen to land.
    const sent = picture.drones?.spots.join();
    if (sent !== flown) {
      flown = sent;
      if (sent) {
        const side = bestSide(picture.drones!.spots.map((n) => ({ way: map.spots[n].way, weight: 1 })));
        input.turnTo(side.azimuth, side.polar);
        idle = -14;
      }
    }
    if (input.pressed || input.rotationGeneration !== touched) {
      touched = input.rotationGeneration;
      idle = -9;
    }
    idle += dt;
    if (idle > 0 && !still) input.setAngles(input.azimuth + dt * 0.1 * Math.min(1, idle), input.polar);
    else input.update(still ? 10 : dt);
    if (idle > 0) input.update(dt);
    const aspect = width / height, far = (s.size * 1.18) / Math.sin((FOV * Math.PI) / 360) * Math.max(1, 1.02 / aspect) * input.distance;
    shipOrbit(input.azimuth, input.polar, camera.quaternion);
    camera.position.set(0, 0, far).applyQuaternion(camera.quaternion);
    camera.aspect = aspect;
    camera.near = far * 0.02;
    camera.far = far * 6;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    wall.material.uniforms.wide.value = aspect;
    // The lamps go with whoever looks, so no sign ever lies in the dark.
    key.position.set(-0.75, 0.72, 0.62).applyQuaternion(camera.quaternion).multiplyScalar(s.size * 4);
    rim.position.set(0.9, -0.15, -0.75).applyQuaternion(camera.quaternion).multiplyScalar(s.size * 4);
    const per = (2 * Math.tan((FOV * Math.PI) / 360)) / height;
    s.scouts.shine(camera.position, per);
    s.landers.shine(camera.position, per);
    renderer.render(scene, camera);

    // ── The signs and the names of the veins, on the page ──
    const taken: { x: number; y: number }[] = [];
    const put = (id: string, at: Vector3, side: number) => {
      const mark = marks.get(id);
      if (!mark) return;
      w.copy(at).project(camera);
      const x = (w.x * 0.5 + 0.5) * width, y = (0.5 - w.y * 0.5) * height;
      mark.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      if (side >= 0.02) taken.push({ x, y });
      const behind = side < 0.02 ? 'true' : 'false';
      if (mark.dataset.behind !== behind) mark.dataset.behind = behind;
      const order = String(Math.round(500 - w.z * 400 + side * 100));
      if (mark.style.zIndex !== order) mark.style.zIndex = order;
    };
    s.posts.forEach((post, n) => {
      const stands = picture.drones?.spots.includes(n);
      v.copy(post.at).addScaledVector(post.up, s.size * (stands ? 0.16 : 0.05));
      put('s' + n, v, post.up.dot(w.copy(camera.position).sub(v).normalize()));
    });
    // Names keep clear of each other and of the signs: one that would lie on something goes under it.
    const named = [...s.veins].map(([id, vein]) => {
      w.copy(vein.label).project(camera);
      return { id, x: (w.x * 0.5 + 0.5) * width, y: (0.5 - w.y * 0.5) * height };
    }).sort((a, b) => a.y - b.y);
    named.forEach((name, i) => {
      // Under the switch at the top.
      name.y = Math.max(name.y, 48);
      for (const sign of taken) if (sign.x > name.x - 6 && sign.x < name.x + 140 && Math.abs(sign.y - name.y - 38) < 40) name.y = sign.y + 4;
      for (const other of named.slice(0, i)) if (Math.abs(other.x - name.x) < 128 && name.y - other.y < 50) name.y = other.y + 50;
    });
    // Above the row of rocks too: what would go under it moves up, and what is in its way with it.
    for (let i = named.length - 1; i >= 0; i--) {
      const name = named[i];
      name.y = Math.min(name.y, Math.max(48, height - 134));
      for (const other of named.slice(i + 1)) if (Math.abs(other.x - name.x) < 128 && other.y - name.y < 50) name.y = Math.min(name.y, other.y - 50);
      const mark = marks.get('v' + name.id);
      if (mark) mark.style.transform = 'translate(' + clamp(name.x, 0, width - 124).toFixed(1) + 'px,' + name.y.toFixed(1) + 'px)';
    }
  }
  frame = requestAnimationFrame(draw);
  return () => {
    running = false;
    cancelAnimationFrame(frame);
    input.dispose();
    site?.dispose();
    wall.geometry.dispose();
    wall.material.dispose();
    dot.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
