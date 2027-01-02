import type { Box, PlotLayer, PlotScene } from './types';
import { bundle, freshMemory, knownAs, spread, type PlotMemory } from './layout';
import { isRound } from './theme';
import { plotFrame } from './view';
import { edges } from './layers/edges';
import { floor, sweep } from './layers/floor';
import { groups } from './layers/groups';
import { kills, witness } from './layers/kills';
import { insetBox, paintInset, watchKnot } from './layers/merge';
import { names } from './layers/names';
import { orders } from './layers/orders';
import { reach } from './layers/reach';
import { threats } from './layers/threats';
import { homeWidth, tracks } from './layers/tracks';
import { trails } from './layers/trails';

/** What the plot is painted from, the farthest first. */
export const layers: PlotLayer[] = [floor, sweep, reach, groups, threats, orders, trails, tracks, kills, edges, names];
/** The close-up leaves out what it is too small for. */
const closeLayers: PlotLayer[] = [floor, groups, threats, orders, trails, tracks, kills, names];

/** Work out who shares a mark and where each stands. Every layer starts from it. */
export function arrange(scene: PlotScene) {
  const { air, frame, memory, seconds, coarse } = scene;
  scene.known = knownAs(air.groups, memory);
  scene.marks = bundle(scene);
  const home = frame.project([0, 0, 0]);
  spread(scene.marks, home, coarse ? 38 : 27, memory, seconds);
  // What is drawn takes its room before anything is written.
  for (const m of scene.marks) {
    for (const t of m.members) scene.spots.set(t.id, { x: m.x, y: m.y });
    const room = m.width * (isRound(m.lead) ? 0.35 : 0.5) + 2;
    scene.taken.push({ x: m.x - room, y: m.y - room, w: 2 * room, h: 2 * room });
  }
  const way = frame.way([0, 0, 0], air.carrier.nose);
  const big = homeWidth(scene) / 2;
  const long = Math.abs(Math.cos(way)) * big + 5,
    high = Math.abs(Math.sin(way)) * big + 7;
  scene.taken.push({ x: home.x - long, y: home.y - high, w: 2 * long, h: 2 * high });
}
const planeOf = ({ center, reach }: PlotScene['view']) => (Math.abs(center[2]) > 0.5 * reach ? center[2] : 0);
function paintLayers(scene: PlotScene, list: PlotLayer[]) {
  for (const layer of list) {
    scene.ctx.save();
    layer.paint(scene);
    scene.ctx.restore();
  }
}

type Given = Omit<
  PlotScene,
  | 'ctx'
  | 'frame'
  | 'hits'
  | 'taken'
  | 'marks'
  | 'spots'
  | 'known'
  | 'seconds'
  | 'coarse'
  | 'memory'
  | 'free'
  | 'covered'
  | 'close'
  | 'plane'
> &
  Partial<Pick<PlotScene, 'seconds' | 'coarse' | 'free' | 'covered' | 'memory'>>;

/** Paint the plot on a canvas and say what on it answers a tap. `memory` is
 * what it remembers between two drawings, and says whether anything still moves. */
export function paintPlot(canvas: HTMLCanvasElement, given: Given): PlotScene['hits'] {
  const { width, height } = given;
  const ctx = canvas.getContext('2d');
  if (!ctx || !width || !height) return [];
  const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
  const w = Math.round(width * ratio),
    h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const memory: PlotMemory = given.memory ?? freshMemory();
  memory.moving = false;
  const whole: Box = { x: 4, y: 4, w: width - 8, h: height - 8 };
  const covered = [...(given.covered ?? [])];
  const scene: PlotScene = {
    ...given,
    seconds: given.seconds ?? 0,
    coarse: !!given.coarse,
    close: false,
    plane: planeOf(given.view),
    free: given.free ?? whole,
    covered,
    memory,
    ctx,
    frame: plotFrame(width, height, given.view),
    marks: [],
    known: new Map(),
    spots: new Map(),
    hits: [],
    taken: [],
  };
  witness(scene);
  arrange(scene);
  const inset = watchKnot(scene) ? insetBox(scene) : undefined;
  if (inset) covered.push(inset);
  scene.taken.push(...covered);
  paintLayers(scene, layers);
  if (inset)
    paintInset(scene, inset, (inner) => {
      inner.frame = plotFrame(inner.width, inner.height, inner.view);
      inner.close = true;
      inner.plane = planeOf(inner.view);
      inner.marks = [];
      inner.spots = new Map();
      inner.memory.moving = false;
      // It happened once, and both pictures show it.
      inner.memory.losses = memory.losses;
      inner.memory.bursts = memory.bursts;
      arrange(inner);
      paintLayers(inner, closeLayers);
    });
  return scene.hits;
}
