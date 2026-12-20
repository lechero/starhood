// Fight, run or pay. When raiders strike the convoy you fly with, customs
// stops you with hot cargo aboard, or a picket hails you at a blockade, you
// have a choice before the odds roll: stand and fight, run for it, or pay
// (raiders a toll, a customs officer a bribe, a navy by giving way).
//
// The captain makes the choice ahead of time, and can change it when the
// sensors pick up trouble on the way in: Sol's clock never stops for a fight.
import * as v from 'valibot';

import type { Outcome } from './bridge';

export const CHOICES = ['fight', 'run', 'pay'] as const;
export type Choice = (typeof CHOICES)[number];
export const DEFAULT_CHOICE: Choice = 'fight';
export const ChoiceSchema = v.picklist(CHOICES);

export const CHOICE_LABEL: Record<Choice, string> = { fight: 'Fight', run: 'Run', pay: 'Pay' };
export const CHOICE_HINT: Record<Choice, string> = {
  fight: 'Stand and fight: the odds are your side against theirs.',
  run: 'Break away at full drive: a fast ship usually gets clear, but leaves what it was guarding.',
  pay: 'Pay raiders a toll, bribe a customs officer where security is thin, or give way to a navy.',
};

/** The chance that the side worth `us` beats the side worth `them`. */
export const fightOdds = (us: number, them: number) => us / (us + them);

/** The chance a ship with this drive, in g, gets clear of pursuers worth `them`. */
export function escapeOdds(drive: number, them: number) {
  return Math.max(0.1, Math.min(0.85, 0.15 + 0.2 * drive - 0.03 * Math.max(0, them - 3)));
}

/** What raiders take to let a convoy pass: a share of what the job pays, never less than this. */
export const TOLL_SHARE = 0.25;
export const MIN_TOLL = 200;
export const tollFor = (pay: number) => Math.max(MIN_TOLL, Math.round((pay * TOLL_SHARE) / 50) * 50);

/** A fight flown on /ship, as the career keeps it until her arrival settles it (`bridge.ts` `Outcome`). */
export const OutcomeSchema = v.pipe(
  v.object({
    encounter: v.pipe(v.string(), v.maxLength(120)),
    result: v.picklist(['repelled', 'taken', 'paid']),
    ran: v.boolean(),
    flown: v.boolean(),
    damage: v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1)),
  }),
  v.check((o) => !(o.ran && o.result === 'paid'), 'A captain who paid did not run'),
) satisfies v.GenericSchema<unknown, Outcome>;
