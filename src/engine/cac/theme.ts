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
  flame: '#ffd9a0',
  flash: '#fff4d6',
} as const;
const fonts = new Map<number, string>();
export function font(size: number, weight = 500) {
  const key = size * 1000 + weight;
  let text = fonts.get(key);
  if (!text) fonts.set(key, (text = weight + ' ' + size + 'px "Geist Mono Variable",monospace'));
  return text;
}
/** Two hex digits for a share from 0 to 1, to put behind a colour. */
const shades = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));
export const shade = (color: string, alpha: number) =>
  color.slice(0, 7) + shades[Math.round(255 * Math.max(0, Math.min(1, alpha)))];

export const isRound = (t: Pick<AirTrack, 'kind'>) =>
  t.kind === 'Missile' || t.kind === 'Torpedo' || t.kind === 'Drone' || t.kind === 'Slug';

export function trackInk(t: AirTrack, marked = false, chosen = false) {
  if (t.lost) return ink.lost;
  if (t.friendly) return chosen ? ink.chosen : isRound(t) ? ink.ourRound : t.kind === 'Ship' ? ink.ship : ink.ours;
  return marked ? ink.marked : isRound(t) ? ink.round : ink.theirs;
}
