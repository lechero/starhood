import { Group } from 'three';
import { TAU } from '~/lib/astro/constants';
import type { HeadId, RigId } from '~/lib/uncharted/drill-types';
import { Parts, sides, type XYZ } from '../outposts/parts';
import { amber, cold, dark, hull, lamp, mint, pale, red, slate, steel, white, yellow } from './works-kit';
import { glowOf, makeRig, TOWER } from './rock-works';

// The two rigs after the first, in metres, and the heads that go down the hole.
// They stand where the kit rig stood and are run the same way, so a scene need
// not know which of them it shows. The hammer rig lifts a block and lets it
// fall. The coil rig has no string at all: steel pipe comes off a reel, over an
// arch, and straight down.

export type DrillRig = ReturnType<typeof makeRig>;
const DECK = 2.6, lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** One that is set down whole, and lit once it stands. */
function whole(root: Group, moving: Group[], run: (turn: number) => void): DrillRig {
  const glow = glowOf(root);
  root.add(...moving);
  return {
    root, run,
    raise(share) {
      root.visible = share > 0;
      for (const part of moving) part.visible = share >= 1;
      glow(share >= 1 ? 1 : 0.5);
      return TOWER * share;
    },
  };
}
/** The floor they share: pads, a deck with a rail on three sides, and lamps along its edge. */
function deck(p: Parts, w: number, d: number, out: number) {
  for (const x of sides) for (const y of sides) {
    const foot: XYZ = [x * (w / 2 + out), y * (d / 2 + out * 0.5), 0.4];
    p.disc(...foot, 2.5, 1, slate);
    p.disc(foot[0], foot[1], 1.1, 1.5, 0.6, yellow);
    p.beam([foot[0], foot[1], 1.2], [x * (w / 2 - 0.6), y * (d / 2 - 0.6), DECK + 2.4], 0.6, pale, false, true);
    p.beam([foot[0], foot[1], 1.2], [x * (w / 2 - 0.9), y * (d / 2 - 0.9), DECK + 0.4], 0.3, steel, false, true);
  }
  for (const s of sides) {
    p.box(s * (w / 4 + 0.9), 0, DECK, w / 2 - 1.8, d, 0.6, slate);
    p.box(0, s * (d / 4 + 0.9), DECK, 3.6, d / 2 - 1.8, 0.6, slate);
    p.box(s * (w / 2), 0, DECK + 1.2, 0.12, d, 0.12, yellow);
    p.box(0, s * (d / 2 + 0.05), DECK, w - 0.4, 0.1, 0.18, lamp, 0, true);
    for (let i = -2; i <= 2; i++) p.box(s * (w / 2), (i * d) / 4.4, DECK + 0.7, 0.1, 0.1, 1.1, yellow);
  }
  p.box(0, d / 2, DECK + 1.2, w, 0.12, 0.12, yellow);
  p.ring(0, 0, 0.6, 2.4, 0.5, yellow);
  p.ring(0, 0, DECK + 0.4, 1.9, 0.18, amber, true);
}

const BLOCK = [DECK + 8.4, 27] as const;
/** Twin columns with a block between them that weighs as much as a bus, where anything has a weight. */
function hammerRig(): DrillRig {
  const p = new Parts(), top = 35;
  deck(p, 15, 13, 3.2);
  for (const s of sides) {
    p.box(s * 3.2, 0, DECK + (top - DECK) / 2, 1.5, 2.6, top - DECK, hull);
    p.box(s * 2.36, 0, DECK + (top - DECK) / 2, 0.2, 1.2, top - DECK, pale);
    for (let i = 0; i < 8; i++) {
      p.box(s * 3.2, 0, DECK + 2.4 + i * 4, 1.74, 2.9, 0.44, i % 2 ? yellow : slate);
      p.box(s * 3.98, 0, DECK + 4.4 + i * 4, 0.1, 1.1, 0.34, i === 7 ? red : amber, 0, true);
    }
    // Props behind, and the rams that lift the block.
    p.beam([s * 3.2, 1.4, top - 7], [s * 6.4, 10.4, 0.6], 0.5, yellow);
    p.beam([s * 3.2, 1.4, top - 18], [s * 5.5, 8, 0.6], 0.34, steel);
    p.disc(s * 6.4, 10.6, 0.4, 1.7, 1, slate);
    p.beam([s * 3.2, -1.8, DECK + 0.4], [s * 3.2, -1.8, DECK + 15], 0.62, steel, false, true);
    p.beam([s * 3.2, -1.8, DECK + 15], [s * 3.2, -1.8, top - 3], 0.32, white, false, true);
    for (const z of [8, 17, 26]) p.beam([s * 3.2, 1.3, z], [-s * 3.2, 1.3, z + 6], 0.2, steel);
    // Lamps on the crown, looking down at the ground.
    p.box(s * 4.6, -2.2, top + 0.4, 2.2, 0.8, 1.3, slate, s * 0.25);
    p.box(s * 4.64, -2.64, top + 0.3, 1.8, 0.1, 1, lamp, s * 0.25, true);
  }
  p.box(0, 0, top + 0.5, 9.4, 4.2, 1.6, slate);
  p.box(0, 0, top + 1.6, 7.2, 2.8, 0.7, yellow);
  for (const s of sides) p.beam([s * 1.7, -1.5, top + 2.6], [s * 1.7, 1.5, top + 2.6], 1.35, steel, false, true);
  p.beam([0, 0, top + 2], [0, 0, TOWER + 3.4], 0.14, steel);
  p.sphere(0, 0, TOWER + 3.6, 0.5, 0.5, 0.5, red, true);
  // The anvil it falls on.
  p.disc(0, 0, DECK + 2.6, 1.9, 2.2, slate);
  p.disc(0, 0, DECK + 3.9, 2.3, 0.5, steel);
  // Two pumps with their stacks, and the cabin well to one side.
  for (const y of [-1.8, 3]) {
    p.box(-11.6, y, 2.5, 5, 3.6, 4, yellow);
    p.box(-11.6, y, 4.8, 5.3, 3.9, 0.5, slate);
    for (let i = 0; i < 5; i++) p.box(-13.4 + i * 0.9, y - 1.84, 2.6, 0.4, 0.1, 2.4, dark);
    p.disc(-12.8, y, 6.2, 0.42, 2.8, steel);
    p.beam([-9.2, y, 1.6], [-6, y * 0.6, DECK], 0.34, dark, false, true);
  }
  p.box(11.4, -2.6, 2.7, 3.6, 4.2, 3.8, pale);
  p.box(11.4, -2.6, 4.8, 4, 4.6, 0.4, slate);
  p.box(11.4, -4.74, 3.2, 2.8, 0.1, 1.5, cold, 0, true);
  p.box(9.56, -2.6, 3.2, 0.1, 3, 1.5, cold, 0, true);
  const root = new Group();
  root.add(p.build('Hammer rig'));
  const b = new Parts();
  b.box(0, 0, 0, 4.3, 3.4, 5.6, yellow);
  b.box(0, 0, -2.3, 4.5, 3.6, 0.9, dark);
  b.box(0, 0, 2.3, 4.5, 3.6, 0.9, slate);
  for (const s of sides) { b.box(0, s * 1.76, 0.2, 2.6, 0.1, 0.9, amber, 0, true); b.box(s * 0.8, 0, 3.4, 0.5, 1.6, 1.4, steel); }
  for (let i = 0; i < 4; i++) b.box(-1.65 + i * 1.1, -1.74, -1.2, 0.55, 0.08, 1, i % 2 ? dark : pale, 0.0);
  const block = b.build('Hammer block');
  const f = new Parts();
  f.ring(0, 0, 0, 2.6, 0.24, 0xfff0cf, true);
  f.disc(0, 0, 0.06, 2.1, 0.16, 0xffc77a, true);
  const flash = f.build('Blow');
  flash.position.z = DECK + 4.3;
  const s = new Parts();
  s.disc(0, 0, 0, 0.7, 10, steel);
  for (let i = 0; i < 9; i++) s.disc(0, 0, -4.4 + i * 1.1, 0.82, 0.16, i % 3 ? pale : yellow);
  const rod = s.build('Hammer rod');
  rod.position.z = 1.6;
  return whole(root, [block, flash, rod], (turn) => {
    const beat = (((turn / 9) % 1) + 1) % 1, up = beat < 0.74 ? beat / 0.74 : 1 - ((beat - 0.74) / 0.26) ** 2;
    block.position.z = lerp(BLOCK[0], BLOCK[1], up * up * (3 - 2 * up));
    const hit = beat < 0.16 ? 1 - beat / 0.16 : 0;
    flash.scale.set(1 + 0.5 * (1 - hit), 1 + 0.5 * (1 - hit), 1);
    flash.visible = hit > 0;
    rod.position.z = 1.6 - 0.5 * hit;
    rod.rotation.z = turn * 0.06;
  });
}

/** Where the reel stands, and how far its pipe lies from the axle. */
const REEL = { x: -16.5, z: 10.2, r: 6.6 }, INJECTOR = 20;
function coilRig(): DrillRig {
  const p = new Parts();
  deck(p, 13, 13, 2.4);
  // A short, heavy frame: nothing has to be lifted here, only pushed.
  for (const x of sides) for (const y of sides) {
    p.beam([x * 5.2, y * 5, DECK], [x * 2.6, y * 2.4, INJECTOR - 3], 0.55, yellow, false, true);
    p.box(x * 2.9, y * 2.7, INJECTOR - 3.2, 0.9, 0.9, 0.9, slate);
  }
  for (const s of sides) {
    p.beam([-4.5, s * 4.2, 8], [4.5, s * 4.2, 8], 0.24, steel);
    p.beam([s * 4.5, -4.2, 8], [s * 4.5, 4.2, 8], 0.24, steel);
    p.beam([-4.9, s * 4.6, 4.6], [3.6, s * 3.5, 13], 0.18, steel);
    p.beam([s * 4.9, -4.6, 4.6], [s * 3.6, 3.5, 13], 0.18, steel);
  }
  // The injector: two endless chains that hold the pipe and push.
  p.box(0, 0, INJECTOR - 2.8, 6.6, 6, 0.6, slate);
  for (const s of sides) {
    p.box(s * 1.9, 0, INJECTOR, 1.7, 3.4, 5.2, hull);
    p.box(s * 1.9, -1.76, INJECTOR, 1.1, 0.1, 4.2, 0x6a4a1c, 0, true);
    p.box(s * 3.1, 0, INJECTOR, 0.8, 2.4, 3.4, yellow);
    for (const z of sides) p.beam([s * 1.9, -1.9, INJECTOR + z * 2.1], [s * 1.9, 1.9, INJECTOR + z * 2.1], 0.9, steel, false, true);
  }
  // The arch, with the pipe on its rollers.
  const arch: XYZ[] = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * 2.1;
    return [-8.4 + 8.4 * Math.cos(a), 0, INJECTOR + 4.6 + 8.4 * Math.sin(a)];
  });
  const from: XYZ = [REEL.x + 0.6, 0, REEL.z + REEL.r - 0.4];
  arch.push(from);
  for (const [i, at] of arch.slice(1).entries()) {
    const last = arch[i];
    p.beam(last, at, 0.36, 0xbfd0dd, false, true);
    if (i > 11) continue;
    for (const y of sides) p.beam([last[0], y * 0.9, last[2] - 0.7], [at[0], y * 0.9, at[2] - 0.7], 0.2, yellow);
    p.beam([at[0], -1.1, at[2] - 0.7], [at[0], 1.1, at[2] - 0.7], 0.3, steel, false, true);
    if (i % 3 === 1) p.sphere(at[0], -1.1, at[2] - 0.7, 0.28, 0.28, 0.28, mint, true);
  }
  p.beam([-2.6, 0, INJECTOR + 2], [-8.4, 0, INJECTOR + 12], 0.34, yellow);
  p.beam([-2.6, 0, INJECTOR - 2], [-13.4, 0, INJECTOR + 10.4], 0.3, steel);
  p.beam([0, 2.6, INJECTOR], [0, 2.6, TOWER - 1], 0.2, steel);
  p.sphere(0, 2.6, TOWER - 0.6, 0.5, 0.5, 0.5, red, true);
  for (const s of sides) { p.box(s * 2.8, -3.2, INJECTOR - 3.4, 1.8, 0.6, 1.1, slate); p.box(s * 2.8, -3.54, INJECTOR - 3.5, 1.5, 0.1, 0.8, lamp, 0, true); }
  // The cradle the reel turns in, on a skid of its own.
  for (const y of sides) {
    for (const s of sides) p.beam([REEL.x + s * 6.4, y * 5, 1], [REEL.x, y * 5, REEL.z], 0.6, yellow);
    p.box(REEL.x, y * 5, 1, 15, 1.2, 1, slate);
    p.disc(REEL.x, y * 5, 0.2, 2.4, 0.8, slate);
    p.box(REEL.x, y * 5, REEL.z, 2, 1, 2, slate);
    p.box(REEL.x, y * 5.56, REEL.z, 0.9, 0.1, 0.9, mint, 0, true);
  }
  for (const s of sides) p.box(REEL.x + s * 6.8, 0, 1, 1.2, 10.4, 0.8, steel);
  // Whoever runs it sits in the warm.
  p.box(12, -1, 2.9, 5, 6, 4.4, pale);
  p.box(12, -1, 5.3, 5.5, 6.5, 0.5, slate);
  p.box(12, -4.04, 3.5, 4, 0.1, 1.8, cold, 0, true);
  p.box(9.46, -1, 3.5, 0.1, 4.6, 1.8, cold, 0, true);
  p.beam([9.4, 1, 1.2], [6, 1, DECK], 0.3, dark, false, true);
  const root = new Group();
  root.add(p.build('Coil rig'));
  const q = new Parts();
  for (const y of sides) {
    for (let i = 0; i < 24; i++) {
      const a = (TAU * i) / 24, b = (TAU * (i + 1)) / 24, at = (r: number, k: number): XYZ => [Math.cos(k) * r, y * 3.9, Math.sin(k) * r];
      q.beam(at(8.3, a), at(8.3, b), 0.34, yellow, false, true);
      if (i % 3 === 0) q.beam([Math.cos(a), y * 3.9, Math.sin(a)], at(8.3, a), 0.26, steel);
      if (i % 6 === 0) q.beam(at(7.5, a), at(8, a), 0.34, amber, true);
    }
    q.beam([0, y * 3.4, 0], [0, y * 4.6, 0], 1.5, slate, false, true);
  }
  // Lap beside lap of pipe.
  for (let i = 0; i < 9; i++) q.beam([0, -3.5 + i * 0.78, 0], [0, -2.78 + i * 0.78, 0], REEL.r - (i % 2) * 0.24, i % 2 ? 0x9fb2c0 : 0xc4d3de, false, true);
  const reel = q.build('Reel');
  reel.position.set(REEL.x, 0, REEL.z);
  const s = new Parts();
  s.disc(0, 0, INJECTOR / 2 - 0.5, 0.38, INJECTOR + 7, 0xbfd0dd);
  const pipe = s.build('Coil pipe');
  const g = new Parts();
  for (const x of sides) for (let i = 0; i < 4; i++) g.box(x * 1.9, -1.84, i * 1.1, 1, 0.1, 0.44, i % 2 ? amber : lamp, 0, true);
  const grips = g.build('Injector grips');
  return whole(root, [reel, pipe, grips], (turn) => {
    reel.rotation.y = turn * 0.045;
    grips.position.z = INJECTOR - 1.4 - ((((turn * 0.3) % 1.1) + 1.1) % 1.1);
  });
}
/** The rig that stands on a claim. */
export const makeDrillRig = (rig?: RigId): DrillRig => (rig === 'hammer' ? hammerRig() : rig === 'coil' ? coilRig() : makeRig());

/** The head at the end of the string, pointing down, about two metres wide. */
export function makeHead(id: HeadId): Group {
  const p = new Parts();
  p.disc(0, 0, 2.5, 0.72, 2, steel);
  p.disc(0, 0, 1.5, 1.02, 0.5, slate);
  if (id === 'plain') {
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3, x = Math.cos(a) * 0.55, y = Math.sin(a) * 0.55;
      p.sphere(x, y, 0.55, 0.72, 0.72, 0.85, 0x9aa7b3);
      for (let k = 0; k < 9; k++) { const b = a + (k % 3) * 0.7 - 0.7, r = 0.66; p.box(x + Math.cos(b) * r, y + Math.sin(b) * r, 0.1 + Math.floor(k / 3) * 0.42, 0.24, 0.24, 0.22, pale, b); }
    }
  } else if (id === 'diamond') {
    p.disc(0, 0, 0.7, 1.26, 1.2, 0x56616c);
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12;
      p.radial(0, 0, 0.35, 1.2, a, 0.44, 0.34, 1.5, i % 2 ? 0xbfefff : 0x7f8d99);
      p.radial(0, 0, -0.42, 1.06, a, 0.34, 0.24, 0.22, 0xe6fbff, true);
    }
    p.ring(0, 0, 1.24, 1.3, 0.12, 0x8feaff, true);
  } else if (id === 'hot') {
    p.sphere(0, 0, 0.5, 1.22, 1.22, 1.4, 0x4a2418);
    for (const [z, r] of [[1.1, 1.14], [0.6, 1.3], [0.1, 1.24], [-0.4, 0.96]]) p.ring(0, 0, z, r, 0.15, 0xff6a2c, true);
    p.sphere(0, 0, -0.7, 0.5, 0.5, 0.5, 0xffc07a, true);
  } else {
    p.disc(0, 0, 0.5, 0.42, 3, steel);
    for (let i = 0; i < 44; i++) { const a = i * 0.42, z = 1.9 - i * 0.07; p.radial(0, 0, z, 0.84, a, 1.06, 0.5, 0.12, i % 11 ? yellow : pale); }
    for (const s of sides) p.box(s * 0.9, 0, -1.3, 0.5, 0.3, 0.7, pale);
  }
  return p.build('Head ' + id);
}
