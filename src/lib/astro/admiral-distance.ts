import { AU_KM, DAYS_PER_YEAR, LIGHT_SECOND_AU, SECONDS_PER_DAY } from './constants';

const second = LIGHT_SECOND_AU * AU_KM;
const day = second * SECONDS_PER_DAY;
export const lightYearKm = day * DAYS_PER_YEAR;
export const lightRanges = [
  { unit: 'ls', name: 'Light-second', km: second },
  { unit: 'lmin', name: 'Light-minute', km: second * 60 },
  { unit: 'lh', name: 'Light-hour', km: second * 3600 },
  { unit: 'ld', name: 'Light-day', km: day },
  { unit: 'lw', name: 'Light-week', km: day * 7 },
  { unit: 'lmo', name: 'Light-month', km: lightYearKm / 12 },
  { unit: 'ly', name: 'Light-year', km: lightYearKm },
] as const;
export type DistanceUnit = 'auto' | 'light' | 'km' | 'au' | typeof lightRanges[number]['unit'];
export const distanceKey = 'starhood.admiral.distance';
export function distanceUnit(value: string | null): DistanceUnit {
  return value === 'km' || value === 'au' || value === 'light' ? value
    : lightRanges.find(item => item.unit === value)?.unit ?? 'auto';
}

const precision = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4 });
function label(value: number, unit: string) {
  // Forced units can put a fighter a tiny fraction of a light-year away.
  const text = value >= 1e8 || (value > 0 && value < 0.0001)
    ? value.toExponential(2) : precision.format(value);
  return text + ' ' + unit;
}

export function admiralRange(span: number, unit: DistanceUnit = 'auto'): string {
  if (unit === 'au') return label(span / AU_KM, 'AU');
  if (unit === 'km') return label(span, 'km');
  if (unit === 'light' || unit === 'auto') {
    if (unit === 'light' || span > 34 * AU_KM) {
      const match = lightRanges.findLast(r => span >= r.km * (1 - 1e-10));
      if (match) return label(span / match.km, match.unit);
    } else if (span >= 0.0999 * AU_KM) return (span / AU_KM).toFixed(2) + ' AU';
    if (span < 1) return Math.round(span * 1000) + ' m';
    return span.toLocaleString('en-US', { maximumFractionDigits: span < 10 ? 2 : span <= 32 ? 1 : 0 }) + ' km';
  }
  const match = lightRanges.find(r => r.unit === unit)!;
  return label(span / match.km, unit);
}
