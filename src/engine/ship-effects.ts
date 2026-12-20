import {
  AdditiveBlending,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Sprite,
  type SpriteMaterial,
  Vector3,
} from 'three';
import type { Course } from '../lib/flight/navigation';
import { flipProgress, flipShot } from './ship-transit';

// A local reference plane parallel to the J2000 ecliptic. XY stays fixed in
// space when the hull rolls, or the observer moves around it.
export function eclipticGrid() {
  const grid = new Mesh(
    new PlaneGeometry(14, 14),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { opacity: { value: 0 } },
      vertexShader: `
      varying vec2 plane;
      void main(){
        plane=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec2 plane;
      uniform float opacity;
      float grid(vec2 p) {
        vec2 w=max(fwidth(p),vec2(.0001));
        vec2 d=abs(fract(p+.5)-.5)/w;
        return (1.-smoothstep(.0,1.,min(d.x,d.y)))*(1.-smoothstep(.12,.65,max(w.x,w.y)));
      }
      void main(){
        vec2 d=abs(plane)/max(fwidth(plane),vec2(.0001));
        float a=.19*grid(plane*8.)+.31*grid(plane*2.);
        vec3 color=vec3(.27,.69,.96)*a;
        color+=vec3(.13,.74,.98)*(1.-smoothstep(.1,1.3,d.x));
        color+=vec3(.97,.54,.24)*(1.-smoothstep(.1,1.3,d.y));
        gl_FragColor=vec4(color,opacity*(1.-smoothstep(.42,4.7,length(plane))));
      }
    `,
    }),
  );
  grid.position.z = -0.16;
  return grid;
}

// The bow and stern exhaust in opposite directions and swap sides to
// arrest the rotation. The visual jets never change the planned trajectory.
export function maneuverJets(ship: Group, light: SpriteMaterial) {
  const group = new Group();
  ship.add(group);
  const cone = new ConeGeometry(1, 1, 12);
  for (const sign of [-1, 1]) {
    const nozzle = new Group();
    nozzle.position.x = sign * 78;
    for (const core of [true, false]) {
      const flame = new Mesh(
        cone,
        new MeshBasicMaterial({
          color: core ? 0xe0fbff : 0x42caff,
          transparent: true,
          opacity: core ? 0.95 : 0.5,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      );
      flame.scale.set(core ? 1.4 : 3.2, core ? 20 : 32, core ? 1.4 : 3.2);
      flame.position.y = flame.scale.y / 2;
      nozzle.add(flame);
    }
    const glow = new Sprite(light);
    glow.scale.setScalar(28);
    glow.position.y = 4;
    nozzle.add(glow);
    group.add(nozzle);
  }
  const direction = new Vector3(),
    nose = new Vector3(1, 0, 0),
    jet = new Vector3(0, 1, 0);
  const inverse = new Quaternion();
  const beam = new Vector3();
  return (course: Course | undefined | null, t: number, gain: number, lateral: number) => {
    // During the terminal translation both thrusters fire toward the
    // station, cancelling the approach without applying a turning moment.
    if (lateral > 0) {
      group.visible = true;
      for (const nozzle of group.children) {
        nozzle.quaternion.identity();
        nozzle.position.y = nozzle.position.x > 0 ? 9 : 41;
        nozzle.position.z = 0;
        nozzle.scale.setScalar(lateral);
      }
      return;
    }
    const progress = course ? flipProgress(course, t) : 0;
    group.visible = !!course && progress > 0 && progress < 1 && gain > 0;
    if (!group.visible || !course) return;
    const turn = flipShot(course);
    const pulse = Math.sin(progress * Math.PI * 2);
    direction.copy(turn.axis).applyQuaternion(inverse.copy(ship.quaternion).invert());
    direction
      .crossVectors(nose, direction)
      .normalize()
      .multiplyScalar(Math.sign(pulse) || 1);
    const power = Math.abs(pulse) * gain * Math.min(1, turn.angle / 45);
    for (const nozzle of group.children) {
      beam.copy(direction).multiplyScalar(Math.sign(nozzle.position.x));
      nozzle.quaternion.setFromUnitVectors(jet, beam);
      const offset = nozzle.position.x > 0 ? 9 : 11 + 30 * beam.y ** 2;
      nozzle.position.y = beam.y * offset;
      nozzle.position.z = beam.z * offset;
      nozzle.scale.set(Math.sqrt(power), power, Math.sqrt(power));
    }
  };
}
