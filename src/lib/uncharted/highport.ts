import { jobHold, MAX_JOBS, together } from './jobs';
import { debtAdvice } from './shakedown';
import { type Game, type Offer, type PlaceId, type TownId } from './types';

export const openingCall = (g: Game) =>
  g.story?.chapter === 1 && g.story.read === 1 && g.call?.town === 'highport' && !g.tally.casts;

export interface ShoreAdvice {
  text: string;
  /** Where the button leads: a counter, or back aboard. */
  door?: PlaceId | 'aboard';
  /** The job, site, part or craft at the counter that Pip means. At the harbour office `bill` is all of it at once. */
  pick?: string;
  /** Everything is done here: the port to plot a course to. */
  course?: TownId;
  /** The port the one bill is for. With no job for the road the harbour office knows it from here alone. */
  bound?: TownId;
  /** The port has work under way for us, and the clock can be moved on to the end of it. */
  skip?: boolean;
  /** The local shuttle runs, on the job board. */
  local?: boolean;
  /** The board that opens once the captain is back aboard. */
  board?: 'belt' | 'navigation';
}

/** Navigation only. The captain still signs, pays and loads at the counter. Work comes first: the docking fee waits for
 * the one bill at the end. */
export function highportAdvice(g: Game, place: PlaceId | undefined, offers: () => Offer[]): ShoreAdvice | undefined {
  if (!openingCall(g) || (place && place !== 'harbour' && place !== 'jobs')) return;
  if (g.busy) return;
  const signed = g.jobs.filter(j => (j.first || j.advance) && j.from === 'highport' && j.to === 'shackleton');
  const available = offers().filter(o => o.first && o.to === 'shackleton' && !jobHold(g, o));
  const pair = available.length === 2 && g.jobs.length + 2 <= MAX_JOBS;
  const next = available.find(o => o.pods) ?? available[0];
  if (next) {
    if (place !== 'jobs') {
      const text = pair ? 'I found two jobs for the Moon, Captain, and we have room for both.'
        : `We have room for “${next.title}”. Let’s check the Job board.`;
      return { text, door: 'jobs' };
    }
    const why = pair ? 'The survey team can ride along to Shackleton Port.'
      : signed.length ? 'We can carry both on the same crossing.' : 'It’s bound for Shackleton Port.';
    return { text: `Take “${next.title}”. ${why}`, pick: next.id };
  }
  const waiting = signed.filter(j => !j.loaded);
  if (waiting.length) {
    if (place !== 'jobs') return { text: 'We’ve signed the papers. Let’s load up.', door: 'jobs' };
    if (waiting.length > 1) return { text: (waiting.length > 2 ? 'They’re all ours' : 'Both are ours') + '. Choose “Load ' + together(waiting.length) + '”, and I’ll watch the crates.', pick: waiting[0].id };
    return { text: `Choose “Load it” for “${waiting[0].title}”.`, pick: waiting[0].id };
  }
  if (signed.length) {
    if (place === 'harbour') return;
    const debt = debtAdvice(g, place);
    if (debt) return debt;
    return { text: 'All aboard for the Moon. One stop left: fees, fuel and food.', door: 'harbour' };
  }
}
