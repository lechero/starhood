import type { AirPicture } from './types';

// The first watch: what the view is for, in eight steps. A step is over when
// the player has done it, not when it has been read, and doing something
// ahead of time counts as well.

export interface Desk {
  air: AirPicture;
  /** What is chosen and marked on the desk, and whether the clock runs. */
  flight?: string;
  track?: number;
  running: boolean;
}
export type Region = 'plot' | 'flights' | 'contacts' | 'deck' | 'clock';
export interface Step {
  /** Where to look, for the view to point at. */
  region: Region;
  text: string;
  done(desk: Desk): boolean;
}
const hostile = ({ air, track }: Desk) => air.tracks.some((t) => t.id === track && !t.friendly);
const sent = (air: AirPicture) => air.flights.filter((f) => f.order?.kind === 'Attack');
const craft = (air: AirPicture) => air.groups.filter((g) => g.kind === 'Craft');
const over = ({ air }: Desk) => !!air.result || !craft(air).length;

export const firstWatch: readonly Step[] = [
  {
    region: 'plot',
    text: 'I read the plot, you send the fighters. Aurora is in the middle. The red marks are Jung bombers on their way to her: a pair, and four more behind them. Tap the pair.',
    done: (desk) => hostile(desk) || over(desk),
  },
  {
    region: 'flights',
    text: 'They fire at us from just under 300 km, so we meet them before that. Pick Picket pair 1 from the flights.',
    done: (desk) => !!desk.flight || sent(desk.air).length > 0 || over(desk),
  },
  {
    region: 'contacts',
    text: 'The violet line is the order as you would give it. Nothing flies until you send it. Send it now.',
    done: (desk) => sent(desk.air).length > 0 || over(desk),
  },
  {
    region: 'deck',
    text: 'Two fighters will not do for the other four. Launch a flight of Alpha from the deck.',
    done: ({ air }) => air.squadrons.some((s) => s.out > 0) || !!air.result,
  },
  {
    region: 'clock',
    text: 'Now let the clock run. At 10× you do not have to wait for it. I will call what changes.',
    done: (desk) =>
      (desk.running && desk.air.flights.some((f) => f.berth && f.status !== 'Launching')) || !!desk.air.result,
  },
  {
    region: 'flights',
    text: 'Alpha is out, and nobody is on the second group yet. Mark it, pick Alpha 1 and send it.',
    done: (desk) => sent(desk.air).some((f) => f.berth) || over(desk),
  },
  {
    region: 'plot',
    text: 'Within 300 km the pilots fight by themselves. “Splash one” means that one is down. Watch the line under each flight: that is fuel.',
    done: (desk) => (desk.air.deeds.some((d) => d.kind === 'kill' && !d.friendly) && over(desk)) || !!desk.air.result,
  },
  {
    region: 'flights',
    text: 'That is the whole job: see it early, send enough, and bring them home while they have fuel.',
    done: ({ air }) => !!air.result,
  },
];
/** Where the lesson is, and when that was. A clock that has gone back means
 * that the fight was started again, and so is the lesson. */
export function follow(steps: readonly Step[], last: { at: number; time: number } | undefined, desk: Desk) {
  const { time } = desk.air;
  return { at: stepAt(steps, last && time >= last.time ? last.at : 0, desk), time };
}
/** The step the player is at. It never goes back. */
export function stepAt(steps: readonly Step[], from: number, desk: Desk) {
  let at = from;
  while (at < steps.length - 1 && steps[at].done(desk)) at++;
  return at;
}
