import { JOINTS, JOINTS_A_BERTH } from './ring-place';

// The Ring is not finished. Where it is still being built, counted in joints the way
// it turns, from the great tower at the first berth. Towards the middle of a site
// more and more of its plates are missing, until only the frames are left. A company
// of the belt closes them in four stages, each with its own sites.

export type Site = readonly [from: number, to: number];
/** Two lie beside every berth: one past the harbor and the elevator, one on the other side of the great tower. */
export const BESIDE: readonly Site[] = [
  [0.6, 2.7],
  [-1.72, -0.19],
];
const stages: Site[][] = [
  Array.from({ length: JOINTS / JOINTS_A_BERTH }, (_, i) =>
    BESIDE.map(([from, to]): Site => [i * JOINTS_A_BERTH + from, i * JOINTS_A_BERTH + to]),
  ).flat(),
  // Three long gaps, with stretches in them that are done. They can be seen from far off.
  [
    [3390, 3520],
    [3560, 3760],
    [3772, 3990],
  ],
  [
    [1330, 1420],
    [1432, 1496],
    [1530, 1700],
  ],
  [
    [6290, 6400],
    [6412, 6580],
  ],
];
export const STAGES = stages.length;
export const sites: Site[] = stages.flat();
/** What is still open once so many stages are closed. */
export const openSites = (stage = 0): Site[] => stages.slice(stage).flat();
/** How much of it is done, from 0 to 1. */
export const done = 1 - sites.reduce((sum, [from, to]) => sum + to - from, 0) / JOINTS;

/** How long the ragged end of a site is. The shader has the same sum. */
const ragged = (long: number) => Math.min(0.45 * long, Math.max(0.13, 0.04 * long));
const ease = (t: number) => {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
};
/** The same place, as near to `here` as it gets. */
const nearest = (joint: number, here: number) => joint - here - JOINTS * Math.round((joint - here) / JOINTS);
/** The sites as they are seen from one joint: where each begins and ends from there, the nearest first. */
export function sitesFrom(here: number, stage = 0): Site[] {
  const away = ([from, to]: Site) => (from <= 0 && to >= 0 ? 0 : Math.min(Math.abs(from), Math.abs(to)));
  return openSites(stage)
    .map(([from, to]): Site => {
      const middle = nearest((from + to) / 2, here),
        half = (to - from) / 2;
      return [middle - half, middle + half];
    })
    .sort((a, b) => away(a) - away(b));
}
/** How bare the Ring is at a joint: 0 where it is done, 1 where it is only frames. */
export function bareAt(joint: number, stage = 0) {
  let bare = 0;
  for (const [from, to] of openSites(stage)) {
    const s = nearest(joint, (from + to) / 2),
      long = to - from;
    bare = Math.max(bare, ease((long / 2 - Math.abs(s)) / ragged(long)));
  }
  return bare;
}
/** For the shader: how bare it is so many joints from where it is hung, and `px` joints to a pixel. What is smaller
 * than a few pixels is left out, so that it does not flicker. */
export const bareShader = `
  uniform vec2 sites[${sites.length}];
  uniform float many;
  float bareAt(float at,float px){
    float bare=0.;
    for(int i=0;i<${sites.length};i++){
      if(float(i)>=many)break;
      float from=sites[i].x, to=sites[i].y, span=to-from;
      float ragged=min(.45*span,max(.13,.04*span));
      bare=max(bare,smoothstep(0.,ragged,min(at-from,to-at))*(1.-smoothstep(.15,.5,px/span)));
    }
    return bare;
  }`;
