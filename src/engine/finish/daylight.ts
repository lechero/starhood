import {
  BackSide,
  DirectionalLight,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';

// Sunlight in space, for one ship. The sun keeps to the shoulder of whoever
// looks, so a ship turns in the light and is never seen from her dark side.

/** A phone or a tablet. It gets a smaller shadow and fewer things on a hull. */
export const handheld = () => matchMedia('(pointer: coarse)').matches;

export function daylight(renderer: WebGLRenderer, scene: Scene) {
  const sky = new Scene();
  const dome = new Mesh(
    new SphereGeometry(10, 48, 32),
    new ShaderMaterial({
      side: BackSide,
      vertexShader:
        'varying vec3 d; void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;
        void main(){
          // Black, with the wide blue light of a planet below and a band of stars above.
          vec3 n=normalize(d);
          vec3 c=vec3(.050,.058,.075);
          float world=smoothstep(-.18,-.75,n.y+.35*n.x);
          c+=vec3(.20,.29,.44)*world*1.3;
          c+=vec3(.5,.72,1.)*exp(-pow((n.y+.35*n.x+.3)*7.,2.))*.42;
          c+=vec3(.36,.31,.27)*exp(-pow((n.y-.55-.4*n.x)*3.4,2.))*.35;
          float sun=max(0.,dot(n,normalize(vec3(.6,.66,.48))));
          c+=vec3(1.,.93,.82)*(9.*smoothstep(.985,.995,sun)+.55*pow(sun,14.));
          float back=max(0.,dot(n,normalize(vec3(-.8,.25,-.55))));
          c+=vec3(.5,.66,1.)*1.5*pow(back,18.);
          gl_FragColor=vec4(c,1.);
        }`,
    }),
  );
  sky.add(dome);
  const maker = new PMREMGenerator(renderer),
    around = maker.fromScene(sky, 0.01);
  maker.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  scene.environment = around.texture;
  scene.environmentIntensity = 1.75;

  // Both in the space of the camera: over the right shoulder, and from behind on the left.
  const over = new Vector3(0.6, 0.66, 0.48).normalize(),
    behind = new Vector3(-0.8, 0.25, -0.55).normalize();
  const sun = new DirectionalLight(0xfff0dc, 10),
    back = new DirectionalLight(0x9fc4ff, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(handheld() ? 1536 : 4096);
  sun.shadow.radius = 2.2;
  scene.add(sun, sun.target, back, back.target);
  const turn = new Quaternion(),
    way = new Vector3();

  return {
    /** Lights what is within `reach` of `middle` and draws the scene. */
    render(camera: PerspectiveCamera, middle: Vector3, reach: number) {
      way.copy(over).applyQuaternion(camera.quaternion);
      sun.target.position.copy(middle);
      sun.position.copy(middle).addScaledVector(way, reach * 2);
      back.target.position.copy(middle);
      back.position.copy(middle).addScaledVector(way.copy(behind).applyQuaternion(camera.quaternion), reach);
      const c = sun.shadow.camera;
      c.left = c.bottom = -reach;
      c.right = c.top = reach;
      c.near = 0.5 * reach;
      c.far = 3.5 * reach;
      c.updateProjectionMatrix();
      sun.shadow.normalBias = reach / 900;
      sun.shadow.bias = -0.0002;
      scene.environmentRotation.setFromQuaternion(turn.copy(camera.quaternion));
      const { toneMapping, toneMappingExposure } = renderer,
        { enabled, type } = renderer.shadowMap;
      renderer.toneMapping = NeutralToneMapping;
      renderer.toneMappingExposure = 1.35;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = PCFShadowMap;
      renderer.render(scene, camera);
      renderer.toneMapping = toneMapping;
      renderer.toneMappingExposure = toneMappingExposure;
      renderer.shadowMap.enabled = enabled;
      renderer.shadowMap.type = type;
    },
    dispose() {
      around.dispose();
      sun.dispose();
    },
  };
}
