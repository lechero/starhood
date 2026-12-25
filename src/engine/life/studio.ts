import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  NoToneMapping,
  PCFShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';

// The room every living figure stands in: soft boxes that show in the eyes, a
// key light with a shadow, a cool light from behind, and a floor.

/** Light from all sides, painted into a small room that is never seen itself. */
function softboxes() {
  const room = new Scene();
  const walls = new Mesh(
    new SphereGeometry(20, 32, 20),
    new ShaderMaterial({
      side: BackSide,
      vertexShader:
        'varying vec3 p; void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p; void main(){
        vec3 low=vec3(.05,.045,.042),mid=vec3(.1,.12,.15),high=vec3(.3,.36,.44);
        vec3 c=mix(low,mid,smoothstep(-.5,.1,p.y)); c=mix(c,high,smoothstep(.1,1.,p.y));
        gl_FragColor=vec4(c,1.);}`,
    }),
  );
  room.add(walls);
  const lamp = (at: [number, number, number], w: number, h: number, color: number, power: number) => {
    const box = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }),
    );
    box.position.set(...at);
    box.lookAt(0, 0, 0);
    room.add(box);
  };
  lamp([7, 6, 8], 5, 7, 0xfff1df, 9);
  lamp([-9, 2, 5], 3, 9, 0xcfe2ff, 3.2);
  lamp([-5, 5, -9], 4, 8, 0xbfd8ff, 7);
  lamp([8, 1, -8], 2, 8, 0xffe2c4, 4);
  return {
    room,
    dispose: () =>
      room.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as MeshBasicMaterial).dispose();
        }
      }),
  };
}

export function studio(renderer: WebGLRenderer) {
  const scene = new Scene();
  const boxes = softboxes(),
    pmrem = new PMREMGenerator(renderer),
    around = pmrem.fromScene(boxes.room, 0.02);
  boxes.dispose();
  pmrem.dispose();
  scene.environment = around.texture;
  scene.environmentIntensity = 0.55;

  const key = new DirectionalLight(0xfff0dd, 3.9),
    rim = new DirectionalLight(0xbdd6ff, 2),
    side = new DirectionalLight(0xffd9b8, 0.7);
  const from = new Vector3(0.62, 0.86, 0.95).normalize();
  rim.position.set(-0.8, 0.42, -1.1);
  side.position.set(1.2, 0.3, -0.7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 4;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  scene.add(key, key.target, rim, side);

  const back = new Mesh(
    new SphereGeometry(30, 32, 20),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec4 p; void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);p=gl_Position;}',
      fragmentShader: `varying vec4 p; void main(){
        vec2 q=p.xy/p.w; float r=length(q*vec2(.8,1.)-vec2(0.,.12));
        vec3 c=mix(vec3(.030,.042,.055),vec3(.0045,.0065,.0095),smoothstep(0.,1.25,r));
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/420.;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  back.renderOrder = -1;
  const floor = new Mesh(
    new CircleGeometry(4.6, 72).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({
      color: 0x1a2027,
      roughness: 0.96,
      metalness: 0,
      transparent: true,
      envMapIntensity: 0.3,
    }),
  );
  floor.receiveShadow = true;
  floor.material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor=position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float far=length(vFloor);
        // A ring every half meter.
        float ring=abs(fract(far*2.+.5)-.5)/2.,w=fwidth(far);
        diffuseColor.rgb*=1.+.75*(1.-smoothstep(.0015,.0015+w*1.6,ring))*step(.2,far);
        diffuseColor.a=.92*(1.-smoothstep(.7,2.6,far));`,
      );
  };
  scene.add(back, floor);

  // A pole with a mark for every 10 cm.
  const ticks: number[] = [];
  const pole = new LineSegments(
    new BufferGeometry(),
    new LineBasicMaterial({ color: 0x8fa5b8, transparent: true, opacity: 0.55 }),
  );
  const post = new Mesh(
    new BoxGeometry(0.004, 1, 0.004),
    new MeshStandardMaterial({ color: 0x8fa5b8, roughness: 0.5 }),
  );
  scene.add(pole, post);
  /** Stands the pole at `x`, as high as the tallest one here. */
  function measure(x: number, tall: number) {
    const top = Math.ceil(tall * 10 + 0.5) / 10;
    ticks.length = 0;
    for (let i = 0; i <= Math.round(top * 10); i++) {
      const long = i % 10 === 0 ? 0.1 : i % 5 === 0 ? 0.06 : 0.03;
      ticks.push(x, i / 10, -0.1, x + long, i / 10, -0.1);
    }
    pole.geometry.setAttribute('position', new Float32BufferAttribute(ticks, 3));
    post.position.set(x, top / 2, -0.1);
    post.scale.y = top;
  }
  /** Puts the light and its shadow round a box of this size. */
  function light(middle: Vector3, reach: number) {
    key.position.copy(middle).addScaledVector(from, 6);
    key.target.position.copy(middle);
    const c = key.shadow.camera;
    c.left = c.bottom = -reach;
    c.right = c.top = reach;
    c.near = 6 - 2.2 * reach;
    c.far = 6 + 2.2 * reach;
    c.updateProjectionMatrix();
  }
  const eyeward = { value: new Vector3() };
  return {
    scene,
    /** Toward the key light, in the space of the camera. */
    key: eyeward,
    measure,
    light,
    /** Without the room only the figure is left, on nothing. */
    room(shown: boolean) {
      back.visible = floor.visible = shown;
    },
    ruler(shown: boolean) {
      pole.visible = post.visible = shown;
    },
    render(camera: PerspectiveCamera) {
      eyeward.value.copy(from).transformDirection(camera.matrixWorldInverse);
      back.position.copy(camera.position);
      // The other pictures of the encyclopedia mix their own colors.
      const { toneMapping, toneMappingExposure } = renderer,
        { enabled, type } = renderer.shadowMap;
      renderer.toneMapping = NeutralToneMapping;
      renderer.toneMappingExposure = 1.3;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = PCFShadowMap;
      renderer.render(scene, camera);
      renderer.toneMapping = toneMapping ?? NoToneMapping;
      renderer.toneMappingExposure = toneMappingExposure;
      renderer.shadowMap.enabled = enabled;
      renderer.shadowMap.type = type;
    },
    dispose() {
      around.dispose();
      key.dispose();
      for (const o of [back, floor, pole, post]) {
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
