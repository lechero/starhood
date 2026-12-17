import { DAYS_PER_CENTURY, J2000 } from './constants';

const UNIX_EPOCH_JD = 2_440_587.5;
const MS_PER_DAY = 86_400_000;

/**
 * Julian date for a Unix timestamp in milliseconds.
 *
 * UTC is used as if it were Terrestrial Time. The two differ by about 69 s,
 * which moves the Moon by well under an arcminute and the planets by far less.
 */
export function jdFromUnixMs(ms: number): number {
  return ms / MS_PER_DAY + UNIX_EPOCH_JD;
}

export function unixMsFromJd(jd: number): number {
  return (jd - UNIX_EPOCH_JD) * MS_PER_DAY;
}

export function jdFromIso(iso: string): number {
  return jdFromUnixMs(Date.parse(iso));
}

export function centuriesSinceJ2000(jd: number): number {
  return (jd - J2000) / DAYS_PER_CENTURY;
}
