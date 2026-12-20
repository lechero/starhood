import { DAYS_PER_CENTURY, J2000 } from './constants';

const UNIX_EPOCH_JD = 2_440_587.5;
const MS_PER_DAY = 86_400_000;

/**
 * Julian date for a Unix timestamp in milliseconds.
 *
 * The clock uses UTC. The approximate planetary tables neglect the difference
 * from TT. The Horizons fits account for it in their reference epoch.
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
