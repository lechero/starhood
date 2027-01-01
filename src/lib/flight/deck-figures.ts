import { duration, formatMoment } from '../astro/format';

/**
 * How the deck and its charts write a figure. A game on the flight may bring
 * its own, so what the deck writes reads like the game's own boards. A deck
 * that is given none writes them as it always has.
 */
export interface DeckFigures {
  /** How long something takes. */
  span(seconds: number): string;
  /** Time still to go. */
  left(seconds: number): string;
  /** A date with its time, and the date alone where there is no room for more. */
  moment(jd: number): string;
  day(jd: number): string;
  /** What stands beside a moment to say which clock it is, if anything does. */
  zone: string;
  /** Fuel, as used or as still aboard. */
  fuel(kg: number, aboard?: boolean): string;
}

export const plainFigures: DeckFigures = {
  span: duration,
  left: duration,
  moment: formatMoment,
  day: (jd) => formatMoment(jd).replace(/ \d\d:\d\d$/, ''),
  zone: 'UTC',
  fuel: (kg) => (kg / 1000).toFixed(2) + ' t',
};
