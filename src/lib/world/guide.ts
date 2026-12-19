// The captain's guide: the first steps of a career, ticked off by playing
// them. Most steps read the save itself (cargo aboard, a ship in flight, a
// sale, a job signed), so they tick whichever order the captain takes them
// in; the rest are things only the page sees, such as opening a port.
import * as v from 'valibot';

import type { Career } from './career';

export const GUIDE_STEPS = ['welcome', 'ports', 'buy', 'fly', 'clock', 'sell', 'jobs', 'powers'] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number];

/** Where on the page a step points: the button or control it asks for. */
export type GuideTarget = 'ports' | 'trade' | 'clock' | 'jobs' | 'powers';

export interface GuidePage {
  title: string;
  text: string;
  target: GuideTarget | null;
  /** The button that does the step's first move for the captain. */
  action: string;
}

export const GUIDE: Record<GuideStep, GuidePage> = {
  welcome: {
    title: 'You are a free captain',
    text: 'Long Odds is yours: a paid-off courier with an 8 t hold, docked at Shackleton Port on the Moon. You have 5,000 credits and owe nobody. Sol keeps its own clock and runs on while you are away.',
    target: null,
    action: 'Show me around',
  },
  ports: {
    title: 'Find the ports',
    text: 'Nine ports orbit the planets and the belt, and a power owns each one. A port’s security is how fast a navy can reach it, so it drifts as the planets move.',
    target: 'ports',
    action: 'Open your port',
  },
  buy: {
    title: 'Buy a cargo',
    text: 'Open Trade and buy a good. The destination list shows what another port pays for it, so you can see the margin before you spend.',
    target: 'trade',
    action: 'Open Trade',
  },
  fly: {
    title: 'Cast off',
    text: 'Choose a destination and launch. Your drive plots a real transfer orbit, the same way every ship in Sol flies.',
    target: 'trade',
    action: 'Open Trade',
  },
  clock: {
    title: 'Hurry Sol along',
    text: 'A run takes days. Speed up the clock at the bottom: it never runs backwards, and it slows down again when you dock.',
    target: 'clock',
    action: 'Run Sol at a day a second',
  },
  sell: {
    title: 'Sell at the other end',
    text: 'Once docked, open Sell cargo. The net shows what the run made after what you paid for the cargo.',
    target: 'trade',
    action: 'Open Trade',
  },
  jobs: {
    title: 'Take a job',
    text: 'Navies, security forces and companies post escort, patrol, courier and charter jobs. Better standing opens better jobs.',
    target: 'jobs',
    action: 'Open Jobs',
  },
  powers: {
    title: 'Know who runs Sol',
    text: 'Earth, Mars, the companies and the raider crews each remember you. A job done for one power costs you a little with its rivals.',
    target: 'powers',
    action: 'Open Powers',
  },
};

export interface Guide {
  /** The steps done so far, in the order they were done. */
  done: GuideStep[];
  /** Put away by the captain, or finished. The Captain card brings it back. */
  closed: boolean;
}

export const GuideSchema = v.object({
  done: v.pipe(v.array(v.picklist(GUIDE_STEPS)), v.maxLength(GUIDE_STEPS.length)),
  closed: v.boolean(),
});

export const newGuide = (): Guide => ({ done: [], closed: false });

/** The steps the save itself shows were done. */
function evidence(career: Career): GuideStep[] {
  const fleet = career.trade?.fleet ?? [];
  const steps: GuideStep[] = [];
  if (fleet.some((s) => s.cargo.length > 0 || s.delivered > 0)) steps.push('buy');
  if (fleet.some((s) => s.trip)) steps.push('fly');
  if (fleet.some((s) => s.delivered > 0)) steps.push('sell');
  const book = career.contracts;
  if (book && (book.jobs.length > 0 || book.results.length > 0)) steps.push('jobs');
  return steps;
}

/** Tick a step. Returns the same guide when it was already done. */
export function markStep(guide: Guide, step: GuideStep): Guide {
  return guide.done.includes(step) ? guide : { ...guide, done: [...guide.done, step] };
}

/**
 * Tick what the save shows. Returns the same guide when nothing new was done,
 * so an unchanged guide never changes the career.
 */
export function observe(guide: Guide, career: Career): Guide {
  return evidence(career).reduce(markStep, guide);
}

/**
 * The guide of a career. Careers from before the guide get one from what
 * they have already done: a captain who has traded a run is past it, so
 * theirs starts put away.
 */
export function guideOf(career: Career): Guide {
  if (career.guide) return career.guide;
  const seen = observe(newGuide(), career);
  if (!seen.done.length) return seen;
  const traded = (['buy', 'fly', 'sell'] as const).every((s) => seen.done.includes(s));
  return { done: ['welcome', ...seen.done], closed: traded };
}

/** The first step still to do, in the guide's order, or null when all are done. */
export function nextStep(guide: Guide): GuideStep | null {
  return GUIDE_STEPS.find((s) => !guide.done.includes(s)) ?? null;
}

export const stepsDone = (guide: Guide) => GUIDE_STEPS.filter((s) => guide.done.includes(s)).length;
