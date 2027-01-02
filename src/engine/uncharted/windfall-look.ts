import type { LedHull } from '../../lib/uncharted/convoy-lead';
import type { Load } from '../../lib/uncharted/pods';
import type { EngineId, LineId, Tier } from '../../lib/uncharted/types';
import type { VisitorBerth } from '../../lib/uncharted/visitors';

// What shows on Windfall's hull: how full her racks are, what hangs in her
// cradles, what the yards have added, how hurt she is and whether a shield is
// up. Her game says it here, and her model reads it each frame. Kept apart
// from the model so the page can say it before the model is loaded.

/** What a Wren carries, that a Lark hangs there, or that the craft is away from her cradle. */
export type CradleLook = 'empty' | 'one' | 'two' | 'cabin' | 'drill' | 'lark' | 'away';
export interface WindfallLook {
  /** Pods in the hold: thirty-two in the racks she is built with, up to sixty-four with every rack a yard adds. */
  pods: number;
  /** What those pods hold, lot by lot. Left out: a mixed load of as many. */
  cargo?: readonly Load[];
  /** The ships in company, by name. `hulls` when they are not the two cutters of a booked escort. */
  escorts?: { lead: string; wing: string; hulls?: readonly { name: string; hull: 'Magpie' | 'Courier' | 'Cutter' | 'Hauler'; paint: string }[]; /** A convoy of our own that she leads, and the name of the cutter beside it. */ ours?: readonly LedHull[]; guard?: string };
  /** Port cradle, then starboard, then the two a yard adds ahead of them. Nothing: no craft is kept there. */
  cradles: readonly (CradleLook | undefined)[];
  /** Boats already drawn in the orbital flight scene. */
  flying?: readonly number[];
  /** The tier of each line a yard has fitted, 0 to 3, and 4 where there is one of its kind. A line left out stands at 0. */
  upgrades?: Readonly<Partial<Record<LineId, Tier>>>;
  /** The engine on her mounts. Left out: the pair she was built with. */
  engine?: EngineId;
  /** How many steps a yard has worked it up. Left out: as it was bought. */
  mark?: number;
  /** Hull points left as a share of what her frame has: 1 is whole. Left out: whole. */
  hull?: number;
  /** A shield is fitted. */
  shield?: boolean;
  /** The hull crawler is built: which of its places it is at today. */
  crawler?: number;
  /** Parts on her mounts, by mount. Left out: the two guns a captain first takes her with. */
  fit?: Readonly<Record<string, string>>;
}

/** The lines that show on the hull, in the order of the yard's table. Tooling shows nothing outside. */
export const dressLines = [
  'drive',
  'tanks',
  'provisions',
  'frame',
  'mounts',
  'reactor',
  'hold',
  'cabins',
  'cradles',
  'lines',
  'bunker',
  'computer',
  'cooling',
  'sickbay',
  'arm',
] as const satisfies readonly LineId[];
export type DressLine = (typeof dressLines)[number];
/** The tier of every line that shows, none left out. */
export type Dress = Record<DressLine, Tier>;
/** The lines with a fourth tier, of which there is one. */
export const lateLines: readonly DressLine[] = ['tanks', 'provisions', 'frame', 'cabins', 'cooling', 'sickbay'];
export function dressOf(look: Pick<WindfallLook, 'upgrades'>): Dress {
  const tier = (line: DressLine): Tier => Math.max(0, Math.min(lateLines.includes(line) ? 4 : 3, Math.floor(look.upgrades?.[line] ?? 0))) as Tier;
  return Object.fromEntries(dressLines.map((line) => [line, tier(line)])) as Dress;
}

/** How hurt she looks: 0 whole, 1 scorched under 75%, 2 an open panel and a dead light under 50%, 3 a venting tank under 25%. */
export type Hurt = 0 | 1 | 2 | 3;
export const hurtOf = (hull = 1): Hurt => (hull < 0.25 ? 3 : hull < 0.5 ? 2 : hull < 0.75 ? 1 : 0);

/** Everything of a look that the model draws, as one word: two looks with the same word are drawn alike. */
export function lookKey(look: WindfallLook) {
  const fit = look.fit
    ? Object.keys(look.fit)
        .sort()
        .map((mount) => mount + '=' + look.fit![mount])
        .join(',')
    : '';
  return [
    Math.max(0, Math.round(look.pods)),
    look.cargo?.map(({ goods, pods }) => goods + '=' + pods).join(','),
    look.cradles.map((cradle) => cradle ?? '-').join(','),
    look.escorts?.lead, look.escorts?.wing,
    look.escorts?.hulls?.map(({ name, hull, paint }) => name + '=' + hull + paint).join(','),
    look.escorts?.ours?.map(({ name, hull, use }) => name + '=' + hull + use).join(','), look.escorts?.guard,
    look.flying?.join(','),
    Object.values(dressOf(look)).join(''),
    (look.engine ?? 'twins') + (look.mark ?? 0),
    hurtOf(look.hull),
    look.shield ? 'shield' : '',
    look.crawler === undefined ? '' : 'crawler' + look.crawler,
    fit,
  ].join('|');
}

let look: WindfallLook = { pods: 0, cradles: ['empty', 'lark'] };
let key = lookKey(look);
let version = 0;

export const windfallLook = () => look;
/** Goes up by one each time the look changes. */
export const windfallLookVersion = () => version;
export function showWindfall(next: WindfallLook) {
  const word = lookKey(next);
  if (word === key) return;
  look = next;
  key = word;
  version++;
}

/** The paint of the ship at each small berth of a station. A berth left out is empty. */
export type PierLook = (station: string) => Partial<Record<VisitorBerth, string>>;
let pier: PierLook | undefined;
/** Nothing until a game has said it: every berth is then taken by a ship in her usual paint. */
export const pierLook = () => pier;
export function showPier(next?: PierLook) {
  pier = next;
}

/** How the cargo arm goes about its work. Read each frame, so it stays out of the look. */
export interface ArmOrders {
  /** Nobody can see her: the work keeps until somebody can. */
  waits?: boolean;
  /** Seconds in which the last pod has to be in its place. Left out: its own pace. */
  within?: number;
}
let armOrders: ArmOrders = {};
export const windfallArm = () => armOrders;
export function orderArm(next: ArmOrders) {
  armOrders = next;
}

/** What her radiators are doing. Read each frame and eased there, so it stays out of the look: heat never rebuilds her hull. */
export interface WindfallHeat {
  /** 0 cold and dark, 1 as hot as they ever run. */
  glow: number;
  /** The louvres are shut over them. */
  sealed: boolean;
}
let heat: WindfallHeat = { glow: 0, sealed: false };
export const windfallHeat = () => heat;
export function showHeat(next: WindfallHeat) {
  heat = next;
}
