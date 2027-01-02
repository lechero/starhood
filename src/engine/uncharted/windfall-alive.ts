import { BufferAttribute, BufferGeometry, Color, Group, Mesh, type Material } from 'three';
import { HullBuilder } from '../aurora/mesh';
import { amber, green, ice, red, silver, slate, white } from '../classes/kit';
import { magpieRadiator } from '../classes/magpie';
import { beats, liveLamps, type Beat } from './live-lamps';

// The small things on Windfall that never stand still: the lights on her tips
// and at the top of her mast flash, and under that light the bar of her radar
// goes round. Two draws, and nobody asks for a frame because of them.

const mast = 171.5, { cant, span } = magpieRadiator;
const tips = [21.5 + span * Math.cos(cant), 7.9 + span * Math.sin(cant)] as const;
/** Where a lamp burns, how large it is, and how. It closes over the one her class has there. */
const lamps: [s: number, y: number, z: number, size: number, tone: number, beat: Beat, turn: number][] = [
  [40, tips[0], tips[1], 1.36, red, 'beacon', 0],
  [40, -tips[0], tips[1], 1.36, green, 'beacon', 0.5],
  [mast, 0, 29, 0.96, amber, 'beacon', 0.25],
];
function lampShape() {
  const xyz: number[] = [], rgb: number[] = [], beat: number[] = [], index: number[] = [], tone = new Color();
  for (const [s, y, z, size, color, how, turn] of lamps) {
    const first = beat.length, r = size / 2;
    tone.set(color).multiplyScalar(1.5);
    for (let i = 0; i < 8; i++) {
      xyz.push(s - 120 + (i & 1 ? r : -r), y + (i & 2 ? r : -r), z + (i & 4 ? r : -r));
      rgb.push(tone.r, tone.g, tone.b);
      beat.push(beats[how] + turn * 0.98);
    }
    for (const [a, b, c, d] of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) index.push(first + a, first + b, first + c, first + a, first + c, first + d);
  }
  const g = new BufferGeometry();
  for (const [name, list, size] of [['position', xyz, 3], ['color', rgb, 3], ['beat', beat, 1]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  g.setIndex(index);
  return g;
}
/** The bar of her radar, about its own axle. */
function barShape() {
  const b = new HullBuilder();
  b.box(0, 0, 0, 1.5, 1.5, 1.3, slate);
  b.box(0.5, 0, 0.1, 0.5, 8.4, 0.9, white);
  b.box(0.78, 0, 0.1, 0.1, 7.6, 0.5, slate);
  b.box(-0.7, 0, 0.1, 0.9, 2.2, 0.7, silver);
  for (const y of [-3.9, 3.9]) b.box(0.5, y, 0.1, 0.6, 0.3, 1, ice, 0.9);
  return b.geometry();
}
export function windfallAlive(paint: Material) {
  const root = new Group(), { material, uniforms } = liveLamps(), lights = new Mesh(lampShape(), material), bar = new Mesh(barShape(), paint);
  root.name = 'Lights and radar';
  lights.name = 'Flashing lights';
  bar.name = 'Radar bar';
  bar.position.set(mast - 120, 0, 24.5);
  root.add(lights, bar);
  return {
    root,
    tick(dt: number, still = false) {
      uniforms.calm.value = Number(still);
      if (still) return;
      uniforms.clock.value = (uniforms.clock.value + dt) % 2000;
      bar.rotation.z = (bar.rotation.z + dt * 1.1) % (Math.PI * 2);
    },
    dispose() {
      for (const mesh of [lights, bar]) mesh.geometry.dispose();
      material.dispose();
    },
  };
}
