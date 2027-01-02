import { createEffect, createSignal } from 'solid-js';
import { startPlaces, viewFace, viewKeys, type StartPlace, type ViewKey } from '~/components/ship/view-tools';
import { setHours24 } from '~/lib/uncharted/readings';


// What the captain chose in Settings. It belongs to the browser and not to the
// game: a restart keeps it, and no flight or counter reads it. The unit of
// distance is not here, as Admiral's deck keeps one for every ship.

export const PREFS_KEY = 'starhood:uncharted:settings';
/** As many keys as the arc under View has room for, beside the one that leads to the rest. */
export const MENU_SIZE = 6;

export interface Prefs {
  /** The keys of the View menu, in their order. */
  menu: readonly ViewKey[];
  /** Layers of the chart that are put away. */
  off: readonly ViewKey[];
  /** Where the chart opens. */
  place: StartPlace;
  /** The chart opens from straight above. */
  above: boolean;
  /** Pip speaks up by himself. */
  pip: boolean;
  hours24: boolean;
}

/** Free look got its key in the second edition. A menu kept before then, and never changed, takes it in as well. */
const EDITION = 2;
const firstMenu = 'look,angle,paths,names,grid';

export const defaults: Prefs = { menu: ['look', 'free', 'angle', 'paths', 'names', 'grid'], off: [], place: 'Ship', above: false, pip: true, hours24: false };

/** What was kept, without anything this version does not know. */
export function readPrefs(text: string | null): Prefs {
  let kept: Partial<Record<keyof Prefs | 'edition', unknown>>;
  try {
    kept = JSON.parse(text ?? '{}') ?? {};
  } catch {
    kept = {};
  }
  const keys = (value: unknown): ViewKey[] | undefined =>
    Array.isArray(value) ? viewKeys.filter((key) => value.includes(key)).sort((a, b) => value.indexOf(a) - value.indexOf(b)) : undefined;
  const flag = (key: 'above' | 'pip' | 'hours24') => typeof kept[key] === 'boolean' ? kept[key] : defaults[key];
  const menu = keys(kept.menu)?.slice(0, MENU_SIZE);
  return {
    menu: !menu || (kept.edition === undefined && menu.join() === firstMenu) ? defaults.menu : menu,
    off: keys(kept.off)?.filter((key) => viewFace(key).layer) ?? defaults.off,
    place: startPlaces.find((place) => place === kept.place) ?? defaults.place,
    above: flag('above'),
    pip: flag('pip'),
    hours24: flag('hours24'),
  };
}

/** Puts a tool into the menu, or takes it out. A full menu takes no more. */
export function starred(menu: readonly ViewKey[], key: ViewKey): readonly ViewKey[] {
  if (menu.includes(key)) return menu.filter((other) => other !== key);
  return menu.length < MENU_SIZE ? [...menu, key] : menu;
}

export function createPrefs() {
  const stored = () => {
    try {
      return readPrefs(localStorage.getItem(PREFS_KEY));
    } catch {
      return defaults;
    }
  };
  let now = stored();
  const [prefs, setPrefs] = createSignal<Prefs>(now);
  createEffect(() => prefs().hours24, (on) => { setHours24(on); });
  function keep(change: Partial<Prefs>) {
    now = { ...now, ...change };
    setPrefs(now);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ ...now, edition: EDITION }));
    } catch {
      // No storage: the choice holds until the page is closed.
    }
  }
  /** The choices as they stand, for a moment that does not follow them. */
  return { prefs, keep, chosen: () => now };
}
