import { UNCHARTED_KEY } from './captain';
import { LOW_DRIVES } from '../flight/controls';
import { voyageSol } from '../flight/lagrange';
import type { DeckGame, DeckProfile, PlayerShip } from '../flight/deck-profile';
import { voyageStep } from '../flight/voyage-pace';
import { START_FUEL_KG, courseHold, courseWarning, massOf, tick } from './game';
import { note, OPENING_PURSE } from './money';
import { jdFromUnixMs, unixMsFromJd } from '../astro/time';
import { openGame, readGame } from './save';
import { beltReach } from '../flight/belt-reaches';
import { mooredAt, stopAt } from './anchorages';
import { reachHere } from './belt-scout';
import { awaits } from './old-ships';
import { beltField, lanesOf } from './belt-field';
import { siteOf } from './claims';
import { instruments } from './equipment';
import { huntPace } from './hunt';
import { dockedAt } from './lounge';
import { restAt } from './port-clock';
import { ringBook } from './ring-orders';
import { turnOnWord } from './shakedown';
import { magpie } from './ship';
import { townOn } from './towns';
import { chartComets } from './far-ground';
import { sheet } from './upgrades';
import { cr, type Game } from './types';
import { date, left, momentOfJd, portTime, span, tonnes } from './readings';

// The deck profile of the Uncharted page: one small ship of the captain's
// own, no navy, no free fuel, and a game of trade and claims on the flight.

export { UNCHARTED_KEY };
export const UNCHARTED_ORDERS_KEY = 'starhood:uncharted-orders';

export const windfall: PlayerShip = {
  hull: magpie.id,
  name: magpie.name,
  prefix: '',
  registry: magpie.registry,
  class: magpie.class,
  lengthM: magpie.metres,
  dryKg: magpie.dryKg,
  tankKg: magpie.tankKg,
  drives: magpie.drive,
  pods: magpie.pods,
  shuttles: magpie.craft.length,
};

/** Where a slice this page could not read is set aside, so it is never simply lost. */
export const UNCHARTED_UNREAD_KEY = 'starhood:uncharted:unread';
/** Open the game the save kept. One that cannot be read is kept aside, and the new log says so. */
function open(saved: unknown): Game {
  const read = readGame(saved);
  // A new flight begins on today's date, as the deck's own clock does: the game keeps it to reckon crossings by.
  if (read || saved === undefined || saved === null) return read ?? openGame(saved, jdFromUnixMs(Date.now()));
  let aside = false;
  try {
    localStorage.setItem(UNCHARTED_UNREAD_KEY, JSON.stringify(saved));
    aside = true;
  } catch {
    // No storage to keep it in: the new game still opens.
  }
  return note(openGame(undefined), 'Her old log could not be read, so she starts afresh.' + (aside ? ' A copy of it is kept.' : ''));
}

/** A world in the list of destinations: its port town, the claims held there and whether a job is bound for it. */
function place(game: Game, world: string) {
  const stop = stopAt(game, world), reach = beltReach(world);
  if (stop) return { note: stop.role + ' · fuel ' + stop.fuelPerTonne + ' cr/t', wanted: !!awaits(game, stop.id) };
  if (reach) return { note: 'No fuel · ' + reach.designation, wanted: false };
  const town = townOn(world);
  const held = game.deeds.filter((deed) => siteOf(deed.site)?.near === world).map((deed) => siteOf(deed.site)!.name);
  const wanted = !!town && game.jobs.some((job) => job.to === town.id);
  if (!town && !held.length) return;
  const claims = held.length ? (held.length > 2 ? held.length + ' claims of yours' : 'Your claim' + (held.length > 1 ? 's' : '') + ': ' + held.join(', ')) : '';
  return { note: [town?.name, claims].filter(Boolean).join(' · '), wanted };
}

/** What the charts write under a world where the captain holds a claim. */
function flags(game: Game) {
  const held: Record<string, string[]> = {};
  for (const deed of game.deeds) {
    const site = siteOf(deed.site);
    if (site) (held[site.near] ??= []).push(site.name);
  }
  const worlds = Object.entries(held);
  if (!worlds.length) return;
  return Object.fromEntries(worlds.map(([world, names]) => {
    // A base cut into a rock is home: its name goes first.
    const base = game.deeds.find((deed) => deed.base?.cut && siteOf(deed.site)?.near === world);
    if (base) return [world, 'Your base · ' + siteOf(base.site)!.name + (names.length > 1 ? ' and ' + (names.length - 1) + ' more' : '')];
    return [world, names.length > 1 ? names.length + ' claims of yours' : 'Your claim · ' + names[0]];
  }));
}

export const unchartedGame: DeckGame<Game> = {
  open,
  place,
  flags,
  docked: dockedAt,
  field: beltField,
  lanes: lanesOf,
  comets: chartComets,
  ring: (game) => ringBook(game).stage,
  mass: massOf,
  instruments,
  pace: huntPace,
  rest: restAt,
  step: voyageStep,
  card: '.uc-bubble',
  turn: turnOnWord,
  drives: (game, passage) => passage ? sheet(game).drives : [...LOW_DRIVES, ...sheet(game).drives],
  startFuel: START_FUEL_KG,
  hold: courseHold,
  warn: courseWarning,
  tick,
  name: (game) => game.name,
  line: (game) => cr(game.purse),
  berthed: (game) => !!game.inPort,
  // A way station and the buoys of a reach have no dock: she lies there on a line.
  berth: (game) => mooredAt(game) || reachHere(game) ? 'Moored' : undefined,
};

export const unchartedProfile: DeckProfile = {
  id: 'uncharted',
  layout: { unified: true, admiral: true },
  saveKey: UNCHARTED_KEY,
  ordersKey: UNCHARTED_ORDERS_KEY,
  ship: windfall,
  fleet: 'none',
  story: null,
  freeFuel: false,
  rank: 'Captain',
  dayClock: portTime,
  // The deck and its charts write figures as the boards do.
  figures: { span, left, moment: momentOfJd, day: (jd) => date(unixMsFromJd(jd)), zone: '', fuel: (kg, aboard) => tonnes(kg, aboard ? 'down' : 'near') },
  page: '/uncharted',
  system: voyageSol,
  reset: {
    title: 'Restart the game?',
    note:
      'Her purse, crew, upgrades and deeds are lost, and you begin again at Highport with ' + cr(OPENING_PURSE) +
      '. This can’t be undone.',
    keep: 'Keep playing',
    go: 'Restart',
  },
  game: unchartedGame as DeckGame,
};
