import { AU_KM, LY_AU, PC_LY } from './constants';
import { lightYearsAgo } from './cosmology';
import { lightUnit } from './light-time';
import { unixMsFromJd } from './time';

const int = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** Compact number with about three significant figures and thousands separators. */
export function formatNumber(x: number, sig = 3): string {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs >= 1000) return int.format(Number(x.toPrecision(Math.max(sig, Math.ceil(Math.log10(abs))))));
  if (abs < 0.001) return x.toExponential(sig - 1);
  return String(Number(x.toPrecision(sig)));
}

/** The same with the millions and billions in words. */
export function formatBig(x: number, sig = 3): string {
  const rounded = Number(x.toPrecision(sig));
  if (Math.abs(rounded) >= 1e9) return `${formatNumber(rounded / 1e9, sig)} billion`;
  if (Math.abs(rounded) >= 1e6) return `${formatNumber(rounded / 1e6, sig)} million`;
  return formatNumber(rounded, sig);
}

/** Beyond a million light years the light's age and the distance today part ways (see cosmology.ts). */
const FAR_AU = 1e6 * LY_AU;

/** One-way light travel at the true separation, independent of display scale. */
export function formatLightTime(au: number, sig = 3): string {
  if (au >= FAR_AU) return formatBig(lightYearsAgo(au / LY_AU), sig) + ' yr by light';
  const unit = lightUnit(au);
  const amount = formatNumber(au / unit.au, sig);
  const plural = unit.name !== 'ly' && unit.name !== 'light-ms' && amount !== '1';
  return amount + ' ' + unit.name + (plural ? 's' : '');
}

/** Short form for a column already labelled "Light time". */
export function formatLightDuration(au: number): string {
  if (au >= FAR_AU) return formatBig(lightYearsAgo(au / LY_AU)) + ' yr';
  const unit = lightUnit(au);
  return formatNumber(au / unit.au) + ' ' + unit.duration;
}

export function formatLightRange(inner: number, outer: number, sig = 3): string {
  const unit = lightUnit(inner);
  const start = unit === lightUnit(outer) ? formatNumber(inner / unit.au, sig) : formatLightTime(inner, sig);
  return start + '–' + formatLightTime(outer, sig);
}

/** A distance given in AU, in whichever unit reads best. */
export function formatDistance(au: number, lightTime = false): string {
  if (lightTime) return formatLightTime(au);
  const abs = Math.abs(au);
  if (abs < 0.01) return `${formatNumber(au * AU_KM)} km`;
  if (abs < 20_000) return `${formatNumber(au)} AU`;
  return `${formatBig(au / LY_AU)} ly`;
}

export function formatParsecs(pc: number): string {
  return `${formatNumber(pc * PC_LY)} ly`;
}

export function duration(seconds: number) {
  const t = Math.max(0, Math.round(seconds));
  const m = Math.floor(t / 60),
    h = Math.floor(m / 60);
  if (h >= 48) return Math.floor(h / 24) + 'd ' + (h % 24) + 'h';
  if (h) return h + 'h ' + (m % 60) + 'm';
  return m ? m + 'm ' + (t % 60) + 's' : t + 's';
}

export function formatPeriod(days: number): string {
  const abs = Math.abs(days);
  if (abs < 2) return `${formatNumber(abs * 24)} h`;
  if (abs < 730) return `${formatNumber(abs)} d`;
  return `${formatNumber(abs / 365.25)} yr`;
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';

export function formatMass(kg: number): string {
  const [m, e] = kg.toExponential(2).split('e');
  const exponent = String(Number(e)).replace(/\d/g, (d) => SUPERSCRIPT[Number(d)]).replace('-', '⁻');
  return `${m}×10${exponent} kg`;
}

/** An angle in degrees; anything below a thousandth of a degree is shown as zero. */
export function formatAngle(deg: number): string {
  return `${Math.abs(deg) < 1e-3 ? '0' : formatNumber(deg)}°`;
}

/** Simulation date as `2026-12-17 22:40 UTC`; years outside what Date can hold fall back to a decimal year. */
export function formatJd(jd: number): string {
  const ms = unixMsFromJd(jd);
  if (Math.abs(ms) > 8.6e15) {
    const year = 2000 + (jd - 2_451_545) / 365.25;
    return `year ${int.format(year)}`;
  }
  const iso = new Date(ms).toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The same moment short, as people say it: `17 Dec 22:40`, without the year. */
export function formatMoment(jd: number): string {
  const long = formatJd(jd);
  if (!/^\d{4}-/.test(long)) return long;
  return Number(long.slice(8, 10)) + ' ' + months[Number(long.slice(5, 7)) - 1] + ' ' + long.slice(11, 16);
}

/** Time-rate label for a multiplier of real time, e.g. `1 day/s`. */
export function formatRate(secondsPerSecond: number): string {
  const s = Math.abs(secondsPerSecond);
  const sign = secondsPerSecond < 0 ? '−' : '';
  if (s === 1) return `${sign}real time`;
  const units: [number, string][] = [
    [31_557_600, 'yr'],
    [2_629_800, 'mo'],
    [604_800, 'wk'],
    [86_400, 'day'],
    [3_600, 'h'],
    [60, 'min'],
    [1, 's'],
  ];
  for (const [size, name] of units) {
    if (s >= size) return `${sign}${formatNumber(s / size)} ${name}/s`;
  }
  return `${sign}${s}×`;
}
