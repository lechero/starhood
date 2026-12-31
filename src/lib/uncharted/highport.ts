import { berthFee } from './harbour';
import { jobHold, MAX_JOBS } from './jobs';
import { cr, type Game, type Offer, type PlaceId } from './types';

export const openingCall = (g: Game) =>
  g.story?.chapter === 1 && g.story.read === 1 && g.call?.town === 'highport' && !g.tally.casts;

export interface ShoreAdvice {
  text: string;
  /** Where the button leads: a counter, or back aboard. */
  door?: PlaceId | 'aboard';
  /** The job, site, part or craft at the counter that Pip means. */
  pick?: string;
}

/** Navigation only. The captain still signs, pays and loads at the counter. */
export function highportAdvice(g: Game, place: PlaceId | undefined, offers: () => Offer[]): ShoreAdvice | undefined {
  if (!openingCall(g) || (place && place !== 'harbour' && place !== 'jobs')) return;
  if (g.busy) return;
  if (!g.call?.berthPaid) {
    const fee = berthFee(g, 'highport');
    if (g.purse < fee) {
      return { text: `We’re ${cr(fee - g.purse)} short. Check Shuttles for a paid run to cover docking fees.` };
    }
    if (place === 'harbour') {
      return { text: `Pay the docking fees and we’ll have ${cr(g.purse - fee)} for the crossing.` };
    }
    return { text: `Docking fees come to ${cr(fee)}, Captain. Let’s pay those first.`, door: 'harbour' };
  }

  const signed = g.jobs.filter(j => j.first && j.from === 'highport' && j.to === 'shackleton');
  const available = offers().filter(o => o.first && o.to === 'shackleton' && !jobHold(g, o));
  const pair = available.length === 2 && g.jobs.length + 2 <= MAX_JOBS;
  const next = available.find(o => o.pods) ?? available[0];
  if (next) {
    if (place !== 'jobs') {
      const text = pair ? 'Docking fees paid. I found two jobs we can take to the Moon in one trip.'
        : `We have room for “${next.title}”. Let’s check the Job board.`;
      return { text, door: 'jobs' };
    }
    const why = pair ? 'The survey team can ride along to Shackleton Port.'
      : signed.length ? 'We can carry both on the same crossing.' : 'It’s bound for Shackleton Port.';
    return { text: `Take “${next.title}”. ${why}`, pick: next.id };
  }
  const waiting = signed.find(j => !j.loaded);
  if (waiting) {
    if (place !== 'jobs') return { text: 'We’ve signed the papers. Let’s load up at the Job board.', door: 'jobs' };
    return { text: `Choose “Load it” for “${waiting.title}”, then “Skip ahead”.`, pick: waiting.id };
  }
  if (signed.length) {
    if (place === 'harbour') return;
    return { text: 'All aboard for Shackleton Port. Let’s check fuel and stores before we cast off.', door: 'harbour' };
  }
}
