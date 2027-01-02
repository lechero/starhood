import { goodsNames } from './goods';
import { liftCost } from './moon-works';
import { moonSites, type MoonSite } from './moon-sites';
import { moonIds, moons } from './moons';
import { towns } from './towns';
import { moonTowns } from './moon-office';
import { cr } from './types';

// The tables about the moons in the player's guide, from the records the rules
// read. A test fails when the guide says something else.

const row = (...cells: string[]) => '| ' + cells.join(' | ') + ' |', DAY_ON_EARTH = 24;
/** A share as a cook would say it. */
const part = (n: number) => { for (const under of [1, 2, 3, 5, 6]) { const over = Math.round(n * under); if (Math.abs(over / under - n) < 1e-9) return under === 1 ? String(over) : over + '/' + under; } return Math.round(n * 100) + '%'; };
const days = (hours: number) => (hours < 2 * DAY_ON_EARTH ? Math.round(hours) + ' h' : (hours / DAY_ON_EARTH).toFixed(1) + ' days');
/** Places at opposite signs of the compass, as a map writes them. */
const place = ([lat, lon]: readonly [number, number]) => Math.abs(Math.round(lat)) + '° ' + (lat < 0 ? 'S' : 'N') + ', ' + Math.round(lon > 180 ? 360 - lon : lon) + '° ' + (lon > 180 ? 'W' : 'E');
const why = (s: MoonSite) => [
  s.sun === 'peak' ? 'nearly always in the Sun' : s.sun === 'dark' ? 'never in the Sun' : '',
  s.heat ? 'warm ground, +' + s.heat + ' power' : '', s.calm ? 'the belts do not reach it' : '', s.thin ? 'a deep drill gets ' + Math.round(s.thin * 100) + '%' : '',
].filter(Boolean).join(', ') || '·';

export const moonRows = () => moonIds.map((id) => {
  const m = moons[id], port = towns[moonTowns.find((town) => towns[town].world === m.near)!].name, site = moonSites.find((s) => s.moon === id)!;
  return row(m.name, port, (m.gravity / 9.81).toFixed(m.gravity < 0.1 ? 4 : 2) + ' g', days(m.day), m.sun ? (m.sun === 1 ? 'all of it' : part(m.sun)) : 'none', String(m.people), cr(liftCost(site.id, 30)), part(m.tug.keeps), 'power' in m.driver ? 'yes' : 'no');
});
export const groundRows = () => moonSites.map((s) => row(s.name, moons[s.moon].name, place(s.at), goodsNames[s.ore], s.grade, cr(s.price), why(s)));
