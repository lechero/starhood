import { LY_AU } from '../astro/constants';

// How the chart goes on past Sol. Up to Neptune it keeps the scale it always
// had: true to 1 AU, and closing up beyond it. From there on the true part
// grows with what is in sight, until at the edge of the Oort cloud the whole
// picture is true to scale. One law does both, so nothing has to jump.

/** As far as the solar chart goes by itself, in AU from its middle to its edge. */
export const SOL_AU = 34;
/** As far as the wheel goes: a little past the last star on the chart. */
export const FAR_AU = 17 * LY_AU;
/** In a light-day light covers so many AU. */
export const DAY_AU = LY_AU / 365.25;

/** The stops past Sol, and how far each one sees. */
export const starStops = [
  { name: 'Edge', au: 150, title: 'The far planets, the Kuiper belt and where the wind of the Sun ends' },
  { name: 'Cloud', au: 115_000, title: 'The Oort cloud, where the long comets come from' },
  { name: 'Stars', au: 16 * LY_AU, title: 'Every star within sixteen light-years' },
] as const;
export type StarStop = (typeof starStops)[number]['name'];

/** Up to where the picture is true to scale when it sees this far, in AU. */
export function kneeAt(reach: number): number {
  if (reach <= SOL_AU) return 1;
  const u = Math.log(reach / SOL_AU);
  return Math.min(reach, reach ** (1 - Math.exp(-((u / 1.9) ** 1.3))));
}
/** Where a distance is drawn, in AU of the true part. */
export const bend = (au: number, knee: number) => (au <= knee ? au : knee * (1 + Math.log(au / knee)));
/** The share of the picture a distance takes, from the Sun to the edge of it. */
export const shareOf = (au: number, reach: number, knee = kneeAt(reach)) => bend(au, knee) / bend(reach, knee);
/** Nobody could measure the difference on the screen. */
export const trueToScale = (reach: number) => kneeAt(reach) > reach * 0.9;

const nice = (n: number) => (n >= 10_000 ? Math.round(n).toLocaleString('en-US') : n >= 100 ? String(Math.round(n)) : n >= 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n * 100) / 100));
/** A distance in the measure that suits it: AU, then light-days, then light-years. */
export function farSay(au: number): string {
  if (au < 700) return nice(au) + ' AU';
  if (au < LY_AU * 0.25) return nice(au / DAY_AU) + ' light-days';
  const ly = au / LY_AU;
  return nice(ly) + (nice(ly) === '1' ? ' light-year' : ' light-years');
}
/** How long light, and every word we send, takes over a distance. */
export function lightSay(au: number): string {
  const minutes = (au / DAY_AU) * 1440;
  if (minutes < 1) return 'less than a minute';
  if (minutes < 120) return Math.round(minutes) + ' min';
  if (minutes < 48 * 60) return Math.floor(minutes / 60) + ' h ' + Math.round(minutes % 60) + ' min';
  const days = minutes / 1440;
  if (days < 300) return nice(days) + ' days';
  return nice(days / 365.25) + ' years';
}

const marks: readonly { au: number; say: string }[] = [
  ...[1, 2, 5, 10, 20, 50, 100, 200, 500].map((n) => ({ au: n, say: n + ' AU' })),
  ...[5, 10, 30, 100].map((n) => ({ au: n * DAY_AU, say: n + ' light-days' })),
  ...[0.5, 1, 2, 5, 10, 15].map((n) => ({ au: n * LY_AU, say: n === 1 ? '1 light-year' : n + ' light-years' })),
];
/** The round distances worth a ring when the picture sees this far, from the inside out, with the share each one takes.
 * They never stand closer together than `gap`, and the far one always stays. */
export function rulerAt(reach: number, gap = 0.17): { au: number; say: string; share: number }[] {
  const knee = kneeAt(reach), out: { au: number; say: string; share: number }[] = [];
  for (let i = marks.length - 1; i >= 0; i--) {
    const share = shareOf(marks[i].au, reach, knee);
    if (share > 1 || share < 0.12) continue;
    if (!out.length || out[0].share - share >= gap) out.unshift({ ...marks[i], share });
  }
  return out;
}
