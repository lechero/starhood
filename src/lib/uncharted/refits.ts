import { hullClasses, type OldShip, type Trim } from './old-hulls';

// What a ship of the company can be refitted with. Four places aboard, three
// steps in each, and every step takes something for what it gives. Plain tables
// and what they make of her class: refit-orders.ts has the yards and the money,
// src/engine/hull-refits.ts draws what is fitted.

export const slotIds = ['engine', 'hold', 'crew', 'guard'] as const;
export type SlotId = (typeof slotIds)[number];
export type Level = 1 | 2 | 3;
export const STEPS = 3;
/** How far each place aboard has come. */
export type Fit = Partial<Record<SlotId, Level>>;
/** An order at a yard. Without an end it waits until she calls there. */
export interface Refit {
  slot: SlotId;
  level: Level;
  /** What was paid for it. */
  cr: number;
  /** The yard: a port, a way station or a base with a slip. Left out: the next port on her line that can do it. */
  at?: string;
  until?: number;
}

/** What a step makes of her, each times what her class has. */
interface Change extends Partial<Trim> {
  /** What raiders still find of her. */
  risk?: number;
  /** What a loading clerk still keeps. */
  clerk?: number;
}
export interface Step extends Change {
  name: string;
  /** What it is, for a card. */
  word: string;
  /** For a Mule: the others pay by their size, and their days grow with it more slowly. */
  price: number;
  days: number;
}
export const slots: Record<SlotId, { name: string; steps: readonly [Step, Step, Step] }> = {
  engine: {
    name: 'Engine',
    steps: [
      { name: 'Polished bells', word: 'Somebody sands them by hand. It helps, and nobody knows why.', price: 1_400, days: 5, pace: 1.12, fuel: 1.15 },
      { name: 'A second-hand torch', word: 'From a yacht whose owner found religion.', price: 3_200, days: 9, pace: 1.25, fuel: 1.35 },
      { name: 'A stage off a cruiser', word: 'It was built to leave in a hurry, and takes up a tenth of the hold to do it.', price: 6_500, days: 14, pace: 1.42, fuel: 1.6, pods: 0.9 },
    ],
  },
  hold: {
    name: 'Hold',
    steps: [
      { name: 'Racks on her sides', word: 'What does not fit inside hangs outside.', price: 1_200, days: 5, pods: 1.15, pace: 0.97 },
      { name: 'A longer row', word: 'From the bridge to the bells. The crew climbs round it.', price: 2_800, days: 9, pods: 1.3, pace: 0.93 },
      { name: 'Racks on the racks', word: 'She steers like a market stall, and carries one.', price: 5_800, days: 15, pods: 1.5, pace: 0.88 },
    ],
  },
  crew: {
    name: 'Crew',
    steps: [
      { name: 'A loadmaster', word: 'Knows where everything fits, and says so.', price: 600, days: 2, turn: 0.7, pods: 1.06, wage: 1.2 },
      { name: 'Two shifts', word: 'She is loaded at night as well. There is no night, which helps.', price: 1_500, days: 4, turn: 0.45, pods: 1.1, wage: 1.45 },
      { name: 'A purser', word: 'Counts what the loading clerks keep. They keep less.', price: 2_600, days: 5, turn: 0.45, pods: 1.1, wage: 1.7, clerk: 0.6 },
    ],
  },
  guard: {
    name: 'Guard',
    steps: [
      { name: 'Watch lights and decoys', word: 'From far off she looks like three ships. From near, like one with lamps.', price: 700, days: 3, risk: 0.5, pods: 0.99 },
      { name: 'A pair of guns', word: 'And a gunner who writes poems.', price: 1_900, days: 6, risk: 0.25, pods: 0.98, wage: 1.1 },
      { name: 'Guns all round', word: 'Raiders read the register too. They stay at home.', price: 3_800, days: 9, risk: 0, pods: 0.97, wage: 1.25 },
    ],
  },
};
type Fitted = Pick<OldShip, 'hull' | 'fit' | 'light'>;
/** What titanium frames do to a hull. */
export const LIGHT = { pace: 1.1, pods: 1.06, fuel: 0.8 } as const;
/** What is fitted in a place, or what would come next there. */
export const stepIn = (ship: Pick<OldShip, 'fit'>, slot: SlotId): Step | undefined => (slots[slot].steps as readonly Step[])[(ship.fit?.[slot] ?? 0) - 1];
export const nextIn = (ship: Pick<OldShip, 'fit'>, slot: SlotId): Step | undefined => (slots[slot].steps as readonly Step[])[ship.fit?.[slot] ?? 0];
const over = (ship: Fitted, what: keyof Change) => slotIds.reduce((n, slot) => n * (stepIn(ship, slot)?.[what] ?? 1), 1);

/** How she flies: her class, and what she was refitted with. A platform has no such row, and never asks. */
export function trimOf(ship: Fitted): Trim {
  const plain = hullClasses[ship.hull].trim ?? hullClasses.mule.trim!;
  const trim = ship.light ? { ...plain, pace: plain.pace * LIGHT.pace, pods: Math.round(plain.pods * LIGHT.pods), fuel: plain.fuel * LIGHT.fuel } : plain;
  if (!ship.fit) return trim;
  const { pods, pace, wage, fuel, turn } = trim;
  return { pods: Math.round(pods * over(ship, 'pods')), pace: pace * over(ship, 'pace'), wage: wage * over(ship, 'wage'), fuel: fuel * over(ship, 'fuel'), turn: turn * over(ship, 'turn') };
}
/** The share of raiders that still come for her, and of what the clerks still keep. */
export const riskFor = (ship: Fitted | undefined) => (ship?.fit ? over(ship, 'risk') : 1);
export const clerkFor = (ship: Fitted | undefined) => (ship?.fit ? over(ship, 'clerk') : 1);
/** The same ship with a step more. */
export const withStep = <S extends Pick<OldShip, 'fit'>>(ship: S, slot: SlotId): S => ({ ...ship, fit: { ...ship.fit, [slot]: Math.min(STEPS, (ship.fit?.[slot] ?? 0) + 1) as Level } });
export const stepPrice = (ship: Pick<OldShip, 'hull'>, step: Step, asks = 1) => Math.round((step.price * hullClasses[ship.hull].size * asks) / 10) * 10;
export const stepDays = (ship: Pick<OldShip, 'hull'>, step: Step) => Math.max(1, Math.round(step.days * Math.sqrt(hullClasses[ship.hull].size)));
