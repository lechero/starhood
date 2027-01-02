import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { at, coat, paint, type Ctx, type Place } from '../kit';
import { facing } from './barracuda-ii-form';
import { black } from './barracuda-ii-paint';

// Her stern: one drive in a shroud with a toothed lip, and four fins that hold
// antennas and thrusters. There is nothing here to steer by.

const round = (n: number, r: number | ((i: number) => number), s: number | ((i: number) => number)): Vec3[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n,
      d = typeof r === 'number' ? r : r(i);
    return [at(typeof s === 'number' ? s : s(i)), d * Math.cos(a), -d * Math.sin(a)];
  });

/** The ring that hides the glow. Its after edge has teeth, so that it gives a radar no line to find. */
function shroud(c: Ctx) {
  const teeth = 16,
    n = teeth * (c.fine ? 6 : 2);
  const tooth = (i: number) => Math.abs((((i * teeth) / n) % 1) - 0.5) * 2;
  const lip = (i: number) => 2.4 + 4 * tooth(i);
  // Both walls run straight to the teeth, so that they bend no light.
  const out = (s: number) => 11.2 + 0.1 * (s - 2.4),
    into = (s: number) => 10.75 + 0.03 * (s - 2.4);
  const outer = [
    [32.4, 10.5],
    [32.9, 10.9],
    [32.5, 11.4],
    [30.8, 12],
    [27, 12.55],
    [22, 12.7],
    [16, out(16)],
    [9, out(9)],
  ];
  const inner = [
    [9, into(9)],
    [16, into(16)],
    [25, 10.9],
    [30, 10.55],
    [32.4, 10.5],
  ];
  const thin = (rows: number[][]) => (c.fine ? rows : rows.filter((_, i) => i % 2 === 0 || i === rows.length - 1));
  const edge = (way: (s: number) => number) => round(n, (i) => way(lip(i)), lip);
  const skin = [...thin(outer).map(([s, r]) => round(n, r, s)), edge(out)];
  c.b.shell(skin, (j) => (j >= skin.length - 2 ? black.dark : black.skin));
  c.b.shell([edge(out), edge(into)], black.steel);
  if (c.fine) {
    // The seams of its eight segments, and a ring where it comes apart.
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const on = (s: number, r: number, w: number): Vec3 => [at(s), (r + 0.05) * Math.cos(a) - w * Math.sin(a), (r + 0.05) * Math.sin(a) + w * Math.cos(a)];
      const seam = [[9.2, out(9.2)], [16, out(16)], [22, 12.7], [27, 12.55]].map(([s, r]) => [on(s, r, -0.1), on(s, r, 0.1)]);
      c.b.patch(facing(seam, [0, Math.cos(a), Math.sin(a)]), black.edge, coat(1));
    }
    c.b.shell([27.15, 26.9].map((s) => round(n, 12.61, s)), black.edge, { glow: coat(1) });
  }
  c.b.shell([edge(into), ...thin(inner).map(([s, r]) => round(n, r, s))], black.pit);
}

/** The drive behind her tail: a dark plug in the middle of the flame, so that what can be seen from astern is a thin ring. */
function plug(c: Ctx) {
  const seg = c.fine ? 48 : 16;
  const turned = (profile: number[][], hex: number, glow = 0) => c.b.shell(profile.map(([s, r]) => round(seg, r, s)), hex, { glow });
  // Her tail, as a tube that ends in a sharp edge.
  turned([[20.2, 6.6], [16, 6.5], [11, 6.15]], black.skin);
  turned([[11, 6.15], [11, 5.85]], black.edge);
  turned([[11, 5.85], [17, 5.4]], black.pit);
  turned([[17, 5.4], [17.2, 4.2]], paint.hot, 1.5);
  turned([[17.2, 4.2], [14, 4.5], [11.6, 4.35]], black.pit);
  turned(c.fine ? [[11.6, 4.35], [9.6, 3.7], [7.6, 2.75], [5.8, 1.7], [4.4, 0.75], [3.6, 0]] : [[11.6, 4.35], [7.6, 2.75], [3.6, 0]], black.dark);
  // Vanes between her tail and the shroud. Cold gas runs past them and round the flame.
  const vanes = c.fine ? 13 : 7;
  for (let i = 0; i < vanes; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / vanes,
      [y, z] = [Math.cos(a), Math.sin(a)];
    const rib = (r: number, lead: number, trail: number, lean: number) => ({
      lead: [at(lead), r * y - lean * z, r * z + lean * y] as Vec3,
      trail: [at(trail), r * y + lean * z, r * z - lean * y] as Vec3,
      thick: 0.55,
    });
    kit.blade({ ...c, mid: c.fine }, [rib(6.4, 29, 22.5, 0.7), rib(10.8, 28, 22, 0.7)], [0, z, -y], black.panel);
  }
}

/** One of four small mouths of a thruster: a lip and a dark cone. */
export function mouth(c: Ctx, place: Place, r: number) {
  const n = c.fine ? 14 : 6;
  const ring = (k: number, lift: number) =>
    Array.from({ length: n + 1 }, (_, i) => place(k * r * Math.cos((i * 2 * Math.PI) / n), k * r * Math.sin((i * 2 * Math.PI) / n), lift));
  c.b.patch([ring(1.25, 0), ring(1.12, 0.22), ring(1, 0.22)], black.edge);
  c.b.patch([ring(1, 0.22), ring(0.45, 0.06)], paint.tar);
  c.b.patch([ring(0.45, 0.06), ring(0, 0.06)], black.panel);
}

const REACH = 25.6;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function fins(c: Ctx) {
  for (let q = 0; q < 4; q++) {
    const a = ((2 * q + 1) * Math.PI) / 4,
      [y, z] = [Math.cos(a), Math.sin(a)];
    const spot = (s: number, r: number, off = 0): Vec3 => [at(s), r * y - off * z, r * z + off * y];
    const rib = ([r, lead, trail, thick]: number[]) => ({ lead: spot(lead, r), trail: spot(trail, r), thick });
    const ribs = [
      [6, 74, 34, 5.2],
      [9.6, 68, 34.6, 3.2],
      [11.2, 63.5, 34.4, 2.3],
      [13.4, 60, 33.6, 1.9],
      [19.5, 51.4, 30.4, 1.5],
      [REACH, 42.4, 27, 1.1],
    ];
    kit.blade(c, (c.fine ? ribs : [ribs[0], ribs[2], ribs[5]]).map(rib), [0, z, -y], black.skin);
    // The antenna in it: long panels on both faces.
    if (c.fine)
      for (const face of [1, -1]) {
        const on = (r: number, t: number): Vec3 => {
          const k = (r - 13.4) / (REACH - 13.4);
          return spot(mix(60, 42.4, k) + t * (mix(33.6, 27, k) - mix(60, 42.4, k)), r, face * (mix(0.95, 0.55, k) * (1 - 1.2 * (t - 0.42) ** 2) + 0.05));
        };
        for (const [t0, t1] of [[0.2, 0.38], [0.41, 0.59]]) c.b.patch(facing([14.6, 17.4, 20.2, 23].map((r) => [t0, (t0 + t1) / 2, t1].map((t) => on(r, t))), [0, -face * z, face * y]), black.panel, coat(1));
      }
    // The pod at its tip, with a spike that listens.
    const seg = c.fine ? 20 : 8;
    const pod = (profile: number[][], hex: number | ((j: number) => number)) =>
      c.b.shell(
        profile.map(([s, r]) =>
          Array.from({ length: seg }, (_, i): Vec3 => spot(s, REACH + r * Math.cos((i * 2 * Math.PI) / seg), r * Math.sin((i * 2 * Math.PI) / seg))),
        ),
        typeof hex === 'number' ? hex : (j) => hex(j),
      );
    pod(
      c.fine
        ? [[19, 0], [19.2, 0.5], [20.4, 1.05], [23, 1.6], [27, 1.9], [37, 1.9], [41, 1.66], [44.4, 1.15], [46.6, 0.55], [47.4, 0.2], [54, 0.13], [54.1, 0]]
        : [[19, 0], [23, 1.6], [37, 1.9], [46.6, 0.5], [54, 0]],
      (j) => (!c.fine || j < 8 ? black.skin : black.edge),
    );
    if (!c.fine) continue;
    // Four mouths about the pod: she turns with these.
    for (let k = 0; k < 4; k++) {
      const b = (k * Math.PI) / 2 + Math.PI / 4,
        [o, v] = [Math.cos(b), Math.sin(b)];
      for (const s of [25.6, 34.6])
        mouth(c, (x, u, l) => spot(s + u, REACH + (1.86 + l) * o - x * v, (1.86 + l) * v + x * o), 0.62);
    }
  }
}

export function stern(c: Ctx) {
  shroud(c);
  plug(c);
  fins(c);
}
