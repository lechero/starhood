import {
  AdditiveBlending,
  CylinderGeometry,
  MathUtils,
  InstancedMesh,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { breadth, plating, section } from './aurora/shell';
import type { DriveLook } from './player-hull';
import type { ShipMotion } from './ship-transit';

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

// Fixed reaction-control packs. Fore and aft ports share a transverse
// force for translation, or fire opposing ports to apply a pure couple.
// Each nozzle is let into the plating where its axis leaves the hull, so
// the positions follow the skin: equal stations fore and aft keep a
// translation free of any turning moment.
const station = 78,
  seat = 0.9;
export const outlets = [-1, 1].flatMap((end) =>
  [-1, 1].flatMap((side) => {
    const aft = end < 0,
      x = station * end;
    const flank = section(x).belt + 0.9,
      rail = aft ? 28 : 6;
    // The axial pair looks out of the stern above the drives and out of
    // the bow beside the stem.
    const y = aft ? 6 : 3,
      tip = end * 117,
      z = (plating(tip, y) + plating(tip, y, true)) / 2;
    let face = end * 118;
    while (breadth(face, z) < y) face -= end * 0.05;
    return [
      { end, side: end, axial: true, vertical: false, position: [face - end * seat, side * y, z] },
      { end, side, axial: false, vertical: false, position: [x, side * (breadth(x, flank) - seat), flank] },
      ...[-1, 1].map((row) => ({
        end,
        side,
        axial: false,
        vertical: true,
        position: [x, row * rail, plating(x, rail, side < 0) - side * seat],
      })),
    ];
  }),
);

export function gasDemand(motion: ShipMotion, nozzle: (typeof outlets)[number]) {
  const { end, side, vertical } = nozzle;
  if (nozzle.axial) return Math.max(0, side * (motion.jets?.[0] ?? 0)) * 0.5;
  // Opposite vertical forces on port/starboard form a roll couple.
  // Sum before selecting a nozzle so translation and rotation coexist.
  const roll = Math.sign(nozzle.position[1]) * motion.rollTorque;
  const exhaust = vertical
    ? (motion.jets?.[2] ?? 0) - end * motion.pitchTorque - roll
    : (motion.jets?.[1] ?? motion.translation) - end * motion.yawTorque;
  return Math.max(0, side * exhaust) * (vertical ? 0.5 : 1);
}

// A camera-facing section through the expanding jet. The mouth stays
// attached to the nozzle. Density waves travel out and dissipate with range.
export function plumeMaterial(drive = false) {
  return new ShaderMaterial({
    defines: drive ? { DRIVE: 1 } : {},
    uniforms: {
      power: { value: 0 },
      phase: { value: 0 },
      reach: { value: 0 },
      // Half its width at the bell, how fast it grows wider, and its two colours.
      mouth: { value: 6 },
      flare: { value: 0.14 },
      sheathInk: { value: new Vector3(0.09, 0.58, 1) },
      coreInk: { value: new Vector3(0.92, 1, 1) },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: `
      uniform float power,reach,mouth,flare;
      varying vec2 coord;
      void main(){
        coord=vec2(uv.x*2.-1.,uv.y);
        vec3 axis=mat3(modelViewMatrix)*vec3(0.,1.,0.);
        vec3 center=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;
        vec3 transverse=cross(axis,center);
        vec3 across=length(transverse)>.00001 ? normalize(transverse) : vec3(1.,0.,0.);
        #ifdef DRIVE
          float extent=reach*power;
          float width=mouth*sqrt(power)+uv.y*extent*flare;
        #else
          float extent=14.+70.*sqrt(power);
          float width=3.1+uv.y*extent*.31;
        #endif
        vec3 view=center+axis*uv.y*extent+across*length(axis)*coord.x*width;
        gl_Position=projectionMatrix*vec4(view,1.);
      }`,
    fragmentShader: `
      uniform float power,phase;
      uniform vec3 sheathInk,coreInk;
      varying vec2 coord;
      void main(){
        float t=coord.y;
        float wave=sin(22.*t-6.28318*phase);
        #ifdef DRIVE
        // A hot, collimated core and a diffuse blue exhaust sheath.
        float x=coord.x+.03*wave*t;
        float width=.38-.26*t+.035*wave;
        float core=exp(-2.*x*x/(width*width))*(1.-smoothstep(.05,.83,t));
        float sheath=exp(-5.*x*x)*(1.-smoothstep(.0,1.,t))*(.74+.09*wave);
        vec3 emission=sheathInk*sheath+coreInk*core;
        gl_FragColor=vec4(emission,power);
        #else
        float x=coord.x+.065*t*wave;
        float cloud=.84+.18*wave+.10*sin(39.*t+9.*x-10.*phase);
        cloud+=.09*sin(49.*x+50.*t-11.*phase)*smoothstep(.15,.55,t);
        float feather=exp(-5.*x*x)*(1.-smoothstep(.76,1.,abs(coord.x)));
        float density=feather*pow(1.-t,1.5)*cloud;
        float core=exp(-13.*x*x-6.*t);
        vec3 color=mix(vec3(.59,.82,1.),vec3(.95,1.,1.),core);
        gl_FragColor=vec4(color,(density*1.22+core)*sqrt(power));
        #endif
      }`,
  });
}

export function maneuverJets(ship: Group, engines: number[]) {
  const socket = new InstancedMesh(
    new CylinderGeometry(1.17, 1.77, 2.4, 10),
    new MeshBasicMaterial({ color: 0x566879 }),
    outlets.length,
  );
  const lip = new InstancedMesh(
    new CylinderGeometry(1.16, 1.32, 0.6, 16),
    new MeshBasicMaterial({ color: 0x8296ae }),
    outlets.length,
  );
  const bore = new InstancedMesh(
    new CylinderGeometry(0.9, 0.95, 0.2, 16),
    new MeshBasicMaterial({ color: 0x09121e }),
    outlets.length,
  );
  const hardware = [socket, lip, bore];
  ship.add(...hardware);
  const plume = new PlaneGeometry(1, 1, 1, 22);
  const main = plumeMaterial(true);
  const drives = new Group();
  for (const y of engines) {
    const exhaust = new Mesh(plume, main);
    exhaust.position.set(-118, y, 0);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.frustumCulled = false;
    drives.add(exhaust);
  }
  ship.add(drives);
  const axis = new Vector3(0, 1, 0),
    direction = new Vector3();
  const gas = outlets.map((nozzle, i) => {
    const mesh = new Mesh(plume, plumeMaterial());
    mesh.frustumCulled = false;
    const { side, vertical, position } = nozzle;
    if (nozzle.axial) direction.set(side, 0, 0);
    else direction.set(0, vertical ? 0 : side, vertical ? side : 0);
    mesh.quaternion.setFromUnitVectors(axis, direction);
    const anchor = new Vector3().fromArray(position);
    for (const [j, offset] of [0, 1.18, 1.5].entries()) {
      mesh.position.copy(anchor).addScaledVector(direction, offset);
      mesh.updateMatrix();
      hardware[j].setMatrixAt(i, mesh.matrix);
    }
    mesh.position.copy(anchor).addScaledVector(direction, 1.64);
    ship.add(mesh);
    return mesh;
  });
  let long = 1;
  const built = { at: engines, sheath: [0.09, 0.58, 1], core: [0.92, 1, 1], mouth: 6, flare: 0.14, reach: 1 } as const;
  return {
    /** Burn as an engine of her own does. Nothing: as she was built to. */
    burnAs(look?: DriveLook) {
      const { at, sheath, core, mouth, flare, reach } = look ?? built,
        u = main.uniforms;
      u.sheathInk.value.fromArray(sheath);
      u.coreInk.value.fromArray(core);
      u.mouth.value = mouth;
      u.flare.value = flare;
      long = reach;
      for (const [i, exhaust] of drives.children.entries()) {
        exhaust.visible = i < at.length;
        exhaust.position.y = at[i] ?? 0;
      }
    },
    fire(motion: ShipMotion, gain: number, reach: number, reduced: boolean) {
      drives.visible = motion.drive > 0.001;
      const burnPhase = reduced ? 0 : motion.drivePhase * 12;
      main.uniforms.power.value = motion.drive;
      main.uniforms.phase.value = burnPhase;
      main.uniforms.reach.value = long * reach * (1 + 0.035 * Math.sin(burnPhase * 2 * Math.PI));
      const phase = motion.pulse;
      const puff = reduced ? 1 : 0.34 + 0.66 * MathUtils.smoothstep(Math.sin(phase * Math.PI * 2), -0.9, 0.53);
      for (const [i, mesh] of gas.entries()) {
        const power = Math.min(1, gasDemand(motion, outlets[i])) * puff * gain;
        mesh.visible = power > 0.003;
        mesh.material.uniforms.power.value = power;
        mesh.material.uniforms.phase.value = reduced ? 0 : phase;
      }
    },
    dispose() {
      for (const pack of hardware) pack.dispose();
    },
  };
}
