import type { AirTrack } from './types';

// One set of colours for the plot and everything round it. Ours are mint,
// theirs are red, what is in the air between the two is amber, and a guess
// is grey. Violet is the air wing's own colour on the bridge.
export const ink = {
  ours: '#7df0cf',
  chosen: '#f3fffb',
  ship: '#6cc9ff',
  theirs: '#ff7b70',
  marked: '#ffb29c',
  round: '#ffc562',
  ourRound: '#a8f0ff',
  lost: '#8d99a6',
  plan: '#c4a4ff',
  floor: '#5f8fb0',
  text: '#dfe9ee',
  quiet: '#8fa6b5',
  plate: '#0b1017e6',
} as const;
export const font = (size: number, weight = 500) => weight + ' ' + size + 'px "Geist Mono Variable",monospace';

export const isRound = (t: Pick<AirTrack, 'kind'>) =>
  t.kind === 'Missile' || t.kind === 'Torpedo' || t.kind === 'Drone' || t.kind === 'Slug';

export function trackInk(t: AirTrack, marked = false, chosen = false) {
  if (t.lost) return ink.lost;
  if (t.friendly) return chosen ? ink.chosen : isRound(t) ? ink.ourRound : t.kind === 'Ship' ? ink.ship : ink.ours;
  return marked ? ink.marked : isRound(t) ? ink.round : ink.theirs;
}
