import { bedUnder } from './claims';
import { noonOn, skyOver, skyWords, type Sky } from './moon-look';
import { moonSite, type MoonSite } from './moon-sites';
import { moons } from './moons';
import { skyDate } from './moon-works';
import { lookOn, siteShot, workWords, worksAlt, type SiteLook, type SiteShot } from './rock-site';
import { HOUR, type Game } from './types';

// The ground of a moon as the main view draws it, worked out from the save: what
// stands there, what is over it at that moment, and what the mass driver does.

/** What one can look at there: what there is on a rock, the sky from where a person stands, and the mass driver. */
export type MoonShot = Exclude<SiteShot, 'rock' | 'scouts' | 'drones'> | 'plain' | 'sky' | 'driver';
export type Ground = { id: string; name: string; metres: number; solid: boolean };
export interface MoonPictureLook extends SiteLook<Ground> { site: MoonSite; driver?: { runs: boolean }; people: number }

export function moonLook(game: Game, id: string, now = game.at): MoonPictureLook | undefined {
  const site = moonSite(id), bed = bedUnder({ site: id });
  if (!site || !bed) return;
  const look = lookOn(game, id, now, { id, ...bed }), driver = look.base?.bays.find((b) => b.id === 'massdriver' && (b.state === 'runs' || b.state === 'still'));
  return { ...look, site, people: look.base?.people ?? 0, ...(driver ? { driver: { runs: driver.state === 'runs' } } : {}) };
}
/** What the camera goes to by itself. */
export const moonShot = (look: MoonPictureLook): MoonShot => { const shot = siteShot(look); return shot === 'rock' || shot === 'scouts' || shot === 'drones' ? 'plain' : shot; };

/** The sky at a moment, and how far its stars have gone round, in radians. While days go by at once the Sun goes round no more than twice, and ends where it has to. */
export function skyAt(s: MoonSite, game: Pick<Game, 'epoch' | 'at'>, now: number, skip?: { from: number; until: number }): { sky: Sky; stars: number } {
  const { day } = moons[s.moon], long = skip ? (skip.until - skip.from) / HOUR / day : 0;
  let jd = skyDate(game, now);
  if (skip && long > 2) jd = skyDate(game, skip.until) - ((1 - Math.max(0, Math.min(1, (now - skip.from) / (skip.until - skip.from)))) * (1 + (long % 1)) * day) / 24;
  return { sky: skyOver(s, jd), stars: ((noonOn(moons[s.moon], jd) - s.at[1]) * Math.PI) / 180 };
}

/** One line on what is going on there. */
export function moonWords(game: Game, look: MoonPictureLook, now = game.at): string {
  return workWords(game, look, now) ?? skyWords(look.site, skyDate(game, now));
}
/** What is to be seen, for whoever cannot. */
export const moonAlt = (game: Game, look: MoonPictureLook, now = game.at) =>
  look.rock.name + ' on ' + moons[look.site.moon].said + '. ' + skyWords(look.site, skyDate(game, now)) + ' ' + worksAlt(look) + (look.driver?.runs ? ' The mass driver throws a pod along its rail and up to the port, again and again.' : '') +
  (look.people ? ' A rover makes its round, and a hopper comes and goes.' : '');
