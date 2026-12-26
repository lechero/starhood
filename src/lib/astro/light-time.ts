import { LIGHT_SECOND_AU, LY_AU, SECONDS_PER_DAY } from './constants';
import { niceBelow } from './scale';

// Keep the catalogue's light-year conversion at interstellar distances.
const LIGHT_UNITS = [
  { au: LY_AU, name: 'ly', duration: 'yr' },
  { au: SECONDS_PER_DAY * LIGHT_SECOND_AU, name: 'light-day', duration: 'd' },
  { au: 3600 * LIGHT_SECOND_AU, name: 'light-hour', duration: 'h' },
  { au: 60 * LIGHT_SECOND_AU, name: 'light-minute', duration: 'min' },
  { au: LIGHT_SECOND_AU, name: 'light-second', duration: 's' },
  { au: LIGHT_SECOND_AU / 1000, name: 'light-ms', duration: 'ms' },
];

export function lightUnit(au: number) {
  return LIGHT_UNITS.find((unit) => Math.abs(au) >= unit.au) ?? LIGHT_UNITS[LIGHT_UNITS.length - 1];
}

/** A round light-time interval that fits inside the ruler. */
export function lightScaleStep(au: number) {
  const unit = lightUnit(au);
  return niceBelow(au / unit.au) * unit.au;
}

/** A twelfth of a light year: how far light goes in a month. */
export const LIGHT_MONTH_AU = LY_AU / 12;

/**
 * Round light-time rings: a second, ten seconds, a minute and so on up to ten days, then a month
 * and a year. Space them more widely than a linear ruler in the compressed view.
 */
export function lightRings(outerAu: number) {
  const rings: number[] = [];
  for (let i = LIGHT_UNITS.length - 1; i >= 0; i--) {
    const unit = LIGHT_UNITS[i];
    const next = LIGHT_UNITS[i - 1]?.au ?? Infinity;
    // A hundred days says less than a month does, so the days stop at ten.
    const last = unit.name === 'light-day' ? LIGHT_MONTH_AU : next;
    for (let au = unit.au; au < last && au <= outerAu; au *= 10) rings.push(au);
    if (unit.name === 'light-day' && LIGHT_MONTH_AU <= outerAu) rings.push(LIGHT_MONTH_AU);
  }
  return rings;
}

/** The name of a ring from {@link lightRings}. Only there is a month a unit: elsewhere it reads as days. */
export function lightRingName(au: number): string {
  if (au === LIGHT_MONTH_AU) return '1 light-month';
  const unit = lightUnit(au);
  const amount = Math.round(au / unit.au);
  return `${amount} ${unit.name === 'ly' ? 'light-year' : unit.name}${amount === 1 ? '' : 's'}`;
}
